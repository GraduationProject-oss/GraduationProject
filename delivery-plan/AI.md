# Pharma Finder AI Team

The team delivers two FastAPI operations to Backend for prescription text extraction and medication name suggestions. The patient reviews the medication name before submitting the request.

[Delivery plan](README.md) · [Fixed examples](fixtures/ai-01-examples.json) · [Dictionary and privacy decisions](decisions.md) · [Acceptance tests](acceptance.md)

## Phase 1 — User Journeys and Integration Contracts

### AI-01 · Define input and output formats

The JSON examples are hand-written. Supply matching synthetic image files and expected results for actual evaluation. Agree with Backend on the image input and raw text output for OCR, then the name input and suggestion output for correction. Document empty text, unsupported images, unreadable text, multiple names, and no match. Share fixed examples with Flutter through Backend.

**Acceptance criteria** Flutter can exercise upload and review using sample responses before a live model is available.

**Reference** FR-04, FR-05, SRS §11, Technical Design §3

### AI-02 · Prepare the medication dictionary and evaluation sample

Choose and version a source of medication names suitable for the Sohag launch. Normalize each record for search while retaining its display name. Prepare a synthetic or de-identified prescription sample with reference text and medication names. Keep evaluation examples separate from model tuning examples.

**Acceptance criteria** Rebuilding the same dictionary version produces the same number of cleaned records, and each evaluation sample has an expected result.

**Reference** BRD §10, SRS DrugDictionary

## Phase 2 — Accounts and Profiles

### AI-03 · Build name correction and measure the baseline

Normalize characters and spaces. Start with exact matching, then use fuzzy matching based on Levenshtein distance. Compare NLP matching if it improves specific cases. Record the expected name, top suggestion, and latency on the held-out sample.

**Acceptance criteria** Cover correct spelling, misspellings, and unknown names, then agree on a threshold for showing suggestions based on the results.

**Reference** FR-05, BRD §10

### AI-04 · Evaluate prescription OCR

Try EasyOCR and/or TrOCR on representative images, including an unclear image. Record raw text, medication name extraction quality, latency, and runtime requirements to select the model for the target environment.

**Acceptance criteria** Provide a reproducible comparison, an example of successful extraction, and an example that requires manual entry.

**Reference** FR-04, UC-03, BRD §10

## Phase 3 — Search, Prescriptions, and Request Distribution

### AI-05 · Deliver both FastAPI operations for integration

Implement OCR and name correction against the agreed contract. Provide `GET /health` at the FastAPI base URL for the existing Backend probe. Backend already calls `POST /correct` with JSON `{ "drugName" }`, expecting `{ "suggestions": [{ "name", "score" }] }`, and `POST /ocr` with the multipart field `image`, expecting `{ "text", "names": [{ "name", "score" }], "warning"? }`. Names are matched to dictionary entries by normalized name and scores lie from 0 to 1 (see `backend/src/modules/drugs/ai.ts`). Coordinate with Backend on passing extracted text to correction. Return the suggestion separately from the raw text, and handle errors and timeouts explicitly.

**Acceptance criteria** Backend can call both operations for a sample image and Flutter can display the text and editable suggestion. Standalone correction also works for typed names.

**Reference** FR-04, FR-05, SRS §11

### AI-06 · Test ambiguous and multiple medication names

Test similar names, different strengths, and prescriptions containing several medications. Identify cases that require patient selection or manual entry and share them with Backend and Flutter.

**Acceptance criteria** The request retains the name the patient confirmed. Manual entry remains available when OCR is unclear or yields no suitable match.

**Reference** FR-03–05, UC-03

## Phase 4 — Responses, Reservations, and Request Closure

### AI-07 · Verify confirmed names across requests and responses

Trace examples from original text to suggestion to the confirmed name shown to the pharmacy. Review analytics grouping keys with Backend and test two spellings of the same drug.

**Acceptance criteria** The pharmacy sees the confirmed name, accepted variants in the sample are grouped under the intended medication, and the original input remains available for review.

**Reference** FR-05, BRD §9 Drug Analytics

## Phase 5 — Administration, Measurement, and Release

### AI-08 · Deliver the service build and evaluation results

Pin model, dictionary, and FastAPI dependency versions. Give Backend startup and health-check instructions. Report top-suggestion accuracy, medication name extraction accuracy, and latency for both flows, with sample sizes and failure examples.

**Acceptance criteria** The same build runs in the integration environment and reproduces a known sample result. Manual requests remain available when OCR is down.

**Reference** SRS §§11, 13, BRD §11
