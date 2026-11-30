# KAAMKA PROOF

**Every Workday Deserves Proof.**

A mobile-first, voice-first attendance, wage, overtime, and payment proof ledger built for India's informal daily-wage workers (construction workers, painters, electricians, plumbers, helpers).

---

## Key Capabilities

1. **Simple Mic-First Voice Input + Wispr Flow Integration (`Mera Kaam`)**
   - Prominent **"Mic Dabayein & Boliye"** voice button on the home dashboard.
   - **Wispr Flow Platform API (`src/utils/wisprFlow.ts`)**: Captures browser mic audio, encodes it to **16 kHz 16-bit mono PCM WAV**, and transcribes via `https://platform-api.wisprflow.ai/api/v1/dash/api` (proxied at `/api/wispr/dash/api` in `vite.config.ts`) when a Wispr Flow API key is configured (`VITE_WISPR_FLOW_API_KEY` or pasted in-app under **Wispr Flow Setup / Key**).
   - **Zero-Config Fallback & Desktop Hotkey**: Works out of the box with built-in browser `SpeechRecognition` (`hi-IN`) when no API key is set, plus supports Wispr Flow Desktop/Mobile system dictation and keyboard typing directly in the input box.
   - **Smart Auto-Routing**: Automatically detects whether spoken input is a workday log (opens **Confirm & Update Report** card; saves only on **"Sahi Hai, Save Karo"**) or a hisaab question (shows instant **Voice Answer Card**).

2. **Live Report & Visual Graphs (`src/components/ReportGraphs.tsx`)**
   - **4 Summary KPIs**: Kul Kamai (Total Earnings), Mila Paisa (Received), Baaki Paisa (Pending), and Overtime Hours.
   - **Rozana Kamai Graph**: Interactive stacked SVG bar chart showing daily Regular vs Overtime earnings.
   - **Payment Status Graph**: Donut chart tracking percentage paid vs pending.
   - **Thekedar Hisaab Graph**: Contractor-wise progress bars + **"Report Suno"** voice summary playback.

2. **Accurate Wage & Overtime Calculator**
   - `Regular earnings = min(hours, 8) / 8 × daily wage`
   - `Overtime earnings = overtime hours × (daily wage / 8) × overtime multiplier`
   - `Total earnings = regular earnings + overtime earnings`
   - Default overtime multiplier is `2x` (configurable in `Hisaab`: `1.5x`, `2x`, `2.5x`, `3x`).

3. **Worker Dashboard & Hisaab Khata (`Hisaab`)**
   - Live totals derived from LocalStorage: Total Earnings, Payment Received, Pending Payment, Working Days, Overtime Hours.
   - Chronological Hisaab ledger with running balance, contractor/status filters, payment history, and worker payment recording.

4. **Contractor Confirmation (`Thekedar`)**
   - Contractors can view worker-submitted entries, confirm hours, dispute an entry with alternative values + reason, and record payment confirmations.
   - Worker's original submission is **never overwritten**; worker-reported and contractor-reported values are stored and displayed separately (`Pending`, `Confirmed`, `Disputed`).

5. **Voice-Based Financial Assistant (`Puchho Hisaab`)**
   - Accepts Wispr Flow dictated questions such as:
     - *"Mera kitna payment pending hai?"*
     - *"Maine kitne din kaam kiya?"*
     - *"Is mahine meri total earning kitni hai?"*
     - *"Kitna overtime hua?"*
   - Computes answers dynamically from stored records and reads answers aloud via browser `SpeechSynthesis` where supported (output-only).

---

## Quick Start (Docker Compose — Zero Config)

No `.env` file, API keys, or subscriptions are required.

```bash
docker compose up --build
```

Then open **http://localhost:3000** in your browser.

To stop:

```bash
docker compose down
```

---

## Local Development

```bash
npm install
npm run dev
```

Run automated tests and production build:

```bash
npm test
npm run build
```

---

## Architecture

- **Demo Video**: [`kaamka-proof-demo-3min.mp4`](./kaamka-proof-demo-3min.mp4) (3-minute narrated walkthrough)
- **Wispr Flow Audio & API Client**: 16 kHz WAV encoder + REST transcription + intent router (`src/utils/wisprFlow.ts`)
- **Report & Graphs**: Interactive SVG bar/donut/progress charts (`src/components/ReportGraphs.tsx`)
- **Frontend**: React + TypeScript + Vite (`src/App.tsx`)
- **Styling**: Tailwind CSS + pocket-notebook / digital khata aesthetic (`src/index.css`)
- **Icons**: Lucide React (`lucide-react`)
- **NLP Extraction**: Deterministic Hindi / Hinglish / English parser (`src/utils/workParser.ts`)
- **Wage & Ledger Engine**: Pure calculation & running-balance engine (`src/utils/wageCalculator.ts`)
- **Financial Q&A Engine**: Record-backed assistant (`src/utils/assistantEngine.ts`) + SpeechSynthesis output (`src/utils/speechOutput.ts`)
- **Persistence**: Browser `localStorage` (`src/utils/storage.ts`) pre-seeded with demo data (`src/data/demoData.ts`)
- **Container**: Multi-stage Node 22 build served by `nginx:alpine` (`Dockerfile`, `docker-compose.yml`, `nginx.conf`)

---

## Wispr Flow Setup

1. **Desktop (Windows / macOS)**:
   - Install and sign in to the **Wispr Flow** desktop app and allow Microphone + Accessibility permissions.
   - Click inside **"Speak Your Work"** (or tap **Focus Box for Wispr Flow**).
   - Press your Wispr Flow hotkey (e.g., `Fn` on macOS or configured hotkey on Windows) and speak naturally in Hindi, Hinglish, or English.
2. **Mobile (iOS / Supported Mobile Workflows)**:
   - Install Wispr Flow and enable its keyboard/dictation permission in device Settings.
   - Tap inside the **"Speak Your Work"** box in your mobile browser, activate Wispr Flow dictation, and speak.
3. **Unavailable Fallback**:
   - If Wispr Flow is not installed on the test device, type with the keyboard, use the **Quick Test Phrases**, or open the clearly labeled **Browser Speech Fallback (Not Wispr Flow)**.

---

## Demo Data & Credentials

- **Login / Credentials**: None required for the Round 2 prototype — the app opens directly into the worker dashboard (`Ramesh Kumar`).
- **Preloaded Demo Dataset** (also accessible anytime via **Load Demo Data** and **Reset Demo Data**):
  - **6 sample workdays** across **2 contractors** (`Raj Builders`, `Sharma Interiors`)
  - **2 payment records** (₹1,000 UPI from Raj Builders, ₹500 Cash from Sharma Interiors)
  - **1 disputed work entry** (with separate contractor hours and dispute reason)

---

## Manual & Automated Testing Checklist

1. **Wispr Flow Dictation**: Focus **"Speak Your Work"**, dictate with Wispr Flow (or use Sample 1), verify text lands in the box.
2. **Hindi/Hinglish Parsing**: Dictate `"Aaj main Raj Builders ki Sector 62 site par 8 ghante kaam kiya. Meri daily wage 600 rupaye hai."` and tap **Kaam Samjho**.
3. **Edit Extracted Details**: Adjust Overtime Hours to `2` in the review card and confirm total updates to `₹900`.
4. **Explicit Confirmation**: Verify entry is not saved until **"Sahi Hai, Save Karo"** is clicked.
5. **Wage & Overtime Math**: Confirm `₹600` daily wage + `8h` regular + `2h` OT at `2x` = `₹600 + ₹300 = ₹900`.
6. **Ledger Updates**: Open **Hisaab** tab and verify running pending balance and multiplier toggle (`1.5x`, `2x`, `2.5x`, `3x`).
7. **Contractor Confirmation & Disputes**: Open **Thekedar** tab, confirm a pending entry, dispute another with reason, and verify worker's original submission stays intact.
8. **Refresh Persistence**: Reload the browser tab and confirm all changes remain in `localStorage`.
9. **Docker Compose Startup**: Run `docker compose up` with no `.env` file and verify `http://localhost:3000` loads cleanly.
