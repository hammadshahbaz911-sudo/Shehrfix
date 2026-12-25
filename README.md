# ShehrFix

> **From scattered complaints to smarter city action.**  
> Built for **CodeStorm – Hack Day Karachi** (Saylani IT · Clean and Cool / Safer Streets track).

ShehrFix is a civic issue intelligence and **action-planning** prototype for Karachi. Instead of stopping at pins on a map, ShehrFix helps citizens and coordinators:

- Capture and classify issues across 4 focused public-realm categories (garbage, potholes, blocked footpaths, drainage overflow)
- Detect nearby duplicate reports within a configurable Haversine radius (**75 m default**) and merge confirmations into one stronger record
- Score issues with a **transparent, deterministic 0–100 priority engine**
- Plan limited daily task capacity (1–10 tasks) with the **Impact Planner** — explaining *why* each issue is selected and highlighting them live on the map
- Track progress from `Reported → Under Review → In Progress → Resolved` with before/after proof and citizen confirmation/reopen actions

> **Disclaimer:** ShehrFix is a hackathon prototype, **not** an official government service. All seeded issues, locations, metrics, and demo illustrations are fictional demo data.

---

## Quick Start (Zero API Keys Required)

**Requirements:** Node.js 20+ and npm.

```bash
npm install
npm run dev
```

On Windows PowerShell where `npm.ps1` execution policy is restricted, run:

```powershell
npm.cmd install
npm.cmd run dev
```

Open:
- **Frontend:** `http://localhost:5173`
- **Backend API (health check):** `http://localhost:3001/api/health`

The app works immediately out of the box in **Local Demo Mode** (browser `localStorage` persistence with 14 deterministic fictional Karachi issues and manual AI fallback).

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Runs Vite frontend (`:5173`) and Express API server (`:3001`) together |
| `npm run dev:web` | Runs frontend only |
| `npm run dev:api` | Runs Express Gemini backend only |
| `npm run build` | Runs TypeScript check (`tsc -b`) and builds production bundle (`dist/`) |
| `npm run typecheck` | Type-checks frontend and server TypeScript projects |
| `npm run test` | Runs Vitest unit tests (Haversine, duplicates, priority engine, planner) |

---

## Optional Configuration (`.env`)

Copy `.env.example` to `.env` in the project root:

```bash
cp .env.example .env
```

### 1. Optional Google Gemini AI Triage (Server-side only)

Keep your key strictly on the server (never prefix with `VITE_`).

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

- Uses the official `@google/genai` SDK (`gemini-3.5-flash-lite`) with strict JSON `responseSchema` and Zod validation.
- Returns `503 { mode: "unconfigured" }` when `GEMINI_API_KEY` is missing — **never fakes a live AI response**.
- Users must check consent before an image is sent and must confirm/edit AI suggestions before submitting.
- AI does **not** set final priority scores or infer population counts from photos.

### 2. Optional Supabase Persistence Adapter

Leave blank for instant browser-persisted demo mode. To connect a shared database:

1. Create a Supabase project and run [`supabase/schema.sql`](./supabase/schema.sql) in the SQL Editor.
2. Add your **public anon key** and URL to `.env` (never add `service_role` keys to frontend env vars):

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

---

## Transparent Priority Scoring Engine (0–100)

Defined in [`src/lib/priority.ts`](./src/lib/priority.ts). Every factor is bounded, deterministic, and visible in the UI:

| Factor | Default Max | Formula |
| --- | --- | --- |
| Reported severity | 30 | `severity (1–5) × 6`, capped at 30 |
| Pedestrian / road access disruption | 25 | `+15` pedestrian blocked, `+10` road blocked |
| School / hospital entrance affected | 15 | `+15` if flagged |
| Community confirmations | 15 | `min(15, round(confirmations × 1.5))` (saturates at 10) |
| Time unresolved | 15 | `min(15, days_unresolved × 2)` (saturates at ~8 days) |

Priority bands:
- **80–100:** Critical
- **60–79:** High
- **35–59:** Medium
- **0–34:** Low

> **Important honesty rules:** Citizen-reported impact stays labeled *Unverified* until a coordinator toggles verification. The Impact Planner uses summed priority scores ("Disruption Proxy") instead of fabricated "people helped" figures. Custom weights auto-normalize to 100%.

---

## 90-Second Judge Demo Script

*(Also built interactively into the app via **90-Sec Demo Guide** in the sidebar.)*

1. **City Map (`/`)**: Show 14 fictional seeded issues across North Nazimabad, Gulshan-e-Iqbal, Saddar, Liaquatabad, and Naya Nazimabad with category colors, filters, and list fallback.
2. **Report Issue (`/report`)**: Pick the clearly labeled *Garbage pile* sample illustration (or upload a real photo). Enter a Roman Urdu or English description.
3. **AI Triage**: Show live Gemini JSON suggestion if configured, or point out the honest *Manual Fallback Mode* banner when no API key is present.
4. **Duplicate Detection**: Click **Test Duplicate Spot** (Gulshan-e-Iqbal Block 7). Point out the 75 m Haversine match, click **Yes, same issue — confirm & add confirmation**.
5. **Command Center (`/admin`)**: Switch to the **Coordinator** demo role in the top bar. Show the updated confirmation count and live priority score without a page refresh.
6. **Impact Planner (`/planner`)**: Slide daily task capacity from **3 tasks to 2**. Point out instant recalculation, ranked reasons, score breakdown, Disruption Proxy coverage %, and live map ring highlights.
7. **Resolve with Proof**: Click the top school-entrance issue, mark it **Resolved** with an illustrative *after* proof photo & notes, and watch it leave the active Impact Planner immediately.
8. **My Reports (`/my-reports`)**: Show citizen-facing status timeline, before/after evidence, and **Confirm Fix** / **Reopen** buttons.

---

## 60-Second Spoken Pitch

> "Karachi doesn't lack complaints — citizens report garbage piles, broken roads, and blocked footpaths everywhere. The real problem is that scattered complaints turn into noise, and teams have limited daily capacity.  
> **ShehrFix** turns complaints into prioritized city action. When a citizen uploads a photo, optional Gemini triage drafts the category and facts for confirmation. Before creating a duplicate pin, our 75-meter Haversine matcher merges community confirmations onto the existing issue. Then our centerpiece — the **Impact Planner** — uses a transparent, deterministic 100-point formula to tell coordinators: *'If you only have 3 tasks today, fix these 3 first, and here's exactly why.'* Once resolved with before-and-after proof, it leaves the active plan and citizens can confirm or reopen it."

---

## Deployment Steps (Free Tier)

### Frontend (Vercel / Netlify / Cloudflare Pages)
1. Push repository to GitHub.
2. Import project with build command `npm run build` and output directory `dist`.
3. Add SPA fallback rewrite (`/* -> /index.html`).
4. Set `VITE_API_BASE_URL` to your deployed backend URL (optional if running purely in local demo mode).

### Backend (Render / Railway / Fly.io)
1. Create a Web Service running `npm run start:api` (`tsx server/index.ts`).
2. Configure environment variables: `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `CLIENT_ORIGIN=https://your-frontend-url`, `PORT=3001`.
3. Confirm `GET /api/health` returns `{ "ok": true, "geminiConfigured": true }`.

---

## Implemented vs Optional Scope

**Implemented (P0 + P1 + select P2):**
- Interactive Karachi Leaflet map + offline-friendly List View fallback + search/filters
- Guided Report Issue flow with photo upload/preview/compression + illustrative demo samples
- Live 75 m configurable Haversine duplicate detection + confirm/note/separate-report workflows
- Session-based duplicate confirmation guard
- My Reports with timelines, before/after proof, Confirm Fix, and Reopen
- Admin Command Center (demo role switch) with KPI cards, live map, prioritized queue, verification toggle, status workflow, and resolution proof uploader
- Impact Planner with capacity slider/stepper (1–10), live ranking, map highlights, score breakdowns, Disruption Proxy metric, manual task overrides, and Save Plan
- Server-side Gemini endpoint (`@google/genai`, `gemini-3.5-flash-lite`) with strict JSON schema, Zod validation, timeout, retry, consent, and honest manual fallback
- Optional Supabase adapter (`supabase/schema.sql`) alongside instant browser-persistent demo adapter
- Editable normalized priority weights & optional Roman Urdu priority explanations
- Unit test suite (`src/lib/engine.test.ts`)

**Honest Prototype Limitations (Not Production Yet):**
- Demo role switch is a UX simulation, **not** production authentication/RBAC.
- Single-browser persistence in default Local Demo Mode (use optional Supabase adapter for multi-user sync).
- Impact Planner assumes 1 task = 1 slot (real municipal scheduling needs crew routing, travel distance, material budgets, and verified field audits).
- Seeded images are clearly labeled vector-style *illustrative demo assets*, not real field photographs.
- Local OSM tiles depend on internet connectivity (List View fallback activates automatically if tiles fail).
