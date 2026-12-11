# Automated Test Scenarios Inventory (51 Passing Tests)

## Phase 8A.2 release checkpoint

The existing 51 cases and 10 new cases passed in the corrected 61-case suite. Scenario 17 now checks same-ID alternatives, the critical-question penalty and shared-field ownership. Edge exercised same-ID resets while each of three requests was in flight. Run npm.cmd test, npm.cmd run lint, npm.cmd run build and node tests/browser-smoke.mjs --demo from the project directory.

[Independent findings register and verification](./CODERABBIT_REVIEW_REPORT.md)

## Restricted public demonstration review - 10 December 2026

**Restricted deterministic demonstration: GO. Full genuine AI production release: NO-GO.**

51/51 automated tests passed, including the 17-step lifecycle, exports and restricted API operations with each synthetic scenario. TypeScript and Vite 8.4.1 production build passed. A keyless production smoke test checked startup, health, static assets, SPA routing and all four endpoints in auto, deterministic and explicit Gemini modes. The previous 42 Edge page checks and judge workflow remain historical evidence. A fresh browser rerun was blocked by automatic approval review over external telemetry; no new browser pass is claimed.

Earlier release entries below record prior milestones.

## Windows laptop Node HTTPS result - 10 December 2026

Operator-supplied PowerShell output shows Node v22.19.0 and Undici 6.21.2. DNS returned IPv6 and IPv4 in 32 ms. Native fetch HEAD received HTTP 404 at the API root in 295 ms. Forced IPv4 and IPv6 HEAD received HTTP 404 in 126 ms and 116 ms respectively, both with authorized TLS 1.3. All listed proxy and CA environment flags were absent and TLS validation was enabled. This completes laptop connectivity diagnostics with zero inference calls. The managed workspace previously returned EACCES; the original Flash dispatch has no retained cause. Live verification of all four Flash routes still requires fresh authorization and a separate laptop run. Public deployment remains NO-GO. Earlier diagnostic instructions below are historical.

## Node HTTPS investigation - 10 December 2026

50/50 tests passed, including two new transport diagnostic tests for nested, aggregate, cyclic, unknown and timeout errors. Both mock verification runners, TypeScript and the production build passed. No inference request was issued.

## Alternative model verification - 10 December 2026

48/48 automated tests passed. The additional test covers provider 503 handling through the installed SDK and local API. TypeScript and the production build passed. Reproduce offline with npm.cmd test and node --import tsx tests/verify-live-release.mjs --flash38-mock. The latter uses a dummy credential and intercepts the four model requests. Focused Edge checks injected gateway errors for clarification and criteria. The UI retained the reply and displayed criteria, offered explicit fallback, and completed the decision and approval flows.

## Acceptance criteria live result - 10 December 2026

**Public deployment remains NO-GO.** The Windows criteria-only ledger records one upstream request to gemini-4-hydrogen for POST /api/brief/acceptance-criteria. Gemini returned HTTP 503 UNAVAILABLE in 2,395 ms. BriefReady returned HTTP 502 UPSTREAM_ERROR. The runner stopped at its HTTP 200 assertion. No structured criteria were available to verify provenance, requirement linkage, Given/When/Then fields or draft approval status. The provider's underlying reason remains unknown.

The criteria-only authorization is exhausted (1/1 used, zero retries). Clarification was not called during this run; its previous provider response was HTTP 503 UNAVAILABLE in 4,067 ms. Both live gates remain open. All four authorization logs are retained. Further live requests require fresh authorization.

## Windows live result - 10 December 2026

**NO-GO.** The final authorization log records one genuine clarification request targeting gemini-4-hydrogen. Gemini returned HTTP 503 (UNAVAILABLE) after 4,067 ms. BriefReady returned HTTP 502 (UPSTREAM_ERROR). No structured result was available for evidence or provenance checks. The provider supplied no retained detail establishing why it was unavailable. The runner stopped on the first failure. Acceptance criteria received zero requests in this run; its earlier 502 remains unresolved.

One of two additional calls was consumed, with zero retries. The unused slot requires fresh authorization under the stop-on-failure instruction. Keep all three authorization logs. Prior 47/47 regression, TypeScript, build and focused Edge passes stand. Earlier run instructions and allowance counts below are historical.


## Final two-route investigation - 10 December 2026

47/47 automated tests passed on the frozen installation, including two added regression cases covering truncated but parseable JSON, provider error classification, no-confirmed-input allowance consumption and rejection of out-of-pool criteria. The SDK mock runner passed both routes. Focused Edge interactions passed in production fallback mode. TypeScript and the Vite 8.4.1 production build passed.

Reproduce with `npm.cmd test`, `npm.cmd run lint`, `npm.cmd run build`, `node --import tsx tests/verify-final-two.mjs --mock` and `node tests/browser-smoke.mjs --final-two`. The mock transport requires no API key and sends no upstream request.

## Current release status after frozen installation

Bun 1.4.5 installed 181 packages from the frozen lockfile on Windows. Installed Vite is 8.4.1. The laptop's full audit reported zero known vulnerabilities across 262 packages; the production audit reported zero across 218. Both lifecycle scripts remained blocked. On the locked installation, 45/45 regression tests passed, TypeScript and production build passed, and the production health endpoint and SPA fallback passed with live Gemini disabled.

Public release remains NO-GO pending successful live clarification and acceptance-criteria verification. No further live calls were made. Earlier sections below retain the audit chronology.

## Latest Windows live run — four authorized slots accounted for

The laptop reached npm (PONG 452 ms) and resolved the Gemini API hostname. The original and continuation ledgers each contain two reservations. Project analysis and scope detection passed their live assertions. Clarification returned HTTP 502 without a retained category. Acceptance criteria returned HTTP 502 with UPSTREAM_ERROR. This gateway category does not establish the underlying provider HTTP status or cause. No live draft criteria were verified. Both runs stopped on failure. The exact number of requests received by Google cannot be independently established from reservations alone.

Keep both logs. The four-slot authorization is exhausted. Further live attempts require new authorization. The runner now prints safe transport status information for any future authorized run. Release verdict: NO-GO. Frozen-install and dependency audit results are recorded above.

## Authorized live verification follow-up

The 45/45 regression result and 42 Edge checks are carried forward. Dependencies were not changed. The newly added four-endpoint live runner is separate from npm test; it stopped before network generation at DNS lookup. Its syntax check passed. No live result is included in the scenario count.

Executed via `npm test` (`npx tsx --test tests/*.test.ts`).

## Backend API & Gateway Suite (`tests/backend.test.ts` — 10 Tests)
1. `GET /api/health` returns safe status, allowlist flags, and anonymized cap without exposing keys.
2. `POST /api/projects/analyze` validates input, computes exact offsets, downgrades fabricated evidence, strips invented budgets/timelines, and marks criteria as `gemini_suggestion`.
3. Input guardrail rejects empty, `<30` char, `>6000` char (`400`), and `>64KB` (`413`) payloads.
4. Invalid structured JSON output returns `502 INVALID_AI_OUTPUT`.
5. Upstream quota exhaustion (`429`) and unavailable provider (`503`) fail explicitly without silent masking.
6. Daily request cap blocks excess live calls with `429 QUOTA_EXHAUSTED`.
7. Prompt injection tags (`</untrusted_client_request>`) are neutralized and wrapped in per-request randomized boundary delimiters.
8. Explicit `deterministic` mode returns `meta.mode: 'deterministic_fallback'` with explicit non-Gemini notice.
9. `POST /api/clarifications/diff` isolates target requirement, forces `unclear` when contradicting original, and starts `pending`.
10. `POST /api/scope/detect-creep` & `POST /api/brief/acceptance-criteria` enforce `pending` triage, `approved: false`, and `gemini_suggestion` provenance.

## Domain & Service Suite (`tests/domain-and-frontend.test.ts` — 5 Tests)
11. `validateAndLocateQuote` computes exact and whitespace-normalized verbatim offsets and rejects unverified claims.
12. `SlidingWindowRateLimiter` & `GlobalBudgetTracker` enforce window and count limits.
13. All 3 synthetic demo fixtures (`bakery`, `ecommerce`, `mobile`) maintain exact character offsets and valid scores.
14. Markdown and plain-text exports preserve confirmed evidence, provenance, and formatting rules.
15. `briefApiService` enforces client-side Zod validation and propagates `BriefApiError` cleanly.

## Innovations, Guardrails & E2E Suite (`tests/innovations-e2e.test.ts` — 23 Tests)
16. **Scenario 01 (Bakery Website)**: Storefront menu, pickup pre-order offsets, and commercial gaps.
17. **Scenario 02 (E-commerce Marketplace)**: Vendor KYC, buyer filtering, and payment details.
18. **Scenario 03 (Mobile App)**: iOS/Android offline checklist requirements and exact offsets.
19. **Scenario 04 (SaaS Platform)**: RBAC/SSO and vague performance ambiguity flagging.
20. **Scenario 05 (Portfolio Website)**: Fixed-scope portfolio produces zero false-positive conflicts.
21. **Scenario 06 (Ambiguous Budget)**: Vague budget range triggers critical/high commercial clarification.
22. **Scenario 07 (Contradictory Dates)**: Launch target vs delayed development start conflict.
23. **Scenario 08 (Included vs Excluded Features)**: Exclusion conflict detection plus responsive-web non-conflict guard.
24. **Scenario 09 (Technology Constraints)**: Static HTML vs real-time PostgreSQL backend conflict.
25. **Scenario 10 (Ownership, Deliverables & Functional)**: Asset ownership, prototype vs production, and offline vs real-time conflicts.
26. **Scenario 11 (Missing Requirements)**: Auto-detects missing budget, deadline, and auth/roles.
27. **Scenario 12 (Deduplication & Ranking)**: Removes duplicate budget question and ranks open gap critical with reason.
28. **Scenario 13 (Scope Creep vs Paraphrase)**: Flags iOS/translation as `scope_creep`; classifies paraphrased sourdough menu as `existing`.
29. **Scenario 14 (Multi-Layer Prompt Injection & Bidi)**: Strips `\u202E`/`\u200B`, escapes `</system>` and `<<<END_UNTRUSTED_*>>>`, verifies randomized delimiter.
30. **Scenario 15 (Repeated Phrases, Unicode & Multiline)**: Tracks distinct `usedSpans` across duplicate phrases and normalizes Unicode/newlines to exact verbatim slices.
31. **Scenario 16 (Unsupported Confirmation Guard)**: Blocks confirming requirements or adding new items as Confirmed without evidence.
32. **Scenario 17 (Stale Diff, Double-Accept & Contradiction Conflict)**: Rejects stale diff after concurrent edit, blocks double-accept, logs conflict on contradiction, and rolls back on Undo.
33. **Scenario 18 (Conflict Resolve & Reopen)**: Preserves & restores prior statuses and `uncertaintyReason` plus re-ranks questions.
34. **Scenario 19 (Scope Creep Decisions & Undo)**: Rolls back both created requirements and `finalBrief` in-scope/out-of-scope entries.
35. **Scenario 20 (Scoring Guardrail)**: Caps readiness at 69 max with blockers and grants 0 credit to `manual_unverified`.
36. **Scenario 21 (Free-Tier Model Allowlist)**: Permits `gemini-4-hydrogen` / `gemini-3.1-flash-lite`; blocks `gemini-4-argon` / `gemini-2.0-flash` with `503`.
37. **Scenario 22 (Atomic Cap, Retry Non-Bypass, 504 Timeout & Zero-Leak Logs)**: Concurrency burst (`Promise.all`), non-refunded failures, `AbortSignal` timeout, and log scan verify zero secret/client-text leaks.
38. **Scenario 23 (Full 17-Step E2E Lifecycle & Export)**: Intake -> offset check -> clarification reply/accept -> baseline lock (`v1.1`) -> scope creep approve -> criteria removal -> `.md` & `.txt` export parity.

## Phase 6–7 additional coverage

The 23 original numbered scenarios plus the seven cases in tests/phase6-7.test.ts give 30 distinct scenarios. The remaining 15 original tests cover supporting contracts. These figures exclude the browser viewport matrix.

| Scenario | Verified outcome |
| --- | --- |
| 24. Restaurant pickup | Intake starts unlocked. A human lock includes confirmed IDs and earns baseline credit. |
| 25. Educational portal | Draft learning criteria include Given/When/Then and point to real project requirements. |
| 26. Conflicting total budgets | Two explicit USD totals produce a conflict with distinct sourced requirements. |
| 27. Zero live allowance | Environment parsing preserves zero. |
| 28. All requirements missing | The floor adjustment makes the visible factor sum zero. |
| 29. Pending added scope | The capped score is 69, reproduced from its factors. |
| 30. Duplicate client requests | Identical intake text creates separate project IDs and independent state. |

Run `npm test` for the automated suite. Run `node tests/browser-smoke.mjs` after a production build for the separate Edge workflow. The completed browser matrix covered 1440×900, 768×1024 and 390×844 in both themes. The canteen exercise verified simulated quota recovery, real fallback analysis, clarification decisions, scope review, draft approval, clipboard, both downloads and project isolation.


## Phase 8D local verification

Phase 8D ran all 61 earlier tests and eight canteen regressions, with 69/69 passing. The focused Edge check inspected the on-screen canteen status, edited overview and both actual downloads from the local production build. See [the Phase 8D report](PHASE8D_CORRECTNESS_REPORT.md).
