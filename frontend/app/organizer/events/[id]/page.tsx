"use client"

import { useState } from "react"
import { useParams } from "next/navigation"
import useSWR from "swr"
import { DashboardShell } from "@/components/dashboard-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Rows3, Send } from "lucide-react"
import { getEvent, createSeatsBulk, updateEvent, eventScanLogs, type SeatDto } from "@/lib/events"
import { ApiError } from "@/lib/auth"

export default function OrganizerEventDetailPage() {
  const params = useParams<{ id: string }>()
  const eventId = Number(params.id)

  const { data, isLoading, mutate } = useSWR(["organizer-event", eventId], () => getEvent(eventId))
  const { data: logsData } = useSWR(
    data?.event.status ? ["scan-logs", eventId] : null,
    () => eventScanLogs(eventId),
    { refreshInterval: 5000 },
  )

  const [rows, setRows] = useState("A,B,C")
  const [seatsPerRow, setSeatsPerRow] = useState("10")
  const [tier, setTier] = useState("Standard")
  const [price, setPrice] = useState("25")
  const [seatError, setSeatError] = useState<string | null>(null)
  const [buildingSeats, setBuildingSeats] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState<string | null>(null)

  const event = data?.event
  const seats: SeatDto[] = event?.seats ?? []
  const seatsBySection = groupBySection(seats)

  async function handleBuildSeats(e: React.FormEvent) {
    e.preventDefault()
    setSeatError(null)
    const rowNames = rows.split(",").map((r) => r.trim()).filter(Boolean)
    const perRow = Number(seatsPerRow)
    if (rowNames.length === 0 || !perRow || perRow < 1) {
      setSeatError("Enter at least one row and a positive number of seats per row.")
      return
    }
    setBuildingSeats(true)
    try {
      const seatsToCreate = rowNames.flatMap((row) =>
        Array.from({ length: perRow }, (_, i) => ({
          row_name: row,
          seat_number: String(i + 1),
          tier,
          price: Number(price) || 0,
        })),
      )
      await createSeatsBulk(eventId, seatsToCreate)
      await mutate()
    } catch (err) {
      setSeatError(err instanceof ApiError ? err.message : "Could not create seats.")
    } finally {
      setBuildingSeats(false)
    }
  }

  async function handlePublishToggle() {
    if (!event) return
    setPublishError(null)
    setPublishing(true)
    try {
      await updateEvent(eventId, { status: event.status === "published" ? "closed" : "published" })
      await mutate()
    } catch (err) {
      setPublishError(err instanceof ApiError ? err.message : "Could not update the event.")
    } finally {
      setPublishing(false)
    }
  }

  return (
    <DashboardShell
      requiredRole="organizer"
      title={isLoading ? "Loading…" : event?.title ?? "Event"}
      description={event?.description || "Manage seating, publishing, and gate check-in for this event."}
    >
      {event && (
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <Badge variant={event.status === "published" ? "default" : "secondary"} className="capitalize">
            {event.status}
          </Badge>
          <span className="text-sm text-muted-foreground capitalize">{event.type === "seated" ? "Seated event" : "General admission"}</span>
          <Button size="sm" variant={event.status === "published" ? "outline" : "default"} onClick={handlePublishToggle} disabled={publishing} className="ml-auto gap-1.5">
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {event.status === "published" ? "Unpublish" : "Publish event"}
          </Button>
        </div>
      )}
      {publishError && (
        <Alert variant="destructive" className="mb-6">
          <AlertDescription>{publishError}</AlertDescription>
        </Alert>
      )}

      {event?.type === "seated" && (
        <Card className="mb-8 border-border bg-card">
          <CardHeader>
            <div className="mb-1 flex h-9 w-9 items-center justify-center rounded-full bg-secondary">
              <Rows3 className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-serif text-lg text-card-foreground">Add rows of seats</CardTitle>
            <CardDescription>Quickly generate a block of seats by row. Add as many blocks as you need.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleBuildSeats} className="grid gap-4 sm:grid-cols-4">
              {seatError && (
                <Alert variant="destructive" className="sm:col-span-4">
                  <AlertDescription>{seatError}</AlertDescription>
                </Alert>
              )}
              <div className="grid gap-2">
                <Label htmlFor="rows">Row names</Label>
                <Input id="rows" value={rows} onChange={(e) => setRows(e.target.value)} placeholder="A,B,C" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="perRow">Seats per row</Label>
                <Input id="perRow" type="number" min={1} value={seatsPerRow} onChange={(e) => setSeatsPerRow(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="tier">Tier</Label>
                <Input id="tier" value={tier} onChange={(e) => setTier(e.target.value)} placeholder="Standard" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="price">Price (USD)</Label>
                <Input id="price" type="number" min={0} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
              </div>
              <Button type="submit" disabled={buildingSeats} className="sm:col-span-4 sm:w-fit">
                {buildingSeats ? "Adding seats…" : "Add seats"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {event?.type === "seated" && seats.length > 0 && (
        <Card className="mb-8 border-border bg-card">
          <CardHeader>
            <CardTitle className="font-serif text-lg text-card-foreground">Seat map ({seats.length} seats)</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {Object.entries(seatsBySection).map(([section, sectionSeats]) => (
              <div key={section} className="flex flex-wrap gap-1.5">
                {sectionSeats.map((seat) => (
                  <span
                    key={seat.id}
                    title={`${seat.row_name}${seat.seat_number} · ${seat.tier} · $${seat.price} · ${seat.status}`}
                    className={
                      "flex h-8 w-8 items-center justify-center rounded-md text-[10px] font-medium " +
                      (seat.status === "booked"
                        ? "bg-primary text-primary-foreground"
                        : seat.status === "locked"
                          ? "bg-accent text-accent-foreground"
                          : "bg-secondary text-secondary-foreground")
                    }
                  >
                    {seat.row_name}
                    {seat.seat_number}
                  </span>
                ))}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {logsData && logsData.logs.length > 0 && (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="font-serif text-lg text-card-foreground">Recent gate scans</CardTitle>
            <CardDescription>Live check-in activity for this event.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ticket</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logsData.logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>#{log.ticket_id}</TableCell>
                    <TableCell>
                      <Badge variant={log.status === "success" ? "default" : "destructive"} className="capitalize">
                        {log.status.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {log.scanned_at ? new Date(log.scanned_at).toLocaleTimeString() : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
