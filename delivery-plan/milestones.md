# Phases, Milestones, and Estimates

The five phases are already defined in `delivery-plan/README.md`, with the work in parallel, the handoffs, and the test that closes each phase. This file is the place to put the two things the plan does not have yet: **a date for each milestone** and **an estimate for each phase**.

**The dates are blank on purpose.** Nobody has agreed them. A date invented here would become a commitment the team never made, and the first thing to break when a phase slips. The project lead and the five team leads fill this table in together, then it becomes the board's milestones.

## Milestone table (to be filled by the project lead)

| Phase | Milestone name | Tasks in this phase | Target date | Estimate | Status |
|---|---|---|---|---|---|
| 1 | Contracts and design signed off | UX-01–02, BE-01–02, AI-01–02, WEB-01–02, FL-01–02 | `TODO(team)` | `TODO(team)` | In progress (BE-02 done; WEB-01, WEB-02 started) |
| 2 | Accounts and profiles working end to end | UX-03–04, BE-03–04, WEB-03–04, FL-03–04, AI-03–04 | `TODO(team)` | `TODO(team)` | Not started |
| 3 | A request reaches a pharmacy and both channels fire | UX-05–06, FL-05–07, WEB-05–06, BE-05–07, AI-05–06 | `TODO(team)` | `TODO(team)` | Not started |
| 4 | Responses, reservation, completion, cancellation, expiry | UX-07–08, WEB-07–08, FL-08–10, BE-08–11, AI-07 | `TODO(team)` | `TODO(team)` | Not started |
| 5 | Admin, metrics, and release candidate | UX-09–10, WEB-09–11, BE-12–13, AI-08, FL-11 | `TODO(team)` | `TODO(team)` | Not started |

## Exit criteria for each milestone

Taken from the end-of-phase test in `delivery-plan/README.md`. A milestone is done when its test passes, not when its tasks are marked closed.

| Phase | The test that closes it |
|---|---|
| 1 | Open the same mock request on mobile and web and identify who can respond, choose a pharmacy, and rate it |
| 2 | A patient registers; an admin creates a pharmacy account; the pharmacy receives credentials, signs in, and sets its location and hours |
| 3 | A typed request and a prescription request both reach an eligible pharmacy; Push and email point to the same request; manual entry works when OCR fails |
| 4 | Completion and rating, cancellation, and expiry all work; one response expires while another to the same request stays valid |
| 5 | An admin inspects the same request and generates a report that matches the reference data; the integrated journey is recorded |

## How to estimate

1. **Estimate per task, roll up per phase.** Every task already has acceptance criteria, so an estimate is the effort to meet them, including the test evidence the phase asks for.
2. **Pick one unit and keep it.** Either person-days or points; the number matters less than using the same scale in every phase.
3. **Estimate the handoff, not only the build.** Phase 1 is mostly contracts and design; if the handoff slips, every phase after it slips, so put the handoff on the milestone, not just the tasks.
4. **Carry the open decisions.** A task that waits on `decisions.md` should show the decision ID in its estimate note, so a slipped date has a visible cause.
5. **Record the assumption.** One line per phase: who is assumed available and at what fraction. This is where a graduation-project calendar usually diverges from a plan.

## Board setup (once)

The README says task IDs can be used in a project board. To make that real:

1. Create one project board for the repository.
2. Add the five phases as milestones, using the names in the table above once the dates exist.
3. Turn each task ID (`UX-01` … `AI-08`, 53 in total) into one issue titled with its ID and its task name, labelled with its team, and attached to its phase milestone.
4. Link each issue to the pull request that implements it, so the board reflects code, not intent.

Steps 1 to 4 are `TODO(team)`: they need repository admin rights and the dates above.
