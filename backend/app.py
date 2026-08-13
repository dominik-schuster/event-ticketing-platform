import os
import datetime
import secrets

import jwt
from flask import Flask, request, jsonify, g
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_bcrypt import Bcrypt

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
INSTANCE_DIR = os.path.join(BASE_DIR, "instance")
os.makedirs(INSTANCE_DIR, exist_ok=True)

app = Flask(__name__, instance_path=INSTANCE_DIR)
app.config["SQLALCHEMY_DATABASE_URI"] = f"sqlite:///{os.path.join(INSTANCE_DIR, 'ticketing.db')}"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

JWT_SECRET = os.environ.get("JWT_SECRET", "dev-insecure-secret-change-me")
JWT_ALGORITHM = "HS256"
JWT_EXP_HOURS = 24 * 7

SUPER_ADMIN_EMAIL = os.environ.get("SUPER_ADMIN_EMAIL")
SUPER_ADMIN_PASSWORD = os.environ.get("SUPER_ADMIN_PASSWORD")

db = SQLAlchemy(app)
bcrypt = Bcrypt(app)
CORS(app, supports_credentials=True)

ROLES = ("super_admin", "organizer", "client")


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------

class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="client")
    name = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)

    events = db.relationship("Event", backref="organizer", lazy=True)
    tickets = db.relationship("Ticket", backref="owner", lazy=True)

    def to_public_dict(self):
        return {
            "id": self.id,
            "email": self.email,
            "name": self.name,
            "role": self.role,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Event(db.Model):
    __tablename__ = "events"

    id = db.Column(db.Integer, primary_key=True)
    organizer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    title = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text, nullable=True)
    date = db.Column(db.DateTime, nullable=True)
    type = db.Column(db.String(20), nullable=False, default="seated")  # 'seated' | 'party'
    venue_layout_data = db.Column(db.JSON, nullable=True)
    status = db.Column(db.String(20), nullable=False, default="draft")
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)

    seats = db.relationship("Seat", backref="event", lazy=True)
    tickets = db.relationship("Ticket", backref="event", lazy=True)

    def to_dict(self, include_seats=False):
        data = {
            "id": self.id,
            "organizer_id": self.organizer_id,
            "title": self.title,
            "description": self.description,
            "date": self.date.isoformat() if self.date else None,
            "type": self.type,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_seats:
            data["seats"] = [s.to_dict() for s in self.seats]
        return data


class Seat(db.Model):
    __tablename__ = "seats"

    id = db.Column(db.Integer, primary_key=True)
    event_id = db.Column(db.Integer, db.ForeignKey("events.id"), nullable=False)
    section = db.Column(db.String(100), nullable=True)
    row_name = db.Column(db.String(10), nullable=True)
    seat_number = db.Column(db.String(10), nullable=True)
    tier = db.Column(db.String(50), nullable=True)
    price = db.Column(db.Numeric(10, 2), nullable=True)
    status = db.Column(db.String(20), nullable=False, default="available")  # available|locked|booked
    locked_until = db.Column(db.DateTime, nullable=True)
    locked_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)

    tickets = db.relationship("Ticket", backref="seat", lazy=True)

    def to_dict(self):
        release_expired_lock(self)
        return {
            "id": self.id,
            "event_id": self.event_id,
            "section": self.section,
            "row_name": self.row_name,
            "seat_number": self.seat_number,
            "tier": self.tier,
            "price": float(self.price) if self.price is not None else None,
            "status": self.status,
            "locked_until": self.locked_until.isoformat() if self.locked_until else None,
            "locked_by_me": False,  # overridden by caller when relevant
        }


class Ticket(db.Model):
    __tablename__ = "tickets"

    id = db.Column(db.Integer, primary_key=True)
    event_id = db.Column(db.Integer, db.ForeignKey("events.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    seat_id = db.Column(db.Integer, db.ForeignKey("seats.id"), nullable=True)
    ticket_type = db.Column(db.String(50), nullable=True)
    secret_qr_code = db.Column(db.String(64), unique=True, nullable=False, default=lambda: secrets.token_hex(32))
    is_scanned = db.Column(db.Boolean, nullable=False, default=False)
    purchased_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)

    scan_logs = db.relationship("ScanLog", backref="ticket", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "event_id": self.event_id,
            "event_title": self.event.title if self.event else None,
            "user_id": self.user_id,
            "seat_id": self.seat_id,
            "seat": {
                "row_name": self.seat.row_name,
                "seat_number": self.seat.seat_number,
                "section": self.seat.section,
            } if self.seat else None,
            "ticket_type": self.ticket_type,
            "qr_code": self.secret_qr_code,
            "is_scanned": self.is_scanned,
            "purchased_at": self.purchased_at.isoformat() if self.purchased_at else None,
        }


class ScanLog(db.Model):
    __tablename__ = "scan_logs"

    id = db.Column(db.Integer, primary_key=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey("tickets.id"), nullable=False)
    scanned_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    status = db.Column(db.String(20), nullable=False)  # success|already_scanned|invalid
    scanned_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)


# ---------------------------------------------------------------------------
# Auth helpers
# ---------------------------------------------------------------------------

def issue_token(user):
    payload = {
        "sub": user.id,
        "role": user.role,
        "exp": datetime.datetime.utcnow() + datetime.timedelta(hours=JWT_EXP_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def get_current_user():
    token = request.cookies.get("auth_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header.split(" ", 1)[1]
    if not token:
        return None
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        return None
    return User.query.get(payload.get("sub"))


def set_auth_cookie(response, token):
    response.set_cookie(
        "auth_token",
        token,
        httponly=True,
        samesite="Lax",
        max_age=JWT_EXP_HOURS * 3600,
        path="/",
    )


def is_valid_email(email):
    return isinstance(email, str) and "@" in email and "." in email.split("@")[-1]


SEAT_LOCK_MINUTES = 5


def require_auth():
    """Returns the current user, or None + sets a 401 via caller."""
    return get_current_user()


def require_role(*roles):
    """Decorator that requires the current user to have one of the given roles."""

    def decorator(fn):
        def wrapped(*args, **kwargs):
            user = get_current_user()
            if not user:
                return jsonify({"error": "Authentication required."}), 401
            if user.role not in roles:
                return jsonify({"error": "You do not have permission to do that."}), 403
            g.current_user = user
            return fn(*args, **kwargs)

        wrapped.__name__ = fn.__name__
        return wrapped

    return decorator


def release_expired_lock(seat):
    """If a seat's temporary lock has expired, release it back to available."""
    if seat.status == "locked" and seat.locked_until:
        if seat.locked_until < datetime.datetime.utcnow():
            seat.status = "available"
            seat.locked_until = None
            seat.locked_by = None
            db.session.commit()


# ---------------------------------------------------------------------------
# Bootstrap: create tables + seed super admin
# ---------------------------------------------------------------------------

def bootstrap():
    with app.app_context():
        db.create_all()

        if SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD:
            existing = User.query.filter_by(role="super_admin").first()
            if not existing:
                password_hash = bcrypt.generate_password_hash(SUPER_ADMIN_PASSWORD).decode("utf-8")
                admin = User(
                    email=SUPER_ADMIN_EMAIL,
                    password_hash=password_hash,
                    role="super_admin",
                    name="Super Admin",
                )
                db.session.add(admin)
                db.session.commit()


bootstrap()


# ---------------------------------------------------------------------------
# Routes (mounted under /api by Vercel; defined here without the prefix)
# ---------------------------------------------------------------------------

@app.get("/health")
def health():
    return jsonify({"status": "ok"})


@app.post("/auth/register")
def register():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    name = (data.get("name") or "").strip()

    if not is_valid_email(email):
        return jsonify({"error": "A valid email is required."}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters."}), 400
    if not name:
        return jsonify({"error": "Name is required."}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with that email already exists."}), 409

    password_hash = bcrypt.generate_password_hash(password).decode("utf-8")
    user = User(email=email, password_hash=password_hash, name=name, role="client")
    db.session.add(user)
    db.session.commit()

    token = issue_token(user)
    response = jsonify({"user": user.to_public_dict()})
    set_auth_cookie(response, token)
    return response, 201


@app.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    user = User.query.filter_by(email=email).first()
    if not user or not bcrypt.check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401

    token = issue_token(user)
    response = jsonify({"user": user.to_public_dict()})
    set_auth_cookie(response, token)
    return response


@app.get("/auth/me")
def me():
    user = get_current_user()
    if not user:
        return jsonify({"user": None}), 401
    return jsonify({"user": user.to_public_dict()})


@app.post("/auth/logout")
def logout():
    response = jsonify({"ok": True})
    response.set_cookie("auth_token", "", expires=0, path="/")
    return response


# ---------------------------------------------------------------------------
# Events (Phase 2)
# ---------------------------------------------------------------------------

@app.get("/events")
def list_events():
    """Public: list published events. Organizers/admins can pass ?mine=1 or ?all=1."""
    user = get_current_user()
    query = Event.query

    if request.args.get("mine") == "1" and user:
        query = query.filter_by(organizer_id=user.id)
    elif not (user and user.role in ("organizer", "super_admin") and request.args.get("all") == "1"):
        query = query.filter_by(status="published")

    events = query.order_by(Event.date.asc().nulls_last()).all()
    return jsonify({"events": [e.to_dict() for e in events]})


@app.get("/events/<int:event_id>")
def get_event(event_id):
    event = Event.query.get_or_404(event_id)
    return jsonify({"event": event.to_dict(include_seats=True)})


@app.post("/events")
@require_role("organizer", "super_admin")
def create_event():
    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    if not title:
        return jsonify({"error": "Title is required."}), 400

    event_type = data.get("type") if data.get("type") in ("seated", "party") else "seated"
    date_str = data.get("date")
    event_date = None
    if date_str:
        try:
            event_date = datetime.datetime.fromisoformat(date_str)
        except ValueError:
            return jsonify({"error": "Invalid date format, use ISO 8601."}), 400

    event = Event(
        organizer_id=g.current_user.id,
        title=title,
        description=data.get("description"),
        date=event_date,
        type=event_type,
        venue_layout_data=data.get("venue_layout_data"),
        status="draft",
    )
    db.session.add(event)
    db.session.commit()
    return jsonify({"event": event.to_dict()}), 201


@app.patch("/events/<int:event_id>")
@require_role("organizer", "super_admin")
def update_event(event_id):
    event = Event.query.get_or_404(event_id)
    if event.organizer_id != g.current_user.id and g.current_user.role != "super_admin":
        return jsonify({"error": "You do not own this event."}), 403

    data = request.get_json(silent=True) or {}
    for field in ("title", "description", "venue_layout_data"):
        if field in data:
            setattr(event, field, data[field])
    if "type" in data and data["type"] in ("seated", "party"):
        event.type = data["type"]
    if "status" in data and data["status"] in ("draft", "published", "closed"):
        event.status = data["status"]
    if "date" in data and data["date"]:
        try:
            event.date = datetime.datetime.fromisoformat(data["date"])
        except ValueError:
            return jsonify({"error": "Invalid date format, use ISO 8601."}), 400

    db.session.commit()
    return jsonify({"event": event.to_dict()})


# ---------------------------------------------------------------------------
# Seats / seat map (Phase 2)
# ---------------------------------------------------------------------------

@app.post("/events/<int:event_id>/seats/bulk")
@require_role("organizer", "super_admin")
def create_seats_bulk(event_id):
    """Organizer defines the seat map in one shot: { seats: [{section,row_name,seat_number,tier,price}, ...] }"""
    event = Event.query.get_or_404(event_id)
    if event.organizer_id != g.current_user.id and g.current_user.role != "super_admin":
        return jsonify({"error": "You do not own this event."}), 403

    data = request.get_json(silent=True) or {}
    seats_in = data.get("seats")
    if not isinstance(seats_in, list) or not seats_in:
        return jsonify({"error": "seats must be a non-empty array."}), 400

    created = []
    for s in seats_in:
        seat = Seat(
            event_id=event.id,
            section=s.get("section"),
            row_name=s.get("row_name"),
            seat_number=s.get("seat_number"),
            tier=s.get("tier"),
            price=s.get("price"),
            status="available",
        )
        db.session.add(seat)
        created.append(seat)

    db.session.commit()
    return jsonify({"seats": [s.to_dict() for s in created]}), 201


@app.get("/events/<int:event_id>/seats")
def list_seats(event_id):
    Event.query.get_or_404(event_id)
    seats = Seat.query.filter_by(event_id=event_id).all()
    user = get_current_user()
    result = []
    for s in seats:
        d = s.to_dict()
        d["locked_by_me"] = bool(user and s.locked_by == user.id)
        result.append(d)
    return jsonify({"seats": result})


@app.post("/seats/<int:seat_id>/lock")
@require_role("client", "organizer", "super_admin")
def lock_seat(seat_id):
    """Temporarily hold a seat for SEAT_LOCK_MINUTES while the client checks out."""
    seat = Seat.query.get_or_404(seat_id)
    release_expired_lock(seat)

    if seat.status == "booked":
        return jsonify({"error": "This seat is already booked."}), 409
    if seat.status == "locked" and seat.locked_by != g.current_user.id:
        return jsonify({"error": "This seat is currently held by another buyer."}), 409

    seat.status = "locked"
    seat.locked_by = g.current_user.id
    seat.locked_until = datetime.datetime.utcnow() + datetime.timedelta(minutes=SEAT_LOCK_MINUTES)
    db.session.commit()

    d = seat.to_dict()
    d["locked_by_me"] = True
    return jsonify({"seat": d})


@app.post("/seats/<int:seat_id>/release")
@require_role("client", "organizer", "super_admin")
def release_seat(seat_id):
    seat = Seat.query.get_or_404(seat_id)
    if seat.status == "locked" and seat.locked_by == g.current_user.id:
        seat.status = "available"
        seat.locked_until = None
        seat.locked_by = None
        db.session.commit()
    return jsonify({"seat": seat.to_dict()})


# ---------------------------------------------------------------------------
# Checkout + Tickets (Phase 3)
# ---------------------------------------------------------------------------

@app.post("/checkout")
@require_role("client", "organizer", "super_admin")
def checkout():
    """
    Creates tickets for the current user.
    Body: { event_id, seat_ids: [..] }               -> seated event, seats must be locked by this user
       or { event_id, ticket_type, quantity }          -> party/general-admission event
    """
    data = request.get_json(silent=True) or {}
    event_id = data.get("event_id")
    if not event_id:
        return jsonify({"error": "event_id is required."}), 400

    event = Event.query.get_or_404(event_id)
    if event.status != "published":
        return jsonify({"error": "This event is not open for booking."}), 400

    tickets = []

    if event.type == "seated":
        seat_ids = data.get("seat_ids")
        if not isinstance(seat_ids, list) or not seat_ids:
            return jsonify({"error": "seat_ids is required for seated events."}), 400

        seats = Seat.query.filter(Seat.id.in_(seat_ids), Seat.event_id == event.id).all()
        if len(seats) != len(seat_ids):
            return jsonify({"error": "One or more seats were not found for this event."}), 404

        for seat in seats:
            release_expired_lock(seat)
            if seat.status == "booked":
                return jsonify({"error": f"Seat {seat.id} is already booked."}), 409
            if not (seat.status == "locked" and seat.locked_by == g.current_user.id):
                return jsonify({"error": f"Seat {seat.id} must be locked by you before checkout."}), 409

        for seat in seats:
            seat.status = "booked"
            seat.locked_until = None
            seat.locked_by = None
            ticket = Ticket(
                event_id=event.id,
                user_id=g.current_user.id,
                seat_id=seat.id,
                ticket_type=seat.tier,
            )
            db.session.add(ticket)
            tickets.append(ticket)
    else:
        quantity = data.get("quantity", 1)
        if not isinstance(quantity, int) or quantity < 1 or quantity > 10:
            return jsonify({"error": "quantity must be an integer between 1 and 10."}), 400

        for _ in range(quantity):
            ticket = Ticket(
                event_id=event.id,
                user_id=g.current_user.id,
                seat_id=None,
                ticket_type=data.get("ticket_type", "general"),
            )
            db.session.add(ticket)
            tickets.append(ticket)

    db.session.commit()
    return jsonify({"tickets": [t.to_dict() for t in tickets]}), 201


@app.get("/tickets/mine")
@require_role("client", "organizer", "super_admin")
def my_tickets():
    tickets = Ticket.query.filter_by(user_id=g.current_user.id).order_by(Ticket.purchased_at.desc()).all()
    return jsonify({"tickets": [t.to_dict() for t in tickets]})


# ---------------------------------------------------------------------------
# Gate scanning / anti-fraud (Phase 4)
# ---------------------------------------------------------------------------

@app.post("/scan")
@require_role("organizer", "super_admin")
def scan_ticket():
    """
    Gate staff scan a ticket's QR code. Body: { qr_code }
    Rejects and logs already-scanned or invalid codes to prevent double entry.
    """
    data = request.get_json(silent=True) or {}
    qr_code = (data.get("qr_code") or "").strip()
    if not qr_code:
        return jsonify({"error": "qr_code is required."}), 400

    ticket = Ticket.query.filter_by(secret_qr_code=qr_code).first()

    if not ticket:
        # ticket_id has a FK constraint, so an invalid/unrecognized code cannot be persisted
        # as a ScanLog row (there's no real ticket to attach it to). Reject without logging.
        return jsonify({"status": "invalid", "message": "Ticket not recognized."}), 404

    if event_belongs_to_other_organizer(ticket, g.current_user):
        return jsonify({"status": "invalid", "message": "This ticket is not for one of your events."}), 403

    if ticket.is_scanned:
        log = ScanLog(ticket_id=ticket.id, status="already_scanned", scanned_by=g.current_user.id)
        db.session.add(log)
        db.session.commit()
        return jsonify({
            "status": "already_scanned",
            "message": "This ticket has already been scanned. Entry denied.",
            "ticket": ticket.to_dict(),
        }), 409

    ticket.is_scanned = True
    log = ScanLog(ticket_id=ticket.id, status="success", scanned_by=g.current_user.id)
    db.session.add(log)
    db.session.commit()

    return jsonify({
        "status": "success",
        "message": "Entry granted.",
        "ticket": ticket.to_dict(),
    })


def event_belongs_to_other_organizer(ticket, user):
    if user.role == "super_admin":
        return False
    return ticket.event.organizer_id != user.id


@app.get("/events/<int:event_id>/scan-logs")
@require_role("organizer", "super_admin")
def event_scan_logs(event_id):
    event = Event.query.get_or_404(event_id)
    if event.organizer_id != g.current_user.id and g.current_user.role != "super_admin":
        return jsonify({"error": "You do not own this event."}), 403

    logs = (
        ScanLog.query.join(Ticket)
        .filter(Ticket.event_id == event_id)
        .order_by(ScanLog.scanned_at.desc())
        .all()
    )
    return jsonify({
        "logs": [
            {
                "id": l.id,
                "ticket_id": l.ticket_id,
                "status": l.status,
                "scanned_at": l.scanned_at.isoformat() if l.scanned_at else None,
            }
            for l in logs
        ]
    })


if __name__ == "__main__":
    app.run(debug=True, port=8000)
