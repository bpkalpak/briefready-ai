# BriefReady AI

## Round 3 Client Portal

Managers can share a selected source-backed requirement from Requirements or Clarification. Clients reply and explicitly sign off before a manager reviews the diff and approves the requirement update. See the [Phase 14 walkthrough and verification record](./PHASE14_CONNECT.md).

Open **Client Portal** from the navigation or visit `/#connect`. With the existing Supabase project configured, a manager can invite a confirmed client, publish a source excerpt and clarification, review the reply, and approve or reject it. The client sees the questions shared with their account. Use **Refresh project** to load the other person's latest changes.

The current Phase 13 suite passes 80/80. The Windows three-account verification passed. The two-session Chrome walkthrough reached revision 9. Phase 13 is accepted. Duplicate publication and the outsider empty state passed the final browser checks. See [Phase 13 setup, evidence and walkthrough](./PHASE13_FOUNDATION.md). The release checkpoints below describe earlier versions.

## Phase 8A.2 release checkpoint

The restricted deterministic demonstration passed the corrected 61-test suite, TypeScript, the Vite 8.4.1 production build and the focused Edge judge workflow. All seven innovations work offline. The full genuine Gemini release remains NO-GO after the historical provider failures. The development and review budget remains ₹0.

[Independent findings register and verification](./CODERABBIT_REVIEW_REPORT.md)


BriefReady AI turns a vague client request into a reviewable project brief. It helps freelancers, agencies, product managers and engineering teams distinguish what the client actually said from assumptions, open questions and suggested scope.

**Restricted deterministic demonstration: GO. Full genuine AI production release: NO-GO.** The public demonstration runs without an API key. Its custom analyses use rules, and its three curated scenarios are labeled synthetic.

## Try the judge workflow

1. Open **Demo Workspace** and load a synthetic scenario, or choose **New Project** and enter a nonconfidential sample request.
2. Inspect a requirement's source quote. Answer a ranked question and review the proposed change before accepting it.
3. Resolve conflicting requirements, inspect the readiness score and lock the agreed baseline. Submit a follow-up to check its scope impact.
4. Review and approve draft acceptance criteria, then copy or download the brief as Markdown or plain text. Export before refreshing because project edits are held in browser memory.

## Seven innovations

| Capability | What the reviewer can verify |
| --- | --- |
| Click-to-source evidence | Inspect the quoted text and its offsets in the source. |
| Ranked clarification questions | See which missing details and unresolved conflicts deserve attention first. |
| Clarification diffs | Compare before and after, approve or reject a targeted change, and undo a decision. |
| Scope readiness | Inspect the score breakdown, including unresolved blockers and human approval. |
| Conflict detection | Review incompatible commitments involving dates, budgets, exclusions and technical constraints. |
| Baseline-aware scope checks | Compare a follow-up request with approved requirements before accepting, deferring or rejecting it. |
| Smart acceptance criteria | Review requirement-linked Given/When/Then drafts before marking them approved. |

## Architecture and stack

The React and TypeScript frontend uses Vite and Tailwind CSS. The browser holds the active project and calls a Node.js/Express API. Zod validates request and response structures. Server-side orchestration selects the deterministic engine or, in a separately configured live environment, the Google GenAI SDK. The restricted profile disables that provider. Express serves the production frontend and handles SPA routes.

| Location | Responsibility |
| --- | --- |
| src/pages, src/components, src/context | Seven application pages, shared interface and project state |
| src/data, src/utils | Synthetic scenarios, scoring, review transitions and exports |
| server, server.ts | API routes, evidence verification, inference controls and server startup |
| tests | Regression tests, local browser checks and separately guarded live verification |

## Install and run the restricted demonstration

Use Node.js **22.19.0** and Bun **1.4.5**. From the repository root in PowerShell:

```powershell
bun install --frozen-lockfile
$env:BRIEFREADY_DEMO_ONLY = 'true'
$env:GEMINI_DAILY_REQUEST_LIMIT = '0'
npm.cmd run build
$env:NODE_ENV = 'production'
npm.cmd start
```

Open http://localhost:3000. In another terminal, run `Invoke-RestMethod http://localhost:3000/api/health`. Expect `demoOnly=true`, `geminiConfigured=false` and zero request allowance. The optional .env.example contains safe demo defaults. The restricted Render blueprint pins the runtimes and uses the same frozen install and production entry point.

## Security, privacy and limitations

The server ignores Gemini credentials in the restricted profile. Explicit live requests are rejected on all four analysis endpoints. Use synthetic or nonconfidential inputs for a public demonstration. Deterministic extraction covers supported patterns and can miss nuanced language. Human reviewers decide which requirements, scope changes and criteria to approve.

The genuine Gemini integration is retained. Project analysis and scope detection previously succeeded with Gemini 4 Hydrogen. Clarification and acceptance criteria received provider HTTP 503. A separate Gemini 3.8 Flash laptop check received HTTP 503 on project analysis and stopped. Full live verification remains incomplete. In-memory request counters reset on restart and cannot guarantee a financial spending limit.

## Verification and audit records

Run `npm.cmd test`, `npm.cmd run lint` and `npm.cmd run build`. The previous restricted release passed **51/51 automated tests**, including the 17-step judge workflow, TypeScript validation and the Vite 8.4.1 production build. The latest dependency audit reported zero known vulnerabilities. The prior browser audit covered 42 Edge page checks. The earlier restricted-release browser rerun was blocked before Phase 8A.2, and no hosted Render instance has been verified.

See [architecture](ARCHITECTURE.md), [security audit](SECURITY_AUDIT.md), [innovation verification](INNOVATION_VERIFICATION.md), [test scenarios](TEST_SCENARIOS.md), [Phase 6–7 audit](PHASE6_7_AUDIT_REPORT.md) and [deployment readiness](DEPLOYMENT_READINESS.md).

**Developer:** B P Kalpak  
**Institution:** Alliance University  
**Additional project expenditure:** ₹0

### ImpactGraph AI

Managers can open ImpactGraph in the collaborative workspace to propose evidence-backed dependencies, review suggestions and trace how a requirement change affects downstream requirements and acceptance criteria. Select a node or use the accessible requirement list. An arrow from A to B means B depends on A. Only approved edges between confirmed requirements contribute to impact analysis. Select deterministic suggestions to run the workflow without Gemini.

See [PHASE15_IMPACTGRAPH.md](PHASE15_IMPACTGRAPH.md) for verification results and pending gates.

### Brief2Build AI

In the manager's collaborative workspace, select **Brief2Build AI** and generate a deterministic plan from the saved baseline. Review the waves and blockers, edit tasks, and approve the reviewed version. The traceability matrix links requirements, evidence, criteria and drafted tests. Export the selected version as CSV or JSON. See [PHASE16_BRIEF2BUILD.md](PHASE16_BRIEF2BUILD.md) for acceptance evidence.
