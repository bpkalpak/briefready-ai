# Deployment readiness

## Phase 8A.2 release checkpoint

Restricted deterministic demonstration GO. Full genuine AI production NO-GO. All four deterministic routes passed with a disabled provider. The free Render configuration retains demo-only mode, zero request allowance and manual deployment. Hosted ingress remains untested: users behind a shared proxy peer could share the rate limit. Confirm this using two independent clients when a hosted verification is authorized.

[Independent findings register and verification](./CODERABBIT_REVIEW_REPORT.md)

## Restricted public demonstration review - 10 December 2026

**Restricted deterministic demonstration: GO. Full genuine AI production release: NO-GO.**

This verdict is for the checked-in restricted Render blueprint and the locally verified production artifact. Keep plan free, auto-deploy off, NODE_ENV=production, BRIEFREADY_DEMO_ONLY=true and GEMINI_DAILY_REQUEST_LIMIT=0. Supply no Gemini secret. The blueprint pins Node 22.19.0 and Bun 1.4.5 and uses the frozen install, production build, npm start and /api/health. Expected health is demoOnly=true, geminiConfigured=false and limit=used=0. The Render-hosted URL, build and cold start remain untested because deployment was excluded. Free instances can sleep after 15 idle minutes and share workspace usage limits. Availability and concurrent public capacity are not guaranteed. See [Render free services](https://render.com/docs/free) and [Bun version selection](https://render.com/docs/bun-version).

Earlier release entries below record prior milestones.

## Windows laptop Node HTTPS result - 10 December 2026

Operator-supplied PowerShell output shows Node v22.19.0 and Undici 6.21.2. DNS returned IPv6 and IPv4 in 32 ms. Native fetch HEAD received HTTP 404 at the API root in 295 ms. Forced IPv4 and IPv6 HEAD received HTTP 404 in 126 ms and 116 ms respectively, both with authorized TLS 1.3. All listed proxy and CA environment flags were absent and TLS validation was enabled. This completes laptop connectivity diagnostics with zero inference calls. The managed workspace previously returned EACCES; the original Flash dispatch has no retained cause. Live verification of all four Flash routes still requires fresh authorization and a separate laptop run. Public deployment remains NO-GO. Earlier diagnostic instructions below are historical.

## Node HTTPS investigation - 10 December 2026

NO-GO. Obtain the laptop Node results with node tests/node-https-diagnostic.mjs from the project root. It reports default fetch, DNS families and timing, and compares TLS-verified IPv4/IPv6 HEAD requests when direct probes are appropriate. Keep proxy settings and certificate validation intact. Prior authorization logs remain closed. No new inference authorization was used.

## Alternative model verification - 10 December 2026

Before any live inference, obtain explicit authorization for up to four synthetic calls and confirmation that the project is still unbilled on the Free Tier. Use the isolated Flash 3.8 four-route runner in this order: project analysis, clarification diff, baseline-aware scope detection and draft acceptance criteria. Each route gets one attempt. Stop on any HTTP, model, evidence, schema, budget or semantic failure. Keep the new exclusive ledger alongside the four historical logs. Require four genuine passes before considering a default change. Production remains on Hydrogen; no deployment is authorized.

## Acceptance criteria live result - 10 December 2026

**Public deployment remains NO-GO.** The Windows criteria-only ledger records one upstream request to gemini-4-hydrogen for POST /api/brief/acceptance-criteria. Gemini returned HTTP 503 UNAVAILABLE in 2,395 ms. BriefReady returned HTTP 502 UPSTREAM_ERROR. The runner stopped at its HTTP 200 assertion. No structured criteria were available to verify provenance, requirement linkage, Given/When/Then fields or draft approval status. The provider's underlying reason remains unknown.

The criteria-only authorization is exhausted (1/1 used, zero retries). Clarification was not called during this run; its previous provider response was HTTP 503 UNAVAILABLE in 4,067 ms. Both live gates remain open. All four authorization logs are retained. Further live requests require fresh authorization.

## Windows live result - 10 December 2026

**NO-GO.** The final authorization log records one genuine clarification request targeting gemini-4-hydrogen. Gemini returned HTTP 503 (UNAVAILABLE) after 4,067 ms. BriefReady returned HTTP 502 (UPSTREAM_ERROR). No structured result was available for evidence or provenance checks. The provider supplied no retained detail establishing why it was unavailable. The runner stopped on the first failure. Acceptance criteria received zero requests in this run; its earlier 502 remains unresolved.

One of two additional calls was consumed, with zero retries. The unused slot requires fresh authorization under the stop-on-failure instruction. Keep all three authorization logs. Prior 47/47 regression, TypeScript, build and focused Edge passes stand. Earlier run instructions and allowance counts below are historical.


## Current release status after frozen installation

Bun 1.4.5 installed 181 packages from the frozen lockfile on Windows. Installed Vite is 8.4.1. The laptop's full audit reported zero known vulnerabilities across 262 packages; the production audit reported zero across 218. Both lifecycle scripts remained blocked. On the locked installation, 45/45 regression tests passed, TypeScript and production build passed, and the production health endpoint and SPA fallback passed with live Gemini disabled.

Public release remains NO-GO pending successful live clarification and acceptance-criteria verification. No further live calls were made. Earlier sections below retain the audit chronology.

## Latest Windows live run — four authorized slots accounted for

The laptop reached npm (PONG 452 ms) and resolved the Gemini API hostname. The original and continuation ledgers each contain two reservations. Project analysis and scope detection passed their live assertions. Clarification returned HTTP 502 without a retained category. Acceptance criteria returned HTTP 502 with UPSTREAM_ERROR. This gateway category does not establish the underlying provider HTTP status or cause. No live draft criteria were verified. Both runs stopped on failure. The exact number of requests received by Google cannot be independently established from reservations alone.

Keep both logs. The four-slot authorization is exhausted. Further live attempts require new authorization. The runner now prints safe transport status information for any future authorized run. Release verdict: NO-GO. Frozen-install and dependency audit results are recorded above.

## Authorized live verification follow-up

The Bun lockfile is authoritative for this release. An npm-format lockfile is unnecessary for the Bun path. On the connected Windows laptop:

1. Open PowerShell in the project folder. Run npm.cmd ping --registry=https://registry.npmjs.org and Resolve-DnsName generativelanguage.googleapis.com. Continue after both succeed. If they also fail outside the workspace, restore normal internet/DNS connectivity there.
2. If Bun is missing, install the documented current version with npm.cmd install --global bun@1.4.5. Run bun --version. Use a clean dependency directory for validation. With the server stopped, move the existing node_modules folder to a uniquely named sibling backup using the commands below.
3. Run bun install --frozen-lockfile. Stop if it fails. Verify Vite is 8.4.1. Run bun audit and bun audit --prod and retain both reports. Review and resolve applicable high/critical findings before release. Run npm.cmd test, npm.cmd run lint and npm.cmd run build against the clean tree.
4. Once those checks succeed, run node --import tsx tests/verify-live-release.mjs from the project root. It reads the existing local .env and uses synthetic data only. It stops on the first failure and logs route/status without secrets. Keep build/briefready-four-call-authorization.log once created. Do not rerun with a deleted ledger. Restore the local allowance to zero when finished.

```powershell
if (Test-Path -LiteralPath node_modules) {
  $backup = Join-Path (Split-Path -Parent (Get-Location).Path) ("briefready-deps-" + [guid]::NewGuid())
  Move-Item -LiteralPath node_modules -Destination $backup
}
bun install --frozen-lockfile
if ($LASTEXITCODE -ne 0) { throw 'Frozen install failed' }
node -p "require('./node_modules/vite/package.json').version"
bun audit
bun audit --prod
```

The verified local configuration supersedes the earlier setup checklist. No new key or billing change is needed. The runner stopped at DNS preflight in this workspace. Neither a provider request nor an authorization ledger was created here.

**Public release verdict: NO-GO.** Local production and the judge workflow passed on the available dependency snapshot. Exact release installation, a successful advisory scan and four genuine provider calls remain open.

## Build and run

The supplied render.yaml explicitly selects one free Node web service, Node 22.19.0, manual deployment, a Bun frozen install, npm run build, npm start, and /api/health. It binds to the host's PORT, serves the SPA and API from one origin, omits the key and sets the daily allowance to zero. No hosting resources were created. Free service availability and cold-start behavior have not been verified on a deployed instance.

On a connected machine, use `bun install --frozen-lockfile` to reproduce the supplied lock. The requested npm release path requires a reviewed root package-lock.json or npm-shrinkwrap.json. Recover the original npm lock if one exists. If migrating from Bun, compare exact versions and integrity before accepting the new lock. An install that resolves version ranges afresh cannot establish equivalence to this release.

Once the npm lock is available, run:

```powershell
npm ping --registry=https://registry.npmjs.org
npm ci
npm audit
npm audit --omit=dev
npm test
npm run lint
npm run build
$env:NODE_ENV = 'production'
$env:GEMINI_DAILY_REQUEST_LIMIT = '0'
npm start
```

Use a second terminal to check `Invoke-RestMethod http://localhost:3000/api/health`. The separate regression command `node tests/browser-smoke.mjs` starts its own local server and Edge. Repeat browser checks when affected by a dependency or UI change.

## Controlled Gemini verification

1. Select a Google AI Studio project you control. Check that it displays Free Tier. In Google Cloud Billing → My projects verify the same project has **no billing account linked**. A model ID and a successful health check do not establish this.
2. Create a dedicated API key for that project. If .env does not exist, copy .env.example to .env. Enter the secret directly in that local file as GEMINI_API_KEY. Keep the variable server-side. For a separately authorized local live test, set BRIEFREADY_DEMO_ONLY=false in that process only. Keep Render restricted. Set GEMINI_MODEL to gemini-4-hydrogen and GEMINI_DAILY_REQUEST_LIMIT to 4 for the authorized run.
3. After confirming authorization, start one fresh process. Use synthetic input and explicit gemini mode. Make one request each for analysis, a linked clarification diff, scope against approved IDs, and draft criteria. Stop on error or exhausted quota. Verify meta.mode, model, verbatim evidence, selected target, scope classification and draft approval status. Record the counter delta. Restore BRIEFREADY_DEMO_ONLY=true and the allowance to zero afterward.
4. In-memory counters reset on restart and cannot guarantee a financial spending limit. Avoid restarting during a controlled run.

[API key setup](https://ai.google.dev/gemini-api/docs/api-key) · [Project billing verification](https://cloud.google.com/billing/docs/how-to/verify-billing-enabled) · [Hydrogen model](https://aistudio.google.com/models/hydrogen) · [Render free services](https://render.com/docs/free)



## Phase 8D local verification

Phase 8D local restricted demonstration: GO. Currently deployed restricted demonstration: NO-GO on Phase 8C brief correctness. Full genuine AI: NO-GO. A local corrective commit does not change the hosted service. See [the Phase 8D report](PHASE8D_CORRECTNESS_REPORT.md).
