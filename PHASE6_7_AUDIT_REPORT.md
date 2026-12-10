# BriefReady AI independent release audit

## Phase 8A.2 release checkpoint

The subsequent Phase 8A.2 review validated 38 comments against the original release. It found 27 distinct confirmed issues, 7 false positives, 3 duplicates and 1 hosted-ingress uncertainty. The corrected suite passed 61/61, TypeScript and production build. The 42 earlier screen-size/theme checks remain historical. This phase made zero genuine Gemini calls.

[Independent findings register and verification](./CODERABBIT_REVIEW_REPORT.md)

## Restricted public demonstration review - 10 December 2026

**Restricted deterministic demonstration: GO. Full genuine AI production release: NO-GO.**

The limited judge release relies on verified deterministic behavior and clearly labeled fixtures. The two live Hydrogen passes apply only to analysis and scope detection. Hydrogen clarification and criteria received provider HTTP 503; the Windows Flash 3.8 run received provider HTTP 503 on analysis and stopped before the other three routes. A local application 503 under the demonstration profile means live requests are intentionally denied. Current demo verification used zero inference calls and incurred zero additional expenditure. Six historical ledgers and bun.lock were preserved.

Earlier release entries below record prior milestones.

## Windows laptop Node HTTPS result - 10 December 2026

Operator-supplied PowerShell output shows Node v22.19.0 and Undici 6.21.2. DNS returned IPv6 and IPv4 in 32 ms. Native fetch HEAD received HTTP 404 at the API root in 295 ms. Forced IPv4 and IPv6 HEAD received HTTP 404 in 126 ms and 116 ms respectively, both with authorized TLS 1.3. All listed proxy and CA environment flags were absent and TLS validation was enabled. This completes laptop connectivity diagnostics with zero inference calls. The managed workspace previously returned EACCES; the original Flash dispatch has no retained cause. Live verification of all four Flash routes still requires fresh authorization and a separate laptop run. Public deployment remains NO-GO. Earlier diagnostic instructions below are historical.

## Node HTTPS investigation - 10 December 2026

Operator evidence on Windows: DNS returned IPv4 and IPv6, TCP port 443 passed, curl.exe HEAD received HTTP 404 from the API root, and WinHTTP reported direct access. The managed Node diagnostic found eight IPv6 and eight IPv4 records in 36 ms. Native fetch HEAD failed with EACCES in 243 ms before HTTP. HTTP_PROXY, HTTPS_PROXY, ALL_PROXY, NO_PROXY and NODE_USE_ENV_PROXY were present; their values were not recorded. No TLS-disable setting was active. No certificate failure, TLS handshake success or working IP family was established for managed Node. Direct family tests were skipped to respect the proxy configuration. The earlier Flash log contained one dispatch and no provider response. Its old classifier checked only four codes on the immediate cause, omitting EACCES. That explains a diagnostic blind spot; the original error and its underlying cause cannot be recovered. The earlier Hydrogen 503s are separate provider responses.

## Alternative model verification - 10 December 2026

Google documents 3.7 Flash as deprecated and routes its ID to 3.8 Flash. Both 3.8 Flash and previous-generation 3.6 Flash support structured output and list free Standard input and output. Select 3.8 explicitly for verification. The existing Hydrogen verification results stand. The four mock passes do not establish project quota, service availability or live compatibility. No inference calls, dependency changes, deployment or additional expenditure in this pass. Verdict remains NO-GO.

Official Google references: [3.7 redirect](https://aistudio.google.com/docs/models/gemini-3.7-flash), [3.8 capabilities and pricing](https://aistudio.google.com/docs/models/gemini-3.8-flash), [3.6 capabilities and pricing](https://aistudio.google.com/docs/models/gemini-3.6-flash), [structured output limits](https://aistudio.google.com/docs/structured-output) and [project rate limits](https://aistudio.google.com/docs/rate-limits).

## Acceptance criteria live result - 10 December 2026

**Public deployment remains NO-GO.** The Windows criteria-only ledger records one upstream request to gemini-4-hydrogen for POST /api/brief/acceptance-criteria. Gemini returned HTTP 503 UNAVAILABLE in 2,395 ms. BriefReady returned HTTP 502 UPSTREAM_ERROR. The runner stopped at its HTTP 200 assertion. No structured criteria were available to verify provenance, requirement linkage, Given/When/Then fields or draft approval status. The provider's underlying reason remains unknown.

The criteria-only authorization is exhausted (1/1 used, zero retries). Clarification was not called during this run; its previous provider response was HTTP 503 UNAVAILABLE in 4,067 ms. Both live gates remain open. All four authorization logs are retained. Further live requests require fresh authorization.

## Windows live result - 10 December 2026

**NO-GO.** The final authorization log records one genuine clarification request targeting gemini-4-hydrogen. Gemini returned HTTP 503 (UNAVAILABLE) after 4,067 ms. BriefReady returned HTTP 502 (UPSTREAM_ERROR). No structured result was available for evidence or provenance checks. The provider supplied no retained detail establishing why it was unavailable. The runner stopped on the first failure. Acceptance criteria received zero requests in this run; its earlier 502 remains unresolved.

One of two additional calls was consumed, with zero retries. The unused slot requires fresh authorization under the stop-on-failure instruction. Keep all three authorization logs. Prior 47/47 regression, TypeScript, build and focused Edge passes stand. Earlier run instructions and allowance counts below are historical.


## Final two-route investigation - 10 December 2026

**Public release verdict: NO-GO.** The older logs retain only reservations and local outcome evidence. Clarification previously returned HTTP 502 with no saved provider category. Acceptance criteria returned HTTP 502 with UPSTREAM_ERROR. Neither record establishes the provider status, finish reason or historical root cause. The successful analysis and scope routes share the SDK, model, JSON MIME, retry setting and timeout with the failed routes.

Offline corrections reject incomplete candidates, distinguish an SDK HTTP rejection mentioning JSON from malformed model output, prevent a false live result when no confirmed criteria input exists, constrain criteria to the submitted pool and reject a wholly unusable result. These fixes address reproduced defects; their connection to the two earlier failures is unproven.

The separate two-call authorization was unused at interruption. The resumed attempt stopped at ENOTFOUND before dispatch; new actual calls 0, remaining 2. Both old ledger hashes were preserved. 47/47 tests, TypeScript, the production build, two mocked SDK route checks and focused Edge interactions passed. No frontend source or dependencies changed. Additional expenditure was zero. No push or deployment occurred.

## Current release status after frozen installation

Bun 1.4.5 installed 181 packages from the frozen lockfile on Windows. Installed Vite is 8.4.1. The laptop's full audit reported zero known vulnerabilities across 262 packages; the production audit reported zero across 218. Both lifecycle scripts remained blocked. On the locked installation, 45/45 regression tests passed, TypeScript and production build passed, and the production health endpoint and SPA fallback passed with live Gemini disabled.

Public release remains NO-GO pending successful live clarification and acceptance-criteria verification. No further live calls were made. Earlier sections below retain the audit chronology.

## Latest Windows live run — four authorized slots accounted for

The laptop reached npm (PONG 452 ms) and resolved the Gemini API hostname. The original and continuation ledgers each contain two reservations. Project analysis and scope detection passed their live assertions. Clarification returned HTTP 502 without a retained category. Acceptance criteria returned HTTP 502 with UPSTREAM_ERROR. This gateway category does not establish the underlying provider HTTP status or cause. No live draft criteria were verified. Both runs stopped on failure. The exact number of requests received by Google cannot be independently established from reservations alone.

Keep both logs. The four-slot authorization is exhausted. Further live attempts require new authorization. The runner now prints safe transport status information for any future authorized run. Release verdict: NO-GO. Frozen-install and dependency audit results are recorded above.

## Authorized live verification follow-up

**Current public deployment verdict: NO-GO.** User-confirmed Free Tier, no linked billing, dedicated key present locally, four calls authorized. DNS lookup returned ENOTFOUND for registry.npmjs.org, bun.sh and generativelanguage.googleapis.com. npm ping failed. No requests were sent to Gemini. All four POST endpoints remain pending genuine verification.

The appropriate release manager is Bun. Both root dependency groups exactly match bun.lock. Its SHA-256 is 85d10a585d044254b50887027f3a229711faf80d08e9d0587d6c4f5c58fd5cf9 and Vite is pinned to 8.4.1. Bun was absent from PATH and its normal user binary location. Frozen installation and both advisory reports remain open. TypeScript and the production build passed again on installed Vite 8.3.6. Zero built files contained the actual configured key. No dependencies or UI source were changed. Previous regression suite: 45/45. Zero new provider calls, zero additional expenditure and no deployment.

**10 December 2026 · NO-GO for public deployment**

| Check | Evidence |
| --- | --- |
| Independent baseline | 38/38 original tests passed before targeted corrections. |
| Corrected suite | 45/45 passed, including 30 distinct scenario cases. Prior test log recovered. |
| Seven innovations | Offline execution verified for all seven. See INNOVATION_VERIFICATION.md. |
| Browser | 42 Edge page checks across 7 pages, 3 widths and 2 themes; zero horizontal overflow, uncaught exceptions or console.error calls. |
| Judge experience | Synthetic Night School Canteen intake, evidence review, ranked clarification, diff accept/reject/undo, conflict decision, readiness review, baseline lock, follow-up scope review, criterion approval, brief edit, clipboard readback and verified Markdown/text downloads. |
| Isolation and failure handling | A delayed response stayed with the initiating project after a workspace switch. A simulated HTTP 429 recovered through the real deterministic backend. |
| Production | TypeScript, Vite build, credential-free startup, health, assets and SPA routing passed on the local snapshot. All four analysis routes passed offline. |
| Install | npm ci returned EUSAGE. No root npm lock exists. Official registry ping returned ENOTFOUND. No clean installation occurred. |
| Installed versions | 12 of 20 direct dependencies match bun.lock; 8 differ, including Vite 8.3.6 installed versus 8.4.1 locked. |
| Advisories | Both npm audit and npm audit --omit=dev returned ENOLOCK. Vulnerability counts are unknown. |
| UI and costs | The customized branding and typography were preserved. The prior responsive correction allowed controls to wrap. No pixel comparison with AI Studio was performed. ₹0 additional expenditure; no push or deployment. |

### Readiness arithmetic

The bakery's visible factors now sum to **35 + 9 + 15 − 12 − 14 − 10 − 14 = 9**. The last three deductions cover unanswered questions, unresolved conflict and pending scope requests. The dashboard previously displayed only the first four terms. The shared calculator also displays the zero-floor adjustment and the applicable cap.

### Genuine endpoint ledger

| POST endpoint | Local evidence | Genuine Gemini |
| --- | --- | --- |
| /api/projects/analyze | Intake, fallback provenance, schema and source checks | Pending |
| /api/clarifications/diff | Isolated requirement change, exact reply evidence, human approval and undo | Pending |
| /api/scope/detect-creep | Scope comparison and delayed-response isolation | Pending |
| /api/brief/acceptance-criteria | Draft criteria, approval and export | Pending |

Live API calls: **0**. The SDK and model are configured in source. A verified unbilled project, a locally supplied dedicated key and authorization are required before any provider call. Health is local configuration evidence only. See SECURITY_AUDIT.md for severity findings and DEPLOYMENT_READINESS.md for release commands.


### Resumed session

The recovered source and archived test logs were checked on 10 December. The dependency graph was unchanged. TypeScript, the production build and a fresh credential-free production process were checked again. The health endpoint returned HTTP 200 with Gemini disabled and a zero limit. The earlier 45/45 regression result and 42 browser checks are carried forward; the browser and scenario suites were not repeated.

Installed versions also differed for @tailwindcss/vite, @vitejs/plugin-react, @types/node, @types/react, autoprefixer, esbuild and tailwindcss. SECURITY_AUDIT.md records the Git-ignore verification and source/bundle scan. No changes were made to application source, dependency declarations or lockfiles in the resumed session.
