<div align="center">

<img src="public/pwa-icon.svg" width="84" height="84" alt="TripSplit Logo" />

# TripSplit

**Shared trip money made easy.**  
A mobile-first, installable Progressive Web App (PWA) for friends and family to track trip bills, manage a **Group Cash Box**, pay back with one-tap **UPI QR**, watch budgets, and share opt-in check-in pins — styled like a tactile **3D Travel Wallet & Analog Field Journal**.

[![React 19](https://img.shields.io/badge/React-19-1B4332?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-1B4332?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-C84B31?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-6-D99126?style=flat-square&logo=vite&logoColor=1B1917)](https://vite.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth_%2B_Firestore-D99126?style=flat-square&logo=firebase&logoColor=1B1917)](https://firebase.google.com/)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline_Ready-246A4F?style=flat-square)](https://vite-pwa-org.netlify.app/)
[![Tests](https://img.shields.io/badge/Vitest-15%2F15_Passing-246A4F?style=flat-square)](src/utils/finance.test.ts)

</div>

---

## App Preview

<table>
  <tr>
    <td align="center" width="25%">
      <img src="docs/screenshots/01-home-daylight.png" alt="TripSplit Home Screen — Daylight Journal" width="210" />
      <br /><sub><b>Home &amp; Travel Wallet</b><br />3D floating passes + instant join</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/02-expenses-daylight.png" alt="Group Cash Box and Expenses — Daylight Journal" width="210" />
      <br /><sub><b>Group Cash Box</b><br />Put in, spent &amp; left at a glance</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/03-expenses-night.png" alt="New Trip Guide — Night Train Dark Mode" width="210" />
      <br /><sub><b>Night Train Dark Mode</b><br />3-step starter guide + empty state</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/04-group-night.png" alt="Group Tab — Members and Exports" width="210" />
      <br /><sub><b>Group &amp; Exports</b><br />Members, WhatsApp, CSV &amp; PDF</sub>
    </td>
  </tr>
</table>

> All screenshots use **sample demo data only** (fictional trip names, codes, and placeholder UPI IDs).

---

## How It Works (3 Simple Steps)

1. **Put money in the box** — Collect starting trip cash from **One Person** (with quick `+₹500` / `+₹1,000` / `+₹2,000` / `+₹5,000` buttons) or for **Everyone** in one tap. Pick who is holding the cash box.
2. **Add bills as you spend** — Tap the floating **`+`** button to log **Add Expense** or **Add Money to Box**. Pick **Group Cash Box** or a person's own pocket, and split equally (skip anyone who didn't join), by exact amounts, or by %.
3. **Check Pay Back at the end** — See the fewest payments needed to finish the trip. Flip any payment slip to reveal a **flat, scannable UPI QR code**, pay directly bank-to-bank, and stamp it **Paid**.

---

## Features

| Tab / Feature | What It Does |
|---|---|
| **Home & Join Flow** | Zero-signup silent Anonymous Auth, **Create Trip** with a unique 6-character code (excluding ambiguous `0/O/1/I`), **Join with Code** (manual 6-box OTP input or `?code=XXXXXX` share link), and **3D stacked wallet** trip switcher saved locally. |
| **Expenses & Group Cash Box** | Shows **Put in Box**, **Spent from Box**, and **Left in Box** side by side with *"Cash held by [Name]"*, low-cash warnings (`≤ 20%`), atomic **`+ Add Money`** flow (One Person / Everyone + collapsible **Money Added History** with Undo), date-grouped receipt rows, and plain 1-line stories under every bill. |
| **Pay Back (Smart Math + UPI QR)** | Integer-paisa rounding (no `₹0.01` drift), minimum-transfer **Who Pays Whom** cards that **flip in 3D** to a pure-white flat `QRCodeSVG` scan plane, **Open UPI App** button, **Mark Paid** with Undo, and clear per-person mini-slips (**Money put in**, **Their share used**, **Cash box holding**, **Gets back / Needs to pay / All even ✓**). |
| **Map (Opt-In Check-Ins)** | **Leaflet + OpenStreetMap** (no paid API key required) framed in a brass-riveted bezel with zero CSS transforms on `<MapContainer>`. Users tap **Check In Here** manually (no background GPS tracking), pick status chips, drop a shared **Meeting Point** pin, and open one-tap **Google Maps** directions. |
| **Budget & Charts** | Notched budget progress meter with **80% caution** and **100% over-budget** banners, remaining/daily average/projected spend, plus paper-styled **Recharts** category donut and daily/per-person bar charts. |
| **Group & Exports** | Shareable 6-character join code, **"Who is holding the cash box?"** switcher, **Friend Without Phone** offline members (e.g., kids or grandparents), **WhatsApp Summary** share/copy, formula-safe **CSV download**, clean **Print / Save PDF** view, **Daylight / Night Train** themes, **Full 3D / Reduced** motion toggle, and optional phone tilt sensor. |
| **Offline-First PWA** | `vite-plugin-pwa` Workbox service worker, offline font & map tile caching, multi-tab Firestore `persistentLocalCache`, Android install prompt + iOS Safari *"Share → Add to Home Screen"* banner, and full **Practice/Demo Mode** fallback when Firebase keys are empty. |

---

## Privacy & Security

- **TripSplit never touches your money.** UPI links (`upi://pay?...`) and QR codes connect your UPI app directly to your friend's bank account — no middleman, no wallet balance held by us, no fees. Always verify the account holder's name shown in your UPI app before confirming a payment.
- **No secrets in this repository.** Real Firebase credentials live strictly in a local `.env` file (ignored by `.gitignore` alongside `.env.*` and `*.tsbuildinfo`). Only `.env.example` with blank placeholders is committed.
- **Opt-in location only.** The **Map** tab requests GPS coordinates only when a user manually taps **Check In Here** or **Pin Here**. No background location tracking exists.
- **Hardened baseline security.**
  - Strict [firestore.rules](firestore.rules) requiring authentication (`request.auth != null`), positive amounts (`> 0`), bounded field lengths/types, immutable audit fields, and an append/delete-only `kittyContributions` deposit log.
  - Client-side sanitization for Leaflet `DivIcon` colors/initials, URL `?code=` parameters, UPI amounts (`Number.isFinite`), and CSV formula injection (`=`, `+`, `-`, `@`).
  - Lightweight HTTP security headers and SPA rewrites configured in [vercel.json](vercel.json).
  - `npm audit --omit=dev`: **0 vulnerabilities**.

> **Note for production launches:** The default rules use zero-signup Anonymous Auth + 6-character trip-code sharing so families can join immediately. Before broad public launch, consider enabling **Firebase App Check** and adding a server-side `memberUids` allowlist.

---

## Design System

TripSplit avoids generic SaaS templates in favor of a warm **Daylight Journal** & **Night Train** dual palette:

- **Typography (cached offline via Workbox):**
  - Display / Headings: **Bricolage Grotesque**
  - Body / Controls: **Figtree**
  - Money (`₹`), Codes & Dates: **IBM Plex Mono** (`tabular-nums`)
- **Daylight Journal (Light Default):** `#F4EFE4` paper canvas · `#FFFDF8` card stock · `#1B1917` ink · `#1B4332` pine · `#C84B31` terracotta · `#D99126` brass
- **Night Train (Dark Mode):** `#141916` canvas · `#1D2421` card stock · `#F3EDE2` ink · warm muted accents
- **Easy Rebrand:** Change `APP_CONFIG.name` in [src/config/app.ts](src/config/app.ts) to rename the app everywhere.

---

## Tech Stack

- **Frontend:** React 19, Vite 6, TypeScript 5.8, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Motion & 3D:** Framer Motion + GPU-accelerated CSS 3D transforms (respects `prefers-reduced-motion`)
- **Backend & Offline Sync:** Firebase Auth (Anonymous) + Cloud Firestore (`persistentLocalCache` + `persistentMultipleTabManager`)
- **Maps, Charts & QR:** Leaflet 1.9 + React-Leaflet v5 (OpenStreetMap), Recharts, `qrcode.react`, Lucide React
- **PWA & Testing:** `vite-plugin-pwa` v2 (Workbox `generateSW`), Vitest 3

---

## Project Structure

```text
├── docs/screenshots/          # README preview screenshots (demo data only)
├── public/                    # SVG & PNG PWA icons (192, 512, maskable, apple-touch)
├── scripts/generate-icons.mjs # Pure-Node PNG icon generator
├── src/
│   ├── components/
│   │   ├── tabs/              # Expenses, Pay Back (Balances), Map, Budget, Group (Trip)
│   │   ├── ui/                # Avatar, CategoryIcon, ToastProvider
│   │   ├── ui3d/              # TiltTicketCard, FlipSettlementPass, StackedTripDeck,
│   │   │                      # RubberStampBadge, DepthSheetDrawer, RollingCurrency, TactileButton
│   │   ├── AddMoneyDrawer.tsx # One Person / Everyone cash-box top-up + history/undo
│   │   ├── ExpenseDrawer.tsx  # Guided bill entry (Split Equally / Exact / By %)
│   │   ├── OnboardingScreen.tsx
│   │   ├── PrintSummaryView.tsx
│   │   ├── SyncStatusPill.tsx
│   │   └── UpiQrModal.tsx
│   ├── config/app.ts          # Single constant app name, currencies, storage keys
│   ├── services/              # firebase.ts, tripService.ts, demoData.ts
│   ├── types/index.ts         # Shared TypeScript interfaces
│   └── utils/                 # finance.ts (+ finance.test.ts), format.ts, storage.ts
├── firestore.rules            # Firestore security rules
├── firestore.indexes.json     # Firestore indexes config
├── vercel.json                # SPA rewrite + lightweight security headers
├── vite.config.ts             # Vite + Tailwind v4 + Workbox PWA config
└── .env.example               # Safe template for Firebase web keys
```

---

## Quick Start (Instant Demo Mode)

```bash
git clone https://github.com/Rithwik-14-80/tripsplit.git
cd tripsplit
npm install
npm test
npm run dev
```

Without a `.env` file, TripSplit runs automatically in **Demo Mode** stored in your browser — no Firebase setup needed. Join sample trip code **`VAG426`** to explore pre-loaded bills, a Group Cash Box, UPI QR cards, and check-in pins.

---

## Connect Live Firebase Sync

1. Create a project in [Firebase Console](https://console.firebase.google.com).
2. Enable **Authentication → Sign-in method → Anonymous**.
3. Create a **Cloud Firestore** database.
4. Copy `.env.example` to `.env` and fill in your web app's `VITE_FIREBASE_*` values *(never commit `.env`)*.
5. Publish [firestore.rules](firestore.rules) under **Firestore Database → Rules** (or deploy via CLI):
   ```bash
   npx firebase-tools login
   npx firebase-tools use --add
   npx firebase-tools deploy --only firestore:rules,firestore:indexes
   ```

---

## Deploy to Vercel

1. Import this repository into [Vercel](https://vercel.com/).
2. Add the 6 `VITE_FIREBASE_*` variables from `.env.example` under **Project Settings → Environment Variables**.
3. Deploy — Vite is auto-detected (`npm run build`, output directory `dist`), and [vercel.json](vercel.json) handles `?code=XXXXXX` SPA rewrites and security headers automatically.

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start local development server |
| `npm test` | Run Vitest unit tests (`src/utils/finance.test.ts`) |
| `npm run build` | Type-check and build production bundle + service worker into `dist/` |
| `npm run preview` | Preview the production build locally |

---

## License

Built for friends and family trips. Feel free to fork, customize `APP_CONFIG.name` in [src/config/app.ts](src/config/app.ts), and make it your own.
