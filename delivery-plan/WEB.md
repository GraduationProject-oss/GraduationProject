# Pharma Finder Frontend Web Team

The website supports patient registration, sign-in and account access alongside the pharmacy and admin dashboards. All three roles use shared components and an API client built with Next.js, TypeScript, Tailwind CSS and Shadcn UI.

[Delivery plan](README.md) · [Local Web setup](../web/README.md) · [Design gaps](decisions.md#design-and-api-differences) · [Acceptance tests](acceptance.md)

## Phase 1 — User Journeys and Integration Contracts

### WEB-01 · Set up the application and role-based navigation

> **Status:** The shared RTL dashboard layout, role navigation, form components and API client are implemented. Live test accounts verified role routing, denial and token renewal. The shared location picker accepts coordinates and device location, on a MapLibre map with free OpenFreeMap tiles and the project style in `web/public/map/`.

Set up both dashboard layouts, shared form, table, and map components, and the API client. Give pharmacy and admin their own routes and handle loading, access denied, and session expiration.

**Acceptance criteria** Each test account opens its own dashboard. An expired session redirects to sign-in.

**Reference** SRS §§1, 5, Technical Design §§5, 7

### WEB-02 · Build screens against the mock API contract

> **Status:** In progress. `NEXT_PUBLIC_DATA_SOURCE=mock|api` selects the data source and `npm run gen:api` generates types from OpenAPI. The pharmacy inbox and admin Drug Requests pages render fixtures. The account screens support mock data and the live API. The shared fixture comparison on a Flutter device remains open under AT-01.

Use Backend’s sample profiles, requests, responses, and metrics. Include two pharmacies, a request with two responses, a request with no response, and an empty admin view.

**Acceptance criteria** Both developers can run their flows with mock data and switch the data source through environment configuration.

**Reference** SRS §9, Technical Design §3

## Phase 2 — Accounts and Profiles

### WEB-03 · Implement shared sign-in, patient registration and pharmacy account creation

Patients can open `/register` from `/sign-in`, create an account by email or phone and land on `/account`. Verify sign-in in both directions with [FL-03](FL.md#fl-03--implement-account-registration-sign-in-and-session-handling). Keep pharmacy onboarding at `/first-sign-in` and restrict staff dashboards to their respective roles.

> **Status:** Implemented and verified locally. Browser testing covered live sign-in, role denial, session renewal, pharmacy creation, accepted and rejected email delivery, and first-login password replacement. The retry path passed API testing. The team SMTP configuration is pending. See [Phase 2 verification](acceptance.md#phase-2-verification).

Route staff to their respective dashboards after sign-in. Add an admin form for creating pharmacy accounts. Show account creation and credential delivery outcomes, and handle duplicate email or phone numbers and delivery failure.

**Acceptance criteria** The pharmacy can sign in with the credentials issued by the admin, and the admin can see and follow up on a delivery failure.

**Reference** FR-02, UC-07, UC-10

### WEB-04 · Edit the pharmacy profile and operating hours

> **Status:** Implemented. Browser testing verified the saved address, coordinate pin and weekly closure after reload. The API tests cover invalid schedules and overnight hours. Pin selection uses MapLibre and OpenFreeMap and needs no key. The admin request detail shows the patient's pin and the responding pharmacies on the same map. See [Phase 2 verification](acceptance.md#phase-2-verification).

Connect the profile form to Backend and use the shared MapLibre map for pin selection. Allow editing contact details, address, and each day’s hours, including closures. Show time and coordinate errors next to the relevant fields.

**Acceptance criteria** Saved location, phone numbers, hours, and closed days are visible after reloading.

**Reference** FR-13, UC-09

## Phase 3 — Search, Prescriptions, and Request Distribution

### WEB-05 · Receive requests and open notifications

> **Status:** Implemented. The inbox lists received requests with filters, paging and a 30-second refresh while visible, and `/pharmacy/inbox/{requestId}` opens one request from Push or email after the session check. Web Push asks for permission, registers and renews the FCM token, removes it on sign-out, and stays optional. Browser testing verified the email deep link and the out-of-range pharmacy's empty inbox. Push awaits the team's Firebase configuration. See [Phase 3 verification](acceptance.md#phase-3-verification).

Display the eligible pharmacy’s inbox and request details. Handle Web Push permission, FCM token registration and renewal, and opening details from Push or email after verifying the session.

**Acceptance criteria** The pharmacy can reach the correct request through both channels. The inbox still works if Push permission is denied.

**Reference** FR-03, FR-06, UC-08

### WEB-06 · Monitor requests from the admin dashboard

> **Status:** Implemented and verified in the browser against the live API. The list filters by status, medication name or full ID and Cairo dates, pages with the API cursor and labels each row with a distinguishable code. The detail page shows the full ID with copy, the request state and every response, including expired ones, and the review.

Connect the Drug Requests page to the request list and detail APIs. Show ID, medication, creation time, status and responses the admin can access. The mock list currently truncates both IDs to `aaaaaaaa`. Make each request distinguishable and expose the full ID in details. Cover empty results and retrieval failures.

**Acceptance criteria** The admin can find the test request and see the same status as the API after a refresh.

**Reference** SRS Admin, Technical Design §7

## Phase 4 — Responses, Reservations, and Request Closure

### WEB-07 · Submit an availability response and manage active responses

> **Status:** Implemented and verified in the browser against the live API. The inbox detail offers the five durations, disables the button while sending and reuses one `Idempotency-Key`. A double click recorded one offer. A request that closes while the page is open is reloaded. Active responses show KPIs, the server expiry time, a live countdown and the patient's reservation, and drop an offer at its deadline. An active, unselected offer can be withdrawn after confirmation.

Offer 30 minutes, 1 hour, 2 hours, 4 hours, and 24 hours. Submit the contract’s duration unit and display the server’s expiration time in the active list. Handle repeat clicks and requests that close while the page is open. Under DEC-14, test withdrawal of an active offer and rejection after selection.

**Acceptance criteria** Repeated submission yields one response. After expiration, the response leaves the active list and stays out after a refresh.

**Reference** FR-07, FR-14, UC-08

### WEB-08 · Refresh request details after patient selection

> **Status:** Implemented. Inbox, active responses and history read server state and refresh every 30 seconds while visible. The browser showed a patient's selection, then their cancellation, in the active list, inbox detail and history, and the response form was no longer offered. The admin request detail shows withdrawn offers, the cancellation reason and the expiry time.

Use server state for requests and responses. Update actions after reservation, completion, cancellation, or expiration. Refetch if a pharmacy attempts an action that has become unavailable.

**Acceptance criteria** Patient cancellation appears in both dashboards, and the pharmacy can no longer submit a response to the closed request.

**Reference** FR-08, FR-10, FR-11, FR-14

## Phase 5 — Administration, Measurement, and Release

### WEB-09 · Manage users, pharmacies, and platform activity

> **Status:** Implemented. Users and pharmacies support search, suspension and reactivation. Reviews shows the scope summary, star distribution, low-rating and comment tabs, and pharmacy and date filters. Notifications shows delivery KPIs and filters by channel, status, recipient type and full request ID, and links a failed credentials email to the pharmacy retry. Settings edits the contract fields for ADMIN and SUPER_ADMIN and is read-only for SUPPORT. Reading was verified in the browser against the live API, and the populated log and saving were verified with mock data. Hiding comments, notification read status and editing role permissions stay deferred under DEC-16.

Implement user search, suspension, reactivation, and pharmacy status management. Connect the Reviews, Notifications, and Settings pages to the approved actions and data for each permission. Show the result against the affected record. Follow DEC-06 for admin permissions and DEC-16 for unsupported design actions.

**Acceptance criteria** An admin can find, suspend, and reactivate a user and verify that a pharmacy’s status matches its eligibility to receive requests.

**Reference** UC-10, UC-12, BRD §6, Technical Design §7

### WEB-10 · Show analytics and generate reports

> **Status:** Implemented. The dashboard shows users, active pharmacies, requests and first-response time for 7 days, 30 days or the current year. It also shows a labelled status bar with success and completion rates, medication rankings and the most active pharmacies. Analytics and reports takes a Cairo date range and shows requests and performance, users, pharmacies, medications and project impact. It downloads the CSV for the same period. Undefined rates show "No data". Both pages render only in the browser because the period starts from today's date. Verified in the browser against the live API, with the CSV checked through the web proxy. The day-by-day charts in the design have no contract field and stay deferred under DEC-16.

Connect user, pharmacy, request, drug, and performance views to the shared metrics definitions. Show reporting periods, units, and missing data. Pass the required `from` and `to` timestamps to both endpoints and handle `text/csv` separately from JSON. Check the [worked example](acceptance.md#3-verify-metrics-by-hand).

**Acceptance criteria** Dashboard and report values for the same period match Backend’s reference sample, including a period with no requests.

**Reference** FR-12, UC-11, BRD §9 and success metrics

### WEB-11 · Deliver the integrated web build

> Local build and pharmacy notification workflow verified. See the [release handoff](release.md) for remaining hosted and device checks.

Deploy to Vercel and connect to the integration environment over HTTPS. Test sign-in, notification deep links, saving, and reports in desktop and mobile-width browsers.

**Acceptance criteria** Complete a pharmacy journey from account creation through a response that appears in the patient app, and record the admin test results.

**Reference** SRS §§12–13, Technical Design §10
