"use client"

import { useCallback, useRef, useState } from "react"
import { Scanner } from "@yudiel/react-qr-scanner"
import { DashboardShell } from "@/components/dashboard-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { CheckCircle2, XCircle, ShieldAlert, ScanLine, Camera, CameraOff } from "lucide-react"
import { scanTicket, type ScanResult } from "@/lib/events"
import { ApiError } from "@/lib/auth"
import { cn } from "@/lib/utils"

export default function GateScanPage() {
  const [cameraOn, setCameraOn] = useState(true)
  const [manualCode, setManualCode] = useState("")
  const [result, setResult] = useState<ScanResult | null>(null)
  const [checking, setChecking] = useState(false)
  const lastScanned = useRef<string | null>(null)
  const cooldownRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleCode = useCallback(async (code: string) => {
    const trimmed = code.trim()
    if (!trimmed || trimmed === lastScanned.current || checking) return
    lastScanned.current = trimmed
    setChecking(true)
    try {
      const res = await scanTicket(trimmed)
      setResult(res)
    } catch (err) {
      setResult({ status: "invalid", message: err instanceof ApiError ? err.message : "Could not check this ticket." })
    } finally {
      setChecking(false)
      if (cooldownRef.current) clearTimeout(cooldownRef.current)
      cooldownRef.current = setTimeout(() => {
        lastScanned.current = null
      }, 2500)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!manualCode.trim()) return
    lastScanned.current = null
    await handleCode(manualCode)
    setManualCode("")
  }

  return (
    <DashboardShell
      requiredRole="organizer"
      title="Gate scanning"
      description="Scan a ticket's QR code to grant entry. Already-scanned and invalid codes are rejected automatically."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden border-border bg-card">
          <CardContent className="p-0">
            {cameraOn ? (
              <div className="relative aspect-square w-full bg-black">
                <Scanner
                  onScan={(codes) => {
                    const value = codes[0]?.rawValue
                    if (value) handleCode(value)
                  }}
                  onError={() => setCameraOn(false)}
                  formats={["qr_code"]}
                  constraints={{ facingMode: "environment" }}
                  styles={{ container: { width: "100%", height: "100%" }, video: { objectFit: "cover" } }}
                />
              </div>
            ) : (
              <div className="flex aspect-square w-full flex-col items-center justify-center gap-3 bg-muted p-8 text-center">
                <CameraOff className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">Camera unavailable. Use manual entry, or try again.</p>
                <Button variant="outline" size="sm" onClick={() => setCameraOn(true)} className="gap-1.5">
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  Retry camera
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="border-border bg-card">
            <CardContent className="flex flex-col gap-4 pt-6">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                Or enter a ticket code manually
              </div>
              <form onSubmit={handleManualSubmit} className="flex gap-2">
                <Input
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Paste ticket QR code"
                  className="font-mono text-xs"
                />
                <Button type="submit" disabled={checking}>
                  Check
                </Button>
              </form>
            </CardContent>
          </Card>

          {result && (
            <Card
              className={cn(
                "border-2 bg-card",
                result.status === "success" && "border-primary",
                result.status === "already_scanned" && "border-destructive",
                result.status === "invalid" && "border-destructive",
              )}
            >
              <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
                {result.status === "success" && <CheckCircle2 className="h-12 w-12 text-primary" aria-hidden="true" />}
                {result.status === "already_scanned" && <ShieldAlert className="h-12 w-12 text-destructive" aria-hidden="true" />}
                {result.status === "invalid" && <XCircle className="h-12 w-12 text-destructive" aria-hidden="true" />}
                <p className="font-serif text-xl font-semibold text-card-foreground">
                  {result.status === "success" && "Entry granted"}
                  {result.status === "already_scanned" && "Already scanned"}
                  {result.status === "invalid" && "Invalid ticket"}
                </p>
                <p className="text-sm text-muted-foreground">{result.message}</p>
                {result.ticket && (
                  <p className="text-xs text-muted-foreground">
                    {result.ticket.event_title} · Ticket #{result.ticket.id}
                    {result.ticket.seat ? ` · Seat ${result.ticket.seat.row_name}${result.ticket.seat.seat_number}` : ""}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </DashboardShell>
  )
}
