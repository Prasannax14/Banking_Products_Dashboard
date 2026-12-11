# Features Matrix

All people, accounts, balances, loans, and transactions in Prasanna are fictional. Every feature runs through the real path (`UI -> API -> Store -> UI refresh`). Vercel Hobby limits deployments to 12 functions, so all API routes run through one router function (`api/[...path].ts`) dispatching to `server/handlers/*`.

| Feature | Where the user starts it | Code path | Persisted where | Verified by which test | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Health check & mode detection | Automatic on load | `api/[...path].ts` -> `server/handlers/health.ts` -> `src/App.tsx` | N/A (env inspection) | `server/__tests__/health.test.ts` | Real |
| Customer picker & Staff (demo) session | Account menu -> Switch customer / Staff view | `Masthead.tsx` -> `POST /api/session` -> `server/lib/session.ts` | Signed `httpOnly` cookie | `server/__tests__/api.test.ts`, `tests/e2e/functions.spec.ts` | Real (no passwords by design) |
| Sign out & session expiry warning | Account menu -> Sign out / 30-min banner | `Masthead.tsx` -> `DELETE /api/session` | Cookie cleared | `tests/e2e/functions.spec.ts` | Real |
| Hero summary & Net Worth | Dashboard top | `HeroCard.tsx`, `NetWorthCard.tsx` -> `GET /api/summary` -> `src/domain/summary.ts` | Postgres / Memory store | `domain.test.ts`, `api.test.ts`, `functions.spec.ts` | Real |
| Hide amounts privacy toggle | Hero eye button | `HeroCard.tsx` -> `src/App.tsx` | React state (removes amounts from DOM) | `tests/e2e/functions.spec.ts` | Real |
| Category tabs, search, sort & loan filters | Toolbar | `Toolbar.tsx` -> `src/App.tsx` -> `src/domain/urlState.ts` | URL query string | `domain.test.ts`, `functions.spec.ts` | Real |
| Loan eligibility & grouping | Loans tab & Product details | `checkLoanEligibility` (`src/domain/eligibility.ts`) & `GET /api/summary` | Server-computed | `domain.test.ts`, `functions.spec.ts` | Real |
| EMI calculator & amortization schedule | Product card -> View details / Apply | `ProductDetailsDialog.tsx` -> `calculateEmi`, `buildAmortizationSchedule` | Computed + CSV export | `domain.test.ts`, `functions.spec.ts` | Real |
| Loan application (4-step) & tracker | Hero / Rail / Card -> Apply | `LoanApplicationDialog.tsx` -> `POST/PATCH /api/applications` -> `server/lib/store.ts` | `applications` & `holdings` tables | `api.test.ts`, `functions.spec.ts` | Simulated-by-design (demo back-office fast-forward & no file upload) |
| Fund transfer & beneficiaries | Hero / Rail / Pay now | `TransferDialog.tsx` -> `POST /api/beneficiaries`, `POST /api/transfers` | `beneficiaries`, `transfers`, `accounts`, `transactions` | `api.test.ts`, `functions.spec.ts` | Simulated-by-design (no external payment rail; fixed demo OTP `123456`) |
| Transactions, spending insights & statement | Rail -> Transactions / Statement | `TransactionsDialog.tsx` -> `GET /api/transactions` | `transactions` table + CSV/print | `api.test.ts`, `functions.spec.ts` | Real |
| Credit Score Simulator | Net Worth -> Simulate Score | `ScoreSimulatorDialog.tsx` -> `simulateCreditScore` | Ephemeral what-if | `domain.test.ts`, `functions.spec.ts` | Simulated-by-design (illustrative bounded ±60 model) |
| Card controls (freeze, intl, limit) | Rail -> Card controls | `CardControlsDialog.tsx` -> `GET/POST /api/cards/settings` | `card_settings` table | `api.test.ts`, `functions.spec.ts` | Real |
| Product comparison (up to 3) | Card Compare checkbox -> Compare now | `ProductCard.tsx`, `CompareDialog.tsx` | URL query string (`compare=`) | `domain.test.ts`, `functions.spec.ts` | Real |
| Command palette (`Ctrl/Cmd+K`) | Masthead search pill or `Ctrl/Cmd+K` | `CommandPaletteDialog.tsx` | N/A | `tests/e2e/functions.spec.ts` | Real |
| Theme (Light / Dark / System) | Account menu -> Theme | `index.html` + `src/App.tsx` | `localStorage` (`prasanna_theme`) | `tests/e2e/layout.spec.ts`, `functions.spec.ts` | Real |
| Language (EN / TA / HI) | Account menu -> Language | `src/i18n/translations.ts` | URL (`lang=`) | `translations.test.ts`, `functions.spec.ts` | Real |
| Ask Prasanna assistant | Bottom-right FAB | `AssistantDialog.tsx` -> `POST /api/assistant` | Ephemeral chat (10/hr rate limit) | `api.test.ts`, `functions.spec.ts` | Simulated-by-design (offline rule-based fallback when `ANTHROPIC_API_KEY` is unset) |
| Offline detection & no `/api` caching | Browser offline event | `vite.config.ts` (Workbox `NetworkOnly`), `src/App.tsx` | N/A | `tests/e2e/functions.spec.ts` | Real |
| Demo data reset (per-user) | Account menu -> Reset demo data | `POST /api/reset` -> `store.resetUser` | Resets current user tables | `api.test.ts`, `functions.spec.ts` | Real |
| Staff (demo) read-only view | Account menu -> Staff view | `StaffOverviewPanel.tsx` -> `GET /api/staff/overview` | Read-only from `users` | `api.test.ts`, `functions.spec.ts` | Real |
