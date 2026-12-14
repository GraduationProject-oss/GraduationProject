# Pharma Finder UI/UX Team

The team designs the patient mobile experience and the pharmacy and admin web experiences, then reviews their implementation. Hand off each approved flow so development can begin while the remaining designs are in progress.

[Delivery plan](README.md) · [Screens](../screens/README.md) · [HTML prototype](../design/html/index.html) · [Design gaps](decisions.md#design-and-api-differences)

Use the numbered screens for handoff now. Figma file and approved flow links remain `TODO(team)`. For each flow, name the actor, visible fields, allowed actions, error recovery and acceptance case before handoff.

## Phase 1 — User Journeys and Integration Contracts

### UX-01 · Map the user journeys

Map three connected journeys in Figma. Identify who initiates each action and what the other party sees afterward. Review the proposed reservation and expiration rules with the project lead and record the decision in the state diagram.

**Acceptance criteria** Trace one request from registration through rating, with separate cancellation and expiration paths and a clear owner for each decision.

**Reference** BRD §§4, 6–8, SRS UC-01–12

### UX-02 · Hand off shared components and states

Specify phone and email fields, pharmacy cards, request status labels, reservation timers, navigation, and error messages. Share dimensions, copy, focus order, and examples using Arabic data from Sohag with the web and Flutter teams.

**Acceptance criteria** Both teams can build the same response card for their respective layouts, and status labels remain distinguishable through text alone.

**Reference** SRS §§6–8, Technical Design §§5–7

## Phase 2 — Accounts and Profiles

### UX-03 · Design patient authentication and profile editing

Design registration and sign-in by email or phone with a password, Google sign-in, and profile editing. Connect duplicate values, invalid entries, and cancelled Google sign-in to the relevant field or recovery action.

**Acceptance criteria** An interactive prototype covers each sign-in method and shows how to recover when a phone number is already registered.

**Reference** FR-01, FR-02, UC-01, SRS Users API

### UX-04 · Design pharmacy onboarding

Design the admin account creation flow and the pharmacy’s first sign-in. Specify fields for name, address, phone, WhatsApp, map pin, and weekly hours, including closed days.

**Acceptance criteria** A pharmacist can save a location and a day’s opening hours in the prototype, then reopen the profile and see the saved values.

**Reference** FR-13, UC-07, UC-09, UC-10

## Phase 3 — Search, Prescriptions, and Request Distribution

### UX-05 · Design requests by medication name or prescription image

Design typing and search, image upload and preview, and review of the extracted text and suggested name. Show which name will be sent and how to edit it. Request location without losing entered details if permission is denied.

**Acceptance criteria** The user can proceed manually if OCR fails and can distinguish uploading an image from sending the medication request.

**Reference** FR-03–05, UC-02, UC-03

### UX-06 · Design the patient waiting screen and pharmacy inbox

Design the Pending state after submission, the empty response state, and the inbox item that a pharmacy opens from a notification. Document which fields the pharmacy can see before responding.

**Acceptance criteria** Both application teams can match their screens against the same sample request and ID.

**Reference** FR-06, UC-02, UC-08

## Phase 4 — Responses, Reservations, and Request Closure

### UX-07 · Design pharmacy responses, result cards, and contact actions

Design reservation duration selection on the web and response cards on mobile. Show distance, rating, opening hours, and remaining reservation time. Cover pharmacy selection, WhatsApp, calls, and an expired response alongside active ones.

**Acceptance criteria** The patient can tell which offers are still valid and when they expire. Contact information appears after the pharmacy responds according to the API contract.

**Reference** FR-07–09, FR-14, UC-04, UC-05, UC-08

### UX-08 · Design request closure and ratings

Design cancellation and completion confirmations, including the selected pharmacy’s name. After completion, show a 1–5 star rating, an optional comment, and a success state.

**Acceptance criteria** The prototype covers Completed, Cancelled, and Expired, and the completed request leads to a rating for the selected pharmacy.

**Reference** FR-10–12, UC-06

## Phase 5 — Administration, Measurement, and Release

### UX-09 · Design the admin dashboard and reports

Hand off Dashboard, Users, Pharmacies, Drug Requests, Reviews, Analytics, Notifications, and Settings. Prototype search, suspension, activation, and report generation. Define the unit and reporting period for each metric with Backend.

**Acceptance criteria** An admin can go from the cancelled request count to inspecting records for the selected period. The dashboard distinguishes zero from missing data.

**Reference** BRD §9 and success metrics, UC-10–12, Technical Design §7

### UX-10 · Review the implemented experience

Review the app and web interfaces with the shared test data. Check sorting clarity, timer expiration, sign-in and upload errors, and the admin dashboard at a narrow viewport. Assign each discrepancy to a screen and owner.

**Acceptance criteria** Retest fixes that affect journey completion and record the result for each case.

**Reference** SRS §§6–8, Technical Design §10
