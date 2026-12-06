# Request and Response State Machines

Two state machines run at the same time. The **request** belongs to the patient and moves through six states. Each **response** belongs to one pharmacy and has its own timer. A request with three responses has one request state and three response states, and they expire independently.

This document replaces the linear chain in `Pharma Finder.md` (BRD §8), which showed `Pending → Responded → Reserved → Completed / Expired / Cancelled`. That chain is wrong in one important way: cancellation and expiration are not steps after Reserved, they can happen earlier. The diagram below is the version the API enforces (`openapi.yaml`, `POST /api/requests/{requestId}/select`, `PUT /api/requests/{requestId}/cancel`, `PUT /api/requests/{requestId}/complete`).

## Request states

```mermaid
stateDiagram-v2
    [*] --> PENDING : patient creates request (POST /api/requests)

    PENDING --> RESPONDED : pharmacy submits first valid response
    PENDING --> CANCELLED : patient cancels
    PENDING --> EXPIRED : request timeout elapses (proposed, open decision DEC-07)

    RESPONDED --> RESERVED : patient selects a valid response
    RESPONDED --> CANCELLED : patient cancels
    RESPONDED --> EXPIRED : last valid offer expires (proposed, open decision DEC-08)

    RESERVED --> COMPLETED : patient marks the request completed
    RESERVED --> CANCELLED : patient cancels (proposed, open decision DEC-09)
    RESERVED --> EXPIRED : selected reservation expires

    COMPLETED --> [*]
    CANCELLED --> [*]
    EXPIRED --> [*]

    note right of RESPONDED
        Stays RESPONDED while at least one
        offer is still valid. One response
        can expire without closing the request.
    end note

    note right of RESERVED
        Exactly one selected response.
        Its expiry timestamp becomes the
        request's reservation deadline.
    end note
```

## Response states

```mermaid
stateDiagram-v2
    [*] --> ACTIVE : pharmacy responds (POST /api/responses)
    ACTIVE --> EXPIRED : expiresAt reached (server clock)
    ACTIVE --> SELECTED : patient selects this response
    EXPIRED --> [*]
    SELECTED --> [*]
```

A response is valid only while `status = ACTIVE` and `expiresAt > now`. `SELECTED` is terminal: the response that won the request. Responses that were not selected keep their own `expiresAt` but can no longer be selected, because the request is no longer `RESPONDED`.

## Transitions

`Actor` is the only role allowed to trigger the transition. The API rejects any other caller with `403 FORBIDDEN`, and rejects a transition the current state does not allow with `409 REQUEST_CLOSED`.

| # | From | To | Trigger | Actor | Endpoint | Guard | Side effects |
|---|---|---|---|---|---|---|---|
| T1 | — | PENDING | Create request | Patient | `POST /api/requests` | Valid medication name, location present, optional image reference accepted; a retry with the same `Idempotency-Key` returns the existing request | Request stored with submission coordinates and server timestamp; distribution job finds eligible pharmacies; notifications queued |
| T2 | PENDING | RESPONDED | First valid response | Pharmacy | `POST /api/responses` | Pharmacy eligible for this request, request still PENDING, duration one of the five allowed values, no existing active response from this pharmacy | Response stored with `respondedAt` and `expiresAt` from the server clock; first-response timestamp recorded for metrics |
| T3 | PENDING | CANCELLED | Cancel | Patient | `PUT /api/requests/{requestId}/cancel` | Request belongs to the caller and is PENDING | `cancelledAt` recorded; open notifications marked closed; pharmacy inbox drops the item |
| T4 | PENDING | EXPIRED | Request timeout | System | Scheduled job | An agreed timeout applies to requests that received no response (DEC-07) | Request closed as EXPIRED; recorded for the expiry metric |
| T5 | RESPONDED | RESERVED | Select a response | Patient | `POST /api/requests/{requestId}/select` | Caller owns the request, request is RESPONDED, target response is ACTIVE and belongs to this request | `selectedPharmacyId` and `selectedResponseId` set; selected response becomes SELECTED; request keeps that response's `expiresAt` as its reservation deadline |
| T6 | RESPONDED | CANCELLED | Cancel | Patient | `PUT /api/requests/{requestId}/cancel` | Caller owns the request and it is RESPONDED | Request closed; every ACTIVE response for it becomes unselectable |
| T7 | RESPONDED | EXPIRED | Last offer expires | System | Scheduled job | No ACTIVE response remains for the request (DEC-08) | Request closed as EXPIRED |
| T8 | RESERVED | COMPLETED | Complete | Patient | `PUT /api/requests/{requestId}/complete` | Caller owns the request, request is RESERVED, reservation has not expired | `completedAt` recorded, selected pharmacy kept; rating becomes available |
| T9 | RESERVED | CANCELLED | Cancel | Patient | `PUT /api/requests/{requestId}/cancel` | Caller owns the request and it is RESERVED (allowed states: DEC-09) | Request closed; the selected response no longer counts as a success |
| T10 | RESERVED | EXPIRED | Reservation expires | System | Scheduled job | `expiresAt` of the selected response has passed | Request closed as EXPIRED; completion and rating no longer possible |
| T11 | ACTIVE | EXPIRED | Timer | System | Scheduled job | `expiresAt` passed | Response leaves the patient's active list and the pharmacy's active list; the request only closes if no other offer is valid |
| T12 | ACTIVE | SELECTED | Selection | Patient | `POST /api/requests/{requestId}/select` | Same guards as T5 | Response marked SELECTED; other responses stay ACTIVE until their own expiry but cannot be selected |

### Rules the implementation must keep

1. **Server clock only.** `respondedAt`, `expiresAt`, `completedAt`, and `cancelledAt` are set by the server. A client-supplied timestamp is ignored.
2. **One response per pharmacy per request.** A repeat submit returns the existing response (`200`) instead of creating a second one; a second, different response returns `409 DUPLICATE_RESPONSE`.
3. **Selection is atomic.** Concurrent select, cancel, and expiry run in one transaction with a state check at write time, so a request cannot end up both COMPLETED and CANCELLED (BE-10).
4. **Expiry never deletes.** Expired rows stay for metrics and for the admin record.
5. **Rating only after COMPLETED.** `POST /api/reviews` rejects a request that is not COMPLETED with `409 REQUEST_NOT_COMPLETED`.
6. **Terminal means terminal.** COMPLETED, CANCELLED, and EXPIRED accept no further transition; every attempt returns `409 REQUEST_CLOSED`.

## Open decisions this machine depends on

These are recorded with an owner to be filled in `decisions.md`. The diagram uses the proposed behavior until the project lead decides.

| Ref | Question | Proposed | Blocks |
|---|---|---|---|
| DEC-07 | Does a request with no response ever expire on its own, and after how long? | Yes, after an agreed timeout; until then it stays PENDING until cancelled | T4, BE-08, FL-09 |
| DEC-08 | When does a RESPONDED request become EXPIRED? | When the last ACTIVE offer expires | T7, BE-10 |
| DEC-09 | From which states may a patient cancel? | PENDING, RESPONDED, RESERVED | T3, T6, T9, UX-08 |
| DEC-10 | What happens to the other offers when one is selected? | They stay ACTIVE until their own expiry and become unselectable; the request is already RESERVED | T12, BE-10 |
