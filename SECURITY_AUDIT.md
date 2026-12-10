# Security and privacy audit

## Phase 8A.2 release checkpoint

The restricted profile takes precedence over configuration overrides and prevents SDK construction. Explicit live requests to all four routes were denied locally with conflicting test credentials and allowance. Intercepted outbound transports and daily reservations both measured zero. The installed SDK’s automatic continuation is explicitly disabled and regression-tested. Model fields travel within untrusted prompt boundaries. Keep proxy trust disabled pending independent hosted-ingress verification.

[Independent findings register and verification](./CODERABBIT_REVIEW_REPORT.md)

## Restricted public demonstration review - 10 December 2026

**Restricted deterministic demonstration: GO. Full genuine AI production release: NO-GO.**

Tests supplied a dummy server credential and positive request limit under the demo flag. Client headers, query parameters and body fields requesting live mode or a different server configuration could not enable Gemini. All four routes rejected explicit live mode with 503 API_UNAVAILABLE. The monitored SDK fetch path saw zero calls and budget usage remained zero. A no-key production process also rejected all four forced requests. The configured local credential was absent from every generated production asset. Public submissions are still processed by the demo server. Use synthetic or nonconfidential example text.

Earlier release entries below record prior milestones.

## Windows laptop Node HTTPS result - 10 December 2026

Operator-supplied PowerShell output shows Node v22.19.0 and Undici 6.21.2. DNS returned IPv6 and IPv4 in 32 ms. Native fetch HEAD received HTTP 404 at the API root in 295 ms. Forced IPv4 and IPv6 HEAD received HTTP 404 in 126 ms and 116 ms respectively, both with authorized TLS 1.3. All listed proxy and CA environment flags were absent and TLS validation was enabled. This completes laptop connectivity diagnostics with zero inference calls. The managed workspace previously returned EACCES; the original Flash dispatch has no retained cause. Live verification of all four Flash routes still requires fresh authorization and a separate laptop run. Public deployment remains NO-GO. Earlier diagnostic instructions below are historical.

## Node HTTPS investigation - 10 December 2026

Both verification runners classify allowlisted codes across cause chains and AggregateError members with cycle and size bounds. Private error messages, proxy values, addresses and credentials are excluded from diagnostics. The local diagnostic loads no .env and uses HEAD on the API root. It checks certificate-validation settings, retains hostname verification and skips direct family probes when proxy environment settings are present.

## Alternative model verification - 10 December 2026

A synthetic provider 503 returned a sanitized gateway 502 with UPSTREAM_ERROR, consumed one slot and issued one outbound attempt. An explicit second Gemini request was refused at the exhausted cap. Explicit deterministic fallback completed locally without using another slot. No model substitution or credential disclosure occurred in this test. Previously consumed authorizations remain closed.

## Acceptance criteria live result - 10 December 2026

**Public deployment remains NO-GO.** The Windows criteria-only ledger records one upstream request to gemini-4-hydrogen for POST /api/brief/acceptance-criteria. Gemini returned HTTP 503 UNAVAILABLE in 2,395 ms. BriefReady returned HTTP 502 UPSTREAM_ERROR. The runner stopped at its HTTP 200 assertion. No structured criteria were available to verify provenance, requirement linkage, Given/When/Then fields or draft approval status. The provider's underlying reason remains unknown.

The criteria-only authorization is exhausted (1/1 used, zero retries). Clarification was not called during this run; its previous provider response was HTTP 503 UNAVAILABLE in 4,067 ms. Both live gates remain open. All four authorization logs are retained. Further live requests require fresh authorization.

## Windows live result - 10 December 2026

**NO-GO.** The final authorization log records one genuine clarification request targeting gemini-4-hydrogen. Gemini returned HTTP 503 (UNAVAILABLE) after 4,067 ms. BriefReady returned HTTP 502 (UPSTREAM_ERROR). No structured result was available for evidence or provenance checks. The provider supplied no retained detail establishing why it was unavailable. The runner stopped on the first failure. Acceptance criteria received zero requests in this run; its earlier 502 remains unresolved.

One of two additional calls was consumed, with zero retries. The unused slot requires fresh authorization under the stop-on-failure instruction. Keep all three authorization logs. Prior 47/47 regression, TypeScript, build and focused Edge passes stand. Earlier run instructions and allowance counts below are historical.


## Final two-route investigation - 10 December 2026

The original four reservations remain in their two unchanged logs. New authorization covers one synthetic clarification and one synthetic criteria request, in order, with an immediate stop on error. Additional dispatches recorded before and after resuming: zero. DNS lookup failed before transport. The dedicated runner accepts only a POST to the configured model on the official host, rejects redirects and retries, and syncs each dispatch reservation before outbound fetch. A reservation after an interruption is charged conservatively; it cannot prove receipt by Google.

Private diagnostics record local/provider HTTP status, duration, allowlisted categories, fixed messages, finish reason, model check, validation and allowance. No provider message, prompt, header or credential is copied into the ledger or public diagnostic fields. Local key presence, expected model and daily limit of four were checked without printing the key. The key was absent from all three production files. The previous frozen audits still report zero full and production findings. In-memory server request counters reset after restart and cannot enforce a financial spending limit.

## Current release status after frozen installation

Bun 1.4.5 installed 181 packages from the frozen lockfile on Windows. Installed Vite is 8.4.1. The laptop's full audit reported zero known vulnerabilities across 262 packages; the production audit reported zero across 218. Both lifecycle scripts remained blocked. On the locked installation, 45/45 regression tests passed, TypeScript and production build passed, and the production health endpoint and SPA fallback passed with live Gemini disabled.

Public release remains NO-GO pending successful live clarification and acceptance-criteria verification. No further live calls were made. Earlier sections below retain the audit chronology.

## Latest Windows live run — four authorized slots accounted for

The laptop reached npm (PONG 452 ms) and resolved the Gemini API hostname. The original and continuation ledgers each contain two reservations. Project analysis and scope detection passed their live assertions. Clarification returned HTTP 502 without a retained category. Acceptance criteria returned HTTP 502 with UPSTREAM_ERROR. This gateway category does not establish the underlying provider HTTP status or cause. No live draft criteria were verified. Both runs stopped on failure. The exact number of requests received by Google cannot be independently established from reservations alone.

Keep both logs. The four-slot authorization is exhausted. Further live attempts require new authorization. The runner now prints safe transport status information for any future authorized run. Release verdict: NO-GO. Frozen-install and dependency audit results are recorded above.

## Authorized live verification follow-up

The user confirmed a dedicated Free Tier project with no linked billing and authorized four synthetic calls. The ignored .env now contains a nonempty server-side key, the configured model is gemini-4-hydrogen, and the daily limit is 4. The sample environment file has no key. The exact configured secret was compared in memory with all files of the new production build; matches: zero. The secret was never printed. Full and production-only dependency vulnerability counts remain unknown because Bun is unavailable here and registry DNS fails. In-memory request counters reset on restart and do not guarantee a financial spending limit.

## Phase 6–7 findings

| Severity | Finding | Correction and evidence |
| --- | --- | --- |
| High | Delayed responses could update a different project after switching. | Async clarification, scope and criteria updates bind to the original project ID. The Edge test delayed a scope response, switched projects and checked both workspaces. |
| High | Intake could mark a baseline approved before review. | Both analysis engines start new projects with a null baseline. A reviewer locks the first version. Synthetic demonstrations carry their own labelled history. |
| High with live credentials | Automatic SDK retries and zero-limit parsing weakened the request budget. | One SDK attempt per reservation. The configuration accepts a zero allowance. Atomic reservation happens synchronously before an upstream call. |
| Medium | A fabricated quotation, inaccurate clarification offset or stale proposal could undermine an approval. | Invalid clarification and follow-up quotes are rejected. Accepted evidence uses offsets in the actual reply. The originating version and commercial fields are checked before overlapping edits are applied. |
| Medium | Trusting a fixed proxy hop assumed a particular deployment topology. | The default uses the socket peer. Expired rate-limit buckets are periodically removed. Users behind one reverse proxy can share a limit. |
| Low | Request logs could contain arbitrary paths. Clipboard denial could show success. | Logs use registered routes and metadata. Clipboard feedback reflects the write outcome. |

### Privacy and cost boundaries

Project content lives in browser memory. Live analysis sends the selected request data to Google. Express enforces JSON body and field limits. Model output goes through schemas and source matching. React renders client text as text. No application tool executes commands from a client message. Exact source matching establishes the quotation's origin; a reviewer must still check the interpretation.

In-memory request counters reset when the server restarts, are independent across replicas, and do not guarantee financial spending limits. A public credentialed API can consume the server's allowance without identifying individual users. The prepared Render configuration has a zero allowance and no key.

### Credential and dependency checks

On recovery, only the blank .env.example was present. An isolated Git check using the project's .gitignore confirmed .env and .env.local are ignored and .env.example is eligible for tracking. The downloaded folder has no Git history to inspect. A pattern scan found zero Google API key signatures across 36 source/test/config files inspected and the existing production JavaScript bundle. This check cannot establish the history of credentials in external repositories.

The full and production-only npm audits returned ENOLOCK. A registry ping failed with DNS ENOTFOUND. Vulnerability counts at every severity are unknown. No dependency upgrades or forced fixes were applied. Clean dependency validation and advisory review remain release gates.

