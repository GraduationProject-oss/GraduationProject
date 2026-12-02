# Pharma Finder Delivery Plan

The first release in Sohag lets a patient request a medication, receive availability responses from nearby pharmacies, select and contact a pharmacy, complete the request, and leave a rating. Teams work with the **same request** across the patient app, pharmacy inbox, and admin dashboard. [Requirements and technical design](<Pharma Finder.md>)

## Team plans

| Team | Release ownership | Starting point |
|---|---|---|
| [UI/UX](UX.md) | User journeys for all three roles, screen design and states, and implementation review | Map a request that receives responses from multiple pharmacies |
| [Frontend Web](WEB.md) | Next.js dashboards for pharmacies and admins | Build navigation, the pharmacy inbox, and admin pages with mock data |
| [Backend](BE.md) | API, database, authorization, reservations, integrations, and reports | Share the request and response formats, errors, and test fixtures |
| [AI](AI.md) | Prescription text extraction, medication name suggestions, and quality evaluation | Prepare the dictionary, evaluation sample, and FastAPI response examples |
| [Flutter](FL.md) | Patient app from registration through rating | Build the request list and details and prepare location and image integrations |

**Platform ownership is a planning assumption.** The reference lists web and mobile and defines role permissions, while platform assignments are proposed here. Patients use Flutter, and pharmacies and admins use the web. Flutter is the requested mobile framework. The reference lists React Native and Expo. The testing team and project lead named in the reference work with all five teams to test scenarios and resolve product decisions.

## Delivery phases and team handoffs

Each phase describes concurrent work, integration handoffs, and the scenario that verifies completion. Task IDs in the team plans can be used in the project board.

| Phase | Work in parallel | Handoffs | End-of-phase test |
|---|---|---|---|
| 1. Contracts and design | Start UX-01–02, BE-01–02, and AI-01–02 together. WEB-01–02 and FL-01–02 build navigation and screens using initial examples | Backend shares data and error formats. AI shares a sample image, extracted text, and suggestion. UX shares the first flow for each client | Open the same mock request on mobile and web and identify who can respond, choose a pharmacy, and rate it |
| 2. Accounts and profiles | UX-03–04, BE-03–04, WEB-03–04, and FL-03–04 proceed while AI-03–04 tests the dictionary and OCR | Backend provides role-specific test accounts, authentication, and profile endpoints. UX hands off sign-in denial, permission denial, and duplicate account states | A patient registers. An admin creates a pharmacy account, and the pharmacy receives its credentials, signs in, and sets its location and hours |
| 3. Requests, prescriptions, and distribution | UX-05–06, FL-05–07, WEB-05–06, BE-05–07, and AI-05–06 proceed together. The manual request flow can be tested while OCR is being prepared | AI hands off the service to Backend. Backend provides search, upload, the pharmacy inbox, and both notification channels. Flutter shares the test request ID with Web | Both a typed request and a prescription request reach an eligible pharmacy. Verify Push and email reference the same request and manual entry works when OCR fails |
| 4. Responses, reservations, and closure | UX-07–08, WEB-07–08, FL-08–10, BE-08–11, and AI-07 proceed in parallel. Clients start with sample response states | Backend provides response ordering, expiration timestamps, and state transitions. Two pharmacy accounts send responses and Flutter tests selection | Test completion and rating, cancellation, and expiration. Also confirm one response can expire while another response to the same request is still valid |
| 5. Administration, measurement, and release | UX-09–10, WEB-09–11, BE-12–13, AI-08, and FL-11 proceed in parallel. Admin design and example metric calculations can start once the contract is stable | Backend shares reference metrics and the integration environment. Web delivers the dashboard and report, Flutter delivers a device build, and AI delivers evaluation results | An admin inspects the same request and generates a report that matches the reference data. Testing records the integrated journey, performance, and measured availability |

## Product decisions before integration

| Decision | Proposed behavior for design and mocks | Owner and timing |
|---|---|---|
| Which pharmacies receive a request? | An active pharmacy within a configurable distance of the request location qualifies. The app displays operating hours. The team defines the radius and whether closed pharmacies receive requests | Project lead with Backend and UX before BE-07 |
| What happens if location permission is denied? | The patient selects a point on the map. The request retains its submission location even if the patient later edits their profile | UX, Flutter, and Backend before FL-07 |
| What starts the reservation and its timer? | The first valid response moves the request to Responded. Each offer’s timer starts when the pharmacy responds. When the patient chooses a valid offer, the request becomes Reserved and keeps that offer’s expiration timestamp. WhatsApp and phone calls are separate actions | Project lead with UX and Backend before finalizing the selection contract. Backend adds the selection action because the SRS endpoint list leaves it open |
| What expires when a request has multiple responses? | Before selection, each response expires independently. The request stays Responded while any offer is valid. The proposed rule moves it to Expired when the last offer expires, or when the selected reservation expires after selection. A request with no responses stays Pending until cancelled or until an agreed timeout applies | Project lead with Backend and Flutter before BE-10. Confirm allowed cancellation states. Pending, Responded, and Reserved are proposed |
| How are duration, schedules, and sign-in represented? | Use integer minutes for the five durations or document that reservationHours accepts 0.5. Use the ERD’s weekly schedule to represent closed days. Extend the email sign-in example to cover phone and Google | Backend publishes the format to Web and Flutter in BE-01 |
| What can each admin role do, and what goes in the report? | Approve permissions for SUPER_ADMIN, ADMIN, and SUPPORT. Use them to govern access to notifications, reviews, and settings. A CSV with metrics for the selected period is proposed | Project lead with Web and Backend before detailed admin design |

## Admin dashboard metrics

Backend calculates the metrics and Web displays them. The definitions below are proposed where the BRD provides only a metric name. Agree on reporting windows and which events count in each numerator and denominator before implementation, then use the same definitions in exports.

| Area | Required metrics | Testable definition |
|---|---|---|
| Users | Total, new, active, and MAU | Count all users through the end of the period and new users by account creation time. Proposed activity is a sign-in or recorded action within the period. MAU counts distinct active users within the month |
| Pharmacies | Total, active, top-rated, and most active | Distinguish enabled accounts from pharmacies that participated during the period. Proposed participation is at least one response. Measure activity by response count and show average stars with the review count |
| Requests | Total, completed, cancelled, and expired | Fix the cohort to requests created within the reporting period and agree on a cutoff for status. Count each request once even when several pharmacies respond |
| Medications | Most requested, most reserved, and most unavailable | Group by confirmed medication name. Count requests, reservation events, and requests with no valid response within an agreed window. The last measure is a proxy for difficulty finding the medication because the system does not track inventory |
| Performance | Average response time, success rate, and completion rate | Measure creation to first response for requests that received a response. Proposed success rate is requests with at least one valid response divided by total requests. Completion rate is completed requests divided by total requests |
| Project impact | Reduction in average search time, user satisfaction, and pharmacy and user activity | Compare average time to the first available pharmacy with an agreed baseline for the prior search process. Agree with the project lead on how to measure user satisfaction, such as a user experience survey. Pharmacy ratings measure the experience with that pharmacy |

Backend keeps first-response timestamps, reservation events, and activity events so metrics remain calculable after a request is completed. Backend provides Web with hand-calculated reference values and an empty reporting period so the dashboard can display “No data” when a rate cannot be calculated.

## Requirements traceability

| BRD requirement | Related SRS use case | Primary tasks |
|---|---|---|
| FR-01 Registration | UC-01 | UX-03, BE-03, FL-03 |
| FR-02 Sign-in | UC-07 and patient sign-in | UX-03, BE-03, FL-03, WEB-03 |
| FR-03 Request creation | UC-02 | UX-05, BE-06, FL-07 |
| FR-04 Prescription OCR | UC-03 | UX-05, AI-04–06, BE-05, FL-06 |
| FR-05 Medication name correction | UC-02, UC-03 | AI-03, AI-05–07, BE-05, FL-05–06 |
| FR-06 Distribution and notifications | UC-02, UC-08 | UX-06, BE-07, WEB-05 |
| FR-07 Pharmacy response | UC-08 | UX-07, BE-08, WEB-07 |
| FR-08 Viewing and sorting responses | UC-04 | UX-07, BE-09, FL-08 |
| FR-09 Contacting a pharmacy | UC-05 | UX-07, BE-09, FL-08 |
| FR-10 Completion | UC-06 and completion flow | UX-08, BE-10, FL-10, WEB-08 |
| FR-11 Cancellation | Request lifecycle | UX-08, BE-10, FL-10, WEB-08 |
| FR-12 Rating | UC-06 | UX-08, BE-11, FL-10 |
| FR-13 Pharmacy profile | UC-09 | UX-04, BE-04, WEB-04 |
| FR-14 Automatic expiration | Request lifecycle | BE-08, BE-10, WEB-07, FL-09 |
| Administration and reports | UC-10 Create pharmacy, UC-11 View analytics, UC-12 Manage users | UX-04, UX-09, BE-04, BE-12, WEB-03, WEB-06, WEB-09–10 |
| Patient profile, search, and maps | BRD scope and SRS Users API | FL-02, FL-04–07, BE-03–07, WEB-04 |
| Security, performance, availability, scalability, and deployment | BRD §11 and SRS §§12–13 | BE-02–03, BE-13, WEB-11, FL-11, AI-08 |

## Cross-team acceptance test

1. An admin creates two active pharmacy accounts within range in Sohag and a third outside the area. The two in-range pharmacies set locations, contact details, and hours in the web dashboard.
2. A patient sends one typed request and one prescription request from Flutter, reviewing the suggested name before submitting. The testing team records the request IDs and submission times, verifies that the inbox, Push, and email point to the same request, and confirms the out-of-range pharmacy receives nothing.
3. Two pharmacies respond to one request with durations of 30 minutes and two hours. Check ordering, distance, and hours, then use a controlled test clock to expire the first response. The patient selects the valid response, contacts the pharmacy, completes the request, and submits a rating.
4. Repeat with a cancelled request, an expired reservation, and an unreadable image. Check state updates in both clients, verify that early rating is blocked, and compare the admin dashboard and report totals with the recorded requests.
5. Each team provides acceptance evidence for its tasks, such as an API response, test result, or screen recording. The testing team collects integrated results and the project lead records outstanding decisions and metrics that require post-launch monitoring.

## Release scope

The first release covers Sohag, with the ability to expand to other cities and governorates. Online payments, delivery, inventory, POS, ERP, electronic prescriptions, and insurance are outside the first release. The later roadmap includes delivery, subscriptions, advanced analytics, and inventory synchronization, followed by nationwide expansion, medication recommendations, and ERP integration.
