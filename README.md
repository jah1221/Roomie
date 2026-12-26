# 🏠 Roomie

**Fair, schedule-aware shared cleaning management for college dorms and boarding houses.**

Roomie helps roommates split shared house cleaning chores fairly around their real class schedules — while giving homeowners and landlords a clean, multi-unit dashboard to monitor cleanliness through photo proofs without micromanaging.

🌐 **Live Web App (PWA):** [roomie-home-mobile.vercel.app](https://roomie-home-mobile.vercel.app/)

---

## ✨ Key Features

### For Homeowners / Landlords
- **Multi-Unit Management:** Create and oversee multiple dorm units from a single dashboard (`Units`, `Evidences`, `Account`), with an optional *"I live inside this unit"* toggle.
- **Instant Invite Codes:** Share a unit invite code so tenants can join immediately (up to 10 active members per unit).
- **Per-Unit Photo Evidences:** Collapsible unit galleries with full-screen lightbox zoom for reviewing tenant cleaning proofs.
- **Automated Lifecycle Monitoring:** In-app chore reminders, automatic weekly plan rollover (flagging unfinished chores), and 30-day homeowner unit check-in alerts.

### For Tenants / Roommates
- **AI Class Schedule Scanning:** Upload a class schedule photo and let **Gemini AI** extract busy blocks automatically into an editable preview.
- **Privacy-First Availability:** Class names and personal notes stay private — roommates only see free/busy availability.
- **Adaptive Fairness Engine:** Distributes shared chores fairly across a 4-week rolling window, supports mid-week proration, and respects **Busy/Away exceptions** (e.g., Exam Week, Going Home).
- **Consent-Based Reassignments:** Request chore swaps, reassignments, or deferrals with transparent roommate approval.
- **Multi-Photo Proof Staging:** Attach up to 3 compressed proof photos per chore before tapping **Mark as Done**.

### Account, UX & Security
- **Passwordless Email OTP & Trusted Devices:** 6-digit HMAC-hashed OTP codes (3-minute expiry), 90-day remembered trusted devices, and OTP-verified email changes.
- **3D Claymorphism UI & Low-Glare Dark Mode:** Custom 3D clay avatars and chore icons, `Light` / `Dark` / `System` theme switching, skeleton loading, and installable PWA support.
- **Security Hardening:** `helmet` headers, strict production CORS allowlisting, rate limiters on OTP/uploads/AI/reminders, and magic-byte image validation.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Mobile & Web PWA** | Expo, React Native, Expo Router, TypeScript, NativeWind |
| **Backend API** | Node.js, Express 5, TypeScript, Zod |
| **Database & Storage** | PostgreSQL, Prisma ORM, Supabase Storage |
| **AI Extraction** | Google Gemini API |
| **Email Delivery** | HTTPS Webhook (Google Apps Script), Brevo, Resend, or SMTP |
| **Hosting & CI** | Vercel (PWA), Render (API), Supabase (DB + Storage), GitHub Actions |

---

## 📁 Monorepo Structure

```text
roomie/
├── apps/
│   ├── api/                 # Express + Prisma REST API & integration tests
│   └── mobile/              # Expo React Native + Web PWA client
├── packages/
│   ├── shared/              # Shared Zod schemas, presets & privacy helpers
│   └── fairness-engine/     # Rolling 4-week adaptive chore scheduling engine
├── docs/                    # Master architecture plan & workflow flowchart
├── .github/workflows/ci.yml # Automated typecheck, tests & web export CI
├── docker-compose.yml       # Local PostgreSQL setup
└── render.yaml              # Render Blueprint deployment config
```

---

## 🚀 Local Development

### Prerequisites
- **Node.js 22+** & **pnpm 10+**
- **Docker** (for local PostgreSQL)

### Setup
```bash
# 1. Install dependencies
pnpm install

# 2. Start local PostgreSQL
pnpm run db:up

# 3. Configure environment variables
# Copy apps/api/.env.example -> apps/api/.env
# Copy apps/mobile/.env.example -> apps/mobile/.env

# 4. Build shared packages & run Prisma migrations
pnpm --filter @roomie/shared run build
pnpm --filter @roomie/fairness-engine run build
pnpm --filter @roomie/api run prisma:generate
pnpm run db:migrate

# 5. Start API and Mobile/Web dev servers (in separate terminals)
pnpm run dev:api
pnpm run dev:mobile
```

---

## ✅ Testing & Verification

```bash
# Run all typechecks and 41 automated tests (shared, fairness-engine, api, mobile)
pnpm run test:all

# Build production PWA web export
pnpm --filter @roomie/mobile run build:web
```

---

## 📄 License

This project is licensed under the terms specified in [apps/mobile/LICENSE](apps/mobile/LICENSE).
