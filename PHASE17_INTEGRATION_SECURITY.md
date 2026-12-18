# Phase 17 integration and release verification

## Bakery acceptance record · 18 December 2026 IST

The 20:00–20:06 verification resumed from cbdd0af with a clean branch and independent hosted confirmation of project revision 13 and approved plan 4. Its downloaded JSON SHA-256 was B65C0634CAA2F5BB9A00BAA65553DD74891621C755ADAA515A3EE17E8FED2CC1.

The authenticated HTTP walkthrough used the existing synthetic manager and client. Publishing a catalog dietary-tag clarification created revision 14, the client response created 15 and explicit sign-off created 16. The initial approval failed because the deterministic diff treated an alternative display label containing “instead of” as a reversal. Corrected the classifier, verified an explicit reversal still needs review, and resumed from sign-off. The patched deterministic diff ran locally on 3019 and the authenticated Connect operations on 3018. Approval created revision 17. Re-reading the stored requirement verified its exact reply evidence.

ImpactGraph reported req_bak_2 and req_bak_3 directly affected and req_bak_4 indirectly affected via req_bak_2. All four baselined requirements were in scope, so unrelated-node exclusion is covered by a separate fixture. Brief2Build returned all four affected IDs; affected items now display individual review notices. Generation and manager approval created plan versions 5 and 6. Re-reading approved version 4 returned the identical record, including traceability inputs. These operations were HTTP integration checks. Updated browser downloads and role refresh checks are separate gates.

## Security and reliability

Comparison range: Round 2 release 2ec5169 through cbdd0af (60 changed files). Hosted inspection confirmed RLS on every private table, no authenticated usage on br_connect and no anonymous execute grants on public br_* functions. The ledger contains 20261216183254, 20261217131325, 20261218020000 and 20261218090439. Only .env.example is tracked. bun audit checked 262 packages and reported zero known vulnerabilities. The suite passed 100/100 with no skips, covering prior role checks, invalid input, duplicate actions, stale revisions, deterministic fallback and mocked provider failures. TypeScript passed. This is targeted evidence, not an exhaustive independent security assessment.

Gemini structured output is server-side and pinned to the configured model. Suggestions require validation and review. Limits are process-local, reset on restart, and cannot enforce fleet-wide quotas. A valid schema and ID cannot prove recommendation text is correct; human review remains necessary. tests/phase17-gemini.mjs uses only the synthetic bakery fixture and the same suggestion functions as production. It records per-operation dispatch and sanitized results in an exclusive local ledger. One request per operation, SDK attempts 1, bounded timeout, stop on first failure. Never run until the owner confirms the exact key project is unbilled with free-tier quota and separately authorizes both calls. Genuine inference remains unverified.

## Performance and release

Lazy loading New Project and Demo Workspace reduced the entry chunk from 507.16 to 492.82 kB (138.12 kB gzip). Production build passed without the prior chunk warning. Local production health returned ok=true, demoOnly=true and geminiConfigured=false. Additional expenditure ₹0.

After separate deployment authorization, select the accepted Round 3 branch and render.round3.yaml for a distinct free service. Supply the dedicated SUPABASE_URL and publishable key through server environment settings. Keep BRIEFREADY_DEMO_ONLY=true, GEMINI_DAILY_REQUEST_LIMIT=0, auto-deploy disabled and the Gemini key unset. Verify the four existing migration versions first. Test health and role projections before sharing the URL. Roll back the Round 3 service to its last accepted compatible build, preserving snapshots and migrations. Leave the Round 2 service on its release.

## Judge walkthrough

Open Demo Workspace and explore the synthetic bakery anonymously. For a private walkthrough use individually provisioned judge accounts on a dedicated synthetic workspace. A client joins with its own recipient-bound invitation. Manager publishes a source-linked question; client responds and signs; manager approves. Inspect direct and indirect links in ImpactGraph. Open Brief2Build, compare the earlier approved version with the revised version and download CSV/JSON. Compare the source revision and requirement IDs across both files. The test cases in exports are drafts. Never distribute shared manager credentials.

Deterministic integration accepted for a local judge demonstration. Deployment requires separate authorization. Genuine inference awaits verification of the exact unbilled Google project and available quota, followed by explicit authorization.

20:09 IST, manager Chrome: after full reload the bakery heading showed revision 17 and the exact dietary-label reply. Plan 6 showed Approved with version 4 in history. Downloaded version 6 JSON and CSV matched on all 19 item IDs, texts and review states; JSON had four traceability rows. Both downloaded final brief formats (Markdown and plain text) contained the new dietary-label wording. The final brief had no horizontal overflow at desktop (1521 CSS px) or mobile (390x844 override, 375 CSS px content and viewport). Light and dark theme toggles worked. Browser viewport and theme restored.

2026-12-18 20:13 +05:30 Edge client: before and after full reload, the bakery workspace displayed revision 17, the exact client reply and the manager approval event. No private workspace entry, graph, planner, plan approval or CSV/JSON export controls appeared. Independent authenticated reads through port 3018 returned 403 for client and outsider plan reads and the outsider workspace read. An invalid bearer was denied. The earlier outsider browser empty-state check is recorded in Phase 16. The Phase 17 check for that role used the API.
