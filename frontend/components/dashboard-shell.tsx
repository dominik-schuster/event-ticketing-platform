"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Ticket, LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/hooks/use-auth"
import { logout, roleHome, type Role } from "@/lib/auth"

const ROLE_LABEL: Record<Role, string> = {
  super_admin: "Super Admin",
  organizer: "Organizer",
  client: "Client",
}

export function DashboardShell({
  requiredRole,
  title,
  description,
  children,
}: {
  requiredRole: Role
  title: string
  description: string
  children: React.ReactNode
}) {
  const router = useRouter()
  const { user, isLoading, refresh } = useAuth()

  useEffect(() => {
    if (isLoading) return
    if (!user) {
      router.replace("/login")
      return
    }
    if (user.role !== requiredRole) {
      router.replace(roleHome(user.role))
    }
  }, [isLoading, user, requiredRole, router])

  if (isLoading || !user || user.role !== requiredRole) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </main>
    )
  }

  async function handleLogout() {
    await logout()
    await refresh()
    router.push("/")
  }

  return (
    <main className="min-h-screen">
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
        <Link href="/" className="flex items-center gap-2">
          <Ticket className="h-5 w-5 text-primary" aria-hidden="true" />
          <span className="font-serif text-lg font-semibold tracking-tight text-foreground">Marquee</span>
        </Link>
        <div className="flex items-center gap-3">
          <Badge variant="secondary" className="border border-border text-xs font-medium text-foreground">
            {ROLE_LABEL[user.role]}
          </Badge>
          <span className="hidden text-sm text-muted-foreground sm:inline">{user.name}</span>
          <Button variant="ghost" size="sm" onClick={handleLogout} className="gap-1.5">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </Button>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="font-serif text-3xl font-semibold text-foreground">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
        <div className="mt-10">{children}</div>
      </div>
    </main>
  )
}
