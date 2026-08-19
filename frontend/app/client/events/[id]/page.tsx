"use client"

import { useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import useSWR from "swr"
import { DashboardShell } from "@/components/dashboard-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CheckCircle2 } from "lucide-react"
import { checkout, getEvent, listSeats, lockSeat, releaseSeat, type SeatDto } from "@/lib/events"
import { ApiError } from "@/lib/auth"
import { cn } from "@/lib/utils"

export default function EventDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const eventId = Number(params.id)

  const { data: eventData } = useSWR(["client-event", eventId], () => getEvent(eventId))
  const { data: seatsData, mutate: mutateSeats } = useSWR(
    eventData?.event.type === "seated" ? ["client-seats", eventId] : null,
    () => listSeats(eventId),
    { refreshInterval: 8000 },
  )

  const [selectedSeatIds, setSelectedSeatIds] = useState<number[]>([])
  const [quantity, setQuantity] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  const event = eventData?.event
  const seats: SeatDto[] = seatsData?.seats ?? []
  const seatsBySection = useMemo(() => groupBySection(seats), [seats])
  const total = useMemo(() => {
    if (!event) return 0
    if (event.type === "seated") {
      return selectedSeatIds.reduce((sum, id) => {
        const seat = seats.find((s) => s.id === id)
        return sum + (seat?.price ?? 0)
      }, 0)
    }
    return 0
  }, [event, seats, selectedSeatIds])

  async function toggleSeat(seat: SeatDto) {
    setError(null)
    const isSelected = selectedSeatIds.includes(seat.id)
    try {
      if (isSelected) {
        await releaseSeat(seat.id)
        setSelectedSeatIds((ids) => ids.filter((id) => id !== seat.id))
      } else {
        if (seat.status !== "available" && !seat.locked_by_me) return
        await lockSeat(seat.id)
        setSelectedSeatIds((ids) => [...ids, seat.id])
      }
      await mutateSeats()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update that seat.")
      await mutateSeats()
    }
  }

  async function handleCheckout() {
    if (!event) return
    setError(null)
    setSubmitting(true)
    try {
      if (event.type === "seated") {
        if (selectedSeatIds.length === 0) {
          setError("Select at least one seat.")
          setSubmitting(false)
          return
        }
        await checkout({ event_id: event.id, seat_ids: selectedSeatIds })
      } else {
        await checkout({ event_id: event.id, quantity, ticket_type: "general" })
      }
      setSuccess(true)
      setTimeout(() => router.push("/client/tickets"), 1200)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Checkout failed. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DashboardShell
      requiredRole="client"
      title={event?.title ?? "Event"}
      description={event?.description || (event?.date ? new Date(event.date).toLocaleString() : "")}
    >
      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert className="mb-6">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <AlertDescription>Booked! Redirecting you to your tickets…</AlertDescription>
        </Alert>
      )}

      {event?.type === "seated" ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="font-serif text-lg text-card-foreground">Select your seats</CardTitle>
              <CardDescription>Tap a seat to hold it for {"5 minutes"} while you check out.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5">
              {Object.entries(seatsBySection).map(([section, sectionSeats]) => (
                <div key={section}>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{section}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {sectionSeats.map((seat) => {
                      const selected = selectedSeatIds.includes(seat.id)
                      const disabled = seat.status === "booked" || (seat.status === "locked" && !seat.locked_by_me)
                      return (
                        <button
                          key={seat.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => toggleSeat(seat)}
                          title={`${seat.row_name}${seat.seat_number} · $${seat.price}`}
                          className={cn(
                            "flex h-9 w-9 items-center justify-center rounded-md text-[11px] font-medium transition-colors",
                            selected && "bg-primary text-primary-foreground",
                            !selected && !disabled && "bg-secondary text-secondary-foreground hover:bg-accent",
                            disabled && "cursor-not-allowed bg-muted text-muted-foreground opacity-50",
                          )}
                        >
                          {seat.row_name}
                          {seat.seat_number}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border bg-card lg:sticky lg:top-6 lg:self-start">
            <CardHeader>
              <CardTitle className="font-serif text-lg text-card-foreground">Order summary</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <p className="text-sm text-muted-foreground">
                {selectedSeatIds.length} seat{selectedSeatIds.length === 1 ? "" : "s"} selected
              </p>
              <p className="font-serif text-2xl font-semibold text-foreground">${total.toFixed(2)}</p>
              <Button onClick={handleCheckout} disabled={submitting || selectedSeatIds.length === 0}>
                {submitting ? "Booking…" : "Complete booking"}
              </Button>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="max-w-md border-border bg-card">
          <CardHeader>
            <CardTitle className="font-serif text-lg text-card-foreground">General admission</CardTitle>
            <CardDescription>Choose how many tickets you&apos;d like.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                type="number"
                min={1}
                max={10}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
              />
            </div>
            <Button onClick={handleCheckout} disabled={submitting}>
              {submitting ? "Booking…" : `Book ${quantity} ticket${quantity === 1 ? "" : "s"}`}
            </Button>
          </CardContent>
        </Card>
      )}
    </DashboardShell>
  )
}

function groupBySection(seats: SeatDto[]) {
  return seats.reduce<Record<string, SeatDto[]>>((acc, seat) => {
    const key = seat.section || "General"
    acc[key] = acc[key] || []
    acc[key].push(seat)
    return acc
  }, {})
}
