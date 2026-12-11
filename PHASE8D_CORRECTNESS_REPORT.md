# Phase 8D — final brief correctness

12 December 2026. Base release `2ec5169e038be47b4a8861722906b42b082e764c`. Verification used local deterministic processing and synthetic data.

| Release | Verdict | Basis |
|---|---|---|
| Corrected local restricted demo | **GO** | The canteen report and both downloaded formats reflect reviewed scope. The regression suite and focused production browser check passed. |
| Currently deployed restricted demo | **NO-GO** | The Phase 8C downloads from the deployed release still exhibit the documented contradictions. |
| Full genuine AI production | **NO-GO** | Successful live verification is still outstanding. No model requests were authorized for this phase. |

## Findings and corrections

The replacement canteen Markdown and text downloads and the Phase 8C report were reviewed before editing. Running the previous analyzer on “Staff sign-in requirements are not yet finalized.” returned confirmed. The original judge project and replacement downloads remain separate evidence.

| Case | Previous behaviour and cause | Corrected local behaviour |
|---|---|---|
| Unresolved sign-in | A verbatim quotation passed a limited ambiguity vocabulary. | Explicit uncertainty keeps the original quote and offsets, marks the requirement unclear and generates a linked question. A definite exclusion or negative constraint can still be confirmed. |
| Downgrade or manual gap | Edit reranked existing questions. Adding a gap only appended the requirement. | Manual unresolved items receive ranked questions with distinct codes, target IDs and impact explanations. Active coverage is reused. Earlier applied questions remain in history. Replies follow the existing proposal and human decision transitions. |
| Derived sections | Intake copied requirement text into several arrays. Only the confirmed requirements section filtered current status. | The screen and exporters share a reviewed brief. Linked source rows require a current confirmed requirement. Generated title/category rows follow current values. Human-authored entries and the locked baseline remain separately stored. |
| Empty queue | The exporter equated zero open questions with resolution. | The shared summary reports unresolved requirement codes, open questions and proposals awaiting human approval. It also distinguishes an empty history from completed review. |
| Timeline and menu category | The timeline field missed “four weeks”; a substring check found “date” inside “update”. | The canteen timeline reads “Requested target: launch within four weeks”. The explicit ₹50,000 budget is retained. Updating menu availability is Operations & Admin. |
| Acceptance criteria | Unclear items could receive starter criteria. Existing approvals could survive material changes. | Starter criteria use confirmed, included requirements. Existing drafts linked to unresolved items are blocked for approval and identified in exports. A material requirement change invalidates the affected approval. Unaffected approvals survive. |

## Newly executed verification

- **69/69 automated tests passed**, comprising the original 61 and eight new regressions. Zero failures and zero skips. Coverage includes the exact canteen sentences, exclusions, manual gaps, question identity and history, accept/reject/undo, baseline integrity, renewed criterion review, editable overview and equivalent exports.
- The suite exercised all seven innovations: exact evidence offsets, ranked questions, clarification diffs, conflict resolution, scope triage, readiness scoring and requirement-linked criteria. Scenario 23 passed the complete 17-step lifecycle at the domain level. The scope decision scenario also exercised approval, deferral, rejection and undo.
- Restricted server tests exercised all four deterministic routes and live-mode denial with a dummy configuration. The outbound fetch interceptor recorded **zero calls**; health reported zero used and zero configured allowance.
- Bun 1.4.5 completed the offline frozen installation check with no changes. TypeScript passed. Vite 8.4.1 built the production client. Lockfile SHA-256 remained `85d10a585d044254b50887027f3a229711faf80d08e9d0587d6c4f5c58fd5cf9`.
- Focused Microsoft Edge verification passed against the local production server: health, SPA, static assets, canteen intake, visible unresolved status and timeline, overview editing, both browser downloads, and exact normalized equality. The final screen retained REQ-03 as a clarification need. The files retained the edited overview and did not label the unresolved sign-in sentence confirmed. The focused run checked for browser exceptions and console errors.
- A separate broader Edge invocation was stopped by automatic approval review after an external Application Insights request. It contributes no pass result. The earlier 42 Edge checks and the Phase 8C hosted results are historical. No new hosted result is claimed.

## Reproduction

From the development workspace with the frozen dependencies:

```powershell
bun.cmd install --offline --frozen-lockfile
node --import tsx --test tests/*.test.ts
node node_modules/typescript/bin/tsc --noEmit
node node_modules/vite/bin/vite.js build
node tests/browser-smoke.mjs --demo --correctness
```

## Change inventory

- Analyzer and domain types: `server/deterministicAnalyzer.ts`, `src/types/briefready.ts`.
- Review decisions, provenance and export: `src/utils/briefReview.ts` (new), `projectTransitions.ts`, `clarificationRanking.ts`, `exportBrief.ts` in the same directory, and `src/context/ProjectStoreContext.tsx`.
- Existing screens: Dashboard, Clarification Center, Risk Scope Monitor and Final Brief in `src/pages`. Changes concern review status, eligibility, provenance and displayed data. Fonts, image assets, colours, animation definitions, navigation and stylesheets were left intact.
- Tests: `tests/brief-correctness.test.ts` (new) and `tests/browser-smoke.mjs`.
- Documentation: this report, the final deployment report, architecture, readiness, scenario and innovation verification documents.

## Remaining limits

Deterministic phrase recognition covers common explicit wording and still requires human review for unusual language. A stated launch target is not an approved calendar deadline. The hosted rate-limit fairness question remains open. The corrective commit is local only. Hosted sign-off requires an authorized deployment and focused verification of its brief and exports. Additional spending was ₹0.
