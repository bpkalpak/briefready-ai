# BriefReady AI 2.0

**TryHackingMe 2026 · Round 3 · B P Kalpak, Alliance University**

BriefReady turns a vague client request into a project brief people can agree on. It separates what the client actually said from assumptions, missing decisions, and conflicting requests. A freelancer, agency, or product team can trace decisions back to the original words, lock an approved scope, and turn it into work the team can review.

**[Open the live app](https://briefready-ai-round3.onrender.com/)** · **[Deployed application checkpoint 05103a4](https://github.com/bpkalpak/briefready-ai/commit/05103a45acfdc205762a3ed425e177a6c2805d60)** · **[Hosted verification](PHASE18_HOSTED_VERIFICATION.md)**

## Judge Demo: no account or API key

1. Open the live app. If Render shows its wake-up screen, wait for the dashboard.
2. Select **Demo Workspace → Start judge walkthrough**. Use the Crumb & Hearth bakery fixture.
3. **Connect:** Pick the reply that displays “Dietary information pending.” Simulate client sign-off, then manager approval.
4. **ImpactGraph:** Approve both sample dependencies. Watch `REQ-02` become directly affected, `REQ-03` become indirectly affected, and `REQ-04` remain unchanged.
5. **Brief2Build:** Generate and review the draft. Open the CSV and JSON downloads, then select **Reset judge demo** to return to the initial state.

This is a browser simulation using synthetic data. It does not sign in as real users, read a private workspace, call Gemini, or execute the drafted tests. The authenticated **Client Portal** is a separate workflow; judges do not need credentials. To explore the original workflow, use a scenario card in **Demo Workspace**; inspect the evidence and clarification diff, then compare the resulting scope and Final Brief.

## Seven original innovations

| Innovation | What it does |
| --- | --- |
| Click-to-source evidence | Jumps from a requirement to the matching quote in the original request. |
| Ranked clarification questions | Prioritizes questions that block a decision ahead of lower-impact gaps. |
| Clarification Diff Engine | Shows what a reply would change before a person approves or rejects it. |
| Scope Readiness Score | Shows why the brief is or is not ready, with the contributing factors visible. It is not a delivery prediction. |
| Conflict Detection Engine | Flags incompatible dates, budgets, scope, or technical constraints for review. |
| Scope Creep Detector | Compares follow-up requests with the approved baseline so a reviewer can accept, defer, or reject them. |
| Smart Acceptance Criteria | Drafts requirement-linked Given/When/Then criteria for human review. |

## Three Round 3 improvements

| Improvement | Authenticated implementation |
| --- | --- |
| **[BriefReady Connect](PHASE14_CONNECT.md)** | Managers share a selected source-backed requirement. An invited client replies and signs off; the manager reviews and approves or rejects the change. Revisions and decision history are saved. |
| **[ImpactGraph AI](PHASE15_IMPACTGRAPH.md)** | Managers review evidence-backed proposed dependencies, then trace direct and indirect effects across approved links between confirmed requirements. |
| **[Brief2Build AI](PHASE16_BRIEF2BUILD.md)** | Builds a plan from a saved baseline and approved graph. Managers can edit, review, and approve plan versions, inspect requirement-to-task/test traceability, and export CSV or JSON. |

The hosted release is **deterministic**. Two authorized local Gemini Flash-Lite requests previously verified the optional suggestion path for ImpactGraph and Brief2Build. This was not a hosted AI rollout or a full production AI acceptance test. See the [controlled verification record](PHASE17_INTEGRATION_SECURITY.md).

## Run locally

Use Node.js **22.19.0** and Bun **1.4.5**. Check out the Round 3 branch to read current documentation, or the pinned application checkpoint for release reproduction. From the repository root in PowerShell:

~~~powershell
bun install --frozen-lockfile
$env:BRIEFREADY_DEMO_ONLY = 'true'
$env:GEMINI_DAILY_REQUEST_LIMIT = '0'
npm.cmd run build
$env:NODE_ENV = 'production'
npm.cmd start
~~~

Open `http://localhost:3000`. The `/api/health` response should show `demoOnly: true`, `geminiConfigured: false`, and a zero live request budget. The public workflow and Judge Demo need neither a Gemini key nor a Supabase account. Use [the safe environment template](.env.example) for variable names. Authenticated development needs a designated Supabase project and the documented schema; do not point local tests at a live private workspace.

At checkpoint `05103a4` the Windows regression suite passed **103/103 automated tests (zero skipped)**; TypeScript and the production build also passed. To run the default offline regression suite in a fresh terminal, use `npm.cmd test`, `npm.cmd run lint`, and `npm.cmd run build`. These are separate from the independently verified hosted browser walkthrough. Do not force the app's demo-only environment onto the regression suite: some tests supply mocked provider profiles.

## Security and known limitations

- Keep inference keys server-side and out of Git. The hosted configuration ignores Gemini credentials in demo mode and enforces zero live requests.
- The public Judge Demo uses synthetic browser state. The authenticated portal uses role and membership checks, narrow client projections, private tables and revision checks; no privileged shared judge credentials are needed.
- Inputs and results are validated. Source quotes are checked against the original, and approvals stay human decisions. Use nonconfidential inputs in the public app.
- Rules-based extraction may miss nuance. Anonymous edits are in memory. Render can take time to wake. Drafted tests do not run automatically. The latest hosted Judge Demo was verified on desktop; phone and tablet coverage remains open.

See the [architecture and trust boundaries](ARCHITECTURE.md), [hosted test results](PHASE18_HOSTED_VERIFICATION.md), and [Round 3 Render blueprint](render.round3.yaml).

## Roadmap

| Priority | Next milestone | How to know it is done |
| --- | --- | --- |
| Next | Mobile and keyboard usability | Complete the entire no-login walkthrough at phone and tablet widths without clipped controls; verify focus and status announcements. |
| Next | Authenticated release acceptance | Rerun the locked-down manager, client and nonmember checks on the hosted checkpoint with isolated test accounts, including refresh and stale-revision handling. |
| Then | Better handoff to engineering teams | Pilot exporting reviewed plans to a task tracker with a preview, traceable IDs, and no duplicates on re-export. |
| Later | Optional production AI | Only after explicit authorization: add durable request controls and finish representative, zero-surprise live acceptance tests. Keep deterministic fallback available. |

**Additional expenditure for Phase 19: ₹0.** The documentation can move forward independently of the deployed application.
