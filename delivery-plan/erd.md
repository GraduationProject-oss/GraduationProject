# Data Model (Canonical ERD)

This is the single database model for release 1. It replaces the two older versions that still appear in `Pharma Finder.md`: the mermaid ERD in TD §1 and the field lists in SRS §3. Both are kept for history and marked superseded there; this file is what migrations are written against (BE-02).

PostgreSQL, UUID primary keys, `created_at` / `updated_at` on every mutable table, soft delete through `is_active` where the table has one.

```mermaid
erDiagram
    USERS ||--o{ DRUG_REQUESTS : submits
    USERS ||--o{ REVIEWS : writes
    USERS ||--o{ DEVICE_TOKENS : registers
    PHARMACIES ||--o{ DRUG_REQUESTS : selected_for
    PHARMACIES ||--o{ PHARMACY_RESPONSES : sends
    PHARMACIES ||--o{ PHARMACY_SCHEDULE : has
    PHARMACIES ||--o{ REVIEWS : receives
    PHARMACIES ||--o{ DEVICE_TOKENS : registers
    DRUG_REQUESTS ||--o{ PHARMACY_RESPONSES : receives
    DRUG_REQUESTS ||--o| REVIEWS : has
    DRUG_REQUESTS ||--o{ NOTIFICATIONS : about
    DRUG_DICTIONARY ||--o{ DRUG_REQUESTS : matches

    USERS {
        UUID id PK
        VARCHAR full_name "100"
        VARCHAR email UK "255 nullable when phone is the identifier"
        VARCHAR phone UK "20 nullable when email is the identifier"
        TEXT password_hash "nullable for Google-only accounts"
        VARCHAR google_sub UK "255 nullable"
        DECIMAL latitude "10,8 nullable"
        DECIMAL longitude "11,8 nullable"
        VARCHAR locale "10 default ar-EG"
        VARCHAR timezone "64 default Africa/Cairo"
        BOOLEAN is_active "default true"
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    PHARMACIES {
        UUID id PK
        VARCHAR name "255"
        VARCHAR email UK "255"
        VARCHAR phone UK "20"
        VARCHAR whatsapp "20"
        TEXT address
        DECIMAL latitude "10,8"
        DECIMAL longitude "11,8"
        DECIMAL rating "2,1 default 0"
        BOOLEAN is_active "default true"
        TIMESTAMP credentials_sent_at "nullable"
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    PHARMACY_SCHEDULE {
        UUID id PK
        UUID pharmacy_id FK
        SMALLINT day_of_week "0 Sunday .. 6 Saturday"
        TIME opening_time "nullable when is_closed"
        TIME closing_time "nullable when is_closed"
        BOOLEAN is_closed "default false"
    }

    DRUG_REQUESTS {
        UUID id PK
        UUID user_id FK
        VARCHAR drug_name "255 original as entered"
        VARCHAR corrected_drug_name "255 confirmed name, nullable"
        VARCHAR status "20 PENDING RESPONDED RESERVED COMPLETED EXPIRED CANCELLED"
        DECIMAL request_latitude "10,8 submission location"
        DECIMAL request_longitude "11,8 submission location"
        VARCHAR image_url "512 nullable Cloudinary reference"
        VARCHAR image_public_id "255 nullable for deletion and retention"
        UUID selected_pharmacy_id FK "nullable"
        UUID selected_response_id FK "nullable"
        TIMESTAMP created_at
        TIMESTAMP updated_at
        TIMESTAMP completed_at "nullable"
        TIMESTAMP cancelled_at "nullable"
    }

    PHARMACY_RESPONSES {
        UUID id PK
        UUID request_id FK
        UUID pharmacy_id FK
        SMALLINT reservation_minutes "30 60 120 240 1440"
        TIMESTAMP responded_at
        TIMESTAMP expires_at
        BOOLEAN is_selected "default false"
        VARCHAR status "20 ACTIVE EXPIRED SELECTED"
    }

    REVIEWS {
        UUID id PK
        UUID user_id FK
        UUID pharmacy_id FK
        UUID request_id FK "unique one review per completed request"
        SMALLINT rating "CHECK 1 to 5"
        TEXT comment "nullable"
        TIMESTAMP created_at
    }

    NOTIFICATIONS {
        UUID id PK
        VARCHAR recipient_type "20 USER PHARMACY"
        UUID recipient_id
        UUID request_id FK "nullable deep link target"
        VARCHAR channel "10 PUSH EMAIL"
        VARCHAR status "20 PENDING SENT FAILED"
        VARCHAR title "255"
        TEXT body
        BOOLEAN is_read "default false"
        SMALLINT attempts "default 0"
        TIMESTAMP sent_at "nullable"
        TIMESTAMP created_at
    }

    DEVICE_TOKENS {
        UUID id PK
        VARCHAR owner_type "20 USER PHARMACY ADMIN"
        UUID owner_id
        VARCHAR token UK "512 FCM registration token"
        VARCHAR platform "10 WEB ANDROID IOS"
        VARCHAR user_agent "255 nullable"
        BOOLEAN is_active "default true"
        TIMESTAMP last_seen_at
        TIMESTAMP created_at
    }

    DRUG_DICTIONARY {
        UUID id PK
        VARCHAR drug_name "255 display name"
        VARCHAR normalized_name "255 searchable form"
        VARCHAR source "100 dictionary source and version"
        TIMESTAMP created_at
    }

    ADMIN_USERS {
        UUID id PK
        VARCHAR full_name "100"
        VARCHAR email UK "255"
        TEXT password_hash
        VARCHAR role "50 SUPER_ADMIN ADMIN SUPPORT"
        BOOLEAN is_active "default true"
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    SYSTEM_SETTINGS {
        UUID id PK
        VARCHAR key UK "100"
        TEXT value
        TIMESTAMP updated_at
    }
```

## What changed from the older versions, and why

Every change below comes from a task in the plan, not from a new product idea.

| Change | Why | Source |
|---|---|---|
| `DRUG_REQUESTS` gains `request_latitude`, `request_longitude` | The request must keep the location it was submitted from, even if the patient later edits the profile; distance to pharmacies is computed from it | BE-06, BE-07, FR-03, FL-07 |
| `DRUG_REQUESTS` gains `image_url` and `image_public_id` | A prescription image is optional on a request, and the Cloudinary reference must be deletable for retention | BE-05, BE-06, DEC-04 |
| `DRUG_REQUESTS` gains `selected_response_id`, `cancelled_at` | Selection must name one response, and cancellation time is needed for the request metrics | BE-10, BE-12 |
| `PHARMACIES` loses `opening_time` / `closing_time` | Hours are per day, and a pharmacy can be closed on a day; one pair of columns cannot express that | BE-04, FR-13, WEB-04 |
| `PHARMACY_SCHEDULE` is the only place hours live | Same as above; closed days are `is_closed = true` | BE-02, BE-04 |
| `PHARMACY_RESPONSES` gains `reservation_minutes` | The API contract sends integer minutes for the five durations, so the duration is stored in the same unit it is agreed and displayed in | BE-01, WEB-07, DEC-05 |
| `PHARMACY_RESPONSES` gains `expires_at`, `status` | Response expiry is independent of request expiry; the state machine needs an explicit response state | BE-08, BE-10, state-machine.md |
| `PHARMACY_RESPONSES` unique on `(request_id, pharmacy_id)` | A pharmacy submits one response per request; repeat clicks must not create a second row | BE-08, WEB-07 |
| `DEVICE_TOKENS` is new | Web Push and app push need a registered FCM token per device, and tokens are renewed | WEB-05, BE-07, FL-03 |
| `NOTIFICATIONS` gains `recipient_type` / `recipient_id` naming, `channel`, `status`, `attempts`, `request_id` | Each notification is stored per recipient and channel, retried only on the failed channel, and deep-links to one request | BE-07, WEB-05 |
| `USERS` gains `google_sub`, `locale`, `timezone`; `password_hash` becomes nullable | Google sign-in has no password, and Arabic data from Sohag needs a declared locale and timezone | BE-03, FR-02, UX-02, DEC-01 |
| `ADMIN_USERS` and `SYSTEM_SETTINGS` exist in the model | Admin roles govern access, and the service area, radius, and request timeout are settings, not code | BE-02, BE-12, README product decisions |
| `DRUG_DICTIONARY` gains `source` | A dictionary must be reproducible and versioned, so the record says which source and version produced it | AI-02, DEC-02 |

### Added during BE-02 implementation

These columns are in `backend/prisma/schema.prisma` but not in the diagram above. Each fills a gap a task requires.

| Change | Why | Source |
|---|---|---|
| `PHARMACIES` gains `password_hash` | Pharmacies sign in with credentials the admin issues; the ERD had nowhere to store them | BE-03, BE-04, WEB-03 |
| `DRUG_REQUESTS` gains `idempotency_key` (unique, nullable) | A retried `POST /api/requests` with the same `Idempotency-Key` must return the existing request | BE-06, state-machine T1 |
| `DRUG_REQUESTS` gains `first_response_at` | The average-response-time metric needs the first valid response time even after later responses expire | BE-08, BE-12 |
| `DRUG_REQUESTS` gains `dictionary_id` FK (nullable) | Implements the `DRUG_DICTIONARY matches DRUG_REQUESTS` relation in the diagram | BE-05 |
| Every table has RLS enabled with no policies | The database is hosted on Supabase, whose REST API would otherwise expose the `public` schema; the API connects as the owner and is unaffected | BE-13 |

## Constraints that are not visible in the diagram

- `PHARMACY_RESPONSES` is unique on `(request_id, pharmacy_id)`.
- `REVIEWS` is unique on `request_id`: one review per completed request.
- `PHARMACY_SCHEDULE` is unique on `(pharmacy_id, day_of_week)`.
- `DEVICE_TOKENS.token` is unique; a re-registered token updates the existing row instead of adding one.
- `NOTIFICATIONS (recipient_type, recipient_id, request_id, channel)` is unique, so a retry cannot create a second inbox entry.

## Field conventions

- **Timestamps** are `TIMESTAMPTZ` in UTC. Clients render them in `Africa/Cairo` unless the profile says otherwise.
- **Coordinates** are decimal degrees, 8 decimal places. The API sends them as numbers, not strings.
- **Distance** is not stored on a request; it is computed per pharmacy at distribution and response time and returned in meters.
- **Money** does not appear in release 1: there are no payments, subscriptions, or delivery fees in scope.
- **Ratings** are an integer 1–5 in `REVIEWS`; `PHARMACIES.rating` is the cached average the dashboards read, recalculated on each accepted review.
- **Health data**: prescription images are the only health data stored. Access and retention rules are an open decision (DEC-04); until it is decided, `image_url` must not be public and images must not be served without an authenticated request.

## Tables deliberately not added

| Not added | Why not |
|---|---|
| `INVENTORY`, `STOCK` | Inventory management is out of scope for release 1 (BRD §5) |
| `PAYMENTS`, `SUBSCRIPTIONS` | Out of scope for release 1 (BRD §5) |
| `AUDIT_LOG` | Not required by any task in the plan. If an admin action needs a trail, add it with a task and a decision, not silently |
| `ANALYTICS_EVENTS` | Metrics are computed from `DRUG_REQUESTS`, `PHARMACY_RESPONSES`, and `REVIEWS` timestamps; a separate event table is a later optimization |
