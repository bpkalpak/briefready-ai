# BriefReady AI 2.0 — Phase 18C hosted verification
**December 19, 2026 (IST) · TryHackingMe Round 3**

- Hosted app: https://briefready-ai-round3.onrender.com/
- Published branch: https://github.com/bpkalpak/briefready-ai/tree/round3-briefready-v2
- Published checkpoint: `51d274f17353e0450b2ca5be56111fca51708834`. Hosting operator confirmed the deploy revision; the public health endpoint does not expose a commit hash.

| Check | Observed result |
|---|---|
| Public demo | The synthetic bakery opens signed out. Demo Workspace lists the seven original innovations. In the in-memory fixture, the scope review changed the 3D cake builder from Pending Review to Deferred to Phase 2 while the GPS request stayed Pending Review. Client Portal presents an email/password form and no demo-login option. |
| BriefReady Connect | With the synthetic manager signed in, the hosted bakery workspace displayed revision 17, the approved dietary-label clarification and the approval event. The manager session and the workspace revision persisted across reload. |
| ImpactGraph AI | The hosted workspace displayed two direct dependents and one indirect dependent for the selected catalog requirement. Approved and proposed edges were visibly distinguished. No existing dependencies were changed in this check. |
| Brief2Build AI | Approved version 6 loaded; selecting history version 4 showed that it remained approved. The hosted traceability matrix was visible. |
| Markdown and TXT | Both public fixture downloads were readable. Both additional downloads from the authenticated, updated bakery brief contained the actual approved phrase “Dietary information pending.” |
| CSV and JSON | Hosted version 6 exports both contained 19 corresponding items with matching IDs, requirement IDs, text, kind, review and task status. CSV and JSON pointed to source revision 17. JSON had four traceability entries and three test drafts, marked drafted only, not executed. |
| Hosted client | The synthetic client displayed bakery revision 17, the approved dietary-label decision and published clarifications before and after refresh. No private collaborative workspace, ImpactGraph, Brief2Build, CSV, or JSON controls appeared. Signed out after verification. |
| Layout | Public desktop brief fit its 1348 CSS-pixel viewport after switching from dark to light. Full hosted responsive and all-theme coverage remains open. |
| Local release baseline | Prior verified result for checkpoint 51d274f: 100/100 tests, TypeScript and production build passed. This is not a result for a later untested change. |
| Gemini | Two controlled local Flash-Lite requests passed previously. The deployed public demo uses deterministic logic with live inference disabled. No additional inference, production changes, publication or billing occurred during these hosted checks. |

## Release verdict
The public bakery demo and signed-in manager path are verified as above. Full hosted acceptance remains open: the hosted outsider sign-in and refresh check, full responsive coverage, and unexercised original review controls. The current production URL has not been shown to provide a signed-out interactive route through the three Round 3 upgrades. Do not present the seven-innovation public demo as that route.

A proposed isolated judge demo must be separately reviewed, deployed only after explicit approval, and verified in a fresh signed-out browser on the exact Round 3 URL. Check that the demo is labeled simulated, does not load private Supabase workspaces or require a shared privileged account, and can be reset. Verify each step: Connect approval → direct and indirect effect in ImpactGraph → affected work and drafted tests in Brief2Build → download. The real authenticated workflow remains separate.

## Staged fix: isolated no-login judge walkthrough
A portable patch was prepared against the exact published checkpoint above, in a separate copy. It adds a Round 3 card inside Demo Workspace. Reviewers can select a synthetic reply, simulate client sign-off and manager approval, approve two sample relationships, see direct and indirect impact, generate and review a mock plan, export CSV/JSON, and reset. It is an in-browser simulation; it does not use authentication, Supabase, or Gemini. It does not replace the real collaboration workflow.
The isolated cloud copy has local-only checkpoint `4b189f6ed79463375caedc4e7d1c9136dc17a4c3`. This is not a published GitHub commit.

Validation on the patched cloud copy: 103/103 tests passed (zero skips), TypeScript and production build passed. The patch applies cleanly to the published checkpoint. Local production startup returned HTTP 200 for health and the entry page, with deterministic fallback, zero live-AI quota, and no provider key. A complete interactive browser run of the new patch was not established in the cloud browser. This is a local candidate, not the live site.

### Apply on Windows without pushing
1. Save `briefready-round3-judge-demo.patch` to Downloads. These commands assume the canonical checkout is still on the release commit and has no uncommitted work. If a guard fails, stop rather than resetting the branch.
2. Open PowerShell and run:

```powershell
Set-Location 'C:\workspace\round3-briefready-v2'
if ((git branch --show-current) -ne 'round3-briefready-v2') { throw 'Wrong branch' }
if ((git rev-parse --short=7 HEAD) -ne '51d274f') { throw 'Checkpoint changed; stop and inspect' }
if (git status --porcelain) { throw 'Working tree is not clean; stop' }
$patch = Join-Path $env:USERPROFILE 'Downloads\briefready-round3-judge-demo.patch'
git apply --check $patch
if ($LASTEXITCODE -ne 0) { throw 'Patch check failed; no changes applied' }
git apply $patch
if ($LASTEXITCODE -ne 0) { throw 'Patch did not apply' }
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

3. Save this report alongside the project if useful. Verify Demo Workspace in the local production preview. Keep the Round 2 service unchanged. Do not publish or deploy the patch until the new checkpoint has been reviewed and explicitly approved. After authorized release, open the exact Round 3 URL signed out and repeat the full demo and exports.

## Windows candidate verification · 19 December 2026 IST

The canonical branch was at 51d274f. Earlier local demo edits and the earlier report were saved in a named Git stash before applying the supplied patch to a clean base. The patch passed git apply --check. Windows npm test passed 103/103 with zero skips. TypeScript and the production build passed. The entry chunk measured 492.82 kB (138.12 kB gzip). The configured credential-value scan passed for tracked and candidate files.

On the local production build, Demo Workspace opened the signed-out judge walkthrough. Client Portal displayed its sign-in form. Selecting the dietary-information-pending reply enabled simulated client sign-off followed by manager approval. Approving both edges showed REQ-02 directly affected, REQ-03 indirectly affected and REQ-04 unchanged. The generated plan showed three drafted tests. Review enabled exports. Actual Windows Chrome downloads contained 986 bytes (CSV) and 1,284 bytes (JSON). All three requirement IDs, tasks, drafted test descriptions, review states and execution labels matched across formats. The JSON identified synthetic simulation provenance. Reset restored the reply prompt and disabled both exports. The in-app walkthrough logged zero console errors.

Local judge-demo acceptance passed. Publication and Round 3 redeployment require owner approval. Repeat the signed-out walkthrough on the public URL after deployment. Prior hosted results and remaining limitations above still apply. Additional expenditure was ₹0.
