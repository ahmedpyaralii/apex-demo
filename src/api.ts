// Minimal client for the Apex app API. Requests go to same-origin /v1 (Vite proxies them).

export type AppUser = { id: string; phone: string; created_at: string }
export type AppCharger = {
  identity: string
  online: boolean
  site: { name: string; address: string }
  connectors: { connector_id: number; status: string }[]
}
export type ChargingRequest = {
  id: string
  status: 'pending' | 'accepted' | 'rejected' | 'failed' | 'timed_out'
  failure_reason: string | null
  session_id: string | null
}
export type Session = {
  id: string
  charger_identity: string
  connector_id: number
  started_at: string
  stopped_at: string | null
  energy_wh: number | null
  energy_wh_live?: number | null
  last_meter_at?: string | null
}
export type Tokens = { access_token: string; expires_in: number; refresh_token: string }

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public retryAfter?: number) {
    super(message)
  }
}

const REFRESH_KEY = 'apex-demo.refresh'
let access: string | null = null
let expiresAt = 0
let refreshing: Promise<void> | null = null
let signedOut = () => {}

export const setSignedOutHandler = (fn: () => void) => { signedOut = fn }

export function saveTokens(t: Tokens) {
  access = t.access_token
  expiresAt = Date.now() + t.expires_in * 1000
  localStorage.setItem(REFRESH_KEY, t.refresh_token)
}

function clearTokens() {
  access = null
  expiresAt = 0
  localStorage.removeItem(REFRESH_KEY)
}

async function request<T>(method: string, path: string, body?: unknown, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch('/v1' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const e = data?.error
    throw new ApiError(res.status, e?.code ?? `http_${res.status}`, e?.message ?? res.statusText,
      Number(res.headers.get('Retry-After')) || undefined)
  }
  return data as T
}

// Refresh tokens are single-use: share one in-flight refresh so it is never sent twice.
function refresh() {
  refreshing ??= (async () => {
    const token = localStorage.getItem(REFRESH_KEY)
    if (!token) throw new ApiError(401, 'unauthenticated', 'Not signed in')
    saveTokens(await request<Tokens>('POST', '/auth/refresh', { refresh_token: token }))
  })().finally(() => { refreshing = null })
  return refreshing
}

/** Unauthenticated call (sign-in endpoints). */
export const publicApi = <T>(method: string, path: string, body?: unknown) => request<T>(method, path, body)

/** Authenticated call: refreshes the access token first when it is missing or about to expire. */
export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  try {
    if (!access || Date.now() > expiresAt - 60_000) await refresh()
    return await request<T>(method, path, body, access)
  } catch (e) {
    if (e instanceof ApiError && (e.code === 'unauthenticated' || e.code === 'invalid_refresh_token')) {
      clearTokens()
      signedOut()
    }
    throw e
  }
}

export async function signOut() {
  await api('POST', '/auth/signout').catch(() => {})
  clearTokens()
  signedOut()
}
