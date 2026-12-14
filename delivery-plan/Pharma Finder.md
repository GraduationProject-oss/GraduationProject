# BRD – Pharma Finder

## Version 1.0

> **Implementation guide · 14 December 2026.** This file combines the business requirements (BRD), software requirements (SRS) and original technical design (TD). Each restarts its section numbering. Use the [delivery plan](README.md) for the five team phases, [OpenAPI](openapi.yaml) for message formats, the [ERD](erd.md) for storage and the [state machine](state-machine.md) for transitions. See the [decision log](decisions.md) for proposals and the [acceptance tests](acceptance.md) for verification.
>
> Release 1 covers Sohag. The three business roadmap stages are separate from the five delivery phases. The patient app uses Flutter in the delivery plan. The original React Native and Expo notes below are historical.

### Project Name

Pharma Finder

### Document Type

Business Requirements Document (BRD)

### Project Type

Graduation Project → Potential Startup

### Target Region

Sohag Governorate (Phase 1)

---

# 1. Executive Summary

Pharma Finder is a healthcare platform designed to solve the problem of unavailable medications by connecting patients with pharmacies that have the requested medicine.

Instead of physically searching multiple pharmacies, the patient submits a medication request through the platform. Nearby pharmacies receive the request and pharmacies that have the medicine respond. The patient then views available pharmacies sorted by distance and communicates directly with the selected pharmacy.

The platform includes AI-powered medication name correction and prescription OCR assistance.

---

# 2. Business Problem

Patients often spend significant time searching for unavailable medications.

Current process:

Patient → Pharmacy 1 → Pharmacy 2 → Pharmacy 3 → Pharmacy 4 → Not Found

Problems:

* Time consuming
* Physical effort
* Transportation cost
* Delayed treatment

---

# 3. Business Goals

### Primary Goals

* Reduce medication search time
* Connect patients and pharmacies
* Increase visibility for pharmacies
* Provide location-based medication discovery

### Secondary Goals

* Build medication shortage analytics
* Create pharmacy performance metrics
* Enable future startup scalability

---

# 4. Project Scope

## In Scope

### Patient Module

* Registration
* Login
* Profile Management
* Create Medication Request
* Search Medication
* Upload Prescription Image
* View Pharmacy Responses
* Contact Pharmacy
* Rate Pharmacy

### Pharmacy Module

* Login
* Complete Profile
* Set Location
* Set Working Hours
* Receive Requests
* Respond to Requests
* Set Reservation Expiration
* Manage Active Responses

### Admin Module

* Manage Pharmacies
* Manage Users
* Monitor Requests
* View Analytics
* Generate Reports

### AI Module

* OCR Extraction
* Drug Name Correction

### Maps Module

* User Geolocation
* Pharmacy Geolocation
* Distance Calculation

---

# 5. Out of Scope (Version 1)

* Online Payments
* Medicine Delivery
* Inventory Management
* ERP Integration
* Pharmacy POS Integration
* Electronic Prescriptions
* Insurance Systems

---

# 6. User Roles

## Patient

Purpose:
Find unavailable medications.

Permissions:

* Create requests
* Upload prescriptions
* View responses
* Contact pharmacies
* Rate pharmacies

---

## Pharmacy

Purpose:
Respond to medication requests.

Permissions:

* View requests
* Respond to requests
* Set reservation duration
* Manage profile

---

## Admin

Purpose:
Manage platform operations.

Permissions:

* Manage pharmacies
* Manage users
* View analytics
* Suspend accounts

---

# 7. Functional Requirements

---

## FR-01 User Registration

A patient registers with an email address or phone number and a password, or signs up through Google. Check the supplied email and phone for duplicates after normalization. See [DEC-13](decisions.md) for cross-role identity handling.

---

## FR-02 User Login

Patients can sign in using any of the following methods.

* Email + Password
* Phone + Password
* Google Login

Pharmacies use credentials issued by an admin. Administrators use their assigned accounts. Enforce active status and role on protected operations.

---

## FR-03 Create Medication Request

Submit one confirmed name per request. A typed request works without an image or AI. Confirm a location before submission and keep that point even after a profile edit. A retry with the same patient and idempotency key returns the existing request.

Store the submission coordinates and server timestamp. The initial state is PENDING.

---

## FR-04 OCR Processing

1. The patient uploads an optional prescription image.
2. OCR returns extracted text and name correction suggests candidates.
3. The patient reviews and edits one medication name.
4. The patient confirms the request separately under FR-03.

If several names are detected, the patient chooses one. Unclear text or a service failure leaves manual entry available. See [DEC-04](decisions.md) for image handling.

---

## FR-05 Drug Name Correction

Input:

Misspelled Drug Name

Output:

Zero or more candidate names. Preserve the original spelling and let the patient edit or reject a suggestion.

Example:

Panadol Exrta
→ Panadol Extra

---

## FR-06 Request Distribution

Distribute one inbox item per eligible pharmacy using the request location. The pharmacy must be active and within the agreed area and radius. See [DEC-11](decisions.md) for the proposed proximity and opening-hours rules.

Notification Channels:

* Push Notification
* Email Notification

---

## FR-07 Pharmacy Response

An eligible pharmacy that has the medication can respond once per request. Send `reservationMinutes` as 30, 60, 120, 240 or 1440 (30 minutes, 1, 2, 4 or 24 hours). The server starts the timer when it accepts the response.

---

## FR-08 Patient Response View

Patient sees:

* Pharmacy Name
* Distance
* Rating
* Working Hours
* Reservation Time

Sorting:

1. Shortest distance
2. Highest rating for equal distances
3. Earliest response for equal distances and ratings

The owner may select one valid response. The server records its ID and pharmacy, changes the request to RESERVED and retains the original deadline.

---

## FR-09 Contact Pharmacy

Patient may contact through:

* WhatsApp
* Phone Call

Only the owner of the request can use the responding pharmacy’s contact details for this flow. Calling or opening WhatsApp leaves the request state unchanged.

---

## FR-10 Request Completion

After pickup, the patient can mark their own RESERVED request as COMPLETED before its deadline.

System stores:

* Completion Date
* Selected Pharmacy

---

## FR-11 Request Cancellation

The patient can cancel their own PENDING, RESPONDED or RESERVED request. Record the cancellation time and change the state to CANCELLED. A terminal request cannot be reopened.

---

## FR-12 Pharmacy Rating

After completion, the patient who owns the request may rate the selected pharmacy with 1–5 stars and an optional comment. A repeat submission returns the existing review and leaves the average unchanged.

---

## FR-13 Pharmacy Profile

Fields:

* Name
* Address
* Phone
* WhatsApp (optional)
* Location
* Working Hours

Save seven distinct weekdays in local time. A closed day needs no hours. Each open day needs both an opening and a closing time.

---

## FR-14 Reservation Expiration

Each offer expires independently at its own deadline. The selected reservation expires at the selected offer’s deadline. An expired offer cannot be selected. When the reservation expires, set the request to EXPIRED.

---

# 8. Request Lifecycle

| Current state | Action | Next state |
|---|---|---|
| PENDING | First eligible pharmacy responds | RESPONDED |
| RESPONDED | Another pharmacy responds or one offer expires while another remains valid | RESPONDED |
| RESPONDED | Patient selects a valid response | RESERVED |
| RESERVED | Patient confirms pickup before the deadline | COMPLETED |
| PENDING, RESPONDED or RESERVED | Patient cancels | CANCELLED |
| RESERVED | Selected offer reaches its deadline | EXPIRED |
| PENDING or RESPONDED | No-response timeout or last-offer expiry, subject to DEC-07 and DEC-08 | EXPIRED |

See the [transition rules](state-machine.md) for concurrency, retries and withdrawal. Rating a completed request does not change its status.

---

# 9. Admin Dashboard

## Users Analytics

* Total Users
* New Users
* Active Users

---

## Pharmacy Analytics

* Total Pharmacies
* Active Pharmacies
* Top Rated Pharmacies
* Most Active Pharmacies

---

## Request Analytics

* Total Requests
* Completed Requests
* Cancelled Requests
* Expired Requests

---

## Drug Analytics

* Most Requested Drugs
* Most Unavailable Drugs
* Most Reserved Drugs

---

## Performance Analytics

* Average Response Time
* Success Rate
* Completion Rate

---

# 10. AI Requirements

## AI Module 1

Prescription OCR

Technology:

Python

Framework:

EasyOCR / TrOCR

Output:

Extracted Medication Text

---

## AI Module 2

Drug Name Correction

Dataset:

Medication Names Dataset

Techniques:

* Fuzzy Matching
* Levenshtein Distance
* NLP Matching

Output:

Candidate names for patient review. An empty list leaves manual entry available.

---

# 11. Non-Functional Requirements

## Security

* JWT Authentication
* Password Hashing
* HTTPS
* Input Validation

---

## Performance

API Response:

< 2 Seconds

Search:

< 1 Second

---

## Availability

99% Uptime

---

## Scalability

Support:

* Multiple Cities
* Multiple Governorates

---

# 12. Database (High-Level)

Users

Pharmacies

DrugRequests

PharmacyResponses

Reviews

Notifications

AdminUsers

DrugDictionary

---

# 13. Technology Stack

## Frontend Web

* Next.js
* TypeScript
* Tailwind CSS
* Shadcn UI

---

## Mobile

* Flutter and Dart for the patient app in the [current delivery plan](FL.md)
* Original proposal retained for reference only — React Native and Expo

---

## Backend

* Node.js
* Express.js

---

## Database

* PostgreSQL

ORM:

* Prisma

---

## Authentication

* JWT
* Google OAuth

---

## Maps

* Google Maps API

---

## Notifications

* Firebase Cloud Messaging (FCM)

---

## Email

* Nodemailer

---

## AI Services

* Python
* FastAPI

---

## OCR

* EasyOCR
* TrOCR

---

## Deployment

Frontend:

* Vercel

Backend:

* Render / VPS

Database:

* PostgreSQL Cloud

---

# 14. Future Roadmap

Phase 2

* Delivery Integration
* Pharmacy Subscription Plans
* Advanced Analytics
* Inventory Sync

Phase 3

* Nationwide Expansion
* AI Drug Recommendations
* Pharmacy ERP Integrations

---

# Success Metrics

* Average Search Time Reduction
* Request Success Rate
* Active Pharmacies
* User Satisfaction
* Monthly Active Users

---

# SRS - Software Requirements Specification

## Pharma Finder v1.0

---

# 1. System Architecture

## Architecture Style

Microservice Ready Modular Architecture

### Components

1. Web Frontend
2. Mobile Application
3. Backend API
4. AI Service
5. PostgreSQL Database
6. Notification Service
7. File Storage Service

---

# 2. High Level Architecture

```mermaid
flowchart LR
    Mobile[Patient Flutter app] --> API[Express API]
    Web[Pharmacy and admin web] --> API
    API --> DB[(PostgreSQL via Prisma)]
    API --> AI[FastAPI for OCR and correction]
    API --> Storage[Restricted image storage]
    API --> Push[FCM]
    API --> Mail[Email]
```

The diagram describes the target architecture. The API owns authorization, distribution and state changes. The mobile app submits a confirmed name through the API even when AI is unavailable.

---

# 3. Database Design

> **Historical schema.** Use the [current ERD](erd.md) for database work, including weekly schedules, response selection and submission coordinates.

## Users Table

| Field         | Type      |
| ------------- | --------- |
| id            | UUID      |
| full_name     | VARCHAR   |
| email         | VARCHAR   |
| phone         | VARCHAR   |
| password_hash | VARCHAR   |
| latitude      | DECIMAL   |
| longitude     | DECIMAL   |
| created_at    | TIMESTAMP |
| updated_at    | TIMESTAMP |

---

## Pharmacies Table

| Field        | Type      |
| ------------ | --------- |
| id           | UUID      |
| name         | VARCHAR   |
| email        | VARCHAR   |
| phone        | VARCHAR   |
| whatsapp     | VARCHAR   |
| address      | TEXT      |
| latitude     | DECIMAL   |
| longitude    | DECIMAL   |
| rating       | FLOAT     |
| opening_time | TIME      |
| closing_time | TIME      |
| is_active    | BOOLEAN   |
| created_at   | TIMESTAMP |

---

## DrugRequests Table

| Field                | Type      |
| -------------------- | --------- |
| id                   | UUID      |
| user_id              | UUID      |
| drug_name            | VARCHAR   |
| corrected_drug_name  | VARCHAR   |
| request_status       | ENUM      |
| selected_pharmacy_id | UUID      |
| created_at           | TIMESTAMP |
| completed_at         | TIMESTAMP |

---

## PharmacyResponses Table

| Field              | Type      |
| ------------------ | --------- |
| id                 | UUID      |
| pharmacy_id        | UUID      |
| request_id         | UUID      |
| reservation_expiry | TIMESTAMP |
| response_time      | TIMESTAMP |

---

## Reviews Table

| Field       | Type      |
| ----------- | --------- |
| id          | UUID      |
| user_id     | UUID      |
| pharmacy_id | UUID      |
| request_id  | UUID      |
| rating      | INTEGER   |
| comment     | TEXT      |
| created_at  | TIMESTAMP |

---

## Notifications Table

| Field       | Type      |
| ----------- | --------- |
| id          | UUID      |
| receiver_id | UUID      |
| title       | VARCHAR   |
| body        | TEXT      |
| is_read     | BOOLEAN   |
| created_at  | TIMESTAMP |

---

## DrugDictionary Table

| Field           | Type      |
| --------------- | --------- |
| id              | UUID      |
| drug_name       | VARCHAR   |
| normalized_name | VARCHAR   |
| created_at      | TIMESTAMP |

---

# 4. Request Statuses

Pending

Responded

Reserved

Completed

Expired

Cancelled

---

# 5. Authentication Flow

User Login

↓

Validate Credentials

↓

Generate JWT

↓

Return Access Token

↓

Protected Routes

---

# 6. Patient Use Cases

## UC-01 Register

Actor:
Patient

Flow:

* Open Registration
* Enter Data
* Submit
* Account Created

---

## UC-02 Create Request

Actor:
Patient

Flow:

* Enter or review one medication name and confirm the submission pin.
* Submit once and reuse the same key if a network retry is needed.
* The system saves the PENDING request and notifies eligible pharmacies. The patient opens the request by ID.
* Cancel while permitted under FR-11 or continue to UC-04 once offers arrive.

---

## UC-03 Upload Prescription

Actor:
Patient

Flow:

* Upload Image
* OCR Processing
* Extract Text
* Suggest names and show the extracted text.
* Confirm one name or switch to manual entry, then continue to UC-02.

---

## UC-04 View Responses

Actor:
Patient

Flow:

* Open Request
* View Available Pharmacies
* Sort using FR-08 and show remaining time for each response.
* Select a valid response to reserve it or refresh when the server rejects an expired offer.

---

## UC-05 Contact Pharmacy

Actor:
Patient

Flow:

* Choose a responding pharmacy to contact.
* Open WhatsApp or call the pharmacy. Offer the phone fallback if WhatsApp is unavailable.
* Keep reservation selection separate from contact.

---

## UC-06 Rate Pharmacy

Actor:
Patient

Flow:

* Confirm pickup from the selected pharmacy before the reservation expires.
* Once COMPLETED, submit one rating of 1–5 stars with an optional comment.

---

# 7. Pharmacy Use Cases

## UC-07 Login

Actor:
Pharmacy

Flow:

* Login
* Dashboard Access

---

## UC-08 Respond To Request

Actor:
Pharmacy

Flow:

* Open Request
* Click Available
* Select Reservation Duration
* Submit Response

---

## UC-09 Manage Profile

Actor:
Pharmacy

Flow:

* Update Working Hours
* Update Contact Information
* Update Location

---

# 8. Admin Use Cases

## UC-10 Create Pharmacy Account

Actor:
Admin

Flow:

* Create Pharmacy
* Generate Credentials
* Send Credentials

---

## UC-11 View Analytics

Actor:
Admin

Flow:

* Open Dashboard
* View metrics for a chosen period and inspect matching requests.
* Export the same period as CSV under the permissions in [DEC-06](decisions.md).

---

## UC-12 Manage Users

Actor:
Admin

Flow:

* Search User
* Suspend User
* Activate User

---

# 9. API Design

> **Historical endpoint subset.** Use the [current API contract](openapi.yaml). In particular, reservation requires `POST /api/requests/{requestId}/select` with `responseId`. Completion and cancellation are distinct operations.

## Authentication

POST /api/auth/register

POST /api/auth/login

POST /api/auth/google

---

## Users

GET /api/users/profile

PUT /api/users/profile

---

## Requests

POST /api/requests

GET /api/requests

GET /api/requests/:id

PUT /api/requests/:id/cancel

PUT /api/requests/:id/complete

---

## Pharmacy Responses

POST /api/responses

GET /api/responses/request/:id

---

## Reviews

POST /api/reviews

GET /api/reviews/pharmacy/:id

---

## OCR

POST /api/ocr

---

## Drug Correction

POST /api/drugs/correct

---

# 10. Admin Dashboard Metrics

Users Count

Pharmacies Count

Requests Count

Completed Requests

Expired Requests

Cancelled Requests

Success Rate

Average Response Time

Most Requested Drugs

Most Unavailable Drugs

Top Rated Pharmacies

Most Active Pharmacies

---

# 11. AI Service Design

Module 1:

OCR Service

Input:
Prescription Image

Output:
Raw Extracted Text

---

Module 2:

Drug Correction Service

Input:
Extracted Text

Output:
Candidate medication names for patient review

---

# 12. Security

JWT Authentication

Password Hashing (bcrypt)

Rate Limiting

Input Sanitization

Role Authorization

CORS Protection

Helmet Security

HTTPS

---

# 13. Deployment

Frontend:
Vercel

Backend:
Render VPS

AI:
Separate FastAPI Service

Database:
PostgreSQL Cloud

Storage:
Cloudinary

---

# Pharma Finder - ERD & Technical Design v1.0

# 1. Entity Relationship Diagram (ERD)

> **Historical design.** The [canonical ERD](erd.md) supersedes TD §§1–2. The original diagram and table lists are retained for reference.

```mermaid
erDiagram
    USERS ||--o{ DRUG_REQUESTS : submits
    PHARMACIES o|--o{ DRUG_REQUESTS : selected_for
    DRUG_REQUESTS ||--o{ PHARMACY_RESPONSES : receives
    PHARMACIES ||--o{ PHARMACY_RESPONSES : sends
    PHARMACIES ||--o{ PHARMACY_SCHEDULE : has
    USERS ||--o{ REVIEWS : writes
    PHARMACIES ||--o{ REVIEWS : receives
    DRUG_REQUESTS ||--o{ REVIEWS : has

    USERS {
        UUID id PK
        VARCHAR full_name "100"
        VARCHAR email UK "255"
        VARCHAR phone UK "20"
        TEXT password_hash
        DECIMAL latitude "10,8"
        DECIMAL longitude "11,8"
        BOOLEAN is_active "default true"
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    DRUG_REQUESTS {
        UUID id PK
        UUID user_id FK
        VARCHAR drug_name "255"
        VARCHAR corrected_drug_name "255"
        VARCHAR status "20 | PENDING, RESPONDED, RESERVED, COMPLETED, EXPIRED, CANCELLED"
        UUID selected_pharmacy_id FK "nullable"
        TIMESTAMP created_at
        TIMESTAMP updated_at
        TIMESTAMP completed_at "nullable"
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
        DECIMAL rating "2,1 | default 0"
        BOOLEAN is_active "default true"
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    REVIEWS {
        UUID id PK
        UUID user_id FK
        UUID pharmacy_id FK
        UUID request_id FK
        SMALLINT rating "CHECK 1 to 5"
        TEXT comment
        TIMESTAMP created_at
    }
    PHARMACY_RESPONSES {
        UUID id PK
        UUID request_id FK
        UUID pharmacy_id FK
        TIMESTAMP reservation_expiry
        TIMESTAMP responded_at
        BOOLEAN is_selected "default false"
    }
    PHARMACY_SCHEDULE {
        UUID id PK
        UUID pharmacy_id FK
        SMALLINT day_of_week "0 = Sunday, 6 = Saturday"
        TIME opening_time
        TIME closing_time
        BOOLEAN is_closed "default false"
    }
    NOTIFICATIONS {
        UUID id PK
        VARCHAR receiver_type "20 | USER, PHARMACY"
        UUID receiver_id
        VARCHAR title "255"
        TEXT body
        BOOLEAN is_read "default false"
        TIMESTAMP created_at
    }
    DRUG_DICTIONARY {
        UUID id PK
        VARCHAR drug_name UK "255"
        VARCHAR normalized_name UK "255"
        TIMESTAMP created_at
    }
    ADMIN_USERS {
        UUID id PK
        VARCHAR full_name "100"
        VARCHAR email UK "255"
        TEXT password_hash
        VARCHAR role "50 | SUPER_ADMIN, ADMIN, SUPPORT"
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

- Version 1.0 · 25-05-2025 · PostgreSQL · Crow’s Foot
- UUID primary keys identify records. The schema records creation and update timestamps where shown. Tables with an `is_active` flag can use it for soft deletion.
- Notification recipients are identified by `receiver_type` and `receiver_id`.

Users
│
├── DrugRequests
│       │
│       ├── PharmacyResponses
│       │
│       └── Reviews
│
└───────────────┐
│
Pharmacies ─────┘

Pharmacies
│
└── PharmacyResponses

Pharmacies
│
└── Reviews

DrugDictionary
(Independent Lookup Table)

Notifications
(Related to Users / Pharmacies)

---

# 2. Database Schema

## Users

id UUID PK

full_name VARCHAR(100)

email VARCHAR(255) UNIQUE

phone VARCHAR(20) UNIQUE

password_hash TEXT

latitude DECIMAL(10,8)

longitude DECIMAL(11,8)

is_active BOOLEAN

created_at TIMESTAMP

updated_at TIMESTAMP

---

## Pharmacies

id UUID PK

name VARCHAR(255)

email VARCHAR(255)

phone VARCHAR(20)

whatsapp VARCHAR(20)

address TEXT

latitude DECIMAL(10,8)

longitude DECIMAL(11,8)

opening_time TIME

closing_time TIME

rating DECIMAL(2,1)

is_active BOOLEAN

created_at TIMESTAMP

updated_at TIMESTAMP

---

## DrugRequests

id UUID PK

user_id UUID FK

drug_name VARCHAR(255)

corrected_drug_name VARCHAR(255)

status ENUM

selected_pharmacy_id UUID FK

created_at TIMESTAMP

updated_at TIMESTAMP

completed_at TIMESTAMP

---

Status Values

PENDING

RESPONDED

RESERVED

COMPLETED

EXPIRED

CANCELLED

---

## PharmacyResponses

id UUID PK

request_id UUID FK

pharmacy_id UUID FK

reservation_expiry TIMESTAMP

responded_at TIMESTAMP

is_selected BOOLEAN

---

## Reviews

id UUID PK

request_id UUID FK

user_id UUID FK

pharmacy_id UUID FK

rating INTEGER

comment TEXT

created_at TIMESTAMP

---

## Notifications

id UUID PK

receiver_type ENUM

receiver_id UUID

title VARCHAR(255)

body TEXT

is_read BOOLEAN

created_at TIMESTAMP

---

Receiver Types

USER

PHARMACY

---

## DrugDictionary

id UUID PK

drug_name VARCHAR(255)

normalized_name VARCHAR(255)

created_at TIMESTAMP

---

# 3. API Contract

> **Historical examples.** Use [OpenAPI](openapi.yaml) and its [fixtures](fixtures/) when building clients. Replace `reservationHours` with `reservationMinutes`, supply a confirmed location on creation and read `accessToken` and `refreshToken` from the session.

AUTH

POST /api/auth/register

Request

{
"fullName": "",
"email": "",
"phone": "",
"password": ""
}

Response

{
"token": ""
}

---

POST /api/auth/login

Request

{
"email": "",
"password": ""
}

Response

{
"token": "",
"user": {}
}

---

REQUESTS

POST /api/requests

Request

{
"drugName": "Augmentin"
}

Response

{
"requestId": ""
}

---

GET /api/requests/:id

Response

{
"id": "",
"drugName": "",
"status": "",
"responses": []
}

---

PUT /api/requests/:id/cancel

---

PUT /api/requests/:id/complete

---

PHARMACY RESPONSES

POST /api/responses

Request

{
"requestId": "",
"reservationHours": 2
}

---

GET /api/responses/request/:id

---

REVIEWS

POST /api/reviews

Request

{
"requestId": "",
"rating": 5,
"comment": ""
}

---

OCR

POST /api/ocr

multipart/form-data

image

Response

{
"text": ""
}

---

DRUG CORRECTION

POST /api/drugs/correct

Request

{
"drugName": ""
}

Response

{
"suggestion": ""
}

---

# 4. Backend Folder Structure

src

├── modules

│ ├── auth

│ ├── users

│ ├── pharmacies

│ ├── requests

│ ├── responses

│ ├── reviews

│ ├── notifications

│ ├── analytics

│ └── drugs

│

├── middleware

│ ├── auth

│ ├── validation

│ └── errorHandler

│

├── config

│

├── services

│

├── utils

│

├── prisma

│

└── app.ts

---

# 5. Frontend Structure (Next.js)

src

├── app

│

├── pages

│

├── components

│ ├── ui

│ ├── maps

│ ├── pharmacy

│ ├── requests

│ └── reviews

│

├── hooks

│

├── services

│

├── store

│

└── types

---

# 6. Mobile Structure

> **Historical React Native outline.** Follow [FL-01](FL.md) for Flutter navigation, models and data sources.

src

├── screens

├── navigation

├── services

├── components

├── hooks

├── store

└── types

---

# 7. Admin Dashboard Pages

Dashboard

Users

Pharmacies

Drug Requests

Reviews

Analytics

Notifications

Settings

---

# 8. AI Service Architecture

FastAPI

│

├── OCR Endpoint

│

├── Drug Correction Endpoint

│

└── Future Models

---

# 9. Team Distribution

Frontend Web
2 Developers

Mobile
1 Developer

Backend
2 Developers

AI
1 Developer

Testing
1 Developer

Project Lead
1 Developer

---

# 10. MVP Scope

Release 1

Authentication

Drug Requests

Pharmacy Responses

Google Maps

Notifications

Ratings

Admin Dashboard

Drug Correction

OCR