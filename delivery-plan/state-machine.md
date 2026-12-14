# Request and Response State Machines

Two state machines run at the same time. The **request** belongs to the patient and moves through six states. Each **response** belongs to one pharmacy and has its own timer. A request with three responses has one request state and three response states, and they expire independently.

This is the implementation target for [OpenAPI](openapi.yaml). The backend implements T1–T14 (BE-06 to BE-10) and reads every deadline from the server clock. Each state-changing write locks the request row and first applies any deadline that has passed. A background job (`EXPIRY_SWEEP_SECONDS`) applies T4, T7, T10 and T11 for requests nobody touches. [Decision log](decisions.md) entries distinguish contract rules from proposals.

## Request states

```mermaid
stateDiagram-v2
    [*] --> PENDING : patient creates request (POST /api/requests)

    PENDING --> RESPONDED : pharmacy submits first valid response
    PENDING --> CANCELLED : patient cancels
    PENDING --> EXPIRED : request timeout elapses (proposed, open decision DEC-07)

    RESPONDED --> RESPONDED : another eligible pharmacy responds
    RESPONDED --> RESERVED : patient selects a valid response
    RESPONDED --> CANCELLED : patient cancels
    RESPONDED --> EXPIRED : last valid offer expires (proposed, open decision DEC-08)

    RESERVED --> COMPLETED : patient marks the request completed
    RESERVED --> CANCELLED : patient cancels (DEC-09)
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
    ACTIVE --> WITHDRAWN : pharmacy withdraws an unselected offer (DEC-14)
    EXPIRED --> [*]
    SELECTED --> [*]
    WITHDRAWN --> [*]
```

An offer is selectable only when the parent request is `RESPONDED`, the response belongs to that request, its status is `ACTIVE` and server time is strictly before `expiresAt`. Count only those offers in `activeResponseCount`. A `SELECTED` response records the winner even after the request closes. A sibling that still says `ACTIVE` cannot reopen the request.

## Transitions

Each row names the permitted actor. Check role, ownership or inbox eligibility before changing state. The conflict codes below depend on the attempted action.

| # | From | To | Trigger | Actor | Endpoint | Guard | Side effects |
|---|---|---|---|---|---|---|---|
| T1 | — | PENDING | Create request | Patient | `POST /api/requests` | Valid medication name, location present, optional image reference accepted; a retry with the same `Idempotency-Key` returns the existing request | Request stored with submission coordinates and server timestamp; distribution job finds eligible pharmacies; notifications queued |
| T2 | PENDING | RESPONDED | First valid response | Pharmacy | `POST /api/responses` | Pharmacy eligible for this request, request still PENDING, duration one of the five allowed values, no existing response from this pharmacy | Response stored with `respondedAt` and `expiresAt` from the server clock; first-response timestamp recorded for metrics |
| T3 | PENDING | CANCELLED | Cancel | Patient | `PUT /api/requests/{requestId}/cancel` | Request belongs to the caller and is PENDING | `cancelledAt` recorded; remove from actionable inbox results and retain notification delivery history |
| T4 | PENDING | EXPIRED | Request timeout | System | Scheduled job | An agreed timeout applies to requests that received no response (DEC-07) | Request closed as EXPIRED; recorded for the expiry metric |
| T5 | RESPONDED | RESERVED | Select a response | Patient | `POST /api/requests/{requestId}/select` | Caller owns the request, request is RESPONDED, target response is selectable at write time | `selectedPharmacyId` and `selectedResponseId` set; selected response becomes SELECTED; request keeps that response's `expiresAt` as its reservation deadline |
| T6 | RESPONDED | CANCELLED | Cancel | Patient | `PUT /api/requests/{requestId}/cancel` | Caller owns the request and it is RESPONDED | Request closed; every ACTIVE response for it becomes unselectable |
| T7 | RESPONDED | EXPIRED | Last offer expires | System | Scheduled job | No unexpired ACTIVE response remains for the request (DEC-08) | Request closed as EXPIRED |
| T8 | RESERVED | COMPLETED | Complete | Patient | `PUT /api/requests/{requestId}/complete` | Caller owns the request, request is RESERVED, reservation has not expired | `completedAt` recorded, selected pharmacy kept; rating becomes available |
| T9 | RESERVED | CANCELLED | Cancel | Patient | `PUT /api/requests/{requestId}/cancel` | Caller owns the request and it is RESERVED (allowed states: DEC-09) | Request closed. Keep selection and first-response history. Cancellation does not count as completion |
| T10 | RESERVED | EXPIRED | Reservation expires | System | Scheduled job | Server time is at or after the selected deadline | Request closed as EXPIRED; completion and rating no longer possible |
| T11 | ACTIVE | EXPIRED | Timer | System | Scheduled job | Server time is at or after `expiresAt` | Response leaves the patient's active list and the pharmacy's active list; apply T7 only to a RESPONDED parent with no valid offers |
| T12 | ACTIVE | SELECTED | Selection | Patient | `POST /api/requests/{requestId}/select` | Same guards as T5 | Response marked SELECTED; other responses stay ACTIVE until their own expiry but cannot be selected |
| T13 | RESPONDED | RESPONDED | Additional offer | Pharmacy | `POST /api/responses` | A different eligible pharmacy responds while the request is still open, using a valid duration | Keep the first response time and assign the new response its own deadline |
| T14 | ACTIVE | WITHDRAWN | Withdraw | Pharmacy | `DELETE /api/responses/{responseId}` | Own ACTIVE, unselected offer before `expiresAt` on a RESPONDED request | 204. The row keeps `withdrawn_at` and is hidden from the patient. The pharmacy cannot respond again. If no valid offer remains, the request returns to PENDING (DEC-14) |

### Rules the implementation must keep

1. **Server clock only.** `respondedAt`, `expiresAt`, `completedAt`, and `cancelledAt` are set by the server. A client-supplied timestamp is ignored.
2. **One response per pharmacy per request.** A repeat submit returns the existing response (`200`) instead of creating a second one; a second, different response returns `409 DUPLICATE_RESPONSE`.
3. **Selection is atomic.** Each selection, completion, cancellation and expiry checks the current state and deadline inside its own transaction, so a request cannot end up both COMPLETED and CANCELLED (BE-10).
4. **Expiry never deletes.** Expired rows stay for metrics and for the admin record.
5. **Rating only after COMPLETED.** `POST /api/reviews` rejects a request that is not COMPLETED with `409 REQUEST_NOT_COMPLETED`.
6. **Terminal means terminal.** COMPLETED, CANCELLED and EXPIRED accept no further request transition. Repeat reads, idempotent retries and a permitted review leave the state unchanged.

## Conflict handling

| Attempt | Expected result | Client action |
|---|---|---|
| Submit an offer from a pharmacy outside the recipient list | 403 `NOT_ELIGIBLE` | Remove the action and refresh the inbox |
| Respond to a closed request or cancel a terminal request | 409 `REQUEST_CLOSED` | Reload the current request |
| Select an expired offer while another is valid | 409 `RESPONSE_EXPIRED` | Refresh the list and leave valid offers selectable |
| Select when the request has already closed | 409 `REQUEST_CLOSED` | Reload the selected or terminal state |
| Complete before selection or after the reservation expires | 409 `INVALID_STATE` or `RESERVATION_EXPIRED` respectively | Refresh and hide completion |
| Withdraw an expired or selected offer | 409 `INVALID_STATE` | Keep its history and refresh the actions |
| Rate before completion | 409 `REQUEST_NOT_COMPLETED` | Keep ratings unavailable |

**Boundary test.** At exactly `expiresAt`, selection and completion must fail even if the expiry job has not run. See [acceptance tests](acceptance.md) for the shared clock. Resolve DEC-07, DEC-08, DEC-10 and DEC-14 in the [decision log](decisions.md) for pending timeouts, last-offer expiry, unselected offers and withdrawals.
