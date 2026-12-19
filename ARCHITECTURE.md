# BriefReady AI 2.0 — Round 3 architecture

Application reference: [checkpoint 05103a4](https://github.com/bpkalpak/briefready-ai/commit/05103a45acfdc205762a3ed425e177a6c2805d60). See the [README](README.md) for local setup and the product roadmap, and the [hosted verification report](PHASE18_HOSTED_VERIFICATION.md) for what was actually tested.

## Three execution paths

| Path | How it runs | Where state lives |
| --- | --- | --- |
| Public brief workflow | React/TypeScript SPA loads a synthetic fixture or sends a nonconfidential sample to the same-origin Express API. The deterministic analyzer returns requirements, questions, evidence and suggestions for human review. | Browser-memory project state. Export the brief before reloading or resetting. |
| Public Round 3 Judge Demo | An isolated interactive script in Demo Workspace demonstrates Connect, ImpactGraph and Brief2Build over one synthetic bakery example. It generates CSV/JSON in the browser and resets locally. | Component state only. This path does not use the real collaboration API, Supabase, or Gemini. |
| Authenticated collaboration | Browser opens Client Portal. Same-origin Express handlers use Supabase Auth and Postgres RPCs to verify the caller and read or update allowed project records. | Private collaborative revisions, published clarification packets, audit events, and versioned execution plans. |

Vite builds the React and Tailwind frontend. Node.js and Express serve production assets, SPA routes and JSON endpoints; local development uses Vite middleware. Zod validates requests and generated output. The release uses the [Round 3 Render blueprint](render.round3.yaml), which sets demo-only operation and a zero live request allowance. Supabase configuration is optional for the anonymous paths.

## From original text to planned work

1. **Intake and review.** Source-backed requirements keep verbatim spans and offsets. The app ranks clarification questions, displays diffs, flags conflicting or out-of-baseline scope, and recomputes readiness. Human reviewers confirm changes, lock a scope baseline, and review linked acceptance criteria.
2. **[Connect](PHASE14_CONNECT.md).** A manager publishes a selected requirement, source excerpt and question to the invited client. The client sees the selected packet, replies, and explicitly signs off. The manager approves or rejects separately; successful linked approvals update the saved requirement and append an audit record. Users refresh to load another person's latest changes.
3. **[ImpactGraph](PHASE15_IMPACTGRAPH.md).** An arrow A → B means B depends on A. Proposals carry evidence and do not contribute to computed impact before approval. The approved graph uses confirmed endpoints, guards graph integrity, and reports direct and reachable indirect effects.
4. **[Brief2Build](PHASE16_BRIEF2BUILD.md).** The manager-only planner reads a persisted revision, confirmed requirements and approved edges. It derives work and waves, propagates blockers, and links items to requirements, evidence, criteria and draft tests. Review and edits create plan versions while preserving prior approvals. CSV and JSON identify the selected version and review state. Draft tests are not executed.

## Trust boundaries and safeguards

- **Anonymous versus authenticated.** Demo fixtures and the public walkthrough do not grant membership, fetch private collaboration records, or require a shared manager account. Client access is a narrow projection of published packets and decisions, not the manager workspace. Browser checks supplement, but do not replace, server/database authorization.
- **Workspace authorization.** Express and RPCs enforce caller identity, role and membership. Private tables use RLS and restrict direct authenticated access. Invite redemption is recipient-bound and expires. Mutation guards validate expected revisions or plan sequences; the database applies guarded changes under the project lock. A model cannot sign off or approve changes.
- **Input, evidence, and output.** JSON request limits, rate limiting, Zod validation, and timeouts bound the API. Evidence validation checks verbatim excerpts against the submitted source. Review gates protect baseline and plan transitions. Authenticated plan CSV exports neutralize formula-prefixed text fields.
- **Provider isolation.** The optional Google GenAI provider runs server-side only. Live suggestions have model allowlisting, request limits, and output validation. The deterministic public profile ignores live credentials and enforces zero requests. Explicit live inference is not available in this profile. Do not commit secrets or include a privileged database key in client code.

## Controlled AI verification and limits

The [Phase 17B record](PHASE17_INTEGRATION_SECURITY.md) documents two separately authorized local Flash-Lite requests with synthetic inputs: ImpactGraph returned two validated proposed edges and Brief2Build returned four validated suggested task texts. The tests did not establish hosted live AI or full production readiness. Live counters are process-local, reset on restart, and are not a financial control or distributed quota.

The demo is not an authentication test, persistence test, or automated test executor. The real portal requires sign-in and configured infrastructure. Deterministic output is reviewable but can miss nuanced requirements. The current hosted desktop evidence does not establish phone or tablet coverage; Render's free service can show a startup screen. The release keeps these limitations explicit instead of substituting a simulation for production behavior.
