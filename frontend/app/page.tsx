import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Ticket, LayoutGrid, ShieldCheck } from "lucide-react"

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <Ticket className="h-5 w-5 text-primary" aria-hidden="true" />
          <span className="font-serif text-lg font-semibold tracking-tight text-foreground">Marquee</span>
        </div>
        <nav className="flex items-center gap-3">
          <Link href="/login">
            <Button variant="ghost" className="text-foreground hover:text-foreground">
              Sign in
            </Button>
          </Link>
          <Link href="/register">
            <Button className="bg-primary text-primary-foreground hover:bg-primary/90">Get tickets</Button>
          </Link>
        </nav>
      </header>

      <section className="mx-auto flex max-w-6xl flex-col items-center px-6 pt-20 pb-24 text-center sm:pt-28">
        <span className="mb-6 rounded-full border border-border px-4 py-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Box office, reimagined
        </span>
        <h1 className="max-w-3xl text-balance font-serif text-5xl leading-[1.05] font-semibold text-foreground sm:text-6xl">
          Every seat, secured. Every ticket, verified.
        </h1>
        <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
          Marquee gives organizers real seat maps and fraud-proof tickets, and gives you a booking flow that never
          double-sells a seat.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link href="/register">
            <Button size="lg" className="bg-primary text-primary-foreground hover:bg-primary/90">
              Create an account
            </Button>
          </Link>
          <Link href="/login">
            <Button size="lg" variant="outline" className="border-border text-foreground hover:bg-secondary">
              Sign in
            </Button>
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl border-t border-border px-6 py-16">
        <div className="grid gap-10 sm:grid-cols-3">
          <Feature
            icon={<LayoutGrid className="h-5 w-5 text-primary" aria-hidden="true" />}
            title="Real seat maps"
            description="Interactive venue layouts for seated shows, or simple capacity tickets for parties."
          />
          <Feature
            icon={<Ticket className="h-5 w-5 text-primary" aria-hidden="true" />}
            title="Verified tickets"
            description="Every ticket carries a unique code that can only ever be scanned in once."
          />
          <Feature
            icon={<ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />}
            title="Role-based access"
            description="Clients book, organizers manage their events, and admins oversee the whole platform."
          />
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 py-10 text-sm text-muted-foreground">
        {"\u00A9"} {new Date().getFullYear()} Marquee. All rights reserved.
      </footer>
    </main>
  )
}

function Feature({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary">{icon}</div>
      <h3 className="font-serif text-lg font-semibold text-foreground">{title}</h3>
      <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
    </div>
  )
}
