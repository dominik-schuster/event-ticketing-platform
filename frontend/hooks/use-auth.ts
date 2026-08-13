import useSWR from "swr"
import { fetchMe, type AuthUser } from "@/lib/auth"

export function useAuth() {
  const { data, isLoading, mutate } = useSWR<{ user: AuthUser | null }>("auth-me", fetchMe)

  return {
    user: data?.user ?? null,
    isLoading,
    refresh: mutate,
  }
}
