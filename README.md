# TripSplit — Group Trip Expense, Kitty & Check-In PWA

A mobile-first, installable Progressive Web App for friends and family to track shared trip expenses, manage a shared kitty pool, settle with one-tap UPI QR codes, monitor trip budgets, and share opt-in group check-in pins offline.

> **Easy Rename:** Change `APP_CONFIG.name` in [`src/config/app.ts`](src/config/app.ts) to rebrand the app name everywhere in code.

## Features
- **Zero-friction onboarding:** Silent Firebase Anonymous Auth, Create Trip (unique 6-character code excluding `0/O/1/I`), Join Trip (manual code or `?code=XXXXXX` link), Managed/Offline members (e.g., kids or grandparents).
- **Expenses & Shared Kitty Pool:** Individual Paid vs. Shared Trip Pool (`POOL`) funding without skewing personal debts; Equal, Exact, and Percentage splits with strict integer-paisa rounding; 6 categories; edit/delete with Undo toast.
- **Smart Debt Simplifier & UPI Settlement:** Greedy two-pointer minimum-transfer algorithm, NPCI-compliant `upi://pay?...` links, scannable `QRCodeSVG` modal, and Mark as Paid + Undo history.
- **Opt-In Check-In Map:** Leaflet + OpenStreetMap (no paid API key), on-demand browser Geolocation check-ins with status chips, custom Meeting Point pin, Google Maps directions links, and offline fallback list.
- **Budget & Analytics:** Budget meter with 80% (amber) / 100% (red) alerts, daily average & projected spend, Recharts category donut and day/member bar charts.
- **WhatsApp Summary, CSV & PDF Export:** Share via Web Share API / Clipboard, download CSV, and clean `@media print` Save PDF view.
- **Offline-first PWA:** `vite-plugin-pwa` Workbox `generateSW`, web manifest, install banner (Android `beforeinstallprompt` + iOS Safari instructions), and Firestore multi-tab persistent local cache.

## Quick Start (Instant Demo Mode)
```bash
npm install
npm test
npm run dev
```
Without `.env` keys, the app runs in **Local Demo Mode** backed by `localStorage` so you can immediately explore every feature. Try joining sample trip code **`VAG426`**.

## Connect Firebase (Live Multi-Device Sync)
1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. Enable **Authentication → Sign-in method → Anonymous**.
3. Create a **Cloud Firestore** database.
4. Copy `.env.example` to `.env` and fill in your web app config values:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
5. Deploy the included security rules and indexes:
   ```bash
   npx firebase-tools login
   npx firebase-tools use --add
   npx firebase-tools deploy --only firestore:rules,firestore:indexes
   ```

## Deploy to Vercel
1. Push this repo to GitHub and import it into Vercel.
2. Add the same `VITE_FIREBASE_*` environment variables in **Project Settings → Environment Variables**.
3. Vercel auto-detects Vite (`npm run build`, output `dist/`).

## Scripts
- `npm run dev` — Start local dev server
- `npm test` — Run Vitest unit tests (`src/utils/finance.test.ts`)
- `npm run build` — Type-check and build production bundle + service worker into `dist/`
- `npm run preview` — Preview production build locally
