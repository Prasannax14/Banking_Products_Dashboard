# Prasanna — Banking Products Dashboard

> **Disclaimer**: All people, accounts, balances, loans, and transactions in this application are completely **fictional**. Nothing here constitutes financial, investment, or legal advice.

A portfolio-grade, responsive demo banking dashboard built from scratch with **React 18**, **TypeScript (strict)**, **Vite 5**, **plain CSS design tokens**, and **Vercel serverless functions** backed by **PostgreSQL** (`@neondatabase/serverless`) with an automatic in-memory fallback for local development.

**Live demo**: Deploy to Vercel (see [Deploy Checklist](#deploy-checklist) below).

---

## Screenshots

| Desktop Light (1440px) | Desktop Dark (1440px) |
| :---: | :---: |
| ![Desktop Light](screenshots/p5/light-1440.png) | ![Desktop Dark](screenshots/p5/dark-1440.png) |

| Mobile Light (390px) | Mobile Dark (390px) |
| :---: | :---: |
| ![Mobile Light](screenshots/p5/light-390.png) | ![Mobile Dark](screenshots/p5/dark-390.png) |

---

## Key Features

- **7 Fictional Customer Profiles + Staff (demo) View**: Instant customer picker (no passwords, by design for demo exploration) plus a read-only Staff overview.
- **Live Server-Side Eligibility & Loan Grouping**: Loans are grouped into *Your active loans*, *You can apply for*, and *Not available right now* with computed fix hints.
- **Interactive Calculators & Amortization**: Amount, tenure, and floating rate-rise sliders (`calculateEmi`), prepayment simulator (`extraMonthly` & `lumpSum`), and CSV export.
- **4-Step Loan Application & Tracker**: Validates steps, enforces idempotency and server-side eligibility/limits, supports demo fast-forward and withdrawal.
- **Fund Transfers & Ledger**: Beneficiary management (account 9–18 digits, IFSC validation), ₹1,00,000 daily limit, overdraft protection, fixed demo OTP `123456` (3-attempt 60s lock), atomic balance update, and printable receipt.
- **Transactions, Spending Insights & Statement**: 90-day deterministic ledger reconciled to `availableBalance`, category breakdown, CSV export, and print stylesheet.
- **Credit Score Simulator**: Illustrative ±60 pt model with utilisation bands and live loan eligibility re-evaluation.
- **Card Controls, Compare Tray (max 3), Command Palette (`Ctrl/Cmd+K`), Ask Prasanna Assistant, i18n (`EN`/`TA`/`HI`), Light/Dark/System Theme, & PWA Offline Banner**.

---

## Architecture

Vercel Hobby limits deployments to 12 functions, so all API routes run through one router function (`api/[...path].ts`), which dispatches to lazy-loaded handlers in `server/handlers/` backed by shared helpers in `server/lib/`.

```mermaid
flowchart LR
  UI["React 18 + TS UI (Lazy Dialogs)"] -->|fetch + httpOnly cookie| Router["api/[...path].ts (Single Vercel Function)"]
  Router --> Handlers["server/handlers/* + server/lib/*"]
  Handlers -->|Pure Domain Logic| Domain["src/domain/* (EMI, Eligibility, Summary)"]
  Handlers -->|DATABASE_URL set| PG["Postgres (@neondatabase/serverless)"]
  Handlers -->|DATABASE_URL unset| Mem["MemoryBankStore (Demo Banner)"]
  Handlers -->|ANTHROPIC_API_KEY| Claude["Anthropic Messages API / Offline Fallback"]
```

---

## Data Model

PostgreSQL schema in `db/schema.sql`:
- `users`: 7 fictional profiles (demographics, income, credit score, existing EMI, KYC status).
- `holdings`: product holdings per user (`Active` / `Pending`).
- `accounts`: `available_balance`, `fixed_deposits`, `investments`, `credit_limit`, `credit_used`.
- `loans`: active loan `outstanding`, `emi`, `remaining_months`, `due_in_days`.
- `applications`: loan applications with `idempotency_key` and status lifecycle.
- `beneficiaries`, `transfers`, `transactions`: transfer beneficiaries, idempotent transfers, and reconciled 90-day ledger.
- `card_settings`: `frozen`, `international_enabled`, `per_transaction_limit`.

---

## Banking Logic Explained

1. **Fixed vs Floating Interest**: Fixed loans lock the interest rate for the entire tenure; floating loans track a benchmark rate and include a rate-rise stress slider in the calculator.
2. **EMI Formula**: `EMI = P · r · (1 + r)^n / ((1 + r)^n − 1)` where `r = annualRate / 12 / 100` (or `P / n` at 0%), rounded to `₹1`.
3. **Amortization & Prepayment**: Each month computes `interest = balance × r`, applies scheduled principal plus `extraMonthly` and `lumpSum`, and closes the final month to exactly `₹0`.
4. **50% Repayment-Burden Rule**: Total monthly EMIs (`existingEmi + newEmi`) cannot exceed 50% of `monthlyIncome`. Maximum eligible loan amount is `min(productMax, incomeMultiple × income, principalForRemainingEmiCapacity)` rounded to `₹100`.
5. **Credit Utilisation**: `(creditUsed / creditLimit) × 100`, banded into `0–30%`, `31–50%`, `51–75%`, and `76%+`.
6. **Indicative Rates**: Product base rate + credit score tier (`780+`: `+0%`, `720–779`: `+0.50%`, `680–719`: `+1.00%`).

---

## Security & Accessibility Notes

- **Sessions**: HMAC-SHA256 signed `httpOnly`, `SameSite=Lax`, `Secure` (in HTTPS/production) cookie with 30-minute sliding expiry.
- **Authorisation & Integrity**: Every customer endpoint ignores client-supplied user IDs and scopes strictly to the session user; staff endpoints reject customers (`403`) and customer endpoints reject staff (`403`).
- **Headers & CSP**: Configured in `vercel.json` with `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and a hashed-script CSP.
- **Rate Limiting**: 30 writes/min per session (`429` + `Retry-After`) and 10 assistant questions/hour/session.
- **Accessibility**: 44px tap targets, `16px+` inputs, `prefers-reduced-motion` support, semantic landmarks, keyboard navigation (`Ctrl+K`, `Esc` focus return), and zero `@axe-core/playwright` color-contrast violations across 320–1440 px in light and dark mode.

---

## Testing & Quality Gates

- **Unit & API Tests (Vitest)**: 28 tests across `server/__tests__/health.test.ts`, `src/i18n/translations.test.ts`, `src/domain/__tests__/domain.test.ts`, and `server/__tests__/api.test.ts`.
- **E2E Functional Tests (Playwright)**: 12 tests (`tests/e2e/functions.spec.ts`) across desktop (1280×800) and mobile (390×844).
- **E2E Layout & A11y Tests (Playwright + Axe)**: 11 tests (`tests/e2e/layout.spec.ts`) across 320, 390, 768, 1024, and 1440 px in light and dark mode.
- **CSS Token Gate**: `npm run check:css` verifies zero hard-coded colours outside `src/styles/tokens.css`.

### Lighthouse Scores (`vite preview`)

| Preset | Performance | Accessibility | Best Practices | SEO |
| :--- | :---: | :---: | :---: | :---: |
| Mobile | 96 | 97 | 96 | 91 |
| Desktop | 99 | 97 | 96 | 91 |

---

## Environment Variables

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | Production | Neon/Postgres connection string (falls back to in-memory demo store when unset) |
| `SESSION_SECRET` | Production | HMAC-SHA256 signing key for session cookies (ephemeral random key in local dev) |
| `ANTHROPIC_API_KEY` | Optional | Enables live Claude responses in Ask Prasanna (falls back to rule-based offline answers) |
| `ANTHROPIC_MODEL` | Optional | Defaults to `claude-sonnet-5-5` |
| `VITE_SENTRY_DSN` | Optional | Client error reporting DSN |
| `SENTRY_AUTH_TOKEN` | Optional | Source map upload token |

---

## Deploy Checklist

1. Create a PostgreSQL database (e.g. Neon) and copy its connection string.
2. In Vercel project settings, set `DATABASE_URL` and `SESSION_SECRET` (and optionally `ANTHROPIC_API_KEY`).
3. Run the schema and seed against your database:
   ```bash
   npm run db:seed
   ```
4. Redeploy on Vercel.
5. Verify `/api/health` returns `{"ok":true,"mode":"database",...}`.
6. Make a demo transfer on the live site, perform a full page reload, and confirm the updated balance and ledger transaction persist.

---

## Decisions and Trade-offs

- **Customer Picker vs Passwords**: Uses a frictionless customer picker with signed server cookies so reviewers can test all 7 financial personas immediately without credential setup.
- **Plain CSS + Design Tokens**: Avoids runtime CSS-in-JS and UI library bloat, keeping the initial gzipped JS bundle around ~64 kB while enforcing strict token discipline via `scripts/check-css.mjs`.
- **In-Memory Fallback**: Allows local development, CI, and Playwright E2E to run with zero external database setup while clearly displaying the demo-mode banner.

## What I Would Do Next

- Add multi-currency / FX wallet simulation and real-time webhook notifications for loan disbursements.
- Expand Playwright E2E to run against an ephemeral Postgres container in CI in addition to the in-memory store.
- Have a native Tamil and Hindi speaker review the machine-assisted translations in `src/i18n/translations.ts`.
