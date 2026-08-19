"use client"

import useSWR from "swr"
import { QRCodeSVG } from "qrcode.react"
import { DashboardShell } from "@/components/dashboard-shell"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Ticket } from "lucide-react"
import { myTickets } from "@/lib/events"

export default function MyTicketsPage() {
  const { data, isLoading } = useSWR("my-tickets", myTickets)

  return (
    <DashboardShell requiredRole="client" title="My tickets" description="Show the QR code at the gate for entry.">
      {!isLoading && data?.tickets.length === 0 && (
        <Card className="border-dashed border-border bg-card">
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Ticket className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">You haven&apos;t booked any tickets yet.</p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        {data?.tickets.map((ticket) => (
          <Card key={ticket.id} className="overflow-hidden border-border bg-card">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-serif text-lg text-card-foreground">{ticket.event_title}</CardTitle>
                <Badge variant={ticket.is_scanned ? "secondary" : "default"}>
                  {ticket.is_scanned ? "Used" : "Valid"}
                </Badge>
              </div>
              <CardDescription>
                {ticket.seat
                  ? `Seat ${ticket.seat.row_name}${ticket.seat.seat_number}${ticket.seat.section ? ` · ${ticket.seat.section}` : ""}`
                  : `General admission${ticket.ticket_type ? ` · ${ticket.ticket_type}` : ""}`}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-3 border-t border-border pt-6">
              <div className="rounded-lg bg-white p-3">
                <QRCodeSVG value={ticket.qr_code} size={160} />
              </div>
              <p className="text-center text-xs text-muted-foreground">
                Ticket #{ticket.id} · Purchased {ticket.purchased_at ? new Date(ticket.purchased_at).toLocaleDateString() : ""}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </DashboardShell>
  )
}
