import { DashboardShell } from "@/components/dashboard-shell"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { CalendarPlus, LayoutGrid, ScanLine } from "lucide-react"

export default function OrganizerDashboard() {
  return (
    <DashboardShell
      requiredRole="organizer"
      title="Organizer dashboard"
      description="Create events, manage seat maps, and track sales for your shows."
    >
      <div className="grid gap-6 sm:grid-cols-3">
        <Card className="border-border bg-card">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <CalendarPlus className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-serif text-lg text-card-foreground">Create an event</CardTitle>
            <CardDescription>Seated shows or general party listings.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Available in the next build phase.</p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <LayoutGrid className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-serif text-lg text-card-foreground">Seat map builder</CardTitle>
            <CardDescription>Design your venue layout, section by section.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Available in the next build phase.</p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <ScanLine className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-serif text-lg text-card-foreground">Gate scanning</CardTitle>
            <CardDescription>Validate tickets at the door from any phone.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Available in the next build phase.</p>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  )
}
