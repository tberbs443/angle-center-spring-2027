# Shared calendar setup

Project: Angle Center Spring Calendar (`qdszthekovkxtbhfyety`), us-east-1, in the existing free organization. Schema has been applied and the plan seeded from the site defaults, including undated student activations. Only Spark Tank has a date.

`calendar-config.js` contains the public anon key only. No management token, database password or service key belongs in this repository. The SDK is vendored at version 2.120.0 under `vendor/supabase.js` (Supabase JS, MIT license).

RLS limits plan reads and writes to authenticated users whose verified email is in `calendar_members`. Anonymous reads return permission denied. Membership is edited by the project owner using SQL; browser users cannot grant access. Teo's Endicott and Gmail addresses are listed. Marc's address is still pending.

`calendar-shared.js` loads the shared plan on sign-in. It uses revision-filtered updates: a stale write changes zero rows and shows a conflict, rather than overwriting another session. Reads refresh every 20 seconds when there are no local edits or open dialogs. Browser drafts are backed up before loading shared state and failed saves are retained; Use browser draft explicitly restores them. Export/import remains available.

## Sign-in

The UI uses email/password authentication. Public signup is disabled; the project owner provisions approved users through the admin API. This avoids requiring custom SMTP for password sign-in. Email confirmation remains enabled. Marc's account can be added later once his address and password setup are agreed. No invitations have been sent.

Teo's login is tberbic@mail.endicott.edu. The account is provisioned and password login plus session persistence were verified. Password recovery currently requires the project owner to reset the password through the admin API; no SMTP service is configured.

## Validation performed

Two temporary confirmed users were granted membership, then removed after testing. Two independent browser sessions verified that a drag/drop save in one appeared after refresh in the other. Restored street activations to Pending afterward. Direct database checks verified anonymous read denied and stale revision writes affected zero rows. Desktop layout remained 1280×800 without page scrolling. No real-user email was sent by testing.

Password form login and logout also verified using a temporary member after switching away from email-link login. Layout checked at 1280×800, 1366×768, and mobile width 390.

Real calendar login verified for tberbic@mail.endicott.edu, including persistence after reload. No password or private API key is stored in this repository.
