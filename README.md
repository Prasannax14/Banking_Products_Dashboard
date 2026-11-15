# Prasanna Banking Products Dashboard

> A high-performance, portfolio-grade Indian banking dashboard engineered with React 18 and Vite. Features reducing-balance EMI calculations with floating-rate shock stress-testing, automated FOIR underwriting with computed qualification remediation, personalized multi-product recommendations, side-by-side comparison matrices, zero-library accessible SVG telemetry, and pure URL state synchronization.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-00D4B2?style=for-the-badge&logo=vercel)](https://banking-products-dashboard-gamma.vercel.app/)
[![CI](https://github.com/Prasannax14/Banking_Products_Dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/Prasannax14/Banking_Products_Dashboard/actions)
[![Lighthouse](https://img.shields.io/badge/Lighthouse-100%20%2F%20100-00875A?style=for-the-badge)](https://banking-products-dashboard-gamma.vercel.app/)
[![Bundle Size](https://img.shields.io/badge/Bundle-60.3%20kB%20gzipped-0A2540?style=for-the-badge)](https://banking-products-dashboard-gamma.vercel.app/)

---

## 🚀 Live Demo

**Experience the deployed application:** [https://banking-products-dashboard-gamma.vercel.app/](https://banking-products-dashboard-gamma.vercel.app/)

- **Preset User Links:**
  - [Gowtham (Showcase User: Active, Eligible, and Ineligible loans)](https://banking-products-dashboard-gamma.vercel.app/?user=usr-001&tab=all&info=true)
  - [Kavya (Student: Education loan only, student-exclusive recommendations)](https://banking-products-dashboard-gamma.vercel.app/?user=usr-004&tab=all&info=true)
  - [Imran (KYC Pending: Complete lockout on loan and credit card products)](https://banking-products-dashboard-gamma.vercel.app/?user=usr-007&tab=all&info=true)
  - [Three-Product Side-by-Side Comparison](https://banking-products-dashboard-gamma.vercel.app/?user=usr-001&tab=all&compare=sav-001,ln-001,cc-001)

---

## 📸 Application Screenshots

### 1. Main Dashboard & Accessible Financial Telemetry (Desktop 1440px)
![Dashboard Overview](docs/screens/dashboard.png)
*Hero view featuring the Prasanna navy masthead, user profile switcher, URL copy trigger, personalized recommendations, privacy-masked SVG telemetry, and responsive product catalog.*

---

### 2. Loan Grouping & Explainable Underwriting (Active, Eligible, Ineligible)
![Loans Tab Grouping](docs/screens/loans-groups.png)
*Tri-state grouping on the Loans tab separating currently held active loans, eligible loans with pre-approved borrowing limits, and ineligible loans with computed qualification hints.*

---

### 3. Interactive Loan EMI Calculator & Floating Rate Shock Stress-Testing
![Loan EMI Calculator](docs/screens/calculator.png)
*Native modal dialog displaying reducing-balance EMI calculations, live sliders, and rate shock analysis (+0.0% to +3.0%) illustrating monthly cash outflow and total extra interest payable.*

---

### 4. Side-by-Side Multi-Product Comparison Matrix
![Product Comparison Dialog](docs/screens/compare.png)
*Comparison modal supporting up to 3 cross-category products, displaying status, interest rates, maximum limits, tenure, and detailed feature breakdowns with sticky column locking.*

---

### 5. Mobile-First Responsive Experience (390px iPhone Viewport)
<p align="center">
  <img src="docs/screens/mobile.png" width="390" alt="Mobile View" />
</p>
*Mobile layout featuring horizontally scrollable category tabs, stacked cards, full-width bottom sheets, and responsive telemetry bars.*

---

## ✨ Key Features

1. **Full-Stack Vercel Serverless Architecture & Neon Database:**
   - **Endpoints:** `/api/session` (login/logout/check), `/api/users/me` (authenticated profile), `/api/products` (public catalog), `/api/summary` (holdings, balances, active loans), and `/api/reset` (rate-limited data rollback).
   - **Neon Serverless Postgres:** Scalable relational persistence (`@neondatabase/serverless`) across 9 relational tables: `users`, `holdings`, `accounts`, `loans`, `applications`, `transactions`, `transfers`, `beneficiaries`, and `card_settings`.
   - **Zero-Dependency Static Fallback:** If `DATABASE_URL` is omitted, the API automatically falls back to an in-memory database seeded deterministically with Mulberry32 PRNG. App, test suites, and CI operate with zero external infrastructure.
   - **Deterministic Seed Script:** `npm run db:seed` executes migrations (`db/schema.sql`) and deterministic data seeding with identical outputs.
   - **Demo User Switcher (No Passwords):** Authentic demo picker allowing instant switching between 7 personas for evaluation without credentials.

2. **Cryptographic Session Security & User Data Isolation:**
   - **Signed HTTPOnly Cookies:** Signed using HMAC-SHA256 with `SESSION_SECRET`, 30-minute sliding expiration, `SameSite=Lax`, and `Secure` in production.
   - **Constant-Time Verification:** Rejects tampered signatures with `crypto.timingSafeEqual` against timing attacks.
   - **Strict Data Isolation:** A user can never read another user's financial records. Client-provided user IDs in query parameters or payloads are ignored; data is strictly derived from the verified session.
   - **Rate Limiting:** Protects write endpoints (e.g. `/api/reset`) with a sliding-window limiter (30 requests/min), returning HTTP 429 with `Retry-After`.
   - **Enterprise Security Headers:** Configured via `vercel.json` with strict Content-Security-Policy (CSP), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `frame-ancestors 'none'`.

3. **Strict TypeScript Migration (Zero `any`):**
   - 100% migrated to TypeScript with `strict: true` and `noUncheckedIndexedAccess: true`.
   - Dedicated domain type definitions in `src/domain/types.ts`.
   - Hand-written runtime type guards (`isUser`, `isProduct`, `isProductsResponse`, etc.) validate all inbound network responses before reaching components.

4. **Loan Application Flow & Status Tracker:**
   - **4-Step Wizard Modal (`LoanApplicationModal.tsx`):**
     1. *Loan Terms:* Principal and tenure sliders bounded by pre-approved limits, with live reducing-balance monthly EMI output.
     2. *Profile & Purpose:* Pre-fills verified applicant name, PAN, monthly income, and existing obligations; captures loan purpose and employer name.
     3. *Documents Checklist:* Validates requirements from `product.requiredDocuments` (payslips, tax forms, bank statements, title deeds) with interactive mock file upload showing file size and verification badge.
     4. *Review & Submit:* Summary table, declaration checkbox, and idempotent submission with focus trapping and dirty-state discard protection (`role="alertdialog"`).
   - **Server-Side Underwriting Gatekeeper (`POST /api/applications`):** Client eligibility is never trusted. The server re-evaluates credit score, FOIR debt ratios, and income multiples against server data; rejects unqualified applications with HTTP 422 and actionable remediation.
   - **Idempotency & Rate Limiting:** Enforces `Idempotency-Key` headers to guarantee zero duplicate submissions upon network retries, with 30 writes/min rate limiting.
   - **Real-Time Status Tracker (`ApplicationTracker.tsx`):** Accessible vertical status stepper (`Submitted` $\rightarrow$ `Under review` $\rightarrow$ `Approved` / `Rejected`) with live timestamps, audit logs, and an interactive **"Fast-forward application ⏩"** control for evaluator demonstration.
   - **Portfolio Activation:** Sanctioned applications issue a sanctioned loan account number (e.g. `LN-XXXX-XXXX`), display a celebration banner, and immediately activate the loan product in user holdings.

6. **Amortization Schedule & Prepayment Simulator:**
   - **Pure Reducing-Balance Amortization Engine (`amortization.ts`):** Exact mathematical schedules for both baseline loan terms and accelerated prepayment scenarios. Seamlessly handles reducing-balance compounding, zero interest rates, prepayment caps, and early balance zeroing.
   - **Prepayment Controls:** Interactive sliders for extra monthly repayments (up to ₹50,000/mo) and dynamic one-time lump-sum contributions assigned to any target month.
   - **Financial Savings Telemetry:** Instant calculation of total interest saved (in ₹ and %), tenure reduction (e.g., *"2 years 4 months earlier"*), and net total repayment outflow.
   - **Interactive SVG Payoff Trajectory Chart:** Hand-built, zero-library SVG comparison visualizer mapping baseline payoff curves against accelerated trajectories, complete with hover/keyboard focus tooltips displaying monthly principal/interest payoff details.
   - **Yearly vs. Monthly Amortization Breakdown:** Toggleable table views summarizing annual debt retirement or paginated 12-month installment schedules.
   - **Client-Side CSV Export:** One-click instant export generating structured RFC-4180 compliant CSV statements (`prasanna-<product>-amortization.csv`) with full header metadata.

7. **Dues Timeline, Severity Classification & Alerts (Phase 13):**
   - **Pure Dues Timeline Engine (`dues.ts`):** Aggregates all upcoming loan EMIs and credit card payment deadlines across active holdings with deterministic calculation relative to current date (or `?today=YYYY-MM-DD` testing parameter).
   - **Severity Tiers & Prioritization:** Categorizes obligations into four strict severity bands:
     - 🔴 `Overdue` (< 0 days): Highest priority alert with crimson warning badge.
     - 🟠 `Urgent` (0–3 days): Impending deadline requiring immediate attention.
     - 🟡 `Soon` (4–7 days): Approaching due date within one week.
     - 🟢 `Upcoming` (> 7 days): Scheduled standard monthly obligation.
   - **Masthead Alert Bell (`MastheadAlertBell.tsx`):** Real-time interactive notification bell in the global masthead showing unread critical/urgent badge counter and an accessible popup tray with direct "Pay now" actions.
   - **Upcoming Dues Telemetry Tile (`UserInfoBar.tsx`):** Fourth dashboard telemetry card displaying top 3 prioritized obligations with live relative countdowns (*"Due in 2 days"*, *"Overdue by 3 days"*).
   - **One-Click Quick Pay Modal (`QuickPayModal.tsx`):** Modal allowing instant settlement with toggle between "Total Due" and "Minimum Due", animated settlement receipt, and live holding balance/due reduction.

8. **Transactions Ledger, Spending Insights, Net Worth & Score Simulator (Phase 14):**
   - **Deterministic Ledger Engine (`seedData.ts`):** Generates 90–180 days of realistic, seeded transactions (`Food`, `Groceries`, `Transport`, `Bills`, `Shopping`, `Health`, `Travel`, `Salary`, `EMI`, `Transfer`). Monthly salary credits around the 1st, loan auto-debits on the 5th matching user debt, credit card settlements on the 20th, student/allowance patterns for Kavya, and starter cash flow for Imran. **Balances mathematically reconcile to the rupee with `accounts.availableBalance` at the end.**
   - **Interactive Transactions Section (`TransactionsSection.tsx`):**
     - Live debounced text search (matches description, merchant ID, amount, and date).
     - Dual dropdown filtering across all 10 transaction categories and credit/debit types.
     - Chronological date grouping headers (*"15 Nov 2026"*, *"01 Nov 2026"*).
     - Accessible 20/page pagination with active page indicators and total record counters.
     - One-click RFC-4180 compliant CSV export (`prasanna-transactions-<userId>.csv`).
   - **Spending Insights Visualizations:**
     - *This Month vs Last Month:* Trajectory comparison card highlighting monthly spend differential and percentage shift (e.g. *"▼ 12.4% Lower spending than previous month"*).
     - *Hand-Built SVG Donut Chart (`SpendingDonutChart.tsx`):* Custom zero-dependency circular arc visualizer with center focus readouts, accessible keyboard/hover segment emphasis, and interactive color-coded category legend.
     - *6-Month Inflows vs Outflows Chart (`IncomeSpendBarChart.tsx`):* Custom SVG grouped bar chart comparing monthly income (Emerald) vs debits (Crimson), with live hover telemetry and complete screen reader text equivalent tables.
   - **Net Worth Telemetry Card (`NetWorthCard.tsx`):** Displays overall financial health ($Assets - Debt$), comparative ratio progress bar, and dual-column itemized breakdown of liquid savings, deposits, investments, loan principal, and credit card usage.
   - **Pure Credit Score Simulator (`scoreSim.ts`, `ScoreSimulatorModal.tsx`):**
     - Models credit bureau score changes from paying off credit card balances (utilization bands: 0–30%, 31–50%, 51–75%, 76%+) and retiring active loan debt.
     - Strict $[-60, +60]$ points delta bounding and prominent credit bureau regulatory disclaimer.
     - Live projected score tier advancement and **real-time newly unlocked loan pre-qualification detection** (re-evaluates underwriting rules on the simulated profile).

9. **Fund Transfer Flow & Card Security Controls (Phase 15):**
   - **4-Step Transfer Wizard (`TransferModal.tsx`):**
     1. *Beneficiary Selection & Management:* Choose from saved payees or create a new payee with inline validation for Indian account numbers (9–18 digits) and RBI IFSC format (`^[A-Z]{4}0[A-Z0-9]{6}$`).
     2. *Amount & Dual Limit Enforcement:* Real-time validation enforcing positive transfer amounts bounded by liquid available balance and rolling 24-hour daily limit (₹1,00,000 max), with a live preview of post-transfer balance.
     3. *Demo OTP Verification & Brute-Force Lockout:* 6-digit OTP verification (`123456`) with strict 3-attempt limit; triggering 3 failed entries enforces a mandatory 60-second security countdown lock.
     4. *Settlement Receipt & Print Stylesheet:* Displays settled transaction reference number (`TRF-YYYYMMDD-XXXXXX`), recipient details, and a dedicated `@media print` layout allowing one-click PDF download / printing.
   - **Atomic Server-Side DB Transaction (`POST /api/transfers`):**
     - Guaranteed zero double-spending: uses row-level locking (`SELECT ... FOR UPDATE`) in Postgres or atomic balance updates in fallback mode.
     - Strict `Idempotency-Key` header enforcement guaranteeing idempotent network retries without duplicate debits.
     - Impossibility of overdrafts (HTTP 422 rejected if amount exceeds available funds).
     - Automatically appends a corresponding debit transaction (`Transfer`) into the user's ledger and updates available balances.
   - **One-Click Pre-Filled Dues Settlement:** Clicking "Pay now" on upcoming loan EMIs or credit card dues automatically pre-configures the transfer wizard with system payee details, pre-filled amounts, and settlement remarks.
   - **Card Controls & Freeze Protection (`CardControls.tsx`):**
     - User-controlled card freeze toggle (`role="switch"`) instantly blocking point-of-sale swipes and online transactions while maintaining active pay actions.
     - International usage toggle restricting overseas billing channels.
     - Dynamic per-transaction spending limit slider (₹1,000 to credit limit) persisted via `/api/cards/settings`.
     - Real-time visual feedback: frozen cards display a crimson **"Frozen"** badge on the dashboard product card and security notices inside details.

10. **Product Experience: Dark Mode, Hand-Built i18n, Command Palette, Staff RM View & PWA (Phase 16):**
    - **Flash-Free Dark Mode System:**
      - Dark theme tokens strictly derived from the Prasanna design system: background `#051322`, card surface `#0A2540`, border `rgba(255,255,255,0.12)`, text `#F8F9FA`, muted text `#94A3B8`, teal accent `#00D4B2`, emerald `#10B981`, and crimson `#EF4444`.
      - Anti-FOUC initialization script executing synchronously in `index.html` `<head>` prior to first layout paint; checks `localStorage` and `prefers-color-scheme: dark` to prevent flash of wrong theme.
      - Persistent masthead toggle button (`☀️ / 🌙`) with full screen-reader label synchronization.
    - **Hand-Built Zero-Library i18n Engine (`src/i18n/`):**
      - Dedicated translation dictionaries for English (`en.json`), Tamil (`ta.json`), and Hindi (`hi.json`).
      - Pure interpolation helper `t(key, params)` supporting dynamic parameters (e.g. `{name}`).
      - Reactive language hook `useTranslation()` synchronizing with URL query state (`?lang=en|ta|hi`), `localStorage`, and updating the root `<html lang="...">` attribute.
      - Google Font typography fallbacks loaded for Tamil (*Noto Sans Tamil*) and Hindi (*Noto Sans Devanagari*).
      - **100% Key Parity Test:** Vitest suite (`i18n.test.ts`) verifies that every key defined in `en.json` is present and translated in `ta.json` and `hi.json`.
      - *Notice:* Machine-assisted Tamil and Hindi translations are provided for demonstration purposes and should be reviewed by a native speaker before production release.
    - **Accessible Command Palette (`Ctrl+K` / `Cmd+K`):**
      - Hand-built modal adhering to W3C ARIA Combobox pattern (`role="combobox"`, `role="listbox"`, `aria-activedescendant`, `aria-autocomplete="list"`).
      - Subsequence fuzzy matching (`fuzzySearch.ts`) querying across Quick Actions (Transfer, Applications, Credit Simulator, Theme, Languages, Reset Data), Customer Profiles (all 7 personas + Staff RM), and Banking Catalog Products.
      - Full keyboard navigation with `ArrowUp` / `ArrowDown`, `Enter` to execute, `Escape` to close, and automated focus restoration to the previously active element upon exit.
    - **Staff Relationship Manager (RM) Portal (`StaffView.tsx`):**
      - Dedicated "Staff (demo)" persona accessible from the User Switcher and Command Palette.
      - Complete customer portfolio overview table listing all 7 customer profiles with real-time deposit balances, KYC compliance badges, and credit bureau tiers.
      - **Automated Loan Eligibility Matrix:** Evaluates underwriting rules across all 6 loan products (Personal, Home, Car, Two-Wheeler, Education, Gold) displaying tick marks (`✓`), crosses (`✗`), or `Held` badges with detailed failure hints on hover/focus.
      - Dynamic filtering by customer name, city, KYC verification status, and credit score tiers.
      - **Credit Underwriting Dossier Drawer:** Slide-over accessible panel displaying computed Debt-to-Income (DTI) ratio, risk scorecard (Low / Moderate / High Risk), mandatory verification checklist, and senior underwriter commentary.
      - Instant **"View as Customer"** switch transitioning the session directly to that customer's dashboard.
    - **Progressive Web App (PWA):**
      - Configured via `vite-plugin-pwa` with manifest (`name: "Prasanna Banking Dashboard"`, `short_name: "Prasanna"`, `theme_color: "#0A2540"`, `background_color: "#051322"`).
      - Workbox service worker caching strategy: Cache-First for web fonts and static SVGs/icons, Stale-While-Revalidate for application assets, and strict `NetworkOnly` with `navigateFallbackDenylist: [/^/api/]` ensuring `/api/*` endpoints are never cached.

11. **"Ask Prasanna" AI Financial Assistant (Phase 17):**
    - **Anthropic Claude Integration (Zero SDK):**
      - Direct `fetch` integration with Anthropic Messages API (`claude-3-5-sonnet-20241022`) using standard HTTP headers (`x-api-key`, `anthropic-version: 2023-06-01`).
      - Persona: Senior Prasanna Financial Advisor with strict boundaries: strictly assists on user financial data, forbids legal/tax advice, prohibits speculating on unverified data, and maintains privacy.
    - **Server-Side Financial Context Injection (`assistant.ts`):**
      - Client-provided context is never trusted; context is constructed server-side directly from verified session database records.
      - Injects liquid balances, fixed deposits, credit card limits/usage, active loan accounts, upcoming prioritized dues, and automated pre-qualification eligibility matrices.
      - Complete cross-tenant data isolation: guaranteed zero leakage or references to other customers.
    - **Enterprise Prompt Sanitization & Rate Limiting:**
      - Rejects payloads exceeding 800 characters and blocks common prompt injection patterns (*"ignore previous instructions"*, *"system prompt"*, *"show other users"*).
      - Strict hourly rate limiting: maximum 10 messages per hour per session, returning HTTP 429 with `Retry-After`.
    - **Intelligent Local Fallback Engine:**
      - If `ANTHROPIC_API_KEY` is not set, dynamically evaluates keyword intents against the user's exact financial context (dues breakdown, specific loan eligibility with FOIR fixes, credit score advancement strategies, and liquidity summaries).
      - Clear visual status banner: `"Demo mode: AI key not configured; responses generated locally"`.
    - **Floating Accessible Chat Drawer (`AssistantChat.tsx`):**
      - Floating launcher button at bottom-right with pulsating status indicator.
      - Collapsible dialog (`role="dialog"`, `aria-modal="true"`) with focus management and `Escape` key dismissal.
      - Pre-canned quick questions chips (*"What are my dues this month?"*, *"Am I eligible for a home loan?"*, *"How can I improve my credit score?"*, *"What is my total account balance?"*).
      - Realistic typing bounce animation and live character counter (`0/800`).
      - Regulatory disclaimer footer: *"AI responses are illustrative. Not financial, tax or legal advice."*

12. **Engineering Quality: Playwright E2E, Storybook, Sentry & Observability (Phase 18):**
    - **Playwright End-to-End Test Suite (`e2e/`):**
      - Automated cross-browser tests configured across **Desktop Chrome (1440x900)** and **Mobile Safari (390x844)** in `playwright.config.ts`.
      - *Loan Application Flow (`loan-application.spec.ts`):* Validates full 4-step wizard, purpose capture, document checklist, declaration check, and live product status tracking.
      - *Fund Transfer Flow (`fund-transfer.spec.ts`):* Tests payee selection, amount limit bounds, demo OTP (`123456`), and settlement receipt generation.
      - *Theme Persistence (`theme-persistence.spec.ts`):* Tests theme toggle switch, `localStorage` persistence, and zero-FOUC reload behavior.
      - *Command Palette (`command-palette.spec.ts`):* Tests `Ctrl+K` shortcut, fuzzy search filtering, keyboard selection, and `Escape` dismissal.
      - *Progressive Web App (`pwa-offline.spec.ts`):* Validates web manifest properties, icons, and theme colors.
    - **Storybook Component Design System (`.storybook/`, `src/stories/`):**
      - Interactive component stories configured with `@storybook/react-vite`:
        - `LoanCalculator.stories.tsx`: Floating and fixed-rate loan configurations with live sliders and rate shock simulation.
        - `AmortizationSchedule.stories.tsx`: Reducing-balance schedule with interactive prepayment sliders and SVG payoff curves.
        - `TimelineDues.stories.tsx`: Alert bell popup with overdue, urgent, and upcoming financial obligations.
        - `SpendingDonutChart.stories.tsx`: Zero-dependency SVG ring chart with segment hover focus and legend telemetry.
        - `TransferModal.stories.tsx`: 4-step transfer modal in standalone design environment.
        - `CommandPalette.stories.tsx`: Accessible combobox search interface.
    - **Error Monitoring & Automated PII Scrubbing (`sentry.ts`, `ErrorBoundary.tsx`):**
      - Configured via `@sentry/react` initialized exclusively when `VITE_SENTRY_DSN` is provided.
      - Strict `beforeSend` privacy filter scrubbing Indian PAN cards (`[REDACTED_PAN]`), bank account numbers (`[REDACTED_ACCOUNT]`), phone numbers (`[REDACTED_PHONE]`), and email addresses from exceptions, breadcrumbs, and extra telemetry.
      - Branded `ErrorBoundary` displaying friendly fallback UI with "Report this issue" and "Reload Application" recovery controls.
    - **Health Check & Telemetry Endpoint (`GET /api/health`):**
      - Public observability endpoint reporting system `uptime` (seconds), database mode (`connected` vs `fallback_in_memory`), process `memory` usage (RSS, heapTotal, heapUsed), version (`1.0.0`), and ISO timestamp.
    - **Session Inactivity Timeout Warning (`SessionTimeoutDialog.tsx`, `useSessionTimeout.ts`):**
      - Automated countdown trigger activating at **28 minutes** (2 minutes prior to 30-minute HMAC session expiration).
      - Modal alertdialog with live mm:ss countdown (*"1:59 remaining"*).
      - **"Extend Session"** control issuing a sliding session refresh to maintain active state without credential re-entry, or automated graceful logout on expiration.

6. **Loan EMI Calculator & Rate Shock Analysis:**
   - Pure reducing-balance mathematical formula: $P \times r \times \frac{(1+r)^n}{(1+r)^n - 1}$.
   - Live interactive sliders for loan principal and tenure with formatted INR outputs (`aria-valuetext`).
   - **Floating Rate Shock Slider:** Allows borrowers to model rate increases from +0.00% to +3.00% in 0.25% increments, calculating the immediate monthly EMI increase and total excess interest paid over the loan term.
   - **Fixed-Rate Guarantee:** Fixed loans clearly display a locked-rate security badge confirming repayment stability.
   - **Non-Eligible Indicative Mode:** Clearly denotes calculations as illustrative when a user does not meet baseline underwriting rules.

5. **Explainable Underwriting & Computed "How to Qualify" Fixes:**
   - Transparent evaluation of KYC verification, minimum age, age at loan maturity, monthly income, credit score thresholds, and 50% FOIR (Fixed Obligation to Income Ratio) limits.
   - For failing criteria, provides exact dynamically computed fixes:
     - *Credit score shortfall:* `"Raise your credit score by 15 points to reach 750"`
     - *Income requirement:* `"Monthly income needs to be at least Rs 40,000"`
     - *FOIR debt capacity:* `"Reduce existing EMIs by about Rs 18,500 per month, or choose a smaller amount"` (computed using reducing-balance formula against the minimum borrowing amount).
     - *KYC Pending:* `"Complete your KYC verification"`

3. **Multi-Product Recommendation Engine (`recommend.js`):**
   - Prioritized 4-tier recommendation logic:
     1. Eligible loan with the lowest indicative rate (Student loans restricted exclusively to students).
     2. Highest-yielding unheld savings account based on numeric sorting rate.
     3. Pre-qualified credit card (strictly requiring KYC Verified and credit score $\ge 700$).
     4. First unheld wealth product.
   - KYC Pending users receive zero loan/card recommendations and an actionable KYC completion notice.

4. **Bi-Directional Pure URL State Synchronization (`urlState.js`):**
   - Deep-linking without external router dependencies: encodes `user`, `tab`, `q`, `interest`, `eligible`, `sort`, `compare` (comma-separated IDs), and `info` (telemetry open/close).
   - Debounced search synchronization (300ms) with `history.replaceState`.
   - Complete input sanitization and fallback to defaults on invalid inputs.
   - One-click "Copy link" button with live screen reader confirmation via `aria-live`.

5. **Side-by-Side Product Comparison:**
   - Dedicated comparison checkbox on every product card.
   - Strict 3-item ceiling with disabled state and screen reader explanation for the 4th item.
   - Sticky bottom tray with item count, name preview, clear action, and compare trigger.
   - Horizontally scrollable comparison table on mobile with sticky first column.

6. **Zero-Dependency Accessible SVG Telemetry (`UserInfoBar.jsx`):**
   - **Credit Utilization Donut:** Custom SVG ring with color-coded risk bands (Emerald $<30\%$, Teal $30-69\%$, Crimson $\ge 70\%$) with text equivalent ("Low / Moderate / High usage").
   - **Bank Balance Stacked Bar:** Multi-segment stacked bar visualizing savings, deposits, and investments (0-value segments omitted).
   - **Loan Progress Bar:** Outstanding balance vs. original loan principal.
   - **Financial Privacy Toggle (`role="switch"`):** Completely unmounts all monetary figures and charts from the DOM when disabled.

7. **Resilient Network Handling & Skeleton States:**
   - Shimmering skeleton cards and info bar loaders during network requests.
   - Granular error boundary handling network timeouts, HTTP non-200 responses, and corrupted JSON payloads with inline retry capabilities.

---

## 🛠️ Tech Stack & Architecture Rationale

| Layer | Technology | Rationale |
|---|---|---|
| **Language** | **TypeScript 5 (Strict)** | Strict mode with `noUncheckedIndexedAccess: true`, zero `any` usage, and runtime type-guard validation for API payloads. |
| **Runtime & UI** | **React 18** | Lightweight component architecture, declarative state management, zero runtime framework overhead. |
| **Build & Tooling** | **Vite** | Instant Hot Module Replacement (HMR) and optimized Rollup bundling yielding a **60.8 kB gzipped JS bundle**. |
| **Styling** | **Pure CSS Variables** | Zero CSS-in-JS runtime tax; native CSS Grid and Flexbox; responsive typography using `clamp()`. |
| **Charts** | **Handcrafted SVG** | Zero heavy chart libraries (saves >150 kB); 100% accessible with semantic labels and text alternatives. |
| **Routing / State** | **Custom URL State** | Pure functional parsing and serialization without bulky third-party router libraries. |
| **Testing** | **Vitest + JSDOM** | Sub-second unit tests and DOM component testing using `@testing-library/react`. |
| **CI / CD** | **GitHub Actions** | Automated typechecking (`tsc --noEmit`), test suites, and production build verification on Node 20. |

### Architecture Data Flow

```mermaid
flowchart TD
    subgraph Data Layer
        PJSON[public/api/products.json]
        UJSON[public/api/users.json]
    end

    subgraph API Layer
        PAPI[src/api/productsApi.js]
        UAPI[src/api/usersApi.js]
    end

    subgraph Pure Business Utilities
        EMI[src/utils/emi.js<br/>Reducing-balance EMI & Rate Shock]
        ELIG[src/utils/loanEligibility.js<br/>FOIR & 7-Stage Underwriting Engine]
        REC[src/utils/recommend.js<br/>4-Stage Recommendation Engine]
        URLS[src/utils/urlState.js<br/>URL Serialization & Sorting]
        FMT[src/utils/format.js<br/>Indian Number Grouping]
    end

    subgraph Presentation Layer
        APP[src/App.jsx]
        UIB[UserInfoBar.jsx<br/>Handmade SVG Charts]
        GRID[ProductGrid.jsx & ProductCard.jsx]
        CALC[LoanCalculator.jsx<br/>Sliders & Stress Test]
        COMP[CompareTray.jsx & CompareModal.jsx]
        DET[ProductDetails.jsx<br/>Native dialog Modal]
    end

    PJSON --> PAPI
    UJSON --> UAPI
    PAPI --> APP
    UAPI --> APP

    APP --> ELIG
    APP --> REC
    APP --> URLS
    ELIG --> EMI
    ELIG --> FMT
    REC --> ELIG

    APP --> UIB
    APP --> GRID
    APP --> COMP
    GRID --> DET
    DET --> CALC
    CALC --> EMI
```

---

## 🏦 Banking Logic Explained

### 1. Reducing-Balance EMI Formula
Loans amortize over fixed monthly installments where interest is charged only on the remaining balance:

$$EMI = P \times r \times \frac{(1 + r)^n}{(1 + r)^n - 1}$$

- $P$: Loan principal amount.
- $r$: Monthly interest rate ($\frac{\text{Annual Rate \%}}{12 \times 100}$).
- $n$: Tenure in months.
- *Edge case handled:* When annual interest rate is $0\%$, $EMI = \frac{P}{n}$.

### 2. Fixed vs. Floating Rates & Rate Shock Analysis
- **Fixed Rates:** The interest rate remains locked throughout the tenure. Monthly cash flow is insulated from monetary policy changes.
- **Floating Rates:** Tied to an external benchmark (e.g. RBI Repo Rate). When macroeconomic conditions induce policy rate hikes, borrowing costs expand.
- **Rate Shock Modeling:** A $+1.50\%$ rate hike on a ₹30,00,000 home loan at $8.50\%$ for 20 years increases the monthly EMI by ₹2,898 and adds over ₹6.95 lakh in extra interest. The dashboard’s rate-shock slider allows customers to stress-test their household budget against such volatility.

### 3. Repayment Burden & 50% FOIR Ceiling
Indian financial institutions enforce a **Fixed Obligation to Income Ratio (FOIR)** ceiling, typically capping total monthly debt commitments at $50\%$ of net monthly income:

$$\text{Max Permissible Monthly EMI} = (\text{Net Monthly Income} \times 0.50) - \text{Existing Monthly EMIs}$$

If the available EMI capacity cannot service at least the product’s minimum loan amount at the applicant’s indicative interest rate, the loan is rejected with a computed EMI reduction target.

### 4. Credit Utilization Ratio (CUR)
Measures revolving credit consumption against total sanctioned limits:

$$\text{Utilization \%} = \frac{\text{Total Revolving Credit Used}}{\text{Total Sanctioned Credit Limit}} \times 100$$

- **Low Usage ($< 30\%$ — Emerald):** Optimal credit health; maximizes credit score accumulation.
- **Moderate Usage ($30\% - 69\%$ — Teal):** Acceptable credit usage; monitored for upward debt creep.
- **High Usage ($\ge 70\%$ — Crimson):** Overleveraged; signals credit stress and depresses credit bureau scores.

### 5. Risk-Based Indicative Pricing
Base interest rates are dynamically adjusted based on applicant credit risk:
- **$\ge 780$:** Base rate $+ 0.00\%$ (Prime Tier)
- **$720 - 779$:** Base rate $+ 0.50\%$ (Standard Tier)
- **$680 - 719$:** Base rate $+ 1.00\%$ (Sub-Prime Tier)
- **$< 680$ or No Score:** Base rate $+ 1.50\%$ (High-Risk Tier)

---

## ♿ Accessibility & Responsive Engineering

- **WCAG 2.1 AAA Contrast:** Replaced standard pastel tones with high-contrast palette values (`#006644` for positive indicators, `#B91C1C` for warnings and debt alerts).
- **Comprehensive Keyboard Navigation:**
  - Full tab traversal through user switcher chips, category tabs, filter toggles, product cards, comparison checkboxes, and sliders.
  - Native `<dialog>` elements enforce built-in focus trapping, Esc key dismissal, and seamless focus restoration to the original trigger upon closure.
- **Screen Reader First:**
  - Dynamic slider updates announce human-friendly rupee strings via `aria-valuetext`.
  - Non-visual alerts for "Link copied" and comparison actions broadcast via dedicated `role="status"` and `aria-live="polite"` containers.
  - Semantic SVG diagrams tagged with `aria-hidden="true"` accompanied by visible, machine-readable descriptive data tables.
- **Motion Accessibility:**
  - Full compliance with `prefers-reduced-motion: reduce`. Disables shimmering effects, popover transforms, and sheet transitions.
- **Zero Horizontal Scrolling:**
  - Exhaustively verified across standard device viewports: **320px, 375px, 768px, 1024px, and 1440px**.
  - Dynamic comparison tray incorporates bottom padding offsets to prevent content obstruction.

---

## 📊 Lighthouse Audit Scores

Audits conducted on the production build using Google Lighthouse:

| Metric | Desktop Score | Mobile Score | Target Threshold | Status |
|---|:---:|:---:|:---:|:---:|
| **Accessibility** | **100** | **100** | $\ge 95$ | ✅ Exceeded |
| **Best Practices** | **100** | **100** | $\ge 95$ | ✅ Exceeded |
| **Performance** | **99** | **99** | $\ge 90$ | ✅ Exceeded |
| **SEO** | **91** | **91** | $\ge 90$ | ✅ Exceeded |
| **Cumulative Layout Shift (CLS)** | **0.000** | **0.000** | $< 0.10$ | ✅ Perfect |
| **Gzipped JavaScript Size** | **60.33 kB** | **60.33 kB** | $< 80\text{ kB}$ | ✅ Passed |

---

## 🧪 Testing & Continuous Integration

The repository features comprehensive automated test coverage spanning mathematical computations, state machines, and end-to-end user workflows:

- **Unit Tests:**
  - `src/utils/emi.test.js`: Verified against standard loan schedules, zero-rate scenarios, and monotonic rate shock increases.
  - `src/utils/recommend.test.js`: Validates all 4 business rules, KYC lockouts, student-exclusive filtering, and showcase user outputs.
  - `src/utils/urlState.test.js`: Validates bi-directional serialization round-trips, null-last sort order, and comparison count capping.
  - `src/utils/loanEligibility.test.js`: Validates 7-stage underwriting and calculated "How to Fix" strings.
- **Integration & Component Tests:**
  - `src/App.test.jsx`: Tests skeleton loading transitions, error boundary retries, category filtering, user switching, loan tri-state regrouping, privacy toggle DOM isolation, and comparison trays.

### Running Tests & Typechecks Locally

```bash
# Execute TypeScript compiler check (strict mode)
npm run typecheck

# Execute test suite (Vitest + JSDOM)
npm test

# Run tests in watch mode
npm run test:watch
```

---

## 💻 Getting Started

### Prerequisites
- Node.js 20 or higher
- npm 9 or higher

### Installation & Local Development

```bash
# Clone the repository
git clone https://github.com/Prasannax14/Banking_Products_Dashboard.git
cd Banking_Products_Dashboard/banking-dashboard

# Install dependencies
npm install

# Start development server
npm run dev
# Dashboard available at http://localhost:5173

# Execute unit and component tests
npm test

# Create optimized production build
npm run build

# Preview production build locally
npm run preview
```

---

## 📂 Project Directory Structure

```
banking-products-dashboard/
├── .github/
│   └── workflows/
│       └── ci.yml               # GitHub Actions CI workflow (Node 20, test, build)
├── docs/
│   └── screens/                 # High-resolution screenshots embedded in README
│       ├── dashboard.png
│       ├── loans-groups.png
│       ├── calculator.png
│       ├── compare.png
│       └── mobile.png
├── banking-dashboard/
│   ├── public/
│   │   ├── api/
│   │   │   ├── products.json    # Catalog with sortRate, sortLimit, originalAmount
│   │   │   └── users.json       # 7 fictional demo profiles with distinct financials
│   │   ├── favicon.svg          # Prasanna Bank brand icon
│   │   ├── og.png               # Open Graph 1200x630 social banner
│   │   └── vercel.json          # SPA rewrite rules
│   ├── src/
│   │   ├── api/
│   │   │   ├── productsApi.js   # Resilient data fetcher with error classification
│   │   │   └── usersApi.js      # User fetcher
│   │   ├── components/
│   │   │   ├── CategoryTabs.jsx
│   │   │   ├── CompareModal.jsx # Comparison table with sticky column on mobile
│   │   │   ├── CompareTray.jsx  # Floating bottom compare action tray
│   │   │   ├── CopyLinkButton.jsx# URL copy button with screen reader announcement
│   │   │   ├── InterestTypeFilter.jsx
│   │   │   ├── LoanCalculator.jsx# EMI and rate shock stress test sliders
│   │   │   ├── Logo.jsx
│   │   │   ├── ProductCard.jsx
│   │   │   ├── ProductDetails.jsx# Native dialog with checklist & calculator
│   │   │   ├── ProductGrid.jsx
│   │   │   ├── RecommendedRow.jsx# Personalized recommendations strip
│   │   │   ├── SearchBox.jsx
│   │   │   ├── SkeletonCard.jsx # Accessible shimmer loading cards
│   │   │   ├── SkeletonInfoBar.jsx
│   │   │   ├── SortSelect.jsx   # 44px native accessible sort selector
│   │   │   ├── UserInfoBar.jsx  # Zero-dependency SVG telemetry charts
│   │   │   ├── UserInfoSwitch.jsx# ARIA switch for financial privacy
│   │   │   ├── UserProfileCard.jsx
│   │   │   └── UserSwitcher.jsx
│   │   ├── test/
│   │   │   └── setup.js         # Vitest JSDOM environment polyfills
│   │   ├── utils/
│   │   │   ├── emi.js           # Pure reducing-balance EMI calculations
│   │   │   ├── emi.test.js
│   │   │   ├── format.js        # Indian currency grouping and formatting
│   │   │   ├── loanEligibility.js # 7-stage underwriting and fix computation
│   │   │   ├── loanEligibility.test.js
│   │   │   ├── recommend.js     # Rule-based financial recommendation engine
│   │   │   ├── recommend.test.js
│   │   │   ├── urlState.js      # Pure URL serialization and product sorting
│   │   │   └── urlState.test.js
│   │   ├── App.jsx              # Application root
│   │   ├── App.test.jsx         # Full integration & UI tests
│   │   ├── index.css            # Responsive styles and design tokens
│   │   └── main.jsx
│   ├── scripts/
│   │   ├── audit.mjs            # Headless Lighthouse audit runner
│   │   └── capture-screens.mjs  # Headless Chrome screenshot capture script
│   ├── index.html               # Meta tags, preloads, and Open Graph cards
│   ├── package.json
│   ├── vercel.json
│   └── vite.config.js           # Vitest and build configuration
└── README.md
```

---

## 🔮 What I Would Build Next

1. **Detailed Loan Amortization Schedule & PDF Export:**
   - Interactive breakdown of principal vs. interest payoff per month/year with pre-payment simulation and downloadable amortization schedules.
2. **Multi-Currency & International Grouping Switch:**
   - Seamless conversion between Indian Lakh/Crore systems and international Millions/Billions format for global banking portfolios.
3. **WebAuthn Biometric & Simulated KYC Onboarding:**
   - Interactive modal simulating document upload, selfie liveness checks, and instant KYC status upgrade for pending profiles like Imran.
4. **Live Rate Feed Integration:**
   - WebSocket integration connecting to central bank repo rate APIs to demonstrate real-time floating-rate shocks across user accounts.

---

## ⚖️ Disclaimer

All data, account balances, PAN numbers, credit scores, and customer profiles presented in this application are **entirely fictional** and generated solely for product demonstration and software engineering portfolio evaluation. Masked PAN numbers and simulated financial profiles do not represent real persons or institutions. Nothing contained in this project constitutes financial, investment, legal, or lending advice.

