---
phase: design
title: System Design & Architecture
description: Minimal Vite + React + TS single-page demo talking to the Apex app API through the Vite proxy
---

# System Design & Architecture

Guiding rule: **the least code that runs the demo script reliably.** This is a disposable demo.

## Architecture Overview

```mermaid
flowchart LR
  B[Browser: React SPA] -- "/v1/* (same origin)" --> V[Vite dev server proxy]
  V -- "APEX_API_BASE_URL (default http://localhost:8080)" --> A[Apex backend]
  A <-- OCPP 1.6 --> C[Charger or EV-Charger-Simulator]
  B -. refresh token .-> LS[(localStorage)]
```

- One Vite + React + TS app at the repo root. It is run with `npm run dev`, and with `vite preview` when the dev server isn't wanted. Both use the same proxy config (`server.proxy` and `preview.proxy`).
- The proxy is required because the backend sends no CORS headers. It also keeps the browser same-origin, so no backend change is needed.
- Runtime dependencies: `react` and `react-dom` only. Dev dependencies: `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react` and `@types/react-dom`.

Screen flow (state machine in `App.tsx`):

```mermaid
stateDiagram-v2
  [*] --> boot
  boot --> phone: no refresh token / refresh fails
  boot --> live: active session
  boot --> find: signed in, no session
  phone --> code: OTP sent
  code --> find: verified
  find --> charger: lookup ok
  charger --> starting: POST start 202
  charger --> live: driver_has_active_session
  starting --> live: session_id set
  starting --> charger: rejected / failed / timed_out (retry)
  live --> stopping: POST stop 202
  live --> complete: active session is null
  stopping --> complete: session.stopped_at set
  stopping --> live: rejected / failed / timed_out
  complete --> history
```

The tab bar (Charge · History · Account) is shown on every signed-in screen.

## Data Models

TypeScript types are hand-written in `api.ts`, and cover only the fields the UI reads (no codegen):

- `AppUser { id, phone, created_at }`
- `AppCharger { identity, online, site: { name, address }, connectors: { connector_id, status }[] }`
- `ChargingRequest { id, kind, status: 'pending'|'accepted'|'rejected'|'failed'|'timed_out', failure_reason, session_id }`
- `Session { id, charger_identity, connector_id, started_at, stopped_at, energy_wh, energy_wh_live?, last_meter_at? }`, a single type for both active and finished sessions.
- `Screen`, a discriminated union holding the route and its parameters, for example `{ name: 'starting', requestId }` or `{ name: 'complete', sessionId }`.

Client state:
- `accessToken` and `accessExpiresAt` live in module memory.
- `refresh_token` lives in `localStorage` under `apex-demo.refresh`.

## API Design

`api.ts` exposes one function, `api<T>(method, path, body?)`, plus `signIn(tokens)` and `signOut()`.

- **Base path:** relative `/v1`, so the proxy decides the host. Nothing is hard-coded.
- **Auth:** before each authenticated call, if the access token is missing or less than 60 s from `accessExpiresAt`, the client calls `POST /v1/auth/refresh` first.
  - Refreshes are serialised through a single shared in-flight promise, as the spec requires.
  - The same mechanism restores the session on page load, because the access token is not persisted.
- **Errors:** a non-2xx response throws `ApiError { status, code, message, details, retryAfter }`, parsed from the `{ error: {...} }` body and the `Retry-After` header.
  - `unauthenticated` or `invalid_refresh_token` clears the tokens and calls an `onSignedOut` hook. `App` sets that hook to go to Phone entry.
- **Messages:** `messages.ts` maps error codes and `failure_reason` values to the plain words listed in the requirements. Unknown codes fall back to the server's `message`.

Endpoints used: exactly those in the requirements table. Nothing else.

## Component Breakdown

| File | Contents |
|---|---|
| `index.html`, `src/main.tsx` | Mount |
| `src/App.tsx` | `Screen` state, `go()`, boot logic (`/me` then `/sessions/active`), phone frame, tab bar |
| `src/api.ts` | fetch wrapper, tokens, refresh, `ApiError`, types |
| `src/messages.ts` | error code and failure reason → text; `kWh()`, `duration()`, `time()` formatters |
| `src/usePoll.ts` | `usePoll(fn, ms)`: runs `fn` now, then `ms` after each completion; skips while `document.hidden` and runs again on `visibilitychange`; stops on unmount |
| `src/screens/Auth.tsx` | `PhoneEntry`, `CodeEntry` (with Resend countdown from `resend_after`) |
| `src/screens/Charge.tsx` | `FindCharger` (input, Demo charger button, QR scan), `Charger`, `Starting`, `Live`, `Stopping`, `Complete` |
| `src/screens/Me.tsx` | `History` (cursor + Load more, empty state), `Account` |
| `src/styles.css` | design tokens as CSS variables and the phone frame |
| `vite.config.ts` | React plugin, `/v1` proxy to `APEX_API_BASE_URL` (via `loadEnv`) |
| `.env.example` | `APEX_API_BASE_URL=http://localhost:8080`, `VITE_DEMO_CHARGER_ID=` |

**QR scanning:**
- Uses `navigator.mediaDevices.getUserMedia` together with the native `BarcodeDetector({ formats: ['qr_code'] })`, scanning one frame every 300 ms. The decoded text is the charger ID.
- The Scan button is hidden when `BarcodeDetector` is missing (Safari and Firefox), leaving typed input.

**Polling:**
- Starting: every 2 s. Live: every 10 s.
- Stopping: every 2 s. Each tick fetches both the stop request and `GET /sessions/{id}` with `Promise.all`.
- The Live screen's elapsed-time clock re-renders each second with a plain `setInterval`. It makes no API calls.

## Design Decisions

| Decision | Chosen | Alternatives rejected |
|---|---|---|
| Routing | `useState<Screen>` in App | react-router: a dependency and URLs aren't needed for a demo |
| Data fetching | `useEffect` + `usePoll` | TanStack Query: more concepts than 3 polled endpoints need |
| API client | hand-written types | openapi-typescript codegen: extra tooling for about 6 small types |
| CORS | Vite proxy | backend CORS change: touches another repo |
| Token refresh | lazy, before a request, serialised | `setTimeout` timer: harder to get right with tab sleep |
| QR | native `BarcodeDetector` | jsQR / zxing: a dependency, and typing is the required fallback anyway |
| Styling | one CSS file with portal tokens | Tailwind / component library |
| Live session ends elsewhere | Live sees `session: null` → `complete` with the last known session id | — |
| `driver_has_active_session` on start | go to Live (it loads the active session itself) | reading `details.session_id`: not needed |

## Non-Functional Requirements

- **Layout:** app column of 390 × 844. When `@media (min-width: 600px)`, it is centred in a rounded phone frame with a shadow; otherwise it is full screen.
- **Units:** kWh is `(wh / 1000).toFixed(2)`. Times use `toLocaleTimeString` / `toLocaleString`, so they show in local time.
- **Security:** tokens are handled as the requirements allow for a demo. No secrets are stored in the repo. `.env` is gitignored.
- **Performance:** at most one request in flight per poller, and polling stops while the tab is hidden.
- **Accessibility:** basics only. Semantic buttons and labelled inputs.
