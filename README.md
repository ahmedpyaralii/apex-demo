# Apex driver app — web demo

A disposable demo of the driver journey: sign in by phone, find a charger, charge live, stop, and see history. It uses only the Apex `/v1/app` API.

```sh
npm install
cp .env.example .env   # set VITE_DEMO_CHARGER_ID (and APEX_API_BASE_URL if not localhost:8080)
npm run dev            # open http://localhost:5173
```

You need the Apex backend running with `APEX_ENV=development`; sign-in codes are printed in its log. Docs: `docs/ai/*/2026-12-16-feature-driver-demo.md`.
