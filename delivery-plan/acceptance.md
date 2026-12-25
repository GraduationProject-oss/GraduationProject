# Acceptance tests for the Sohag release

Testing owns the run record. Each team supplies the build, test data and evidence for its part. These are test instructions. Mark an unavailable service or client **Blocked** and keep mock checks separate from integration results.

## 1. Reproduce the shared example

1. Compare the [Web fixture](fixtures/web-02-mocks.json) and [Flutter fixture](fixtures/fl-01-models.json). The Web app reads a [local copy](../web/src/mocks/web-02-mocks.json). Check the pending request and the two-offer request in both clients.
2. For the two-offer case use request `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa` and a test clock on **14 January 2026 UTC**. Compare full IDs in the data, since multiple fixtures start with the same eight characters.
3. Use the times below in a test harness. Static JSON records one snapshot at 09:30. It does not advance on its own. For live tests create fresh requests and apply the same time differences.

| UTC | Action | Expected result |
|---|---|---|
| 09:12 | Patient sends one request | PENDING, no offers |
| 09:18 | Pharmacy A responds for 30 minutes | RESPONDED, first response in 360 seconds, deadline 09:48 |
| 09:24 | Pharmacy B responds for 120 minutes | Two offers, second deadline 11:24. First response time unchanged |
| 09:30 | Compare screens | A first at 420 m, B second at 1,180 m. Remaining times are 18 and 114 minutes |
| 09:48 | Try to select A using the stale list | 409 `RESPONSE_EXPIRED`. Only B is selectable and the request is still RESPONDED |
| 09:50 | Select B by `responseId` | RESERVED until 11:24, zero selectable offers, selected pharmacy B |
| 10:00 | Complete and rate B twice | COMPLETED, one review, unchanged average on retry |
| 11:24 | In a separate run leave B reserved until the deadline | EXPIRED, completion and rating blocked |

## 2. Check each requirement

Run each row with fresh data where the previous case would leave a terminal state. Use [OpenAPI](openapi.yaml) for payloads and [transitions](state-machine.md) for the write guards.

| Case | Phase | Requirement and use case | Steps and expected result |
|---|---|---|---|
| AT-01 | 1 | BE-01, FL-01, WEB-02 | Compare both fixture pairs above. Open the mock inbox and admin requests. Compare the same requests on a Flutter device. Only the eligible pharmacy responds. Only the owning patient selects an offer and rates the selected pharmacy after completion. |
| AT-02 | 2 | FR-01, FR-02, UC-01, UC-07 | Register by email on the web and sign in on Flutter. Register by phone on Flutter and sign in on the web. Verify matching patient IDs, access to /account and denial of staff routes. A normalized duplicate returns 409. Cancel Google sign-in on Flutter and retry. Sign out and verify the old refresh token fails. |
| AT-03 | 2 | FR-13, UC-09, UC-10 | Create a pharmacy. Simulate delivery failure and verify the admin sees FAILED. With successful delivery, sign in, save a pin and seven distinct days including a closure. Reload. Reject duplicate days and missing hours for an open day. |
| AT-04 | 2 | UC-12, SRS §12 | Search, suspend and reactivate a test user. Test an already open session after suspension. Expect 404 when another patient reads a request and deny a pharmacy access to admin routes. Check SUPPORT reads and rejected writes against DEC-06. |
| AT-05 | 3 | FR-03, UC-02 | Deny GPS, confirm a pin, submit a typed name and retry with the same key. Expect 201 then 200 with the same ID. Changing the profile leaves the request pin unchanged. A different patient using that key never receives the first patient's record. |
| AT-06 | 3 | FR-04, FR-05, UC-03 | Run the [AI examples](fixtures/ai-01-examples.json). Test typo, unknown name, multiple names, unreadable image, oversize, unsupported type and timeout. Check empty suggestions, 200 with a warning, 413, 415 and 503 as applicable. Confirm one editable name. Upload alone creates no request. Reject another patient's image reference. |
| AT-07 | 3 | FR-06, UC-02, UC-08 | Send typed and image requests to two eligible pharmacies. Include one outside the radius and one suspended. Only eligible inboxes receive them. Verify Push and email link to the same request. Retry a failed email without repeating Push. Deny Push and verify the inbox still works. |
| AT-08 | 4 | FR-07, UC-08 | Test 30, 60, 120, 240 and 1440 minutes on separate requests. Reject 45. Repeat an offer unchanged for 200, change its duration for 409. Try an ineligible pharmacy for 403. Verify a second eligible pharmacy can respond. |
| AT-09 | 4 | FR-08, FR-09, UC-04, UC-05 | Use equal distances, then equal ratings. Sort by distance ascending, rating descending and response time ascending. Verify contact only for a responding pharmacy on the owner's request. Try WhatsApp missing and call fallback. Contact alone never reserves. |
| AT-10 | 4 | FR-10, FR-14, T5, T8, T10 | Run both endings of the timed example. Reject completion before selection. Race two selections and verify exactly one winning response and pharmacy. |
| AT-11 | 4 | FR-11, FR-14, T3–T7, T9 | Cancel separately from PENDING, RESPONDED and RESERVED. Race completion against cancellation and verify one terminal outcome. Test no response, last-offer expiry and withdrawal under DEC-07, DEC-08 and DEC-14. |
| AT-12 | 4 | FR-12, UC-06 | Rate completed requests with 1 and 5 stars and no comment. Reject 0, 6, early reviews, another owner and cancelled requests. Retry and check the number of reviews and average. |
| AT-13 | 5 | UC-11, BRD §9 | Compare the dashboard, filtered requests and CSV over identical timestamps. Use the reference below, an empty period and a period with requests but zero responses. |

## 3. Verify metrics by hand

Use four requests created in one reporting period with all events before the cutoff. A completed request received two responses, first at +60 seconds. A cancelled request received none. An expired reservation received one at +180 seconds. A pending request received none.

| Metric | Expected value |
|---|---|
| Requests | 4 total, 1 completed, 1 cancelled, 1 expired, 1 pending |
| Success rate | 2 of 4 = 0.50, displayed as 50% |
| Completion rate | 1 of 4 = 0.25, displayed as 25% |
| Average first response | (60 + 180) / 2 = 120 seconds |
| No responses but some requests | Success rate 0, average response time null |
| No requests | Both rates and average null, performance `dataAvailable: false` |

## 4. Record non-functional evidence

- **Access and data handling** — Check role and owner restrictions, token expiry, upload access, input validation, HTTPS, CORS and rate limiting. Attach redacted evidence only.
- **Performance** — Record build, environment, request mix, load, duration, sample count, errors and agreed statistic. Compare API latency with **< 2 s** and dictionary search with **< 1 s**. Report OCR separately and identify any exceptions to the API target for approval.
- **Availability** — Agree on the observation window and probe interval. Record successful checks divided by scheduled checks against **99%**, with missing checks and AI degradation listed separately. A single health response cannot establish uptime.
- **Expansion** — In an isolated test environment change the service area and radius. Verify eligibility changes without a code change. Restore the original configuration.

## Local verification on 21 December 2026

- Node 24, local PostgreSQL 17 and Chrome. All seven migrations applied to an empty database. The bootstrap command created the first administrator. Importing a synthetic dictionary twice found zero new entries on the second pass.
- All 35 API tests passed, including single-use email recovery, support write denial, per-pharmacy read state, storage deletion retries and preservation of images on open requests. Provider responses were simulated.
- Production builds ran locally. Chrome at 390 and 1280 pixels showed the pharmacy notices without horizontal page overflow. Opening a notice, marking all as read, filtering and offering 30 minutes were exercised through Web. A patient API session selected the offer and completed the request. Admin detail and CSV completion count matched the API.
- Loopback timings with 15 sequential attempts per route and a 20 ms pause gave p95 of 46 ms for health, 7 ms for session and 12 ms for dictionary search. All 45 HTTP calls succeeded. All health probes reported AI unavailable. The sample used a tiny synthetic dictionary and does not establish production capacity or availability.
- Remaining checks include the real providers, device flows, approved dictionary, retention values, hosted HTTPS, agreed-load and uptime tests. See [release handoff](release.md).

## 5. Save the result

Copy a row for each run. Record the full synthetic request ID and UTC time in the evidence. Use Pass, Fail or Blocked after execution.

| Case | Build and environment | Expected vs observed | Result | Evidence or blocker | Owner and retest |
|---|---|---|---|---|---|
| AT-01 | — | — | Unrun | — | — |

### Phase 2 verification

Local verification used isolated PostgreSQL, the live Express and Next.js development servers, and a local SMTP test server. The [account integration suite](../backend/tests/accounts.test.ts) can be rerun by following the [development setup](../README.md#3-prepare-a-development-database-and-check-health).

| Case | Verified locally | Remaining checks |
|---|---|---|
| AT-02 | Patient registration and password sign-in, rejection of normalized duplicates across roles, refresh rotation and logout revocation. The browser opened the correct dashboard for admin and pharmacy accounts. | Exercise registration and login on Flutter, including Google sign-in, cancellation and retry with configured platform client IDs. |
| AT-03 | An admin created a pharmacy and saw both successful and failed delivery with local SMTP. The API test retried a failed send. The pharmacy changed its temporary password and saved its address, pin and seven days including a closure. The browser confirmed persistence after reload. The API rejected duplicate days and missing hours. | Repeat email delivery in the team environment and verify MapLibre click and drag selection in the team environment. |
| AT-04 | Patient and pharmacy suspension revoked existing sessions. Both could sign in after reactivation. The API and browser denied pharmacy access to admin routes. The API allowed SUPPORT to list pharmacies and denied SUPPORT pharmacy creation. Another patient reading a request receives 404 (Phase 3 suite). | Complete the remaining DEC-06 permission checks. |

### Phase 3 verification

Local verification on 14 December 2026 used an isolated PostgreSQL with all four migrations and the seed, the live Express and Next.js development servers, a stub FastAPI service inside the test suite, and mocked SMTP and FCM senders. The [request integration suite](../backend/tests/requests.test.ts) runs with `RUN_REQUEST_INTEGRATION=1` against a migrated, disposable database.

| Case | Verified locally | Remaining checks |
|---|---|---|
| AT-05 | A typed request returned 201 in PENDING with the submission pin. The same `Idempotency-Key` returned 200 and the same ID. A second patient using that key received a new request. A location outside the Sohag service area returned 422. Other patients received 404. | Submit from Flutter with GPS denied and a confirmed pin, then change the profile and recheck the stored pin. |
| AT-06 | Dictionary search, correction through the AI client and OCR upload worked against a stub service. A non-image returned 415, a file over 8 MB returned 413, and an unavailable service returned 503 `AI_UNAVAILABLE`. Another patient's `imagePublicId` and a reused upload were rejected. | Run the [AI examples](fixtures/ai-01-examples.json) against the real FastAPI build (AI-05) and Cloudinary with team credentials. |
| AT-07 | Only the in-range, active, complete and open pharmacy became a recipient. Suspended, incomplete, closed and 8 km pharmacies were excluded. A failed email was retried alone while the delivered Push was not repeated, and the inbox kept one entry. In the browser the email deep link redirected to sign-in, then opened the request in the Nour inbox. The Tahta pharmacy saw an empty inbox and a not-available message. The admin list filtered by status, text and Cairo date and showed every response in the detail. | Configure FCM and Firebase Web Push, then verify both channels and the browser notification with the team accounts. |

### Phase 4 verification

Local verification on 14 December 2026 used an isolated PostgreSQL with all five migrations and the seed, and the live Express and Next.js development servers. The [lifecycle integration suite](../backend/tests/lifecycle.test.ts) runs with `RUN_REQUEST_INTEGRATION=1` and moves the server clock through `utils/clock.ts` instead of waiting.

| Case | Verified locally | Remaining checks |
|---|---|---|
| AT-08 | Two pharmacies answered one request with 30 and 120 minutes, each with `expiresAt` from the server clock. A repeat returned 200 and the same ID, another duration 409 `DUPLICATE_RESPONSE`, 45 minutes 422 and a non-recipient 403 `NOT_ELIGIBLE`. The first offer set `first_response_at` and later ones kept it. In the browser a double click on the inbox form recorded one offer. | Repeat the five durations from a second team pharmacy account. |
| AT-09 | Equal distance and rating were ordered by earliest response. Contact details reached the owner only. Another patient received 404 and a pharmacy 403. | Verify the WhatsApp and call fallback on Flutter (FL-08). |
| AT-10 | After 31 minutes the 30-minute offer read EXPIRED while the request stayed RESPONDED, selecting it returned `RESPONSE_EXPIRED`, and the 2-hour offer was reserved with its own deadline. Completion before selection returned `INVALID_STATE`. Completion at exactly the deadline returned `RESERVATION_EXPIRED` and left the request EXPIRED. Two racing selections produced one winner. In the browser the pharmacy saw the reservation banner and countdown. | Run the timed example from Flutter (FL-09, FL-10). |
| AT-11 | Cancellation stored the reason, blocked new offers and ratings, and reached the pharmacy's active list, inbox and history in the browser. The last offer's expiry and a 24-hour pending timeout expired their requests through the job. Withdrawal kept the row for the admin, hid it from the patient and returned the request to PENDING. Racing completion and cancellation ended in one terminal state. | Cancel from PENDING, RESPONDED and RESERVED in Flutter and confirm the pending timeout value (DEC-07). |
| AT-12 | A completed request accepted 4 stars without a comment. Six stars returned 422, another patient 404 and early or cancelled ratings `REQUEST_NOT_COMPLETED`. A retry returned the same review and left the average at 4. | Rate from Flutter (FL-10). |
