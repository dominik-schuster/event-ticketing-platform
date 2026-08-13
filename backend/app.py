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

    tickets = db.relationship("Ticket", backref="seat", lazy=True)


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


if __name__ == "__main__":
    app.run(debug=True, port=8000)
