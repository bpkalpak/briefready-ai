# Innovation Verification Matrix (Phases 3–5)

## Phase 8A.2 release checkpoint

All seven offline innovations passed the corrected regression suite. Focused checks covered short evidence spans, question deduplication across different targets, pending critical blockers, contradictory same-ID alternatives, scope locks after edits, same-value commercial decisions and unique criterion codes. The judge workflow also verified source navigation and both exported formats.

[Independent findings register and verification](./CODERABBIT_REVIEW_REPORT.md)

## Restricted public demonstration review - 10 December 2026

**Restricted deterministic demonstration: GO. Full genuine AI production release: NO-GO.**

The deterministic lifecycle and synthetic fixture coverage exercises click-to-source quote offsets, ranked clarification questions, targeted pending diffs, the score breakdown, conflict review, baseline-aware scope triage and linked draft acceptance criteria. The three curated scenarios are starting states; their existing conflicts or scope items are fixture data. New analyses and generated changes in the demo use deterministic rules. The Gemini integration remains in the full application.

Earlier release entries below record prior milestones.

## Windows laptop Node HTTPS result - 10 December 2026

Operator-supplied PowerShell output shows Node v22.19.0 and Undici 6.21.2. DNS returned IPv6 and IPv4 in 32 ms. Native fetch HEAD received HTTP 404 at the API root in 295 ms. Forced IPv4 and IPv6 HEAD received HTTP 404 in 126 ms and 116 ms respectively, both with authorized TLS 1.3. All listed proxy and CA environment flags were absent and TLS validation was enabled. This completes laptop connectivity diagnostics with zero inference calls. The managed workspace previously returned EACCES; the original Flash dispatch has no retained cause. Live verification of all four Flash routes still requires fresh authorization and a separate laptop run. Public deployment remains NO-GO. Earlier diagnostic instructions below are historical.

## Node HTTPS investigation - 10 December 2026

Four Flash route fixtures and both Hydrogen clarification and criteria fixtures passed in mock mode after diagnostic changes. The seven prior offline innovation results stand. Root-host connectivity provides no evidence of genuine inference or structured provider output.

## Alternative model verification - 10 December 2026

With gemini-3.8-flash selected in an isolated process, mocked SDK responses passed project evidence offset checks, clarification targeting and pending approval, approved-baseline scope checks, and requirement-linked Given/When/Then drafts with AI provenance and approved=false. No live Flash result has been obtained.

## Acceptance criteria live result - 10 December 2026

**Public deployment remains NO-GO.** The Windows criteria-only ledger records one upstream request to gemini-4-hydrogen for POST /api/brief/acceptance-criteria. Gemini returned HTTP 503 UNAVAILABLE in 2,395 ms. BriefReady returned HTTP 502 UPSTREAM_ERROR. The runner stopped at its HTTP 200 assertion. No structured criteria were available to verify provenance, requirement linkage, Given/When/Then fields or draft approval status. The provider's underlying reason remains unknown.

The criteria-only authorization is exhausted (1/1 used, zero retries). Clarification was not called during this run; its previous provider response was HTTP 503 UNAVAILABLE in 4,067 ms. Both live gates remain open. All four authorization logs are retained. Further live requests require fresh authorization.

## Windows live result - 10 December 2026

**NO-GO.** The final authorization log records one genuine clarification request targeting gemini-4-hydrogen. Gemini returned HTTP 503 (UNAVAILABLE) after 4,067 ms. BriefReady returned HTTP 502 (UPSTREAM_ERROR). No structured result was available for evidence or provenance checks. The provider supplied no retained detail establishing why it was unavailable. The runner stopped on the first failure. Acceptance criteria received zero requests in this run; its earlier 502 remains unresolved.

One of two additional calls was consumed, with zero retries. The unused slot requires fresh authorization under the stop-on-failure instruction. Keep all three authorization logs. Prior 47/47 regression, TypeScript, build and focused Edge passes stand. Earlier run instructions and allowance counts below are historical.


## Final two-route investigation - 10 December 2026

Target-bound clarification with exact reply evidence and pending status, and requirement-linked Given/When/Then drafts with AI provenance and approved=false, passed using the installed SDK with a synthetic transport. Focused Edge checks exercised accept, reject, undo, generate and approve using deterministic mode. The seven historical offline innovation passes stand. Live confirmation of these two features remains open; the previously passing genuine analysis and scope endpoints were not repeated.

## Current release status after frozen installation

Bun 1.4.5 installed 181 packages from the frozen lockfile on Windows. Installed Vite is 8.4.1. The laptop's full audit reported zero known vulnerabilities across 262 packages; the production audit reported zero across 218. Both lifecycle scripts remained blocked. On the locked installation, 45/45 regression tests passed, TypeScript and production build passed, and the production health endpoint and SPA fallback passed with live Gemini disabled.

Public release remains NO-GO pending successful live clarification and acceptance-criteria verification. No further live calls were made. Earlier sections below retain the audit chronology.

## Latest Windows live run — four authorized slots accounted for

The laptop reached npm (PONG 452 ms) and resolved the Gemini API hostname. The original and continuation ledgers each contain two reservations. Project analysis and scope detection passed their live assertions. Clarification returned HTTP 502 without a retained category. Acceptance criteria returned HTTP 502 with UPSTREAM_ERROR. This gateway category does not establish the underlying provider HTTP status or cause. No live draft criteria were verified. Both runs stopped on failure. The exact number of requests received by Google cannot be independently established from reservations alone.

Keep both logs. The four-slot authorization is exhausted. Further live attempts require new authorization. The runner now prints safe transport status information for any future authorized run. Release verdict: NO-GO. Frozen-install and dependency audit results are recorded above.

## Authorized live verification follow-up

All seven recorded offline results stand. New live execution evidence for extraction, clarification, scope comparison and criteria generation remains pending because the provider hostname failed DNS lookup. The runner checks source offsets, proposal target, net-new scope classification against approved IDs, and unapproved criteria linked to confirmed requirements.

| # | Innovation | Key Modules | Verification & Guardrails | Test Coverage |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Click-to-Source Evidence** | `server/evidenceValidator.ts`, `src/pages/RequirementWorkspacePage.tsx` | Verifies `sourceText.slice(startOffset, endOffset) === quote`; tracks `usedSpans` for repeated phrases; handles Unicode & multiline normalization; blocks confirming unsupported claims; bidirectional highlighting across primary message & clarification replies. | `tests/domain-and-frontend.test.ts`, `tests/backend.test.ts`, `tests/innovations-e2e.test.ts` (Scenarios 01–05, 15, 16) |
| 2 | **Ranked Clarification Questions** | `src/utils/clarificationRanking.ts`, `src/pages/ClarificationCenterPage.tsx` | Deterministic scoring across open conflicts, missing gaps, budget/commercials, delivery/timeline, ownership/dependencies, and measurability; Jaccard semantic deduplication; auto-reranks on requirement/conflict updates; prints `rankingReason`. | `tests/innovations-e2e.test.ts` (Scenarios 06, 12, 18) |
| 3 | **Clarification Diff Engine** | `server/orchestrator.ts`, `src/utils/projectTransitions.ts`, `src/pages/ClarificationCenterPage.tsx` | Target-requirement isolation; `pending` human review; `baseRequirementUpdatedAt` & snapshot stale-diff rejection; double-accept/reject guard; auto-logs `Conflict` on `contradictsOriginal`; reversible `Undo` restoring brief fields & conflicts. | `tests/backend.test.ts`, `tests/innovations-e2e.test.ts` (Scenarios 17, 23) |
| 4 | **Scope Readiness Score** | `src/utils/scoring.ts`, `src/pages/DashboardPage.tsx`, `src/pages/RiskScopeMonitorPage.tsx` | Transparent positive & penalty breakdown; `manual_unverified` claims earn 0 credit; capped at `69/100` max and blocked from `Ready for Sign-Off` when missing items, open critical blockers, or open conflicts remain; explicit completeness indicator note. | `tests/domain-and-frontend.test.ts`, `tests/innovations-e2e.test.ts` (Scenarios 20, 23) |
| 5 | **Conflict Detection Engine** | `server/deterministicAnalyzer.ts`, `src/utils/projectTransitions.ts`, `src/pages/RiskScopeMonitorPage.tsx` | Covers all 7 dimensions (Budget, Delivery Dates, Included vs Excluded Features with responsive-web false-positive guard, Technology Constraints, Ownership, Deliverables, Functional Requirements); `Reopen` restores prior statuses & `uncertaintyReason`. | `tests/innovations-e2e.test.ts` (Scenarios 07–10, 18) |
| 6 | **Scope Creep Detector** | `server/deterministicAnalyzer.ts`, `server/orchestrator.ts`, `src/pages/RiskScopeMonitorPage.tsx` | Synonym-normalized concept matching prevents false positives on paraphrased baseline items; classifies `existing`, `modified`, `new_feature`, `scope_creep` without inventing numeric costs/schedules; `Undo` cleanly rolls back both requirement & brief items. | `tests/backend.test.ts`, `tests/innovations-e2e.test.ts` (Scenarios 13, 19, 23) |
| 7 | **Smart Acceptance Criteria** | `server/orchestrator.ts`, `src/pages/FinalBriefPage.tsx`, `src/utils/exportBrief.ts` | Generates draft `Given / When / Then` criteria linked to non-missing requirements (`approved: false`); truthful `gemini_suggestion` / `deterministic_suggestion` / `synthetic_suggestion` labels; inline Approve, Edit, Remove, and Add controls; `.md` & `.txt` export parity. | `tests/backend.test.ts`, `tests/innovations-e2e.test.ts` (Scenarios 23) |

## Phase 6–7 independent results

| Innovation | Checks and corrections |
| --- | --- |
| Click-to-source evidence | Unicode, repeated strings, multiline offsets and unsupported quotes covered. Edge selected source evidence. Scenario 17 verifies reply evidence after a prefix. |
| Ranked questions | Scenario 12 checks priority and duplicate suppression. The browser submitted a reply to a ranked question. Unlinked questions cannot change an unrelated first requirement. |
| Clarification diffs | Approval, rejection and undo exercised in Edge. Tests cover stale versions, duplicate approvals, conflicting replies, source offsets and restoration of the pre-approval score. |
| Readiness score | Full calculation shown for the bakery. Floor and 69-point cap regressions reproduce the score from the visible factors. Human approval controls baseline credit. |
| Conflict detection | Dates, exclusions, technology, ownership, deliverables and functional conflicts exercised. An added regression validates two different explicit total budgets using both source quotes. Rules depend on client wording. |
| Scope creep | Paraphrase and net-new scope cases, human triage and rollback covered. Edge released a delayed response after switching projects and verified it stayed with the original project. |
| Acceptance criteria | Draft Given/When/Then criteria link to requirements. Edge generated criteria, approved one and exported the edited brief. Live model quality remains unverified. |

The implementation paths in the matrix above correspond to offline verification. No genuine Gemini request was made.


## Phase 8D local verification

The Phase 8D offline suite re-exercised all seven innovations and the 17-step domain lifecycle. The additional canteen tests verified downstream brief and approval consistency after edits. No genuine inference was performed. See [the Phase 8D report](PHASE8D_CORRECTNESS_REPORT.md).
