import { DashboardShell } from "@/components/dashboard-shell"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Ticket, Search } from "lucide-react"

export default function ClientDashboard() {
  return (
    <DashboardShell
      requiredRole="client"
      title="Your tickets"
      description="Browse upcoming events and keep track of the tickets you've booked."
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <Search className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-serif text-lg text-card-foreground">Browse events</CardTitle>
            <CardDescription>Seat maps and party listings are coming in the next phase.</CardDescription>
          </CardHeader>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <Ticket className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-serif text-lg text-card-foreground">My tickets</CardTitle>
            <CardDescription>You haven&apos;t booked any tickets yet.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Once you book a seat or a party ticket, it will show up here with its QR code.
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  )
}
