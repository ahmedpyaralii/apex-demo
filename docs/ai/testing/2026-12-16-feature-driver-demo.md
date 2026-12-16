---
phase: testing
title: Testing Strategy
description: Manual demo-script checklist only; automated tests waived for this disposable demo
---

# Testing Strategy

## Test Coverage Goals

No automated tests: the user waived them, because this is a disposable demo. Verification is `npm run build` (type check and bundle) plus the manual checklist below, run against the local backend and the simulator.

## Unit Tests

None (waived).

## Integration Tests

None (waived).

## End-to-End Tests

None automated. See Manual Testing.

## Test Data

- Backend with `APEX_ENV=development`. The OTP code is read from the backend log.
- A registered charger at an active site, connected through `../EV-Charger-Simulator`. Its identity is set in `VITE_DEMO_CHARGER_ID`.

## Test Reporting & Coverage

Results on 2026-12-16:
- `npm run build` (tsc --noEmit + vite build) passes.
- No automated tests, by the user's decision.
- The manual checklist below has **not been run**. The user chose to skip the smoke test with the live backend and simulator, so every item is still unchecked and should be run before the first demo.

## Manual Testing

- [ ] Phone entry rejects a non-E.164 number. A valid number sends a code. A second send within 60 s shows the rate-limit wait.
- [ ] A wrong code shows `invalid_otp`. The right code signs in and lands on Find a charger.
- [ ] Demo charger opens the Charger screen. An unknown ID shows "charger not found".
- [ ] With the charger offline, the screen says Offline and Start is disabled.
- [ ] Start → Starting → Charging live. kWh climbs and "updated" changes.
- [ ] Reloading the page on Charging live returns to Charging live.
- [ ] Stop → Stopping → Session complete, with final kWh, duration, start and end.
- [ ] History lists the session newest first. A new user sees the empty state.
- [ ] Account shows phone and member-since. Sign out returns to Phone entry.
- [ ] A desktop viewport wider than 600 px shows the phone frame. A 390 px viewport shows full screen.
- [ ] The full demo script runs in under 2 minutes.

## Performance Testing

Not applicable.

## Bug Tracking

Fix inline. Nothing is tracked beyond the demo.
