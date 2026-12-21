# Phases, Milestones, and Estimates

Use the [delivery plan](README.md) to split work and the [acceptance tests](acceptance.md) to close each milestone. Target dates and estimates remain open until agreed by the team. The table records the 14 December 2026 baseline. See the [21 December release handoff](release.md) for subsequent API and Web work. Work on later tasks can start before an earlier milestone passes.

## Milestone table (to be filled by the project lead)

| Phase | Milestone name | Tasks in this phase | Target date | Estimate | Status |
|---|---|---|---|---|---|
| 1 | Contracts and design signed off | UX-01–02, BE-01–02, AI-01–02, WEB-01–02, FL-01–02 | `TODO(team)` | `TODO(team)` | In progress. BE-02 recorded as done. Contract, mock data, designs and Web lists available. Flutter demo outstanding |
| 2 | Accounts and profiles working end to end | UX-03–04, BE-03–04, WEB-03–04, FL-03–04, AI-03–04 | `TODO(team)` | `TODO(team)` | Backend and Web account flows implemented and locally verified. Phase remains open for the [remaining acceptance checks](acceptance.md#phase-2-verification), including Flutter and the team providers |
| 3 | A request reaches a pharmacy and both channels fire | UX-05–06, FL-05–07, WEB-05–06, BE-05–07, BE-12 request reads, AI-05–06 | `TODO(team)` | `TODO(team)` | Backend BE-05–07, BE-12 request reads and Web WEB-05–06 implemented and locally verified. Open for the [remaining checks](acceptance.md#phase-3-verification): Flutter FL-05–07, the FastAPI service (AI-05–06) and team FCM, SMTP and Cloudinary credentials |
| 4 | Responses, reservation, completion, cancellation, expiry | UX-07–08, WEB-07–08, FL-08–10, BE-08–11, AI-07 | `TODO(team)` | `TODO(team)` | Backend BE-08–11 and Web WEB-07–08 implemented and locally verified. Open for the [remaining checks](acceptance.md#phase-4-verification): Flutter FL-08–10 for selection, contact, completion and rating, UX-07–08 review and AI-07 |
| 5 | Admin, metrics, and release candidate | UX-09–10, WEB-09–11, remaining BE-12 work, BE-13, AI-08, FL-11 | `TODO(team)` | `TODO(team)` | BE-12, WEB-09 and WEB-10 implemented and verified against the team database. WEB-11, the remaining BE-13 work, UX-09–10, AI-08 and FL-11 are open. AT-13 still needs a run with the agreed DEC-15 definitions. Release checks pending |

## Exit criteria for each milestone

| Phase | Testing handoff | Evidence to attach |
|---|---|---|
| 1 | AT-01 | Same two request IDs in Web and Flutter, two deadlines and correct actor permissions |
| 2 | AT-02–04 | Real sign-in for each role, pharmacy creation and saved schedule, rejection of unauthorized actions |
| 3 | AT-05–07 | Typed and image requests, manual fallback, matching inbox and delivery records |
| 4 | AT-08–12 | Timed scenario, race outcomes, cancellation, expiry and one review per completion |
| 5 | AT-13 and non-functional checks | Matching CSV and dashboard, integration build, AI evaluation, measured latency and available uptime evidence |

## How to estimate

1. **Estimate per task, roll up per phase.** Every task already has acceptance criteria, so an estimate is the effort to meet them, including the test evidence the phase asks for.
2. **Pick one unit and keep it.** Either person-days or points; the number matters less than using the same scale in every phase.
3. **Estimate the handoff, not only the build.** Phase 1 is mostly contracts and design; if the handoff slips, every phase after it slips, so put the handoff on the milestone, not just the tasks.
4. **Carry the open decisions.** A task that waits on the [decision log](decisions.md) should show the decision ID in its estimate note, so a slipped date has a visible cause.
5. **Record the assumption.** One line per phase: who is assumed available and at what fraction. This is where a graduation-project calendar usually diverges from a plan.

## Board setup (once)

The README says task IDs can be used in a project board. To make that real:

1. Create one project board for the repository.
2. Add the five phases as milestones, using the names in the table above once the dates exist.
3. Turn each task ID (`UX-01` … `AI-08`, 53 in total) into one issue titled with its ID and its task name, labelled with its team, and attached to its phase milestone.
4. Link each issue to the pull request that implements it, so the board reflects code, not intent.

Steps 1 to 4 are `TODO(team)`: they need repository admin rights and the dates above.
