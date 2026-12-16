---
phase: planning
title: Project Planning & Task Breakdown
description: Ordered tasks for the Apex driver app web demo
---

# Project Planning & Task Breakdown

## Milestones

- [x] M1: Scaffold + API client (tasks 1–2)
- [x] M2: Full charge journey screens (tasks 3–5)
- [x] M3: History/Account + build check (task 6)

## Task Breakdown

Validation for every task: `npm run build` passes (tsc + vite). There are no automated tests, by the user's decision. The manual checklist items (M#) refer to the testing doc in order.

- [x] **1. Scaffold.**
  - Create `package.json` (react, react-dom; dev: vite, @vitejs/plugin-react, typescript, @types/react, @types/react-dom), `tsconfig.json`, `vite.config.ts` (proxy `/v1` → `APEX_API_BASE_URL`, for both dev and preview), `index.html`, `src/main.tsx`, `.env.example`, and gitignore entries for `node_modules`, `dist` and `.env`.
  - Done when: `npm install` and `npm run build` succeed.
- [x] **2. `api.ts` + `messages.ts` + `usePoll.ts`.**
  - `api.ts`: fetch wrapper, in-memory access token, refresh token in localStorage, a serialised refresh that runs when the token is missing or near expiry, `ApiError`, `onSignedOut`, and types.
  - `messages.ts`: error text and formatters.
  - `usePoll.ts`: a poller that pauses when the tab is hidden.
  - Depends on 1.
- [x] **3. App shell.**
  - `Screen` union and `go()`.
  - Boot: `/me` → `/sessions/active` → Live or Find; any auth failure → Phone.
  - Phone frame CSS with portal tokens, and the tab bar.
  - Depends on 2. Checklist: M6 (reload resumes), M10 (frame).
- [x] **4. Auth screens.**
  - PhoneEntry: E.164 check, `otp_rate_limited` with Retry-After, `delivery_failed`.
  - CodeEntry: `invalid_otp`, `account_deactivated`, Resend countdown.
  - Depends on 3. Checklist: M1, M2.
- [x] **5. Charge flow.**
  - FindCharger: input, Demo charger button, QR via BarcodeDetector.
  - Charger: site, online state, connector picker, Start errors.
  - Starting: 2 s poll gated on `session_id`.
  - Live: 10 s poll, kWh, elapsed time, updated-at, Stop.
  - Stopping: 2 s poll of the request and session until `stopped_at`.
  - Complete.
  - Depends on 3. Checklist: M3, M4, M5, M7.
- [x] **6. History + Account, final build.**
  - History: cursor-based Load more and the empty state.
  - Account: phone, member since, sign out.
  - Final `npm run build`.
  - Depends on 3. Checklist: M8, M9, M11 (full script, at smoke time).

## Progress Summary

As of 2026-12-16, tasks 1–6 are done and `npm run build` passes (tsc and vite; JS bundle about 73 kB gzipped). Scope changes are recorded in the implementation doc:
- Boot skips `/me`.
- The Charger screen polls every 10 s.
- A charger not found during lookup sends the user back to Find with the error.
- History rows open Session complete.

Not yet done: the manual checklist against a live backend and simulator (the smoke phase). Next: Phase 7 (check implementation), then smoke.

## Dependencies

- 1 → 2 → 3 → {4, 5, 6}.
- External, for manual and smoke checks only: the Apex backend on `:8080` (`make db-up && make run` in `../apex`, `APEX_ENV=development`), a registered charger at an active site, and `../EV-Charger-Simulator` connected.

## Timeline & Estimates

Small: each task is one sitting. Tasks 1–6 are done in order in one session.

## Risks & Mitigation

- **Backend or simulator setup at smoke time** (charger registration, simulator meter values). Mitigation: smoke-test step by step and report anything that blocks it. The code doesn't depend on it.
- **BarcodeDetector missing on desktop Safari and Firefox.** Mitigation: hide the Scan button and type the ID, as the requirements allow.
- **Refresh-token reuse revoking the session** (React StrictMode runs effects twice in dev). Mitigation: a single shared in-flight refresh promise in `api.ts`.

## Resources Needed

Node 18+ and npm. The local Apex stack for the smoke check.
