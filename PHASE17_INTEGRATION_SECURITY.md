# Phase 17 integration and release verification

## Bakery acceptance record · 18 December 2026 IST

The 20:00–20:06 verification resumed from cbdd0af with a clean branch and independent hosted confirmation of project revision 13 and approved plan 4. Its downloaded JSON SHA-256 was B65C0634CAA2F5BB9A00BAA65553DD74891621C755ADAA515A3EE17E8FED2CC1.

The authenticated HTTP walkthrough used the existing synthetic manager and client. Publishing a catalog dietary-tag clarification created revision 14, the client response created 15 and explicit sign-off created 16. The initial approval failed because the deterministic diff treated an alternative display label containing “instead of” as a reversal. Corrected the classifier, verified an explicit reversal still needs review, and resumed from sign-off. The patched deterministic diff ran locally on 3019 and the authenticated Connect operations on 3018. Approval created revision 17. Re-reading the stored requirement verified its exact reply evidence.

ImpactGraph reported req_bak_2 and req_bak_3 directly affected and req_bak_4 indirectly affected via req_bak_2. All four baselined requirements were in scope, so unrelated-node exclusion is covered by a separate fixture. Brief2Build returned all four affected IDs; affected items now display individual review notices. Generation and manager approval created plan versions 5 and 6. Re-reading approved version 4 returned the identical record, including traceability inputs. These operations were HTTP integration checks. Updated browser downloads and role refresh checks are separate gates.

## Security and reliability

Comparison range: Round 2 release 2ec5169 through cbdd0af (60 changed files). Hosted inspection confirmed RLS on every private table, no authenticated usage on br_connect and no anonymous execute grants on public br_* functions. The ledger contains 20261216183254, 20261217131325, 20261218020000 and 20261218090439. Only .env.example is tracked. bun audit checked 262 packages and reported zero known vulnerabilities. The suite passed 100/100 with no skips, covering prior role checks, invalid input, duplicate actions, stale revisions, deterministic fallback and mocked provider failures. TypeScript passed. This is targeted evidence, not an exhaustive independent security assessment.

Gemini structured output is server-side and pinned to the configured model. Suggestions require validation and review. Limits are process-local, reset on restart, and cannot enforce fleet-wide quotas. A valid schema and ID cannot prove recommendation text is correct; human review remains necessary. tests/phase17-gemini.mjs uses only the synthetic bakery fixture and the same suggestion functions as production. It records per-operation dispatch and sanitized results in an exclusive local ledger. One request per operation, SDK attempts 1, bounded timeout, stop on first failure. Never run until the owner confirms the exact key project is unbilled with free-tier quota and separately authorizes both calls. Genuine inference was pending at the deterministic checkpoint. See the Phase 17B results below.

## Performance and release

Lazy loading New Project and Demo Workspace reduced the entry chunk from 507.16 to 492.82 kB (138.12 kB gzip). Production build passed without the prior chunk warning. Local production health returned ok=true, demoOnly=true and geminiConfigured=false. Additional expenditure ₹0.

After separate deployment authorization, select the accepted Round 3 branch and render.round3.yaml for a distinct free service. Supply the dedicated SUPABASE_URL and publishable key through server environment settings. Keep BRIEFREADY_DEMO_ONLY=true, GEMINI_DAILY_REQUEST_LIMIT=0, auto-deploy disabled and the Gemini key unset. Verify the four existing migration versions first. Test health and role projections before sharing the URL. Roll back the Round 3 service to its last accepted compatible build, preserving snapshots and migrations. Leave the Round 2 service on its release.

## Judge walkthrough

Open Demo Workspace and explore the synthetic bakery anonymously. For a private walkthrough use individually provisioned judge accounts on a dedicated synthetic workspace. A client joins with its own recipient-bound invitation. Manager publishes a source-linked question; client responds and signs; manager approves. Inspect direct and indirect links in ImpactGraph. Open Brief2Build, compare the earlier approved version with the revised version and download CSV/JSON. Compare the source revision and requirement IDs across both files. The test cases in exports are drafts. Never distribute shared manager credentials.

Deterministic integration accepted for a local judge demonstration. Deployment requires separate authorization. The controlled genuine Gemini run is recorded below.

20:09 IST, manager Chrome: after full reload the bakery heading showed revision 17 and the exact dietary-label reply. Plan 6 showed Approved with version 4 in history. Downloaded version 6 JSON and CSV matched on all 19 item IDs, texts and review states; JSON had four traceability rows. Both downloaded final brief formats (Markdown and plain text) contained the new dietary-label wording. The final brief had no horizontal overflow at desktop (1521 CSS px) or mobile (390x844 override, 375 CSS px content and viewport). Light and dark theme toggles worked. Browser viewport and theme restored.

2026-12-18 20:13 +05:30 Edge client: before and after full reload, the bakery workspace displayed revision 17, the exact client reply and the manager approval event. No private workspace entry, graph, planner, plan approval or CSV/JSON export controls appeared. Independent authenticated reads through port 3018 returned 403 for client and outsider plan reads and the outsider workspace read. An invalid bearer was denied. The earlier outsider browser empty-state check is recorded in Phase 16. The Phase 17 check for that role used the API.

2026-12-18 20:29 +05:30 — Owner confirmed the existing key belongs to an unbilled Google project with free-tier quota and authorized two synthetic verification calls, stopping on first failure. Preflight found the existing key in the original local project environment and no prior dispatch ledger. The managed runtime network allowlist excludes the Gemini endpoint. No inference dispatch was made. Structured output, provenance and safeguards on genuine responses remain pending. The subsequent laptop run is recorded below.

## Genuine Gemini verification on the Windows laptop

On 18 December 2026 the saved dispatch ledger recorded one of two authorized attempts, using the configured model `gemini-4-hydrogen` and an in-memory synthetic fixture. Times below are IST.

| Operation | Dispatch | Result |
| --- | --- | --- |
| ImpactGraph AI | 22:40:05.470 | Failed at 22:40:30.489, after 25.019 seconds. |
| Brief2Build AI | None | Skipped when ImpactGraph failed. |

The runner records dispatch immediately before invoking the live provider. Its failure handler records only the operation and status. The ledger contains no validated output, provider acknowledgement, HTTP status or failure cause. The elapsed time alone cannot establish a timeout. Genuine response provenance, structured output, requirement and evidence references, and human-review safeguards remain unverified on live output.

The runner made zero retries and used no persistence operations. Approved revisions and execution-plan versions were outside its write path. The genuine AI gate failed. The deterministic acceptance checkpoint remains e001983.

## Phase 17B Flash-Lite recovery preparation

19 December 2026, 09:33 IST. The isolated runner `tests/phase17b-flash-lite.mjs --offline` exercised the installed Google Gen AI SDK 2.32.0 with mocked HTTP transport and a placeholder key. Both requests serialized for the allowlisted model `gemini-3.5-flash-lite` with the expected generateContent path, JSON MIME type and operation-specific schema. The application validators accepted one mock evidence-backed proposed edge and task text suggestions for four synthetic requirements. All four tasks retained suggested review status. The application default remains Hydrogen. The existing local server key passed a separate presence-only check.

Zero live requests and ₹0 additional expenditure during preparation. No database operations. The previous Hydrogen ledger retained SHA-256 `7CF2AEC85CA2B3A8A61A179A369E448A80FE36965957698D64AFB41E8E217074`. Its failure cause remains unknown.

On 19 December 2026 the owner confirmed available Flash-Lite free-tier quota on the exact unbilled project and authorized at most two synthetic requests, ImpactGraph first and Brief2Build second, counting failures with zero retries. At handoff the Flash-Lite ledger was absent and neither operation had been dispatched. The managed network allowlist excludes the Gemini endpoint. The live runner exclusively creates the separate Git-ignored `phase17b-flash-lite.jsonl` on authorization. It records the authorization limit, dispatches, HTTP statuses when received, and validated counts or a sanitized failure category. A failure stops the sequence. Offline validation does not establish live model availability. Deterministic release checkpoint e001983 remains available.

## Phase 17B acceptance and Phase 18 release candidate

On 19 December 2026 the Windows runner dispatched ImpactGraph at 09:37:29.646 IST and Brief2Build at 09:37:31.507 IST using gemini-3.5-flash-lite. Each request returned HTTP 200. The live validators accepted two evidence-backed proposed edges and four suggested task texts linked to confirmed requirement IDs. No review or approval fields came from generated task edits. Both authorized attempts were consumed, with zero retries. The sanitized ledger records event times, model selection, status and counts. It does not retain raw output for later qualitative review. Flash-Lite ledger SHA-256: BD79F73E72F86F1A986AEFFCDCE9E80A170B02E2347020757FEBFC99B6734FAB.

An independent read-only query on the dedicated hosted project found bakery revision 17, 17 stored revision snapshots and plan versions 1 through 6. Version 4 is still approved against revision 13 and version 6 is still approved against revision 17. The verification runner used only an in-memory synthetic fixture.

Final local checks passed: 100/100 tests with zero skips, TypeScript and the production build. Entry chunk 492.82 kB (138.12 kB gzip). Both dispatch ledgers and local environment files are Git-ignored. Phase 17B is accepted for the two verified operations. This closeout made zero inference requests.

The Phase 18 blueprint pins Flash-Lite. Public demonstration settings keep deterministic operation enabled and live quota at zero. The two-call authorization is exhausted. Deployment remains pending separate authorization.
