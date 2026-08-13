import { DashboardShell } from "@/components/dashboard-shell"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Users, BarChart3, ShieldCheck } from "lucide-react"

export default function AdministratorDashboard() {
  return (
    <DashboardShell
      requiredRole="super_admin"
      title="Platform administration"
      description="Oversee organizers, clients, and platform-wide activity."
    >
      <div className="grid gap-6 sm:grid-cols-3">
        <Card className="border-border bg-card">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <Users className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-serif text-lg text-card-foreground">Users &amp; organizers</CardTitle>
            <CardDescription>Manage accounts and role assignments.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Available in the next build phase.</p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <BarChart3 className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-serif text-lg text-card-foreground">Platform analytics</CardTitle>
            <CardDescription>Ticket sales and scan activity across all events.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Available in the next build phase.</p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-serif text-lg text-card-foreground">Fraud &amp; scan logs</CardTitle>
            <CardDescription>Review flagged and duplicate scan attempts.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Available in the next build phase.</p>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  )
}
