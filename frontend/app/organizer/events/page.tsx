"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { DashboardShell } from "@/components/dashboard-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CalendarPlus, LayoutGrid, ArrowRight } from "lucide-react"
import { createEvent, listEvents, type EventType } from "@/lib/events"
import { ApiError } from "@/lib/auth"

export default function OrganizerEventsPage() {
  const { data, isLoading, mutate } = useSWR("organizer-events", () => listEvents({ mine: true }))
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [date, setDate] = useState("")
  const [type, setType] = useState<EventType>("seated")
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await createEvent({
        title,
        description: description || undefined,
        date: date ? new Date(date).toISOString() : undefined,
        type,
      })
      setTitle("")
      setDescription("")
      setDate("")
      setType("seated")
      setOpen(false)
      await mutate()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the event.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DashboardShell
      requiredRole="organizer"
      title="Your events"
      description="Create events, then build out seat maps or general-admission listings."
    >
      <div className="mb-6 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {isLoading ? "Loading events…" : `${data?.events.length ?? 0} event${data?.events.length === 1 ? "" : "s"}`}
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button className="gap-1.5" />}>
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            New event
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create an event</DialogTitle>
              <DialogDescription>You can add a seat map or publish it once it&apos;s ready.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="grid gap-4">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <div className="grid gap-2">
                <Label htmlFor="title">Title</Label>
                <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="date">Date &amp; time</Label>
                  <Input id="date" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="type">Event type</Label>
                  <Select value={type} onValueChange={(v) => setType(v as EventType)}>
                    <SelectTrigger id="type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="seated">Seated</SelectItem>
                      <SelectItem value="party">General admission</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Creating…" : "Create event"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {!isLoading && data?.events.length === 0 && (
        <Card className="border-dashed border-border bg-card">
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <LayoutGrid className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">You haven&apos;t created any events yet.</p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {data?.events.map((event) => (
          <Link key={event.id} href={`/organizer/events/${event.id}`}>
            <Card className="h-full border-border bg-card transition-colors hover:border-primary/50">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="font-serif text-lg text-card-foreground">{event.title}</CardTitle>
                  <Badge variant={event.status === "published" ? "default" : "secondary"} className="shrink-0 text-xs capitalize">
                    {event.status}
                  </Badge>
                </div>
                <CardDescription>
                  {event.date ? new Date(event.date).toLocaleString() : "No date set"} · {event.type === "seated" ? "Seated" : "General admission"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <span className="inline-flex items-center gap-1 text-sm text-primary">
                  Manage event <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </DashboardShell>
  )
}
