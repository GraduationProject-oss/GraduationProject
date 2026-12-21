# Pharma Finder

Pharma Finder helps a patient in Sohag find a medication that is out of stock nearby: the patient sends one request, eligible pharmacies receive it, pharmacies that have the medicine respond with a reservation duration, and the patient picks a pharmacy, contacts it, completes the request, and rates it. The same request is visible in the patient app, the pharmacy dashboard, and the admin dashboard.

Graduation project, first release limited to Sohag Governorate.

## Start here

**Web and API handoff, 21 December 2026.** Follow the [Render and Vercel deployment steps](delivery-plan/deploy.md) to host it. See the [Node.js release guide](delivery-plan/release.md) for configuration, tests, migrations and remaining external checks. Follow the [five steps to start](delivery-plan/README.md#where-to-start), then use the [milestones](delivery-plan/milestones.md) and [acceptance tests](delivery-plan/acceptance.md) to check each handoff.

| Area | What is available | Next check |
|---|---|---|
| Design | [46 screens](screens/README.md) and a [static prototype](design/html/index.html) | Resolve [design and API differences](delivery-plan/decisions.md#design-and-api-differences) with UX |
| Web | Live pharmacy and admin sign-in, pharmacy onboarding, profile and weekly hours, patient account management. Pharmacy request notifications with unread filtering and bulk read, live pharmacy inbox with Push and email deep links, availability responses with withdrawal, active responses with countdowns, request history, admin Drug Requests list and detail | Configure Firebase Web Push and finish the remaining [Phase 3](delivery-plan/acceptance.md#phase-3-verification) and [Phase 4](delivery-plan/acceptance.md#phase-4-verification) checks |
| Backend | Accounts and profiles, pharmacy onboarding, medication search and correction, prescription upload, request creation and reads, distribution to eligible pharmacies with Push and email, pharmacy responses and ranking, reservation, completion, cancellation, expiry and ratings, admin analytics, reviews, settings, delivery log, CSV exports and patient email recovery | Connect FastAPI, Cloudinary, FCM and SMTP in the team environment |
| Flutter and AI | Model and service [examples](delivery-plan/fixtures/) | Deliver a runnable Flutter app and FastAPI service. Neither implementation is present here yet |

## Run locally

Use Node.js 22+ and npm. Run each block from the repository root in a separate PowerShell terminal. Existing environment files are preserved.

### 1. Inspect the mock dashboards

```powershell
Set-Location web
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm ci
npm run dev
```

Set `NEXT_PUBLIC_DATA_SOURCE=mock` in `web/.env.local` before starting. Open [sign-in](http://localhost:3001/sign-in). Use `pharmacy@example.com` or `admin@example.com` with any nonempty test password. In the admin dashboard choose **طلبات الأدوية**. See the [Web guide](web/README.md) for expected results and contract updates.

### 2. Configure the API

Use a development PostgreSQL database. Copy the template once.

```powershell
Set-Location backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `backend/.env` before installing dependencies. Set `DIRECT_URL` for Prisma CLI and seed, `DATABASE_URL` for the running API, and separate JWT secrets. The team’s Supabase example uses ports 5432 and 6543 respectively. Keep credentials private.

### 3. Prepare a development database and check health

Continue in the backend terminal. Confirm the database target first. Migrations change its schema. Seeding writes demo accounts, settings and schedules, including updates on repeat runs. Skip seeding on an existing shared database unless a refresh is intended.

```powershell
npm ci
npm run db:deploy
npm run db:seed
npm test
npm run dev
```

Open [API health](http://localhost:3000/api/health) and check that `checks.database` is `ok`. See the [Web guide](web/README.md#switch-to-the-integration-api) to sign in with the API and verify the onboarding flow. Run the database-writing accounts and requests tests with `$env:RUN_ACCOUNT_INTEGRATION='1'`, `$env:RUN_REQUEST_INTEGRATION='1'` and `npm test` against an isolated, migrated PostgreSQL database. The `npm run test:integration` helper in `backend` migrates and seeds a disposable local `pf_test_*` database supplied through `TEST_DATABASE_URL`.

## Where everything is

| Path | What it is |
|---|---|
| [`delivery-plan/`](delivery-plan/) | The delivery plan: one file per team plus the shared product documents |
| [`delivery-plan/openapi.yaml`](delivery-plan/openapi.yaml) | The API contract (OpenAPI 3.0.3). The single source of truth for endpoints, payloads, errors, pagination, and auth |
| [`delivery-plan/erd.md`](delivery-plan/erd.md) | The canonical database ERD. Supersedes the older ERD and table lists in the product document |
| [`delivery-plan/state-machine.md`](delivery-plan/state-machine.md) | Request and response states, transitions, who may trigger each one |
| [`delivery-plan/decisions.md`](delivery-plan/decisions.md) | Decision log: what is still open, what it blocks, what is proposed |
| [`delivery-plan/milestones.md`](delivery-plan/milestones.md) | The five delivery phases with the milestone and estimate template the team fills in |
| [`delivery-plan/fixtures/`](delivery-plan/fixtures/) | Synthetic JSON examples for Web, Flutter and AI |
| [`delivery-plan/acceptance.md`](delivery-plan/acceptance.md) | Test steps, timing, expected results and a reporting example |

## Read the docs in this order

1. **[delivery-plan/README.md](delivery-plan/README.md)** — team ownership, the five phases, handoffs, the end-of-phase test, and the cross-team acceptance test. Start here.
2. **[delivery-plan/Pharma Finder.md](delivery-plan/Pharma%20Finder.md)** — the product documents: BRD, SRS, and the original technical design. Cite sections as `BRD §n`, `SRS §n`, or `TD §n`; each document restarts its numbering.
3. **[delivery-plan/openapi.yaml](delivery-plan/openapi.yaml)** — the planned API behavior. This contract takes precedence over historical endpoint examples.
4. **[delivery-plan/erd.md](delivery-plan/erd.md)** and **[delivery-plan/state-machine.md](delivery-plan/state-machine.md)** — the data model and the request lifecycle to implement.
5. **[delivery-plan/decisions.md](delivery-plan/decisions.md)** — read before designing a screen or an endpoint that touches location, expiry, language, or admin permissions.
6. Your own team file: [UX](delivery-plan/UX.md), [Web](delivery-plan/WEB.md), [Backend](delivery-plan/BE.md), [Flutter](delivery-plan/FL.md), [AI](delivery-plan/AI.md).

## Working in this repository

- Work on a branch and open a pull request; do not commit directly to `main`.
- Task IDs (`UX-01`, `BE-06`, `WEB-11`, `FL-09`, `AI-03`) are stable references. Use them in branch names, pull request titles, and project-board items so a task, its code, and its review stay linked.
- Documentation changes that change a contract (an endpoint, a field, a state, an error code) must update `openapi.yaml` in the same pull request.
- Anything marked `TODO(team)` in these documents is deliberately blank: a date, a link, an owner, or a decision that only the project lead and the team can fill in. Do not fill one in by guessing.
- Keep [Figma links](delivery-plan/UX.md) and [phase dates](delivery-plan/milestones.md) open until the team supplies them. Mock work can proceed using the checked-in designs and fixtures.
