export type Role = "super_admin" | "organizer" | "client"

export type AuthUser = {
  id: number
  email: string
  name: string
  role: Role
  created_at: string | null
}

export type AuthResponse = {
  user: AuthUser
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function parseOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new ApiError(data?.error || "Something went wrong. Please try again.", res.status)
  }
  return data as T
}

export async function registerClient(input: { name: string; email: string; password: string }) {
  const res = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(input),
  })
  return parseOrThrow<AuthResponse>(res)
}

export async function login(input: { email: string; password: string }) {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(input),
  })
  return parseOrThrow<AuthResponse>(res)
}

export async function fetchMe() {
  const res = await fetch("/api/auth/me", {
    credentials: "include",
    cache: "no-store",
  })
  if (res.status === 401) return { user: null }
  return parseOrThrow<{ user: AuthUser | null }>(res)
}

export async function logout() {
  await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "include",
  })
}

export function roleHome(role: Role) {
  switch (role) {
    case "super_admin":
      return "/administrator"
    case "organizer":
      return "/organizer"
    default:
      return "/client"
  }
}
