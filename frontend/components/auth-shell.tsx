import Link from "next/link"
import { Ticket } from "lucide-react"

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string
  description: string
  children: React.ReactNode
  footer: React.ReactNode
}) {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2">
          <Ticket className="h-5 w-5 text-primary" aria-hidden="true" />
          <span className="font-serif text-lg font-semibold tracking-tight text-foreground">Marquee</span>
        </Link>
        <div className="rounded-xl border border-border bg-card p-8">
          <h1 className="font-serif text-2xl font-semibold text-card-foreground">{title}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>
      </div>
    </main>
  )
}
