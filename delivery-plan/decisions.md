# Release 1 decision log

Use this log with the [contract](openapi.yaml), [state transitions](state-machine.md) and [data model](erd.md). The lead records the approver, date and linked change when a decision closes. Team names below identify who should resolve each question.

- **Contract** means clients can rely on the documented behavior. Implementation and tests are tracked separately.
- **Open** means the team still needs to choose a rule. Seed values and proposed tests let teams work in parallel.
- **Gap** means two artifacts disagree or a required capability is missing. Resolve the mismatch in the affected files before integration.

## Decisions by delivery stage

| ID | Status | Working rule and decision needed | Responsible team and deadline |
|---|---|---|---|
| DEC-01 | Open | Use Arabic RTL, `ar-EG`, local opening hours in `Africa/Cairo`, and UTC timestamps on the wire. Agree on Arabic spelling variants, phone normalization and overnight schedules. | UX, AI, Backend and both clients before UX-02 and BE-04 |
| DEC-02 | Open | Choose a permitted, versioned medication dictionary and a held-out sample. Agree how to score spelling variants, strengths, unknown names and ambiguous OCR before tuning. The five seed names are demo data. | AI and lead before AI-02/03 |
| DEC-03 | Open | Assign owners for the integration URL, Google clients by platform, Maps, FCM, SMTP, database, image storage and AI service. Share configuration privately. The example hostname in OpenAPI is a placeholder. | Lead and service owners before each live integration, starting at BE-03 |
| DEC-04 | Open | Define who may see an image, how uploads are tied to a patient, how long unused and attached images remain, and how deletion is verified. Use synthetic images for tests. Proposal below. BE-05 implements points 1–3: uploads belong to their patient in `prescription_uploads`, attach once, and only the owner, a recipient pharmacy and admins receive a signed image URL. Cleanup and retries are implemented. Retention windows need approval before enabling them. | Lead, Backend, AI and Flutter before BE-05 |
| DEC-05 | Contract | Send `reservationMinutes` as 30, 60, 120, 240 or 1440. A response starts its own timer. Selecting it keeps the same deadline. | Backend, Web and Flutter at BE-08 |
| DEC-06 | Open | Follow the per-operation admin roles below for mocks. Confirm support access to exports, notifications and sensitive detail fields. | Lead, Backend and Web before BE-04 |
| DEC-07 | Open | The seed uses 1,440 minutes without a response. A null timeout disables automatic expiry of pending requests. Confirm the production value. Currently, a timeout edited in admin settings also applies to requests that are already open, because expiry reads the setting each time it settles a request. Confirm or change that. | Lead and Backend before BE-07 |
| DEC-08 | Implemented | A RESPONDED request expires at the instant its last selectable offer expires. A response arriving at or after that instant is settled first and rejected with `REQUEST_CLOSED`. The lead can still change this rule before release. | Lead and Backend |
| DEC-09 | Contract | Patients may cancel their own PENDING, RESPONDED or RESERVED request. Confirm any proposed change with the lead and update the contract first. | Backend and clients at BE-10 |
| DEC-10 | Implemented | Other offers keep their original expiry and become unselectable at selection. The pharmacy history shows them as closed with "the patient chose another pharmacy". UX may still refine the wording. | UX, Backend and Web |
| DEC-11 | Open | Use a confirmed map pin if permission is denied. The seed models a 25 km service area and a separate 5 km distribution radius, excluding closed pharmacies. Confirm the actual Sohag boundary, distance formula and closed-day policy. | Lead, UX, Flutter and Backend before FL-07/BE-07 |
| DEC-12 | Implemented | A pharmacy can be created with only name, email and phone. Address and coordinates stay nullable. `profile_completed_at` is set after the pharmacy has replaced the temporary password, saved an address and pin, and provided seven schedule entries. BE-07 distribution must require this timestamp and an active account. | Backend and Web |
| DEC-13 | Implemented | PostgreSQL enforces one normalized email or phone per account across roles. The migration stops on existing collisions for manual resolution. Sessions are stored with hashed refresh tokens, rotate on refresh, and are revoked on logout and suspension. The dashboard keeps tokens in HTTP-only cookies. Newly issued pharmacy credentials require a first-login password change. Patient activity is the latest successful login, refresh, or authenticated request, with authenticated request updates sampled every five minutes. | Backend, Web and Flutter |
| DEC-14 | Implemented | A withdrawn offer keeps its row with response status `WITHDRAWN` and `withdrawn_at`, stays visible to admins and is hidden from the patient. No replacement: the same pharmacy receives `DUPLICATE_RESPONSE` when it responds again. Withdrawing the last valid offer returns the request to PENDING, and the pending timeout still counts from creation. See T14. | Backend, Web and Flutter |
| DEC-15 | Open | Agree on reporting cutoff, activity source, unavailable-drug window, latency statistic, load and uptime window. Record how selection and activity are measured before collecting data. The working rules in the `GET /api/admin/analytics` description apply until then. | Lead, Testing and Backend before BE-03 for activity and BE-10 for selection |
| DEC-16 | Gap | Resolve design-only actions in the table below. Add contract coverage and acceptance tests for approved actions, or label them as deferred in the design handoff. | UX, lead and feature owners before the relevant screen |

## Admin permissions currently specified by OpenAPI

| Operations | SUPER_ADMIN | ADMIN | SUPPORT |
|---|---|---|---|
| Read users, pharmacies, requests, reviews, notification log and settings | Yes | Yes | Yes |
| Read analytics and download CSV | Yes | Yes | Yes |
| Create pharmacies, change user or pharmacy status, update settings | Yes | Yes | No |
| List, invite, suspend and change the role of team accounts | Yes | No | No |

Check `x-required-admin-roles` on the server for each operation. The common session role is `ADMIN`. The separate `adminRole` distinguishes the three columns. Navigation visibility alone cannot grant permission.

## Prescription handling proposal for DEC-04

1. Keep manual entry independent of upload. Show the patient the extracted text and let them confirm one medication. Never submit a suggestion automatically.
2. Validate that an attachment belongs to the caller and came from an accepted upload. Reject a substituted URL or another account's reference. Keep image access restricted even when a URL is known.
3. Show the pharmacy only the inbox fields before opening a request. Apply the same role restrictions on `GET /api/requests/{requestId}` so the generic route cannot reveal extra data. Omit optional image and precise location fields from views without an approved need. Keep medication names, OCR text, image links and coordinates out of notification previews and test logs.
4. Test successful deletion, an abandoned upload, a failed deletion retry and access after expiry. Record the chosen retention periods and evidence here.

## Design and API differences

Use the [screen catalog](../screens/README.md) and [HTML prototype](../design/html/index.html) as visual references. The following controls need decisions before anyone treats them as live features.

| Screens | Contract coverage and next action |
|---|---|
| Web auth 04, mobile 21, admin 03 | First-login password change and failed pharmacy credential retry are covered by the contract. Password recovery uses an emailed, single-use token for every role: patients paste a code, pharmacies and administrators open a dashboard link. Flutter still needs the two recovery screens. |
| Pharmacy 01, 03 | A response means **available**. There is no negative response payload. Do not send a positive response for “unavailable”. Withdrawal is a separate action under DEC-14. |
| Pharmacy 04–06, mobile 20 | The inbox, device tokens and admin delivery log cover part of these designs. The pharmacy feed provides one row per request and read state. Patient feeds, preferences and further history totals remain open. |
| Mobile 14–15 | Cancellation stores the optional reason in `cancellation_reason`, shown to the patient and admins. A review accepts stars and an optional comment. Tags have no contract field. |
| Admin 01, 07 | Dashboard and analytics use the metrics in `GET /api/admin/analytics`. Day-by-day request charts, comparison with an earlier period, trend deltas and saved earlier reports have no contract field. |
| Admin 06, 08 | Reviews and the delivery log are read-only. Hiding or deleting a comment, "contact the pharmacy", top-rated lists (WEB-10), manual resend of request notifications and the "opened" status have no contract field. |
| Admin 09 | Settings expose city, center, distribution radius in meters, pending timeout and timezone. Editable role permissions, duration presets, service boundary and closed-pharmacy policy need separate agreement. |
