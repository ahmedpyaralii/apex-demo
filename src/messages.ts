import { ApiError, type ChargingRequest } from './api'

const TEXT: Record<string, string> = {
  invalid_request: 'Please check what you entered.',
  delivery_failed: "We couldn't send the code. Try again.",
  invalid_otp: 'That code is wrong or has expired.',
  account_deactivated: 'This account has been deactivated.',
  charger_not_found: 'Charger not found. Check the ID.',
  connector_not_found: "That connector doesn't exist.",
  charger_offline: 'The charger is offline.',
  connector_unavailable: "That connector isn't available right now.",
  connector_busy: 'Someone is already using that connector.',
  session_not_active: 'This session has already ended.',
  service_unavailable: "Couldn't reach the charger. Try again.",
  not_found: 'Not found.',
  // failure_reason and request statuses
  connection_lost: 'Lost connection to the charger.',
  charger_error: 'The charger reported an error.',
  bus_unavailable: "Couldn't reach the charger. Try again.",
  rejected: 'The charger declined the request.',
  timed_out: "The charger didn't respond in time.",
  failed: 'The request failed.',
}

export function errorText(e: unknown): string {
  if (!(e instanceof ApiError)) return "Can't reach the server. Is the backend running?"
  if (e.code === 'otp_rate_limited') return `Too many codes requested. Try again in ${e.retryAfter ?? 60} s.`
  return TEXT[e.code] ?? e.message
}

export const requestFailText = (r: ChargingRequest) => TEXT[r.failure_reason ?? ''] ?? TEXT[r.status]

export const isDone = (r: ChargingRequest) => r.status === 'rejected' || r.status === 'failed' || r.status === 'timed_out'

export const kWh = (wh: number | null | undefined) => `${((wh ?? 0) / 1000).toFixed(2)} kWh`

export function duration(from: string, to?: string | null) {
  const s = Math.max(0, Math.floor(((to ? Date.parse(to) : Date.now()) - Date.parse(from)) / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), pad = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`
}

export const dateTime = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
export const clock = (iso: string) => new Date(iso).toLocaleTimeString()
