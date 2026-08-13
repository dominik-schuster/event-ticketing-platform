"use client"

import Link from "next/link"
import useSWR from "swr"
import { DashboardShell } from "@/components/dashboard-shell"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { CalendarX2, ArrowRight } from "lucide-react"
import { listEvents } from "@/lib/events"

export default function BrowseEventsPage() {
  const { data, isLoading } = useSWR("client-events", () => listEvents())

  return (
    <DashboardShell
      requiredRole="client"
      title="Browse events"
      description="Find a show and book your seats or general-admission tickets."
    >
      {!isLoading && data?.events.length === 0 && (
        <Card className="border-dashed border-border bg-card">
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <CalendarX2 className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">No events are published yet. Check back soon.</p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {data?.events.map((event) => (
          <Link key={event.id} href={`/client/events/${event.id}`}>
            <Card className="h-full border-border bg-card transition-colors hover:border-primary/50">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="font-serif text-lg text-card-foreground">{event.title}</CardTitle>
                  <Badge variant="secondary" className="shrink-0 text-xs capitalize">
                    {event.type === "seated" ? "Seated" : "GA"}
                  </Badge>
                </div>
                <CardDescription>{event.date ? new Date(event.date).toLocaleString() : "Date to be announced"}</CardDescription>
              </CardHeader>
              <CardContent>
                <span className="inline-flex items-center gap-1 text-sm text-primary">
                  View event <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </DashboardShell>
  )
}
