# Phase 14 — BriefReady Connect

## Status on December 17, 2026

Phase 14 passed the local browser acceptance gate. The database migration is active on the existing Round 3 Supabase project. Commit 79aef2d is the Phase 13 checkpoint.

## Judge walkthrough

1. Open Client Portal in the manager browser. Create a collaborative project or select an existing one. Enter the confirmed client's email, create a 24-hour invitation and privately share the generated link. A manager can revoke an outstanding invitation. An existing member can continue directly.
2. In a separate client browser, open the link, sign in with the invited email, and choose Join project. The link carries the invitation in its fragment. The application consumes it locally and sends the code on explicit redemption.
3. In the manager browser select a source-backed requirement under Requirements or select its question under Clarification. Choose Share selected requirement with a client. In Client Portal verify the target project, client, excerpt and question before selecting Publish to client. First publication of a linked requirement stores the source workspace for the manager. Only the selected requirement and clarification are published to the client.
4. The client refreshes the project, submits a reply, checks its wording and chooses Sign off on my reply. The manager refreshes, selects Approve reply, reviews the deterministic requirement diff, and chooses Approve and update requirement. Reject reply records a separate decision.
5. Open collaborative requirement workspace to inspect requirements, clarification changes, readiness, conflicts and the final brief. Use Save workspace edits after manual changes. Refresh the portal and reopen the workspace to verify persistence. The portal's decision history identifies the actor and timestamp. Linked approvals include the original and approved description.

## Recorded verification

- The local suite passed 83/83, including the 80 original tests and three new API authorization cases. TypeScript passed.
- The hosted migration history includes 20261217131325_connect_workflow. Both tests/connect-db-roles.sql and tests/connect-phase14.sql executed successfully in transactions ending in rollback.
- SQL assertions covered recipient binding, expired, revoked and reused invitations, outsider denial, cross-project revocation and approval denial, sign-off before approval, manager/client role separation, stale revisions, duplicate publication, private workspace visibility, protected revision and audit tables, and persistence of a linked approved description within the transaction.
- Chrome reloaded the outsider portal, showed the empty project list, switched to light theme and back to dark. The breadcrumb showed BriefReady Connect.
- The production build passed with a 507.57 kB main bundle (141.13 kB gzip), over Vite's 500 kB warning threshold. Review the collaborative editor's imports before public deployment.
- Earlier pending checks (completed below): a new linked manager/client browser journey through the running Phase 14 API, invitation link redemption, final brief and conflict/readiness inspection after a full reload, and responsive verification of the authenticated views in both themes. Phase 13's live runner was not repeated.

## Browser acceptance — PASS

Separate authenticated Chrome tabs displayed the collaborative project and correct manager/client roles. In the dedicated Phase 14 bakery acceptance workspace, revision 1 created the project, 2 invited the client, 3 redeemed the link, 4 published Q-01 from Clarification Center, 5 recorded the reply, 6 recorded client sign-off, and 7 recorded manager approval. Approval controls were absent at revision 5. The manager reviewed the deterministic before/after diff and explicitly applied it.

After full reloads both roles restored revision 7. Only the manager had the collaborative editor. The final brief contained the approved structured inquiry form and the deferral of 3D cake design and GPS tracking to Phase 2. The readiness and risk views opened on the same project. Both portal themes were exercised. Client page widths were within 390 and 1280 CSS pixels; the manager portal fit within 404 and 1010 CSS pixels after correcting an oversized fieldset and button. Temporary zoom and viewport overrides were reset.

The final production build split the portal into a 12.77 kB chunk. The entry chunk was 496.94 kB (138.43 kB gzip), below the existing 500 kB warning threshold. No threshold increase or dependency change was needed.
