# KD Court

Mobile-first English and Arabic registration, player cards, scoresheets and captain reports. The [KD Court homepage](https://3x3-registration-xi.vercel.app/) opens sign-in for staff and captains. Select **Register a team** to see tournaments accepting entries. A single open tournament opens directly. Each QR code stays linked to its own tournament.

In **Tournaments**, select an event and use the **Tournament** switch to turn public registration on or off. Use **Divisions** to enable Recreational and Pro / Competitive independently. **Categories** controls the six categories across enabled divisions. Save changes to apply them. A tournament with no enabled divisions, no enabled categories, a full roster of teams or a closed registration window stays hidden. Existing team records, receipts and scores remain available.

## News and player rankings

After sign-in, the logo and the News tab open the tournament wall. Admins can publish an update for everyone, optionally tagging a tournament by its current title. Up to four private attachments are allowed per post. Members can like once, unlike, comment and delete their own comments. Admins can remove posts and moderate comments. The feed is shared by all signed-in accounts.

Open the **bell** for in-app notifications. Choose **Unread**, tap an item for details, or use **Mark all as read**. Read status follows your account across devices. The badge refreshes when you return to the app and every 45 seconds on a visible dashboard. The scoresheet keeps the bell out of the way during a game.

New posts reach all other enabled accounts. Admins can select **Publish as an announcement** to highlight a post on the wall and in notifications. Comments notify the post author and previous commenters. Staff receive tournament changes, game schedules and final results. Captains receive these updates for their tournament and their own games. Your own actions are excluded.

Captain reports keep scoring and ranking separate. Saved scoresheets supply individual game points. Within each tournament, finalized games award 3 local points per win, 2 per draw and 1 per loss to players with minutes or at least one recorded statistic. Zero rows do not count as appearances. Equal totals share the same rank. The database computes the standings from saved results so corrections apply immediately. Captains can see all players in their tournament. Admins can select any tournament. No official FIBA points are issued.

Under **Stats**, use the team PDF for your team's ranking and the selected scoresheet totals. **Share player PDF** includes one player's tournament ranking and game history. Choose WhatsApp in the device share sheet or attach the downloaded file.

Open **Rankings** to search by name or team. Expand a player or select **Show all stats** for every recorded metric. Players without an appearance are listed as unranked. **Share PDF via WhatsApp** and **Download PDF** always include the whole tournament, even when the list is filtered. Reports omit contact information and dates of birth.

## Tournament workflow

1. Activate the admin account with its private one-time setup link. Staff sign in with email and password.
2. In **Tournaments**, select a tournament or choose **New**. Download the QR image or copy the link. Use **Edit tournament** to update the title, logo, format, schedule, venue, game duration, public notes, division fees and registration limits. QR links, registered teams and game schedules stay intact. Closing registration blocks new submissions. The default registration page is [Register a team](https://3x3-registration-xi.vercel.app/?register=1).
3. A captain submits the roster and chooses a password. Keep the returned reference. The confirmation includes one downloadable PNG per player. Captains log in with the team reference and password. Payment is arranged separately.
4. In **Users**, invite a scorekeeper, referee or another tournament admin. The app emails a single-use setup link to the registered address in the admin's current language. Links expire after 48 hours. Refresh **Users** to check email status. Resending, changing a pending email or role, or re-enabling a pending account replaces the old link. Disable the account to cancel setup. Captain handoffs remain manual.
5. Schedule two teams in the same tournament under **Games**. Enter the tip-off in your local time. Both staff roles can edit scoresheets, run the game clock and finalize games. Only admins can correct finalized results.
6. Reorder rows with the grip or arrow keys. The first one, three or five players are highlighted according to the tournament format. Record minutes, points, rebounds, assists, steals, blocks, turnovers and fouls. Saving recalculates totals from roster rows. Concurrent saves with stale revisions are rejected. New games use the configured game clock, which defaults to ten minutes. Existing clocks and games retain their settings.
7. Captains can filter reports by game or see combined stats. The record counts finished games. Color PDFs omit contact details and birth dates. Choose WhatsApp in the device share menu, or attach the downloaded PDF manually.

## Removing games, teams and tournaments

Only tournament admins can delete records. Every deletion requires confirmation. Refresh the dashboard before cleanup if another person has been scoring.

1. In **Games**, select the tournament and choose **Delete game** beside the matchup. Regular games must still be scheduled with a stopped clock and no saved scoresheet. Games between two organizer-marked mock teams can also be deleted after testing, including their scores and player stats.
2. In **Teams**, choose **Delete team** on each team you want to remove. Delete linked games first. A real game with a saved scoresheet protects both rosters. Removing a team also removes its players and captain account, revokes its sessions and recovery links, and frees its place. Previously downloaded cards and tickets remain on the devices where they were saved.

3. In **Tournaments**, choose **Delete tournament** and confirm. Only empty tournaments can be deleted. The server checks for new registrations and changes before deleting. To preserve results, switch registration off instead.

## Tournament settings

- **Duplicate tournament** opens a new tournament with the same settings and a fresh QR code on save. Dates start blank and registration defaults to off. Teams, games and scores stay with the original.

- Choose **1V1** for solo entries, **3X3** for 3–4 players or **5X5** for 5–12 players. The first registration locks the format so that existing rosters and stats stay valid.
- Select **Divisions** for the tournament. Under **Registration fees (SAR)**, set independent amounts for **Recreational** and **Pro / Competitive**, then select **Save changes**. Each accepts up to two decimal places. Leave a field blank for category rates or enter zero to skip payment for that division. Existing teams keep the price recorded at signup.
- Registration must be switched on and within the configured date window. Dates are inclusive in Riyadh time. Set a closing date explicitly to enforce a deadline. A blank entry limit means unlimited capacity. The server checks available places when a registration is submitted.
- The logo is resized in the browser. Participants see the logo, title, format, dates, pricing, venue and notes on the public entry page. The existing QR link stays valid after edits.

## Tournament dashboard and team changes

Choose a tournament to see the registration status, totals, recent registrations and a live game, next fixture or latest result. Use **Refresh** to check for new registrations and scores. **Teams** and **Games** keep your tournament selection.

- Search **Teams** by player name, team name, tag or reference. **Edit team** opens the team details, captain contact and player profiles. Expand a roster for individual edit shortcuts and current player cards. Previously downloaded files and local registration receipts remain snapshots.
- You can add or remove a substitute before the first scoresheet is saved. After that, corrections keep each player's ID attached to their recorded statistics. Age eligibility uses the original registration date in Riyadh.
- Select **Change captain**, choose the incoming player and enter their email and phone. Saving swaps the two roster slots. If you choose the substitute, the outgoing captain takes the substitute slot. The team reference stays the same.
- A transfer ends the old sessions and invalidates the old password. Give the new captain their team reference and the private setup link. It works once for 48 hours. Use **Users** to replace a lost link. A disabled team remains disabled until an admin enables the account.

## Managing users

Admins can search **Users** by name, email or team and filter by role. Select **Edit** to update an account.

- Staff can switch between scorekeeper, referee and tournament admin. Admins have full access across tournaments. Changing a staff login or role ends that user's other sessions and preserves their password and scoresheet history. Disabling access ends all sessions.
- You can edit your own name and login email. Only another admin can disable your account or change your role.
- Captains sign in with a team reference. Editing a captain updates the team contact details, roster and portal card. To give a captain staff duties, create a separate staff login for their email.
- If another admin saved changes first, refresh the dashboard and reopen the editor to review the latest details.

## My profile and password recovery

From the dashboard, select your avatar or **My profile**. The profile menu is available to admins, referees, scorekeepers and captains. Return from an open scoresheet to use it.

- **Personal info** lets you change your name, email, phone, city and profile photo. The browser crops a JPG, PNG or WebP file up to 12 MB to a small square JPEG. Your photo and personal city are visible only to you. A captain's name and contact details also update the registered team. Changing captains clears the previous captain's private profile.
- **Password** requires your current password. A password change signs out other devices and invalidates earlier recovery codes. Editing your email through My profile also requires your current password and signs out other devices.
- At sign-in, choose **Forgot password?** and enter the registered email or team reference. A paired sender delivers a single-use link valid for 30 minutes from the request. The password changes only after the new password is submitted. **Use a recovery code** remains available if email is unavailable.
- If a user has no backup code, another admin can verify their identity and select **Users → Reset code**. The admin enters their own password and privately delivers the temporary code. It expires in 30 minutes and leaves the current password valid until used.

## Temporary access

A pending staff account can use a temporary password when email setup fails. Sign in with the invited email and temporary password, then choose a different password before accessing the dashboard. Use **My profile → Password** for later changes.

Only provision a unique bcrypt hash on the intended pending account in a privileged transaction. Clear its previous setup hash and pending mail, and set a short expiry. Resending the invitation revokes temporary access. Never store passwords in source control.

## Email delivery

Keep `supabase/mail/ResetDelivery.gs` in a private Google Apps Script project owned by the approved sender. When changing environments, update the fixed gateway and portal URLs. Run `install` once to authorize the one-minute trigger and generate its private delivery key. Pair only the SHA-256 fingerprint printed in the execution log using a privileged database connection.

```sql
insert into court3.mail_sender(key_hash) values(decode('<64-digit fingerprint>','hex'))
on conflict(singleton) do update set key_hash=excluded.key_hash,heartbeat=null,remaining=null;
```

For an existing sender, save the updated script in the same project. Keep the existing trigger and key. After migration 008, check that the scheduled worker sets `supports_setup` in `court3.mail_sender`. Until the first compatible check-in, staff invitations use the existing private link handoff. After that, setup emails queue even during outages. The sender prioritizes password resets and retries unacknowledged messages up to three attempts. Only administrator-initiated invitations are queued. Existing users receive no mail during migration. Run `node tests/mail_delivery.cjs` for an offline check of both languages and link types.

Check `heartbeat` and `remaining` in `court3.mail_sender`. Email requests pause after eight minutes without a check-in or when the sender has no quota. Codes continue to work. Keep the script, its properties and its execution logs private. Never store a delivery key or a live reset link in source control.

## Deployment and storage

- Vercel runs `node build.cjs` and serves `dist/` with the same-origin Node function in `api/court.js`. The API runs in Tokyo alongside the database. The build combines scripts and styles in source order and gives each bundle a content-based URL. Opening `index.html` directly still provides a local preview.
- An isolated Supabase schema named `court3` holds tournament accounts, hashed credentials, sessions, events, teams and games. Existing basketball platform tables and Auth accounts are separate.
- For a fresh deployment, install pgcrypto in the extensions schema. Apply `db/tournament.sql`, `db/002_admin_edits.sql`, `db/003_team_management.sql`, `db/004_profiles.sql`, `db/005_tournaments.sql`, `db/006_email_reset.sql`, `db/007_sender_checkin.sql`, `db/008_staff_invitations.sql`, `db/009_admin_deletion.sql`, `db/010_temporary_password.sql`, `db/011_open_registration.sql`, `db/012_tournament_divisions.sql`, `db/013_division_fees.sql`, `db/014_delete_event.sql`, `db/015_wall_points.sql`, `db/016_leaderboard.sql`, `db/017_notifications.sql` and `db/018_dashboard.sql` in order. Existing installations only need unapplied migrations. Run the rollback-only SQL tests in `tests/` on a local database with `psql -v ON_ERROR_STOP=1`.
- Deploy the gateway with support for signed media in dashboard responses before enabling the combined sign-in flow. The browser keeps recent wall and ranking results in memory for up to 30 seconds. Refresh or sign out to discard them.
- Create the private Storage bucket `court3-news` with a 26,214,400 byte per-file limit and allow image/jpeg, image/png, image/webp, video/mp4, video/webm and video/quicktime. Keep public access off. Deploy the matching `court3-gateway` and update the Supabase origin in vercel.json if moving projects. Upload URLs are issued only for authorized admin requests. The wall supplies one-hour download URLs. Deleted attachments and abandoned uploads are retried for cleanup on admin visits.
- Deploy `court3-gateway` using Supabase Functions with JWT verification off. It handles registration logins and verifies app sessions via the service-only database function. Set Vercel's `COURT_GATEWAY` to the deployed function URL when using a different project. Keep service credentials in Supabase.
- Provision the initial admin privately with an expiring setup hash. Use a random 32-byte token encoded as hexadecimal, store the SHA-256 digest of its hex text in `court3.accounts.setup_hash` and deliver the token in a private URL fragment on the portal. Never commit setup links, passwords or secret keys.
- The server uses bcrypt password hashes and twelve-hour sessions. The browser receives a secure HttpOnly cookie. Registration drafts and the latest ticket per event stay on the device. Use a trusted device and clear local entries after printing on shared equipment. Account sign-out is separate from clearing a local ticket.
- Review the default fees and age cutoffs in `app.js`, payment instructions and waiver wording in `translations.js` before opening an event. Age checks use the Riyadh registration date. Open categories are 18+. The app does not collect payments.
- Inter, Cairo and Barlow Condensed are bundled under their font licenses. The QR encoder uses qrcode and dijkstrajs. The report writer uses jsPDF. License files accompany the assets.
