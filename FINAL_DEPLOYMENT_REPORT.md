# BriefReady AI — final hosted verification

11 December 2026 · Phase 8C · Synthetic test data

| Release | Verdict | Basis |
|---|---|---|
| Hosted restricted deterministic demonstration | **NO-GO for final hosted sign-off** | Downloads and restricted HTTP checks passed. The replacement canteen brief presents unresolved scope as confirmed and masks open gaps. |
| Full genuine AI production | **NO-GO** | Prior live tests encountered provider HTTP 503. Phase 8C exercised restricted operation only. |

## Release identity

[Public repository](https://github.com/bpkalpak/briefready-ai) · [release commit](https://github.com/bpkalpak/briefready-ai/commit/2ec5169e038be47b4a8861722906b42b082e764c) · [hosted application](https://briefready-ai-gw0z.onrender.com) · [health](https://briefready-ai-gw0z.onrender.com/api/health)

GitHub reported public visibility, main at `2ec5169e038be47b4a8861722906b42b082e764c`, parent `f869c285ecd4dd12467f04876d54185df4dbeed2` and 60 files in tree `3920d8d6166b74ae374a65cedde2ef8e48c38ca4`. The owner identified that commit as the Render deployment. Both served frontend assets matched the local production files byte for byte. The health response does not attest the backend commit, and the private Render deployment record was outside this check.

## Observed hosted results

The homepage returned HTTP 200. The health endpoint returned `ok:true`, `demoOnly:true`, `geminiConfigured:false` and used/limit/remaining of 0/0/0. The configured model label was `gemini-4-hydrogen`. The live control was disabled and generated output was labelled deterministic. The demonstration workspace identified its synthetic fixtures.

Dashboard, New Project, Requirement Workspace, Clarification Center, Risk & Scope Monitor, Final Project Brief and Demo Workspace each opened in the real browser at 1440 × 900 and 390 × 844. All 14 checks had a visible page heading and document width within the viewport. Mobile navigation worked through the drawer.

| Innovation | Hosted evidence |
|---|---|
| Evidence linking | Selected the exact synthetic source sentence “Use static HTML for the ordering site.” in the REQ-02 evidence flow. |
| Ranked clarification questions | The clarification center showed ranked Q-01 linked to REQ-05. |
| Clarification diffs | A reply produced a pending change. Accept, undo, reject, undo and accept each displayed the expected decision state. |
| Readiness scoring | The Bakery dashboard displayed 9/100 and its components. In the canteen workflow, baseline approval contributed 15 points. |
| Conflict detection | Static HTML and custom WebSocket requirements produced a reviewable conflict. Choosing the first alternative resolved it and exposed the reopen control. |
| Scope creep | Human approval locked v1.0 with four requirements. A synthetic native iOS and multilingual request was flagged high-impact. Deferring it retained the four-requirement v1.0 baseline. |
| Acceptance criteria | AC-05 linked to REQ-05, displayed Given/When/Then as a draft and showed approved status after explicit human approval. |

The synthetic canteen workflow traversed intake, review decisions, baseline lock, follow-up scope triage, criteria approval and a saved brief overview. All four deterministic operations produced results in the hosted UI. Direct HTTP evidence additionally confirmed 200 with deterministic provenance for project analysis and clarification diff. Separate direct-response assertions for scope and criteria were not verified to completion.

An explicit live-mode project-analysis request was refused with HTTP 503 and application code `API_UNAVAILABLE`; observed health checks continued to show zero configured allowance and usage. Separate hosted rejection responses for the other three routes were not captured. The previous local suite verified zero outbound provider requests under restricted configuration. Production egress telemetry was unavailable for this assessment. No genuine inference call was made by this verification.

## Exports and workflow boundary

On the hosted Bakery fixture, clipboard readback returned 5,734 Markdown characters, including the project heading and Markdown sections, and 5,662 plain-text characters with the matching project title and readiness. Download controls were present. The managed browser disconnected while waiting for the Markdown download, and standalone Edge reported network access blocked. Neither downloaded file was read back. The clipboard checks used a fresh browser session and do not prove file delivery or persistence of the canteen edit. The previous local 17-step result remains historical.

## Security and operational limits

The served HTML and linked JavaScript (490,101 bytes) and CSS (33,887 bytes) had zero matches for the checked Google, GitHub, AWS, private-key and OpenAI credential patterns. The public main/tree matched the previously scanned release. The committed Render manifest specifies the free plan, frozen Bun installation, demo-only mode and zero Gemini allowance. Public health corroborated the effective restrictions. These checks cover observable release contents and configuration, not every secret format or private Render environment setting.

There were no two clients with independently established egress addresses available to test rate-limit fairness. Shared-capacity exhaustion was not attempted. Keep the finding open and preserve current proxy trust settings.

Render Free services can spin down after 15 minutes idle and take about a minute to wake. Local service files are ephemeral. Project edits are held in browser memory and may be lost on reload. Export before leaving a session. Process-local request counters reset on server restart and do not guarantee a financial spending limit. [Render Free service documentation](https://render.com/docs/free)

## Resumed hosted session

The original canteen tab retained the saved overview, approved AC-05, accepted clarification and locked v1.0 baseline. Readiness showed 84/100 before changing the scope decision. In that same project the tester reopened the deferred SCP-01 and selected **Approve into Scope**. The Risk Monitor displayed **Approved into Scope**. The final brief displayed “Please add a native iOS app and multi-language translation (Approved via SCP-01)” alongside the saved overview “Phase 8C synthetic canteen export verification.” Both download buttons were activated. The browser connection was lost while obtaining the downloaded Markdown path. Neither file was available for content inspection in the checked Downloads folder. The judge run reached export in the original project; the end-to-end pass remains pending file readback.

The previous endpoint-runner process had no recoverable result. A fresh run stopped on the initial Render health connection with Node EACCES on TCP 443, before any POST. The two outstanding deterministic HTTP assertions and three outstanding restricted-mode refusals remain unverified. This connection failure does not establish an application defect.

## Final Windows evidence and canteen export results

The owner ran the remaining five direct HTTP assertions against Render from Windows. Deterministic scope detection and acceptance criteria each returned HTTP 200 and passed. Explicit Gemini requests to clarification diff, scope detection and acceptance criteria each returned HTTP 503 with API_UNAVAILABLE and passed. Final restricted health passed with used/limit/remaining of 0/0/0. These results close the earlier HTTP evidence gaps. No HTTP checks were repeated during this update.

The owner inspected both downloaded Crumb & Hearth Bakery briefs. Both were readable and correctly formatted, contained all ten sections, included confirmed requirements and evidence, distinguished approved criteria from drafts, and disclosed synthetic provenance. Their content matched after Markdown formatting normalization. The Markdown and text files in Downloads were 5,773 and 5,701 bytes respectively.

In the original hosted Phase 8C Synthetic Canteen tab, the tester inspected the content returned by Copy Markdown (4,709 characters) and Copy Plain Text (4,625 characters). Each contained the canteen title, the saved overview “Phase 8C synthetic canteen export verification.”, the accepted reply “Staff must sign in to approve the dinner pickup list.”, the scope decision “Approved via SCP-01”, and AC-05 marked [Approved] and linked to REQ-05. Both included the deterministic fallback disclosure. This verifies serialization of the workflow changes in both formats.

## Replacement canteen downloads · 12 December 2026

**Functional export gate: PASS.** The downloaded replacement project shares the original project title. The two runs have distinct evidence. The original clipboard evidence above includes the accepted staff reply and AC-05 linked to REQ-05. The replacement downloads contain AC-05 linked to REQ-06 and do not contain that accepted reply. These results do not establish an uninterrupted original-session file readback.

| Download | Bytes | SHA-256 |
|---|---:|---|
| phase-8c-synthetic-canteen-brief.md | 5,226 | 4a4e5eed057c906f7cbc78a56f32945c01ea769436baacd92a5d47c0e2700a7c |
| phase-8c-synthetic-canteen-brief.txt | 5,146 | 61a0943a40debafa36145d7d24ce82a10000f99c5323908d06f89f2930d85708 |

Both files were readable. Removing only heading markers, bold delimiters and blockquote prefixes from the Markdown produced an exact, case-sensitive match to the text file. All ten numbered sections were present. The brief recorded readiness of 74/100 (Needs Clarification), the saved overview “Phase 8C synthetic canteen export verification.”, and the translation and iOS addition approved via SCP-01. The confirmed-requirements section identifies that addition as REQ-06. AC-05 is explicitly approved and linked to REQ-06. The deterministic fallback disclosure is present.

## Content correctness assessment

The downloaded output establishes the final inconsistencies. Initial classifications and manual actions below are the tester’s observations, corroborated by inspection of release commit 2ec5169. This review did not replay those actions.

| Observation | Evidence and consequence | Assessment |
|---|---|---|
| 1. Initial sign-in classification | The analyzer checks a bounded set of vague or conditional phrases before assigning confirmed status. “Staff sign-in requirements are not yet finalized” fell through that check in the reported run. The sentence establishes uncertainty about sign-in. | Blocking in this example because it seeded confirmed scope. |
| 2. REQ-03 changed to Unclear | applyUpdateRequirement reranks existing questions. The downgrade produced no linked clarification question in the reported run. | Contributes to the gap in clarification coverage. |
| 3. REQ-05 logged as an unclear gap | applyAddMissingOrUnclearRequirement appends a requirement and activity event without creating a question. | Same workflow gap for a newly logged requirement. |
| 4. Derived sections retained confirmed labels | REQ-03 is absent from the confirmed requirements section, yet its unresolved sign-in text appears as Confirmed Source in Objectives, Deliverables and In-Scope. The analyzer copies entries into those lists during intake. Requirement edits do not refresh their membership and labels. | **Blocking.** After human correction the exported scope still misrepresents the decision. |
| 5. Empty question list implies resolution | Section 9 says “All clarification questions resolved.” The exporter checks only for open question records. An unclear requirement without a question is invisible to this check. | **Blocking.** The brief gives the reader an all-clear while clarification work remains. |
| 6. Four-week target omitted | REQ-04 quotes “we want to launch within four weeks.” Section 6 says “Pending client confirmation.” The timeline extractor matches numeric durations and “next month” and misses the spelled-out duration. | Material extraction limitation. Preserve the four-week target as a requested target, with its source and approval state. |

Relevant implementation paths are server/deterministicAnalyzer.ts (status assignment, timeline extraction and generated brief lists), src/utils/projectTransitions.ts (requirement update and manual gap creation), and src/utils/exportBrief.ts (question status and format conversion).

**Required corrections before demonstration sign-off.** Treat explicit unresolved language as uncertainty. Keep source-derived scope and labels synchronized with human decisions while preserving authored text and locked baselines. Expose unclear and missing requirements in the clarification workflow, including gaps without a linked question. Distinguish an empty question queue from resolved requirements. Capture explicit timeline targets without promoting them to approved commitments. Verify these corrections with the replacement fixture, status downgrade and new-gap paths, then inspect both exports again.

**Final verdicts.** Hosted restricted deterministic demonstration: **NO-GO on brief correctness**. Full genuine AI production: **NO-GO** due to unresolved live-provider verification and the shared brief consistency issues. Export delivery is verified for the replacement canteen and bakery. Rate-limit fairness remains a non-blocking limitation. This update changed documentation only. Genuine Gemini inference calls were zero and additional expenditure was ₹0.

## Phase 8D local verification

Phase 8D corrected the documented brief consistency defects locally. The focused Edge download check and 69/69 automated tests passed. The deployed Phase 8C verdict remains NO-GO until a corrected release is deployed and verified. See [the Phase 8D report](PHASE8D_CORRECTNESS_REPORT.md).
