# Controlled genuine AI judge trial

## Phase 11C closed for the connected Windows workflow | 12 December 2026

Four genuine SDK dispatches to `gemini-3.5-flash-lite` produced four provider and application HTTP 200 responses. The ledger recorded the expected model and STOP for each. Analysis took 2648 ms, clarification 705 ms, scope 1058 ms and criteria 773 ms. The sum is 5184 ms, averaging 1296 ms per provider response. These durations exclude local processing and reviewer time.

The previously failing three-sentence canteen intake succeeded on this run. Both core requirements had verified source evidence. The unresolved pickup cutoff had a linked question. The test applied the same review transition used by the UI to accept the 11 AM clarification, locked the reviewed baseline, explicitly approved the iOS delivery-tracking addition and verified the baseline snapshot was preserved. The new criterion linked to the approved requirement and remained a Gemini-generated draft. The production exporters produced ten sections with matching normalized text and the expected evidence, scope and draft markers. Review actions were simulated locally. This run did not click browser controls or download files from Render.

Earlier provider HTTP 503 failures remain evidence of intermittent availability. The hosted deterministic release remains GO at `56c17cada8e880dd7526ddee8319fe999527260e`. Local candidate preparation is GO. Hosted live and general production sign-off remain pending. No fresh inference, remote publication or deployment was performed for this closeout.

## Configuration for a separately authorized deployment

Use the existing single Free Render service. Keep automatic deploys off. The committed render.yaml defaults to restricted operation. Stage the new commit in restricted mode first and verify the source SHA in Render. For a supervised live trial, confirm the exact Google project still shows Free Tier and no linked billing account; the owner's previous confirmation is historical. Enter the key only through the service's private Environment settings.

| Variable | Value for the live trial |
|---|---|
| NODE_ENV | production |
| BRIEFREADY_DEMO_ONLY | false |
| GEMINI_MODEL | gemini-3.5-flash-lite |
| GEMINI_DAILY_REQUEST_LIMIT | 24 |
| GEMINI_API_KEY | Verified existing server-side secret |

Keep existing Bun/Node/build settings. Four live attempts per observed network peer and eight per service process per rolling minute are defined in server/app.ts. The SDK has one attempt, zero retries and automatic continuation disabled. The daily cap is reserved synchronously before dispatch. Twenty-four permits up to six complete four-call workflows per uninterrupted instance/day. The daily counter rolls at UTC midnight and resets on restart. Multiple instances multiply these bounds. These limits cannot enforce durable spending or provider-wide token quotas. Render ingress may group judges under one peer; independent-client fairness remains unresolved.

## Evidence for recovery

Four focused limit tests passed offline, including two additional anonymous API recovery cases. With zero daily quota the live routes returned 429 QUOTA_EXHAUSTED; with a simulated provider 503 they returned 502 UPSTREAM_ERROR. In both cases all four explicitly deterministic requests returned 200 with deterministic_fallback provenance and consumed no extra provider calls. The existing UI exposes Use Deterministic Fallback. The separate general API rate limit can require waiting for Retry-After. No new hosted anonymous browser run is claimed.

## Publication and deployment sequence (approval required)

From the clean candidate checkout, confirm origin points to github.com/bpkalpak/briefready-ai, then run commands individually, stopping on failure:

    git fetch origin main
    git merge-base --is-ancestor origin/main HEAD
    git rev-parse HEAD
    git push origin HEAD:refs/heads/main
    git ls-remote --exit-code origin refs/heads/main

Require the authorized SHA before push and the same SHA after push. In Render use the existing service, Manual Deploy > Deploy a specific commit. First deploy with restricted environment and check health. For later live activation use the five settings above, Save only, then manually deploy the same SHA. Blueprint sync may reapply restricted settings.

## Essential hosted smoke (pending fresh authorization)

1. Verify GitHub main and Render's Live source SHA against the approved candidate. Check health: demoOnly=false, geminiConfigured=true, modelAllowlisted=true, expected model and budget 0/24/24 on a fresh instance. Stop for a mismatch.
2. Obtain explicit permission for at most four hosted provider requests. Use a fresh anonymous browser session and the three-sentence source: Students must pre-order lunch online. Staff must print a pickup list. The pickup cutoff is undecided. Select Gemini explicitly. Make one analysis request. Verify two confirmed source-backed requirements and a cutoff question.
3. Submit “The pickup cutoff is 11 AM.” once. Check the reply evidence and pending diff before accepting. Lock the reviewed baseline. Submit “Please also build a separate native iOS delivery tracking app.” once, verify its source and approve it.
4. Generate criteria once. Verify real route metadata (gemini_live and expected model), linked Given/When/Then drafts, approval state and both final brief formats. Capture only sanitized application status, model and budget movement. The public API identifies configured model/provenance; direct upstream version and STOP were witnessed in the local test. The hosted health counter is process-wide; run during a quiet window, stop if attribution is ambiguous. Stop immediately on failure or unexpected accounting. No retries.
5. Check deterministic analysis in a fresh project with explicit Deterministic mode; confirm deterministic labels and unchanged provider budget. If an earlier live operation fails, use its explicit fallback and stop further live requests. Do not manufacture a provider outage, drain the daily budget, or submit a fifth valid live request. To check the peer guard only if all four calls fell within one rolling minute on the same peer, send one invalid criteria POST (JSON body containing only mode=gemini). Expect 429 RATE_LIMITED plus Retry-After; if the window elapsed, 400 is inconclusive and schema validation prevents dispatch. Check the unchanged provider budget. Keep aggregate/fairness checks offline unless separately authorized.

## Rollback

In the existing Render service immediately restore BRIEFREADY_DEMO_ONLY=true, GEMINI_DAILY_REQUEST_LIMIT=0 and remove GEMINI_API_KEY and the GEMINI_MODEL override. Save and deploy to disable inference. Manually deploy the exact restricted commit 56c17cada8e880dd7526ddee8319fe999527260e. Verify Free plan, auto-deploy off, deployed SHA, demoOnly=true, geminiConfigured=false, 0/0/0, and a labelled deterministic operation. Record the restoration. Rolling back code alone does not restore environment settings.
