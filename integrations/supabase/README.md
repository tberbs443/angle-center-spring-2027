# Shared calendar setup

Project: Angle Center Spring Calendar (`qdszthekovkxtbhfyety`), us-east-1, in the existing free organization. Schema has been applied and the plan seeded from the site defaults, including undated student activations. Only Spark Tank has a date.

`calendar-config.js` contains the public anon key only. No management token, database password or service key belongs in this repository. The SDK is vendored at version 2.120.0 under `vendor/supabase.js` (Supabase JS, MIT license).

RLS limits plan reads and writes to authenticated users whose verified email is in `calendar_members`. Anonymous reads return permission denied. Membership is edited by the project owner using SQL; browser users cannot grant access. Teo's Endicott and Gmail addresses are listed. Marc's address is still pending.

`calendar-shared.js` loads the shared plan on sign-in. It uses revision-filtered updates: a stale write changes zero rows and shows a conflict, rather than overwriting another session. Reads refresh every 20 seconds when there are no local edits or open dialogs. Browser drafts are backed up before loading shared state and failed saves are retained; Use browser draft explicitly restores them. Export/import remains available.

## Remaining activation work

Email-link sign-in needs a deliverable email service. Supabase's default mail service only sends to organization team members and has low limits. Configure custom SMTP before enabling general sign-in for Marc, or provision password accounts and add a password sign-in UI. Do not turn off email confirmation while authorizing by email. Do not announce shared saving as ready until actual user sign-in is verified.

Current work is local, not yet published. Account access is working; awaiting Teo's clarification about whether Marc's access can wait or calendar work should pause.

## Validation performed

Two temporary confirmed users were granted membership, then removed after testing. Two independent browser sessions verified that a drag/drop save in one appeared after refresh in the other. Restored street activations to Pending afterward. Direct database checks verified anonymous read denied and stale revision writes affected zero rows. Desktop layout remained 1280×800 without page scrolling. No real-user email was sent by testing.
