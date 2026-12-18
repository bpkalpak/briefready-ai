# BriefReady AI — System Architecture (Phases 1–5)

## Phase 8A.2 release checkpoint

Each API request now owns a cancellation signal shared with the provider. The intake and clarification endpoints accept JSON up to 64 KiB. Scope and criteria accept bounded bulk JSON up to 3 MiB. Locks store approved descriptions as value snapshots. Instance generations distinguish fixture resets from ordinary edits. Shared budget and timeline fields remember their latest decision owner.

[Independent findings register and verification](./CODERABBIT_REVIEW_REPORT.md)

## Restricted public demonstration review - 10 December 2026

**Restricted deterministic demonstration: GO. Full genuine AI production release: NO-GO.**

In the restricted profile, BRIEFREADY_DEMO_ONLY=true is evaluated on the server. getServerConfig ignores the Gemini credential and forces the request allowance to zero. No Gemini client is constructed. The existing four endpoints serve deterministic results for auto or deterministic requests; explicit Gemini requests fail. Browser state, scoring, human review and exports reuse the existing implementation.

Earlier release entries below record prior milestones.

## Windows laptop Node HTTPS result - 10 December 2026

Operator-supplied PowerShell output shows Node v22.19.0 and Undici 6.21.2. DNS returned IPv6 and IPv4 in 32 ms. Native fetch HEAD received HTTP 404 at the API root in 295 ms. Forced IPv4 and IPv6 HEAD received HTTP 404 in 126 ms and 116 ms respectively, both with authorized TLS 1.3. All listed proxy and CA environment flags were absent and TLS validation was enabled. This completes laptop connectivity diagnostics with zero inference calls. The managed workspace previously returned EACCES; the original Flash dispatch has no retained cause. Live verification of all four Flash routes still requires fresh authorization and a separate laptop run. Public deployment remains NO-GO. Earlier diagnostic instructions below are historical.

## Node HTTPS investigation - 10 December 2026

The installed Google GenAI SDK uses the application fetch transport for structured requests, with one total attempt and a 25-second application abort deadline. The managed runtime reported Node 22.19.0, Undici 6.21.2, verbatim DNS order, automatic family selection and a 250 ms family attempt interval. The interval applies to address selection; the separate diagnostic gives each HEAD 15 seconds.

## Alternative model verification - 10 December 2026

The existing server allowlist now accepts gemini-3.8-flash. The alternative runner selects it only in its own process. All four routes use the existing JSON schemas and Zod validation. Results carry the configured model in metadata and the release runner independently checks the provider's modelVersion and STOP finish reason. Existing projects retain their original provenance.

## Acceptance criteria live result - 10 December 2026

**Public deployment remains NO-GO.** The Windows criteria-only ledger records one upstream request to gemini-4-hydrogen for POST /api/brief/acceptance-criteria. Gemini returned HTTP 503 UNAVAILABLE in 2,395 ms. BriefReady returned HTTP 502 UPSTREAM_ERROR. The runner stopped at its HTTP 200 assertion. No structured criteria were available to verify provenance, requirement linkage, Given/When/Then fields or draft approval status. The provider's underlying reason remains unknown.

The criteria-only authorization is exhausted (1/1 used, zero retries). Clarification was not called during this run; its previous provider response was HTTP 503 UNAVAILABLE in 4,067 ms. Both live gates remain open. All four authorization logs are retained. Further live requests require fresh authorization.

## Windows live result - 10 December 2026

**NO-GO.** The final authorization log records one genuine clarification request targeting gemini-4-hydrogen. Gemini returned HTTP 503 (UNAVAILABLE) after 4,067 ms. BriefReady returned HTTP 502 (UPSTREAM_ERROR). No structured result was available for evidence or provenance checks. The provider supplied no retained detail establishing why it was unavailable. The runner stopped on the first failure. Acceptance criteria received zero requests in this run; its earlier 502 remains unresolved.

One of two additional calls was consumed, with zero retries. The unused slot requires fresh authorization under the stop-on-failure instruction. Keep all three authorization logs. Prior 47/47 regression, TypeScript, build and focused Edge passes stand. Earlier run instructions and allowance counts below are historical.


## Final two-route investigation - 10 December 2026

All four routes use the same allowlisted model, JSON response MIME type, SDK generateContent transport, one SDK attempt and 25-second timeout. Each route supplies its own response schema and applies Zod validation. Clarification additionally verifies the reply quote and binds the pending change to the selected target. Criteria now validate returned codes against the confirmed requirements actually submitted to the model. Empty eligible input fails before budget reservation and a wholly discarded provider result fails output validation. The gateway rejects incomplete candidates before parsing JSON.

The final verification harness observes SDK fetch only inside a private loopback test process. Its process-level request cap is two. A separate exclusive ledger prevents reusing the same authorization across invocations. The service's normal in-memory counter resets on restart and cannot guarantee a financial spending limit.

## Current release status after frozen installation

Bun 1.4.5 installed 181 packages from the frozen lockfile on Windows. Installed Vite is 8.4.1. The laptop's full audit reported zero known vulnerabilities across 262 packages; the production audit reported zero across 218. Both lifecycle scripts remained blocked. On the locked installation, 45/45 regression tests passed, TypeScript and production build passed, and the production health endpoint and SPA fallback passed with live Gemini disabled.

Public release remains NO-GO pending successful live clarification and acceptance-criteria verification. No further live calls were made. Earlier sections below retain the audit chronology.

## Latest Windows live run — four authorized slots accounted for

The laptop reached npm (PONG 452 ms) and resolved the Gemini API hostname. The original and continuation ledgers each contain two reservations. Project analysis and scope detection passed their live assertions. Clarification returned HTTP 502 without a retained category. Acceptance criteria returned HTTP 502 with UPSTREAM_ERROR. This gateway category does not establish the underlying provider HTTP status or cause. No live draft criteria were verified. Both runs stopped on failure. The exact number of requests received by Google cannot be independently established from reservations alone.

Keep both logs. The four-slot authorization is exhausted. Further live attempts require new authorization. The runner now prints safe transport status information for any future authorized run. Release verdict: NO-GO. Frozen-install and dependency audit results are recorded above.

## Authorized live verification follow-up

The live verification runner starts the real Express routes on an ephemeral loopback port. It selects explicit Gemini mode and the configured Hydrogen model, permits one outbound generation attempt per route, and keeps a single-use audit record across process exits. The production application retains its existing in-memory counters and frontend.

## 1. High-Level Topology

```
┌────────────────────────────────────────────────────────────────────────────┐
│ Browser SPA (React 19 + TypeScript + Vite)                                 │
│  ├─ 7 Pages (Dashboard, New Project, Workspace, Clarification Center,      │
│  │           Risk & Scope Monitor, Final Brief, Demo Workspace)            │
│  ├─ ProjectStoreContext.tsx -> pure projectTransitions.ts (in-memory only) │
│  ├─ Scoring & Ranking Utils (scoring.ts, clarificationRanking.ts)          │
│  └─ briefApiService.ts (Same-origin /api/* fetch + Zod payload validation) │
└───────────────────────────────┬────────────────────────────────────────────┘
                                │ HTTPS / Same-Origin JSON (route limits below)
                                ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ Node.js + Express Backend (server.ts -> server/app.ts)                     │
│  ├─ Security Middleware: Security headers, 25s deadline, bounded JSON        │
│  ├─ SlidingWindowRateLimiter (30 req / 60s per IP)                         │
│  ├─ GlobalRequestCapTracker (atomic tryReserve() pre-call counter)         │
│  ├─ Request Zod Schemas (server/schemas.ts)                                │
│  └─ BriefOrchestrator (server/orchestrator.ts)                             │
│       ├─ 'gemini' / 'auto' ──► sanitizeUntrustedText + wrapUntrustedBlock  │
│       │                        └─► GeminiProvider (allowlist + AbortSignal)│
│       │                            └─► Case-normalized Zod output check    │
│       │                            └─► EvidenceValidator (usedSpans match) │
│       │                            └─► rankAndDeduplicateQuestions         │
│       └─ 'deterministic' ────► deterministicAnalyzer.ts                    │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Trust Boundaries & Security Architecture

1. **Credential Isolation**:
   - `GEMINI_API_KEY` is read strictly in `server/config.ts` (`process.env.GEMINI_API_KEY`).
   - Zero `VITE_` environment variables hold secrets; `GET /api/health` exposes only `geminiConfigured`, `model`, `modelAllowlisted`, `modelValidationError`, and `budget`.
2. **Free-Tier Model Allowlist (`resolveAllowlistedFreeTierModel`)**:
   - Explicitly permits only `gemini-4-hydrogen` and `gemini-3.1-flash-lite`.
   - Unrecognized, deprecated, or paid-tier models set `modelAllowlisted: false` and fail safely with `503 API_UNAVAILABLE`.
3. **Atomic Pre-Call Request Cap (`GlobalRequestCapTracker`)**:
   - `tryReserve()` checks and increments synchronously before external API calls.
   - Failed or retried requests are never refunded so concurrent bursts or retries cannot bypass the daily request limit.
4. **Multi-Layer Untrusted Input Containment**:
   - `sanitizeUntrustedText` strips `\u0000`, zero-width spaces, Unicode bidi-override characters (`\u200B-\u200F`, `\u202A-\u202E`, `\u2066-\u2069`, `\uFEFF`), and escapes XML-like role/boundary tags and `<<<UNTRUSTED_*>>>` / `<<<END_UNTRUSTED_*>>>` strings.
   - `wrapUntrustedBlock` wraps client text in per-request randomized `crypto.randomBytes(6)` boundary tokens.
5. **Privacy-Preserving Logging**:
   - `server/app.ts` logs only HTTP method, path, status code, and latency (`[api] POST /api/projects/analyze -> 200 (412ms)`). Client text and keys are never logged.

---

## 3. Deterministic Verification & State Transitions

- **Verbatim Substring Guarantee (`server/evidenceValidator.ts`)**:
  `validateAndLocateQuote(sourceText, candidateQuote, usedSpans)` tracks consumed spans so repeated identical phrases map to distinct occurrences and guarantees `sourceText.slice(startOffset, endOffset) === matchedQuote`.
- **Guarded Client Transitions (`src/utils/projectTransitions.ts`)**:
  - Rejects confirming requirements without source/clarification evidence.
  - Rejects stale or already-decided clarification diffs (`baseRequirementUpdatedAt` + `before` snapshot verification).
  - Auto-logs `Conflict` entries when contradicting clarification diffs are accepted, and restores exact `uncertaintyReason` on conflict reopen.
  - Rolls back created requirements and `inScope`/`outOfScope` brief entries on `undoScopeChangeDecision`.
  - Dynamically re-ranks clarification questions whenever requirements or conflicts change.

## Phase 6–7 runtime and state transitions

One Express process serves the API and production assets. Development uses Vite middleware. The client keeps projects in memory and calls the same origin. Intake returns an unlocked project. Human approval locks the baseline. Existing synthetic project histories can include earlier approvals.

Async clarification, scope and criteria callbacks update the project where the request began. Clarification proposals capture the originating requirement version. Source-backed changes use the quote's actual reply offsets. Scoring and exports use the shared calculator. The dashboard now shows every factor.

The SDK is configured for one attempt per request reservation. The per-process daily counter resets when the server restarts, is independent across replicas, and cannot guarantee a financial spending limit. The prepared Render configuration disables live calls with an allowance of zero. See SECURITY_AUDIT.md for the proxy, privacy and budget boundaries.


## Phase 8D local verification

The Final Brief and exporters use a shared reviewed-brief projection over stored brief items and current requirements. Requirement transitions invalidate affected criterion approvals. Manual gaps create target-linked clarification questions. Stored human-authored edits and approved baseline snapshots stay separate from this projection. See [the Phase 8D report](PHASE8D_CORRECTNESS_REPORT.md).

## Execution planning

The manager-only planner reads one persisted Connect revision through Express. Its version 1 input selects confirmed baseline requirements and approved ImpactGraph edges. The database snapshots source workspaces separately from append-only plan versions. A manager edit creates a new version and preserves the previous approval. The private tables have RLS and no authenticated table grants. The security-definer RPC checks project membership, request identity, source revision and expected plan sequence under the project lock.

The deterministic generator follows prerequisites and propagates blockers before assigning parallel work waves. The optional server-side provider supplies suggested task text keyed by existing requirement ID. Its output cannot change graph topology or approve work. Review history and drafted test coverage are independent of client sign-off.
