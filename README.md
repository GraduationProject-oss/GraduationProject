# Pharma Finder

Pharma Finder helps a patient in Sohag find a medication that is out of stock nearby: the patient sends one request, eligible pharmacies receive it, pharmacies that have the medicine respond with a reservation duration, and the patient picks a pharmacy, contacts it, completes the request, and rates it. The same request is visible in the patient app, the pharmacy dashboard, and the admin dashboard.

Graduation project, first release limited to Sohag Governorate.

## Status

**Documentation only.** There is no application code in this repository yet. The plan below is the agreed starting point for the five teams; the task IDs it uses are meant to be tracked on the project board.

## Where everything is

| Path | What it is |
|---|---|
| [`delivery-plan/`](delivery-plan/) | The delivery plan: one file per team plus the shared product documents |
| [`delivery-plan/openapi.yaml`](delivery-plan/openapi.yaml) | The API contract (OpenAPI 3.0.3). The single source of truth for endpoints, payloads, errors, pagination, and auth |
| [`delivery-plan/erd.md`](delivery-plan/erd.md) | The canonical database ERD. Supersedes the older ERD and table lists in the product document |
| [`delivery-plan/state-machine.md`](delivery-plan/state-machine.md) | Request and response states, transitions, who may trigger each one |
| [`delivery-plan/decisions.md`](delivery-plan/decisions.md) | Decision log: what is still open, what it blocks, what is proposed |
| [`delivery-plan/milestones.md`](delivery-plan/milestones.md) | The five delivery phases with the milestone and estimate template the team fills in |
| [`delivery-plan/fixtures/`](delivery-plan/fixtures/) | Mock JSON responses that match the contract, for building screens before the API exists |

## Read the docs in this order

1. **[delivery-plan/README.md](delivery-plan/README.md)** — team ownership, the five phases, handoffs, the end-of-phase test, and the cross-team acceptance test. Start here.
2. **[delivery-plan/Pharma Finder.md](delivery-plan/Pharma%20Finder.md)** — the product documents: BRD, SRS, and the original technical design. Cite sections as `BRD §n`, `SRS §n`, or `TD §n`; each document restarts its numbering.
3. **[delivery-plan/openapi.yaml](delivery-plan/openapi.yaml)** — how the API actually behaves. When a document and the contract disagree, the contract wins and the document gets corrected.
4. **[delivery-plan/erd.md](delivery-plan/erd.md)** and **[delivery-plan/state-machine.md](delivery-plan/state-machine.md)** — the data model and the request lifecycle the API enforces.
5. **[delivery-plan/decisions.md](delivery-plan/decisions.md)** — read before designing a screen or an endpoint that touches location, expiry, language, or admin permissions.
6. Your own team file: [UX](delivery-plan/UX.md), [Web](delivery-plan/WEB.md), [Backend](delivery-plan/BE.md), [Flutter](delivery-plan/FL.md), [AI](delivery-plan/AI.md).

## Working in this repository

- Work on a branch and open a pull request; do not commit directly to `main`.
- Task IDs (`UX-01`, `BE-06`, `WEB-11`, `FL-09`, `AI-03`) are stable references. Use them in branch names, pull request titles, and project-board items so a task, its code, and its review stay linked.
- Documentation changes that change a contract (an endpoint, a field, a state, an error code) must update `openapi.yaml` in the same pull request.
- Anything marked `TODO(team)` in these documents is deliberately blank: a date, a link, an owner, or a decision that only the project lead and the team can fill in. Do not fill one in by guessing.

## Before the first integration

`openapi.yaml` and the fixtures exist so Web, Flutter, and AI can build against the same shapes without waiting for the live service. Two things are still required before the front-end teams start real screens, and both are marked in place: the Figma links in [UX.md](delivery-plan/UX.md) and the phase dates in [milestones.md](delivery-plan/milestones.md).
