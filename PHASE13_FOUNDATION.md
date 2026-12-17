# Phase 13 foundation

Implementation opened 2026-12-17T00:01:13.4832802+05:30 in the Round 3 worktree. The December 15 provision, worktree and baseline are pre-round preparation subject to organizer acceptance.

## Run the three-account verification from PowerShell

1. Open the existing Supabase project with ref `tapchehtzrwhglnsekzz`. In Authentication → Users choose Add user → Create new user. Create `phase13-manager@example.com`, `phase13-client@example.com` and `phase13-outsider@example.com` individually. Generate a different random alphanumeric password of at least 24 characters for each. Enable Auto Confirm User for each creation. Verify all three show a confirmed email. Leave all three as ordinary Auth users. The runner creates the workspace as manager and accepts its invitation as client. The outsider stays outside the workspace.
2. In PowerShell run `Set-Location 'C:\workspace\round3-briefready-v2'`, then `git check-ignore .env` (expected output `.env`) and `notepad .env`. Preserve existing settings. Under Settings → API Keys copy the project's publishable key if needed. Set the following entries once each, replacing every angle-bracket placeholder locally.

```dotenv
BRIEFREADY_DEMO_ONLY=true
GEMINI_DAILY_REQUEST_LIMIT=0
SUPABASE_URL=https://tapchehtzrwhglnsekzz.supabase.co
SUPABASE_PUBLISHABLE_KEY=<sb_publishable_key>
BR_TEST_MANAGER_EMAIL=phase13-manager@example.com
BR_TEST_MANAGER_PASSWORD=<manager_password>
BR_TEST_CLIENT_EMAIL=phase13-client@example.com
BR_TEST_CLIENT_PASSWORD=<client_password>
BR_TEST_OUTSIDER_EMAIL=phase13-outsider@example.com
BR_TEST_OUTSIDER_PASSWORD=<outsider_password>
```

3. Save the file and run `bun run verify:phase13 --confirmed-synthetic`. This starts a loopback API and calls the existing project's Auth and database endpoints. Each successful run keeps one synthetic workspace with its approval history. A failed run may leave a partial workspace. Exit code 0 and the final PASS line indicate completion. A missing setting stops execution before any network request. No Gemini key is required.

## December 17 acceptance evidence

The operator executed the live runner on Windows and supplied this terminal output:

```text
PASS three confirmed Auth sessions, dual authorization, concurrent commands, approval and persistence. Synthetic project: ac4bb39e-94e0-471c-9d93-ef01e4e401ac
```

A separate read-only hosted query found revision 6, two members, one approved packet and one approval event for that ID. The closeout did not rerun the live command. The regression suite passed 80/80 with zero skipped, TypeScript passed, and Vite built the production assets with a 500.73 kB main chunk warning. Git ignores the local .env, and a scan of tracked and nonignored files found zero matches for the configured fixture passwords.

Database advisors reported five private deny-by-default RLS tables and three intentionally authenticated SECURITY DEFINER RPCs. The Phase 13 migration limits direct table access and the RPCs enforce identity and membership. The separate rls_auto_enable helper and disabled leaked-password protection remain project-level advisories.

Browser acceptance remains open. Two clean Edge launches exited before attaching a debugger. The managed app runtime also returned ENOTFOUND for the Supabase Auth hostname. The production server health and asset checks passed. No authenticated browser observation was obtained.

### Outstanding Windows browser walkthrough

1. From this worktree run `bun run start` with demo-only enabled and the Gemini daily limit at zero. Open `http://localhost:3000/#connect` in two separate browser profiles. Use the manager in one and client in the other.
2. On the sign-in form, submit a blank required field and a malformed email. Check the browser blocks each. During a valid sign-in observe the Working indicator and disabled controls. For an authenticated empty-workspace check, use the outsider in a separate profile and verify the No projects yet message after loading completes.
3. Select the existing synthetic workspace from the runner in each profile. Confirm manager and client headings and the approved pickup reply. Reload both pages with Ctrl+R and verify both roles and the reply persist.
4. In the manager profile publish one uniquely named synthetic clarification to the client. In the client profile refresh the project, reply once, and attempt a rapid duplicate submit. Refresh as manager, approve, and try the decision button again. Reload both profiles and verify one new packet, one reply, one approval and exactly three new revisions. This deliberately adds one clarification to the existing fixture.

## Revision 9 Chrome walkthrough, December 17

The operator signed in as manager in normal Chrome and as client in Incognito. Both opened the same canteen project. The client could see the pickup clarification and could not see manager invitation or publication controls. The manager published the payment clarification, the client replied, and the manager approved. Both windows showed revision 9 and two approved clarifications.

A read-only hosted inspection of ac4bb39e-94e0-471c-9d93-ef01e4e401ac independently returned both approved packets. Pickup closes at 11 AM. The payment source was “The canteen requires online payment, but the payment method is undecided.” The question was “Which payment methods should the canteen support?” The approved reply was “The canteen should support UPI and debit card payments.” The database timestamps in IST matched the operator's history exactly: revision 7 publish at 09:39:54, revision 8 respond at 09:40:49, revision 9 approve at 09:41:57.

Independent Chrome observations: the Incognito client showed both approved replies and no further reply actions. Ctrl+R displayed Working and disabled controls, then restored revision 9 and the client role. Submitting an empty invitation produced Chrome's required-field validation. During loading the UI also briefly claimed the client had no projects. The local source now waits for the first successful project-list read before displaying that empty state.

The normal Chrome tab was on the anonymous dashboard when inspected. Opening the portal and reloading showed Sign in. A fresh manager login and refresh, a settled outsider empty state, a browser duplicate-submit attempt, and verification of the loading correction on the updated build remain outstanding. Avoid repeating the completed payment workflow or the workspace-creating runner.

Phase 14 scope: the global project picker, breadcrumb and footer present bakery information while the portal shows the canteen. Bind the shell to the active collaborative project while in Client Portal, including session changes, loading and sign-out. Keep the anonymous workspace context when returning to anonymous pages.

### Manager reload and duplicate publication

On December 17 the normal Chrome manager tab showed revision 9. A full reload displayed Working without the premature No projects message, then restored revision 9, the manager role and both approved clarifications. A double-click on Publish to client with the synthetic holiday-hours question produced one visible packet, one publish audit entry at 11:43:44 AM IST and revision 10. The new packet is open. The settled outsider empty-state observation remains pending.

## Acceptance verdict — GO

On December 17 the operator confirmed outsider sign-in. The settled Chrome Client Portal showed Sign out, an enabled Refresh project button and the empty project message. The canteen, its packets and its audit history were absent. This completes the Phase 13 browser acceptance checks.
