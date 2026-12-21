# Pharma Finder Backend Team

The team owns the database, authorization, request state, response ranking, and integrations. One of the two Backend developers can start with accounts and requests, while the other starts with distribution, AI, and notifications, then analytics.

[Delivery plan](README.md) · [Schema gaps](erd.md#schema-work-before-integration) · [Decisions](decisions.md) · [Acceptance tests](acceptance.md)

## Phase 1 — User Journeys and Integration Contracts

### BE-01 · Deliver the API contract and sample data

> **Status** — The [contract](openapi.yaml) and [sample data](fixtures/) exist. Complete the cross-client check in AT-01.

Verify the documented endpoints for search, inbox, response selection, pharmacy profiles, administration and reports. Specify duration, distance, timestamp, error formats, and role-specific fields. Share success, empty, and conflict examples with Web, Flutter, and AI.

**Acceptance criteria** Both clients can display the same request with two responses, interpret 30 minutes correctly, and run request examples before the live service is ready.

**Reference** SRS §§5, 9, Technical Design §3

### BE-02 · Design the data model and request states

> **Status:** ✅ Done — `backend/prisma/schema.prisma` follows erd.md; the init migration (with CHECK constraints) and the RLS migration run on an empty PostgreSQL; `npm run db:seed` (re-runnable) links a patient, a request with two responses, a completed request with its selected pharmacy, and a review. Service area, radius, and timeout live in `system_settings`. Applied and seeded on the team Supabase project (eu-west-1) on 2026-12-09; the RLS migration covers 11 application tables plus `_prisma_migrations`. Follow the [development setup](../README.md#3-prepare-a-development-database-and-check-health) before applying migrations or sample data.

Set up PostgreSQL, Prisma, and Express modules for accounts, pharmacies, requests, responses, reviews, notifications, analytics, and medications. Integrate AdminUsers, SystemSettings, and weekly schedules. Store the location at submission and an image reference, support pharmacy and Google authentication, and distinguish response expiration from request expiration.

**Acceptance criteria** Migrations run on an empty database. Seed data from Sohag links a patient, request, two responses, selected pharmacy, and review. The service area is configurable for expansion to other cities and governorates.

**Reference** SRS §§3–4, Technical Design ERD

## Phase 2 — Accounts and Profiles

### BE-03 · Implement accounts, authorization, and profiles

> **Status:** Implemented. Password sign-in, normalized identifiers, role checks, refresh rotation, logout and patient profiles were verified against local PostgreSQL. Google ID-token verification is implemented and awaits a run with configured platform client IDs. See [Phase 2 verification](acceptance.md#phase-2-verification).

Registration, password and Google sign-in, refresh rotation, logout, session identity and patient profile reads and updates share the account rules in DEC-13. The API supports patient email or phone, issued pharmacy credentials and admin accounts. It records the patient's latest observed activity for future use in DEC-15.

**Acceptance criteria** Every sign-in method works. Normalized duplicates are rejected. A patient cannot read another patient’s profile and a pharmacy cannot access an admin route.

**Reference** FR-01, FR-02, UC-01, UC-07, SRS §§5, 12

### BE-04 · Create pharmacy accounts and manage profiles and schedules

> **Status:** Implemented and verified locally. The integration tests cover successful and failed credential delivery, retry, first-login password replacement, closed and overnight days, invalid schedules, suspension and reactivation. The team SMTP configuration is pending. See [Phase 2 verification](acceptance.md#phase-2-verification).

Admins can create pharmacy accounts, track delivery, retry failed onboarding emails, and suspend or reactivate patient and pharmacy accounts. Under DEC-12 a newly created pharmacy completes its profile after sign-in. The profile records contact channels, a pin and the schedule for every day. The future distributor uses the profile completion timestamp to check eligibility.

**Acceptance criteria** Issued credentials work and a pharmacy can save a closed day. Suspension takes effect on an existing session and reactivation restores access.

**Reference** FR-13, UC-09, UC-10, UC-12

## Phase 3 — Search, Prescriptions, and Request Distribution

### BE-05 · Implement search, image extraction, and name correction

> **Status:** Implemented and verified locally against a stub AI service. `GET /api/drugs/search` ranks dictionary matches, `POST /api/drugs/correct` and `POST /api/ocr` call FastAPI with `AI_TIMEOUT_MS` and fail with 503 `AI_UNAVAILABLE`. Uploads are checked by content for JPEG, PNG or HEIC up to 8 MB, stored in Cloudinary as `authenticated` assets and recorded in `prescription_uploads`, so a request can attach only its owner's unused upload (DEC-04). Without Cloudinary, development keeps files on local disk. The FastAPI and Cloudinary integrations await the real service and team credentials. See [Phase 3 verification](acceptance.md#phase-3-verification).

Provide dictionary search, POST /api/ocr for images, and POST /api/drugs/correct for names. Verify image ownership under DEC-04. Validate file type and size and keep the Cloudinary image reference access-restricted. Integrate FastAPI through a contract that returns raw text and suggestions. Keep manual request entry available during a service failure.

**Acceptance criteria** Search, correction, and OCR work on sample data. A corrupt image or timeout produces a clear error and the patient can still submit by name.

**Reference** FR-03–05, UC-03, SRS §§9, 13

### BE-06 · Create and retrieve medication requests

> **Status:** Implemented and verified locally. Requests store the original and confirmed names, the submission pin, the server timestamp and an optional upload. `Idempotency-Key` is unique per patient. Reads are scoped: the owner sees every response, a recipient pharmacy sees the request without the patient's location, an admin sees everything and anyone else gets 404.

Implement creation, the patient request list, and request details. Save the original and confirmed names, request coordinates at submission, server timestamp, and optional image. Scope retries to the authenticated patient and reuse the existing request before distributing notifications.

**Acceptance criteria** One ID is returned in Pending state. Changing the profile leaves the historical request location intact. Patients can read their own requests.

**Reference** FR-03, UC-02, SRS Requests API

### BE-07 · Identify eligible pharmacies and distribute requests

> **Status:** Implemented and verified locally with mocked senders. Eligibility requires an active account, a completed profile, a pin within `distribution.radius_km` (haversine) and, unless `distribution.include_closed_pharmacies` is true, open hours at submission in `Africa/Cairo`. Recipients are stored in `request_recipients` in the request's transaction and drive the inbox. Each recipient gets an EMAIL record and, when FCM is configured and the pharmacy has a token, a PUSH record. Failed channels are retried alone, up to three attempts, every `DELIVERY_RETRY_SECONDS`. Previews name no medication. FCM and the team SMTP await credentials.

Compute distance from the request to each pharmacy eligible under the Sohag service area and proximity rule. Use recipient records to populate the pharmacy inbox. Store each notification and its recipient. Send Push using FCM and email through Nodemailer, retrying only the failed channel.

**Acceptance criteria** An in-range pharmacy receives both channels. Out-of-range and suspended pharmacies are excluded, and retrying leaves one inbox entry.

**Reference** FR-06, Maps Module, UC-02, UC-08

## Phase 4 — Responses, Reservations, and Request Closure

### BE-08 · Record availability and expire individual responses

> **Status:** Implemented and verified locally. `POST /api/responses` accepts only a recipient pharmacy and the five durations, records `respondedAt` and `expiresAt` from the server clock, returns the stored offer for a repeat and 409 `DUPLICATE_RESPONSE` for another duration. The first offer moves PENDING to RESPONDED and records `firstResponseAt`. `GET /api/responses?open=true` lists the pharmacy's live offers. Withdrawal follows DEC-14. An expiry job (`EXPIRY_SWEEP_SECONDS`) and every state-changing write apply passed deadlines. See [Phase 4 verification](acceptance.md#phase-4-verification).

Check pharmacy eligibility, request state, and duration, including 30 minutes. Record response and expiration timestamps from the server clock and prevent duplicates. Move Pending to Responded on the first valid response. Provide a list of active responses for the pharmacy. Resolve withdrawal storage and last-offer behavior under DEC-14, then test T13 and T14.

**Acceptance criteria** One request has two independent responses. The shorter response expires on time and the other remains valid under the agreed policy.

**Reference** FR-07, FR-14, UC-08

### BE-09 · Rank responses and authorize contact details

> **Status:** Implemented. `GET /api/responses/request/{id}` and the request detail rank by distance, then rating, then earliest response. Contact details reach only the request's owner and admins. Another patient receives 404 and a pharmacy 403.

Return pharmacy name, distance, rating, hours, and reservation time. Sort shortest distance first, then highest rating, then earliest response. Expose contact details to the patient only for pharmacies that responded to their request and enforce this across read endpoints.

**Acceptance criteria** A sample with distance and rating ties matches the expected order. Another patient cannot retrieve contact details associated with the request.

**Reference** FR-08, FR-09, UC-04, UC-05

### BE-10 · Implement reservation, completion, cancellation, and expiration

> **Status:** Implemented and verified locally. Selection, completion, cancellation, responses and expiry lock the request row and settle passed deadlines in the same transaction. Selection keeps the offer's deadline. Completion fails with `RESERVATION_EXPIRED` from the deadline instant, before the job runs. Cancellation stores the optional reason. `expired_at` records expiry. Racing selections produce one winner and racing completion and cancellation produce one terminal state.

Implement selection of a valid response and transition to Reserved under the agreed rule. Implement completion, cancellation, and expiration. Store the selected pharmacy and completion timestamp. Use a transaction to handle concurrent selection, cancellation, and expiration, and validate availability at write time between expiration checks.

**Acceptance criteria** One request completes with exactly one selected pharmacy and a completion timestamp, another is cancelled, and a third expires under the agreed policy. Concurrent completion and cancellation produce a consistent final state.

**Reference** FR-10, FR-11, FR-14, BRD §8, SRS §4

### BE-11 · Accept ratings and return pharmacy reviews

> **Status:** Implemented. `POST /api/reviews` accepts 1–5 stars and an optional comment from the owner of a COMPLETED request for its selected pharmacy and recomputes the average in the same transaction. A repeat returns the stored review with 200. `GET /api/reviews/pharmacy/{id}` pages reviews with the average and count. The author ID is shown only to the author and admins.

Implement POST for ratings and GET for pharmacy reviews. Tie a review to the completed request’s owner and selected pharmacy. Validate 1–5 stars and allow an optional comment. Update the average and handle repeat submissions.

**Acceptance criteria** A completed request accepts a rating without a comment. Six stars and ratings on cancelled requests are rejected. Retrying leaves the average unchanged.

**Reference** FR-12, UC-06, SRS Reviews API

## Phase 5 — Administration, Measurement, and Release

### BE-12 · Provide admin dashboard data and reports

> **Status:** Implemented. `GET /api/admin/requests` filters by status, `from`/`to` and text or full ID, and `GET /api/admin/requests/{id}` returns every response including expired ones. `GET /api/admin/reviews` adds patient and medication names and a scope summary with a null average for an empty period. `GET /api/admin/notifications` names each recipient and counts each status. `GET` and `PUT /api/admin/settings` validate the radius, timeout and IANA time zone, and SUPPORT receives 403 on update. `GET /api/admin/analytics` and `GET /api/admin/reports` compute every metric in one function, so the dashboard and the CSV match. `tests/analytics.test.ts` reproduces the [hand-calculated example](acceptance.md#3-verify-metrics-by-hand), a period with no responses, an empty period and the CSV. The full suite (30 tests) passed against the team Supabase database on 14 December 2026. The metric definitions follow the working rules in the OpenAPI description until DEC-15 is agreed.

Hand off admin request list and detail reads in Phase 3 for WEB-06. Complete reviews, notifications, settings and analytics in Phase 5 under the approved admin permissions. Implement metrics from the shared plan and generate period reports from the same data source. Provide a hand-calculated sample for each metric.

**Acceptance criteria** Counts, rates, and drug and pharmacy rankings match the sample. The report agrees with the dashboard and handles zero denominators.

**Reference** BRD §9 and success metrics, UC-11, Technical Design §7

### BE-13 · Secure, measure, deploy, and operate the services

> **Status:** 🟡 Started — Helmet, CORS allow-list, rate limiting in the contract error shape, zod body validation, request IDs, and `GET /api/health` are in place. The [release handoff](release.md) covers setup, a local integration test runner and timing probes. Hosted HTTPS, live provider checks, agreed-load measurement and uptime remain open.

Configure HTTPS, CORS, Helmet, rate limiting, input validation, and sanitization. Deploy Express on Render or a VPS with cloud PostgreSQL and connect FastAPI, Cloudinary, FCM, and email. Agree on load and the measurement window, then test API and search latency and record OCR latency separately.

**Acceptance criteria** Report whether API latency meets the under-two-second target and search latency meets the under-one-second target at the agreed load. Monitor availability against the 99% target over the agreed window and report the measurements available at release.

**Reference** BRD §§11, 13, SRS §§12–13
