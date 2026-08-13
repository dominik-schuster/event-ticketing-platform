import { ApiError } from "@/lib/auth"

export type EventType = "seated" | "party"
export type EventStatus = "draft" | "published" | "closed"

export type SeatDto = {
  id: number
  event_id: number
  section: string | null
  row_name: string | null
  seat_number: string | null
  tier: string | null
  price: number | null
  status: "available" | "locked" | "booked"
  locked_until: string | null
  locked_by_me: boolean
}

export type EventDto = {
  id: number
  organizer_id: number
  title: string
  description: string | null
  date: string | null
  type: EventType
  status: EventStatus
  created_at: string | null
  seats?: SeatDto[]
}

export type TicketDto = {
  id: number
  event_id: number
  event_title: string | null
  user_id: number
  seat_id: number | null
  seat: { row_name: string | null; seat_number: string | null; section: string | null } | null
  ticket_type: string | null
  qr_code: string
  is_scanned: boolean
  purchased_at: string | null
}

async function parseOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new ApiError(data?.error || "Something went wrong. Please try again.", res.status)
  }
  return data as T
}

function api(path: string, init?: RequestInit) {
  return fetch(`/api${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...init,
  })
}

// --- Events ---

export async function listEvents(params: { mine?: boolean; all?: boolean } = {}) {
  const search = new URLSearchParams()
  if (params.mine) search.set("mine", "1")
  if (params.all) search.set("all", "1")
  const query = search.toString() ? `?${search.toString()}` : ""
  const res = await api(`/events${query}`, { cache: "no-store" })
  return parseOrThrow<{ events: EventDto[] }>(res)
}

export async function getEvent(eventId: number) {
  const res = await api(`/events/${eventId}`, { cache: "no-store" })
  return parseOrThrow<{ event: EventDto }>(res)
}

export async function createEvent(input: {
  title: string
  description?: string
  date?: string
  type: EventType
}) {
  const res = await api("/events", { method: "POST", body: JSON.stringify(input) })
  return parseOrThrow<{ event: EventDto }>(res)
}

export async function updateEvent(eventId: number, input: Partial<Pick<EventDto, "title" | "description" | "date" | "type" | "status">>) {
  const res = await api(`/events/${eventId}`, { method: "PATCH", body: JSON.stringify(input) })
  return parseOrThrow<{ event: EventDto }>(res)
}

// --- Seats ---

export async function createSeatsBulk(
  eventId: number,
  seats: Array<{ section?: string; row_name?: string; seat_number?: string; tier?: string; price?: number }>,
) {
  const res = await api(`/events/${eventId}/seats/bulk`, { method: "POST", body: JSON.stringify({ seats }) })
  return parseOrThrow<{ seats: SeatDto[] }>(res)
}

export async function listSeats(eventId: number) {
  const res = await api(`/events/${eventId}/seats`, { cache: "no-store" })
  return parseOrThrow<{ seats: SeatDto[] }>(res)
}

export async function lockSeat(seatId: number) {
  const res = await api(`/seats/${seatId}/lock`, { method: "POST" })
  return parseOrThrow<{ seat: SeatDto }>(res)
}

export async function releaseSeat(seatId: number) {
  const res = await api(`/seats/${seatId}/release`, { method: "POST" })
  return parseOrThrow<{ seat: SeatDto }>(res)
}

// --- Checkout / tickets ---

export async function checkout(input: { event_id: number; seat_ids?: number[]; ticket_type?: string; quantity?: number }) {
  const res = await api("/checkout", { method: "POST", body: JSON.stringify(input) })
  return parseOrThrow<{ tickets: TicketDto[] }>(res)
}

export async function myTickets() {
  const res = await api("/tickets/mine", { cache: "no-store" })
  return parseOrThrow<{ tickets: TicketDto[] }>(res)
}

// --- Gate scanning ---

export type ScanResult = {
  status: "success" | "already_scanned" | "invalid"
  message: string
  ticket?: TicketDto
}

export async function scanTicket(qrCode: string): Promise<ScanResult> {
  const res = await api("/scan", { method: "POST", body: JSON.stringify({ qr_code: qrCode }) })
  const data = await res.json().catch(() => ({}))
  if (res.status === 404) {
    return { status: "invalid", message: data?.message || "Ticket not recognized." }
  }
  if (!res.ok && res.status !== 409) {
    throw new ApiError(data?.error || data?.message || "Something went wrong.", res.status)
  }
  return data as ScanResult
}

export async function eventScanLogs(eventId: number) {
  const res = await api(`/events/${eventId}/scan-logs`, { cache: "no-store" })
  return parseOrThrow<{ logs: Array<{ id: number; ticket_id: number; status: string; scanned_at: string | null }> }>(res)
}
