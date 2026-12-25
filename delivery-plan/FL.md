# Pharma Finder Flutter Team

The team owns the patient app in Flutter and Dart. The app uses the Backend API for accounts, medication search, requests, and prescriptions, and receives status and expiration times from the server.

[Delivery plan](README.md) · [Model fixtures](fixtures/fl-01-models.json) · [Shared test clock](acceptance.md#1-reproduce-the-shared-example) · [Decisions](decisions.md)

## Phase 1 — User Journeys and Integration Contracts

### FL-01 · Set up the app and data models

Set up navigation for sign-in, profile, request list, and request details. Define patient, suggestion, and response models and all six request states. Keep the mock data source separate from the network client.

**Acceptance criteria** Run on a device or emulator and open a request with no responses and another with multiple responses through the same navigation flow.

**Reference** SRS §§1, 4, 9, Technical Design §6

### FL-02 · Set up device integrations

Provide testable interfaces for location, image selection, phone calls, and WhatsApp. Agree with UX on messages for denied permission, cancelled image selection, or a missing external app.

**Acceptance criteria** Each action shows the result or reason it could not finish, and the patient stays on the request screen with their input intact.

**Reference** BRD Maps, FR-03, FR-04, FR-09

## Phase 2 — Accounts and Profiles

### FL-03 · Implement account registration, sign-in, and session handling

Patients can register in Flutter or on the website at `/register`. Both clients use `POST /api/auth/register` with a full name, password and either email or phone. Use `POST /api/auth/login` for existing accounts. Flutter also supports Google sign-in. Show API errors on the relevant fields, store the session securely, and route users when it expires.

**Acceptance criteria** Register on the web and sign in on Flutter, then repeat in reverse with a different account. Verify the same patient ID on both clients for email and phone, including Egyptian local and international formats. Duplicate and suspended accounts receive clear messages. The patient can sign out and sign in to another account.

**Reference** FR-01, FR-02, UC-01

### FL-04 · Manage the patient profile

Load the profile on entry and edit permitted fields through PUT. Show confirmed values, handle duplicate email or phone conflicts, and disable saving during an in-flight update.

**Acceptance criteria** Edits persist after reopening the app, and entered values remain visible if saving fails.

**Reference** BRD Patient Module, SRS Users API

## Phase 3 — Search, Prescriptions, and Request Distribution

### FL-05 · Search by name and review suggestions

Clear suggestions locally below two characters. Search the medication dictionary as the patient types, display correction suggestions, distinguish original and selected names, and allow editing. Ignore stale responses when the patient changes the query.

**Acceptance criteria** The sample Panadol Exrta suggests Panadol Extra, and submission uses the name the patient confirms.

**Reference** FR-03, FR-05, UC-02

### FL-06 · Upload a prescription and review extracted text

Preview the image, upload it to Backend as multipart data, and show extracted text and suggested medication names according to the AI contract. If several names appear, let the patient select the medication for this request.

**Acceptance criteria** The patient can correct a misread name or proceed manually if upload fails or no suggestion is returned.

**Reference** FR-04, FR-05, UC-03

### FL-07 · Submit a medication request and track its status

Get the request location and confirm it according to the manual location decision. Submit the confirmed `drugName`, optional `originalDrugName`, location and optional owned image reference. Reuse the same `Idempotency-Key` across retries for one submission. Open the request by the returned ID and connect the patient’s request list to the API.

**Acceptance criteria** One Pending request appears with the server time and remains in the list after reopening. The app clearly shows when there are no responses.

**Reference** FR-03, FR-06, UC-02

## Phase 4 — Responses, Reservations, and Request Closure

### FL-08 · Display pharmacy results and open contact actions

Show name, distance, rating, opening hours, and remaining time for each response in server order. Use the responding pharmacy’s phone and WhatsApp details and handle external app launch failure.

**Acceptance criteria** The nearest pharmacy appears first, then rating and earliest response break ties. Each card opens the right number.

**Reference** FR-08, FR-09, UC-04, UC-05

### FL-09 · Choose a response and track the reservation

Send `responseId` to `POST /api/requests/{requestId}/select` and show Reserved after server confirmation. Compute the countdown from the expiration timestamp and refresh on resume or after the server rejects an expired response.

**Acceptance criteria** The patient can select one of two valid responses and see the chosen pharmacy. An expired response cannot be selected from a stale screen.

**Reference** FR-07, FR-08, FR-14, BRD §8

### FL-10 · Complete, cancel, and rate requests

Show actions permitted for the current state and the pharmacy name at completion. After successful completion, allow 1–5 stars and an optional comment. Refresh details and the request list after cancellation or completion.

**Acceptance criteria** One request can be completed and rated without a comment, another can be cancelled, and rating is available for completed requests only.

**Reference** FR-10–12, UC-06

## Phase 5 — Administration, Measurement, and Release

### FL-11 · Test on a device and deliver the build

Build Flutter against the integration environment and give the testing team installation instructions. Test location, images, Google sign-in, WhatsApp, phone calls, and resuming the app after a reservation expires.

**Acceptance criteria** A typed request and a prescription request both receive an actual response from the pharmacy dashboard. Record the device, build, and any cases that could not be tested.

**Reference** Technical Design §10, BRD §11
