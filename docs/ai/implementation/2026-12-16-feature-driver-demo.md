---
phase: implementation
title: Implementation Guide
description: What shipped for the Apex driver app web demo, and how to run it
---

# Implementation Guide

## Development Setup

```sh
npm install
cp .env.example .env        # set VITE_DEMO_CHARGER_ID; APEX_API_BASE_URL if not localhost:8080
npm run dev                 # http://localhost:5173 (camera works on localhost)
```

Backend: run `make db-up && make run` in `../apex` with `APEX_ENV=development`. Sign-in codes appear in the backend log.

## Code Structure

| File | Role |
|---|---|
| `vite.config.ts` | React plugin; `/v1` proxy to `APEX_API_BASE_URL` for `dev` and `preview` |
| `src/api.ts` | `api()` (authenticated, lazy serialised refresh), `publicApi()`, `saveTokens`, `signOut`, `ApiError`, types |
| `src/messages.ts` | error and failure-reason text, `isDone`, kWh, duration and time formatters |
| `src/usePoll.ts` | poll loop that pauses while the tab is hidden |
| `src/App.tsx` | `Screen` union, `resume()` boot (active session → Live, else Find), phone frame, tab bar |
| `src/screens/Auth.tsx` | PhoneEntry (E.164 check), CodeEntry (Resend countdown) |
| `src/screens/Charge.tsx` | FindCharger + Scanner (BarcodeDetector), Charger, Starting, Live, Stopping, Complete |
| `src/screens/Me.tsx` | History (cursor, Load more, empty state), Account (sign out) |
| `src/styles.css` | portal tokens, phone frame at ≥ 600 px |

## Implementation Notes

- **Auth:**
  - The access token lives only in memory. On load, the first `api()` call refreshes from the `localStorage` refresh token.
  - `unauthenticated` or `invalid_refresh_token` clears the tokens and goes to Phone entry.
  - A missing refresh token is treated as `unauthenticated`.
- **Single refresh:** one shared `refreshing` promise, so React StrictMode's double effects never reuse a refresh token.
- **Starting:** succeeds only when `session_id` is set. `rejected`, `failed` or `timed_out` goes back to Charger with a message, and the Start button becomes "Try again".
- **Stopping:** each tick fetches the request and the session together. It finishes on `stopped_at`. A failed stop goes back to Live with the error.
- **Live:** `session: null` goes to Complete for the last seen session, or to Find if no session was seen. The elapsed time re-renders every second without API calls.
- **Start errors:** `driver_has_active_session` goes to Live. `session_not_active` on stop goes to Complete.

## Deviations from Design

| Deviation | Why |
|---|---|
| Boot calls only `GET /sessions/active`, not `/me` | Its result isn't shown at boot. The active-session call already proves the sign-in. Account calls `/me`. |
| Charger screen polls every 10 s | Connector status changes when the car is plugged in (Available → Preparing). Needed for the demo. |
| `charger_not_found` is shown on Find, after the Charger screen's lookup | Keeps lookup in one place |
| History rows open Session complete | Free reuse of an existing screen |
| `vite.config.ts` uses `loadEnv(mode, '.')` | Avoids adding `@types/node` |

## Error Handling

Every API error goes through `errorText()`: a known code gets plain words, an unknown code gets the server's `message`, and a network error gets "Is the backend running?". Pollers swallow errors and retry on the next tick.

## Security Notes

As the requirements allow for a demo, the refresh token is kept in `localStorage`. `.env` is gitignored.

## Implementation Check (Phase 7, 2026-12-16)

- **Alignment:** every row of the requirements table is implemented, including the error codes, the `session_id` gate, finishing a stop on `stopped_at`, the refresh timed from `expires_in`, the `resend_after` countdown, polling that pauses when the tab is hidden, kWh to 2 decimals, local times, the phone frame and the demo charger. The only deviations are the five listed above, all low severity.
- **Size:** 632 lines of TS/TSX and 63 lines of CSS. Runtime dependencies are react and react-dom only.
- **Known nits (accepted, not fixed):**
  - On the Charger screen, a network error during the background refresh leaves the error banner up and labels the button "Try again" until the user acts.
  - A connector picked automatically stays picked even if its status later changes. Start then returns `connector_unavailable`, which is shown.
- **Simplify pass (analysis only):** nothing to remove. No dead code, no unused exports, and no wrappers with a single caller other than `publicApi`, which names the unauthenticated path. The spinner markup repeats 4 times; I kept that inline for readability rather than adding a component.
