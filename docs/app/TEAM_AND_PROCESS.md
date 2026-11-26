# App build: team, process and quality gates
Status: PROPOSAL, waiting for the owner's approval (2026-11-14). Nothing in this plan has been started in a new session.

## Honest framing
- The "team" is a set of Claude agents, each with a narrow role, a written brief, and a required output. They are not human experts and cannot be guaranteed "best". The quality comes from the process: written spec first, one owner per file area, independent review, tests, and an adversarial critic who has not seen the author's reasoning.
- Each agent starts with no memory. Everything they need is in the repo docs, and every result is written down in `docs/app/`.
- More agents means more usage on the owner's Claude plan. The plan uses agents at milestones, not continuously.
- Zero-cost rule: no paid service, hosting plan, payment provider or paid dependency without the owner's explicit approval. Free dependencies are listed in `LICENSES.md` with their licence before they are used.

## Where the app is today (v0, built before this plan)
Static web app in `app/`: series page, episode list, vertical player with progress, demo paywall, local state only, placeholder videos, AI-generated label. Tested in a phone-size browser only as far as the home screen (the player and paywall are untested). Poster/readability bug already fixed.

## Roster
| Role | Agent count | Owns (only they edit) | Output |
|---|---|---|---|
| **Lead / orchestrator** (the new session) | 1 | `docs/app/DECISIONS.md`, backlog, merging | Decisions log, task briefs, gate sign-offs |
| **Product and architecture** | 1 | `docs/app/SPEC.md`, `ARCHITECTURE.md`, `adr/` | Scope, user stories, acceptance criteria, data model, free-tier and cost notes (limits verified from official pages, marked "unverified" otherwise) |
| **Design team** | 3 (UX designer, visual designer, UX writer) + accessibility designer review | `docs/app/DESIGN.md`, design tokens, copy deck | Flows, screen specs, tokens (colour, type, spacing), component states, microcopy, a11y notes |
| **Frontend engineer (senior)** | 1 | `app/web/` | UI, player, state, performance, accessibility, unit tests |
| **Backend engineer (senior)** | 1 | `app/api/` (later) | Entitlements, progress sync, accounts, paywall logic, API contract, tests |
| **Test engineers** | 2 (unit/integration, end-to-end) | `app/tests/`, `docs/app/TEST_PLAN.md` | Test plan, automated tests, results |
| **Code reviewers** | 2 (standards, security) | `docs/app/reviews/` (write only) | Findings with file/line, severity and a verdict. Standards: simplicity, structure, duplication, dead code, naming. Security: XSS, injection, auth/session, secrets, headers/CSP, dependency licences and vulnerabilities, privacy |
| **QA team** | 3 (functional, accessibility, content/legal) | `docs/app/qa/` (write only) | Test runs on emulated phone sizes, WCAG 2.2 audit, checks for AI-content disclosure, terms/privacy placeholders, no readable-text or brand issues |
| **Critics team** | 3 (UX critic, product/retention critic, adversarial plan critic) | `docs/app/critics/` (write only) | Independent critique, using the design-critique, ux-strategy and adversarial-review skills; no access to the authors' reasoning |

Rule: reviewers, QA and critics never edit product code. They write findings. Only the owner of an area fixes it.

## Workflow (gates, in order)
1. **Spec gate:** SPEC.md and acceptance criteria written and approved by the owner.
2. **Design gate:** DESIGN.md and tokens reviewed by the UX critic and accessibility reviewer.
3. **Build:** frontend and backend work in parallel on separate folders against a written API contract. Tests are written first for logic (tdd-skill), and the player flows get end-to-end tests.
4. **Self-check:** the author runs tests and a console-error check in a phone-size browser.
5. **Review gate:** standards and security reviewers run on the diff (code-review and security-review skills). No open "high" findings.
6. **QA gate:** functional, accessibility and content/legal QA on a release candidate.
7. **Critic gate:** three critics attack the product and the plan. The lead triages their findings; accepted items become tasks.
8. **Fix and regression:** fixes, rerun tests and reviews on the changed parts.
9. **Owner demo and approval** before any hosting or public sharing.

Definition of done for every task: acceptance criteria met, tests pass, no console errors, a11y checks pass, reviewers' "high" findings closed, docs updated, `CHANGELOG.md` entry.

## Documentation produced (all in `docs/app/`)
`SPEC.md`, `ARCHITECTURE.md`, `adr/NNN-*.md` (one decision each), `DESIGN.md`, `TEST_PLAN.md`, `reviews/`, `qa/`, `critics/`, `DECISIONS.md`, `SECURITY.md`, `COSTS.md` (what is free, limit, what triggers a charge), `CHANGELOG.md`, and licences added to the root `LICENSES.md`.

## Build stages
- **Stage 1 (v1, no backend, zero cost):** polish what exists: complete player and paywall tests, accessibility, performance, design pass, copy, legal placeholders, offline-friendly PWA basics. Local state only.
- **Stage 2 (backend spike):** a minimal API for entitlements and progress. Hosting is not chosen yet: the product agent first researches free tiers and their limits, and the owner approves before anything is deployed.
- **Stage 3 (monetisation, only with approval):** coins and weekly pass behind a payment provider in test mode. Fees, terms and identity checks are listed in `COSTS.md` first. No real payment is set up by an agent.
- **Stage 4 (operations):** admin upload, analytics with privacy, video encoding for streaming, backups.

## Risks and controls
| Risk | Control |
|---|---|
| Agents edit the same files | One owner per folder; reviewers write only to their own folders |
| Over-confident claims | Reviewers and critics must cite file/line or a source; "unverified" is required when not checked |
| Scope creep | SPEC.md and a backlog; the lead rejects out-of-scope work |
| Cost creep | Zero-cost rule; `COSTS.md` gate before any service |
| Security | Security reviewer on every milestone; no secrets in the repo; CSP and input handling reviewed |
| Usage cost of many agents | Agents run per milestone, not continuously |
| Shared-machine content | No private or story data on shared machines; this app work stays on the Mac |

## What needs the owner
Approval of this plan, the Stage 1 scope, permission for any `git commit`, and (later) every paid or hosted choice.
