---
phase: requirements
title: Requirements & Problem Understanding
description: Apex driver app web demo — sign in by phone, find a charger, charge live, stop, see history
---

# Requirements & Problem Understanding

Source: "Apex driver app web demo: requirements" (claude.ai artifact BvkYP47exnWeojc7JyNLxt, 2026-12-16).

## Problem Statement

- Sales and stakeholders cannot see the driver's side of Apex: the app API (`/v1/app/...`) exists but there is no driver app.
- Affected: sales team and stakeholders in demos.
- Today the journey can only be shown with curl or API tools.
- This is a **disposable demo**. The real driver app comes later. It is not shipped to the app stores.

## Goals & Objectives

**Goals**
- Run the full charge journey live in under 2 minutes against a real charger or the OCPP simulator.
- Use only the existing app endpoints (`/v1/app/...`, plus `/v1/auth/refresh` and `/v1/auth/signout`), so the demo also proves the API.
- Look like a phone app on a laptop: a phone frame on desktop, full screen on a phone.
- **Keep the code to a minimum.** It is throwaway.

**Non-goals**
- Payments, prices and receipts: the API returns no cost.
- A map or list of nearby chargers: the API only looks up a charger by ID.
- Native apps, push notifications, offline use, and accessibility beyond the basics.
- Automated tests. The user waived them for this disposable demo.

## User Stories & Use Cases

Screens and endpoints (all paths start with `/v1`):

| Screen | What it does | Endpoint | Errors to handle |
|---|---|---|---|
| Phone entry | Send a 6-digit SMS code to an E.164 number | `POST /app/auth/otp` | `otp_rate_limited` (wait `Retry-After`), `delivery_failed` |
| Code entry | Verify the code. The first success creates the account (`created: true`) and starts a 90-day session | `POST /app/auth/verify` | `invalid_otp` (code burnt after 5 tries), `account_deactivated` |
| App start | Restore the signed-in user and resume a live session if there is one | `GET /app/me`, `GET /app/charging/sessions/active` | `unauthenticated` → back to sign-in |
| Find a charger | Scan the QR code or type the charger ID, then look it up | `GET /app/chargers/{identity}` | `charger_not_found` |
| Charger | Show the site, online state and connectors. Only connectors that are `Available` or `Preparing` can be picked | same as above | Charger offline: show it and disable Start |
| Start | Start on the chosen connector; returns a request with status `pending` | `POST /app/charging/start` | `connector_not_found`, `charger_offline`, `connector_unavailable`, `connector_busy`, `driver_has_active_session` (link to the live session), `service_unavailable` (retry) |
| Starting | Poll the request every 2 s. Done only when `session_id` is set (`accepted` alone is not enough: an accepted start can still become `timed_out`). Fails on `rejected` / `failed` / `timed_out` | `GET /app/charging/requests/{id}` | Show `failure_reason` in plain words, and return to Charger with a retry |
| Charging live | Poll every 10 s. Show `energy_wh_live` as kWh, elapsed time from `started_at`, and "updated" from `last_meter_at` | `GET /app/charging/sessions/active` | `session: null` means it ended → Session complete |
| Stop / Stopping | Stop the live session, then poll every 2 s. Done when the session has `stopped_at`; fails if the request ends `rejected` / `failed` / `timed_out` | `POST /app/charging/stop`, `GET /app/charging/requests/{id}`, `GET /app/charging/sessions/{id}` | `session_not_active` (already ended → Session complete), `charger_offline`, `not_found`, `service_unavailable` |
| Session complete | Final kWh, duration, start and end | `GET /app/charging/sessions/{id}` | — |
| History | Past sessions, newest first, with Load more (cursor) | `GET /app/charging/sessions` | Empty state for new users |
| Account | Phone, member since, sign out | `GET /app/me`, `POST /auth/signout` | — |

- The access token is refreshed with `POST /v1/auth/refresh` before it expires. The lifetime comes from `expires_in`, about 900 s. Refreshes must be serialised: a reused refresh token revokes the session. `invalid_refresh_token` → back to sign-in.
- Any endpoint can return `invalid_request` (400). Show its `message`.
- `failure_reason` in plain words: `charger_offline` → "Charger went offline", `connection_lost` → "Lost connection to the charger", `charger_error` → "The charger reported an error", `bus_unavailable` → "Couldn't reach the charger, try again".
- Phone entry checks E.164 (`^\+[1-9][0-9]{7,14}$`) before sending. Code entry offers Resend after `resend_after` seconds. The limit is 5 codes per hour per number.
- History and Account can be reached at any time from a bottom tab bar.
- **Demo helpers:** a "Demo charger" shortcut on Find a charger fills in a configured charger ID. QR codes encode only the charger ID.

**Demo script (about 2 minutes):** sign in with phone and code → tap Demo charger (or scan) → pick connector 1 and tap Start → watch kWh climb for 30–60 s → Stop → Session complete → History.

## Success Criteria

- The demo script runs end to end against the local backend plus the simulator in under 2 minutes.
- Every error code in the table shows a plain-language message, and the app never gets stuck on a spinner.
- Reloading during a live session lands back on Charging live.
- 390 × 844 layout. On viewports wider than 600 px the app is centred in a phone frame.
- Energy is shown in kWh to 2 decimals, and times in local time.

## Constraints & Assumptions

- **Stack:** Vite + React + TypeScript (user decision). Minimal: no router, state or query libraries, no API codegen, no tests.
- **Backend:** Apex runs on `localhost:8080`. The base URL comes from configuration and is not hard-coded.
- **CORS:** the backend sends no CORS headers, so the browser reaches the API through the Vite same-origin proxy (`/v1` → configured base URL).
- **SMS:** there is no SMS provider. With `APEX_ENV=development`, codes are printed in the backend log, and the presenter reads them from there.
- **Camera:** QR scanning uses the browser's built-in `BarcodeDetector`, with no extra library. It needs HTTPS or localhost and works in Chromium. Typing the ID always works as a fallback.
- **Tokens:** the access token is kept in memory and the refresh token in `localStorage`, which is acceptable for a demo.
- **Polling:** 2 s for requests and 10 s for the live session, paused while the tab is hidden.
- **Styling:** colour tokens come from `apex-portal/design/apex_design_system.md` (crimson primary, teal telemetry).

## Questions & Open Items

- ~~Which phone numbers can receive SMS?~~ None. In dev the code is read from the backend log (assumption accepted).
- ~~Real charger or simulator?~~ The app works with either. The demo charger ID is configured. Development uses `../EV-Charger-Simulator` (assumption).
- ~~Mock prices?~~ No, money is left out (non-goal).
- Known API gaps (no price, no site name on sessions, no live kW, no charger search) are accepted. History shows `charger_identity` instead of the site name.
