# BriefReady AI 2.0 — Phase 18C hosted verification

**19 December 2026 (IST) · TryHackingMe Round 3**

- [Live Round 3 app](https://briefready-ai-round3.onrender.com/) · [Public Round 3 branch](https://github.com/bpkalpak/briefready-ai/tree/round3-briefready-v2)
- [Application checkpoint 05103a4](https://github.com/bpkalpak/briefready-ai/commit/05103a45acfdc205762a3ed425e177a6c2805d60) was reported deployed by the operator at **14:44:35 IST**. The public branch was independently confirmed at that SHA following publication. The public site does not expose a commit SHA; the independent browser walkthrough confirmed the new Judge Demo, not Render's internal release metadata.
- The earlier `51d274f` build did not offer a signed-out Round 3 walkthrough. That deployment concern is resolved on the public URL.

## Independent hosted check after deployment

**Result: PASS for the login-free synthetic walkthrough.** Tested signed out via **Demo Workspace → Start judge walkthrough**, without private data or Gemini requests.

| Check | Actual observation |
| --- | --- |
| Entry and disclosure | Public dashboard and Demo Workspace opened without signing in. The Round 3 panel described the workflow as a browser simulation, with no private projects, real accounts, or live AI. |
| BriefReady Connect | Selected the synthetic reply to show “Dietary information pending.” Manager approval stayed disabled until simulated client sign-off; the manager then approved. |
| ImpactGraph AI | After approving `REQ-01 → REQ-02`, `REQ-02` was direct and there was no indirect impact yet. Approving `REQ-02 → REQ-03` added `REQ-03` as indirect. `REQ-04`, bakery opening hours, remained unchanged. |
| Brief2Build AI | Generated and reviewed tasks linked to `REQ-01`, `REQ-02`, and `REQ-03`. All three reflected the approved wording. Export controls were disabled until review. |
| Actual exports | Downloaded and parsed the CSV (986 bytes) and JSON (1,284 bytes). Both had the same three requirement IDs, task text, drafted test text and reviewed state. Both identified synthetic provenance and labeled tests “Drafted, not run.” JSON named the Crumb & Hearth Bakery scenario. |
| Reset | Restored the reply prompt and both proposed edges, removed the draft, and disabled sign-off and both exports. |
| Desktop and loading | No horizontal overflow at 1,348 CSS pixels in either theme. No app-origin console error was observed during the walkthrough; logged browser-extension errors were separate. An earlier fresh visit showed Render's wake-up screen before the app opened. |

## Earlier hosted evidence on 51d274f

These are earlier observations, not reruns on the final checkpoint. Authenticated checks used synthetic accounts and a synthetic bakery workspace, not real client data.

| Area | Earlier observation |
| --- | --- |
| Original workflow | The public bakery opened signed out. Its scope review deferred the 3D cake builder while the GPS request remained pending. Public Markdown and TXT downloaded and opened. |
| Authenticated manager and client | The manager saw and retained revision 17 and the approved dietary-label decision across refresh. The synthetic client saw the published clarification and decision across refresh but did not see the manager workspace, graph, plans, or plan exports. |
| Authenticated graph and plan | The selected requirement showed two direct dependents and one indirect dependent. Approved plan version 6 and preserved approved version 4 were visible, with a traceability matrix. |
| Authenticated exports | Saved brief Markdown/TXT included the approved phrase. The hosted plan CSV and JSON matched across 19 items at source revision 17; JSON included four traceability entries and three drafted tests. These were distinct from the three-item public simulation exports. |

## Local release and model evidence

- The Windows application candidate `05103a4` passed **103/103 automated tests**, with zero skips, plus TypeScript and the production build. The local signed-out walkthrough, actual exports, and reset also passed. This test count is not a hosted test run.
- The [Phase 17B record](PHASE17_INTEGRATION_SECURITY.md) documents two controlled local `gemini-3.5-flash-lite` requests: two validated proposed dependencies and four suggested task texts, zero retries. Neither operation approved work. The public release uses deterministic mode and zero live request allowance. No genuine calls were made during the hosted judge check.

## Remaining coverage and release decision

**Ready with minor limitations for the public Round 3 submission.** The three improvements can be explored without an account. The public simulation does not replace authenticated collaboration or demonstrate live Gemini. Phone and tablet layouts, the authenticated outsider refresh on the exact deployed checkpoint, and exhaustive coverage of the original review controls were not re-verified as part of this hosted run. Earlier authenticated and regression evidence remains separate. See the [README](README.md) for judge steps and [architecture](ARCHITECTURE.md) for trust boundaries.

The independent hosted review changed no code, deployment, database, or billing and incurred **₹0**.
