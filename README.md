# 3X3 Tournament

Mobile-first English and Arabic registration, player cards, scoresheets and captain reports. The production site is [3X3 Registration](https://3x3-registration-xi.vercel.app/). Use [Sign in](https://3x3-registration-xi.vercel.app/?portal=1) for staff and captains.

## Tournament workflow

1. Activate the admin account with its private one-time setup link. Staff sign in with email and password.
2. In **Tournaments**, select a tournament or choose **New**. Download the QR image or copy the link. Use **Edit tournament** to change the name, date, venue or registration status. QR links, registered teams and game schedules stay intact. Closing registration blocks new submissions. The home page uses the default event.
3. A captain submits the roster and chooses a password. Keep the returned reference. The confirmation includes one downloadable PNG per player. Captains log in with the team reference and password. Payment is arranged separately.
4. In **Users**, invite a scorekeeper, referee or another tournament admin. Privately send them the generated link. Each link works once for 48 hours. Reissuing a pending link or changing a pending user's email or role invalidates the old link.
5. Schedule two teams in the same tournament under **Games**. Enter the tip-off in your local time. Both staff roles can edit scoresheets, run the game clock and finalize games. Only admins can correct finalized results.
6. Reorder rows with the grip or arrow keys. The first three players are highlighted. Record minutes, points, rebounds, assists, steals, blocks, turnovers and fouls. Saving recalculates totals from roster rows. Concurrent saves with stale revisions are rejected. The shared clock starts at ten minutes and has a separate revision.
7. Captains can filter reports by game or see combined stats. The record counts finished games. Color PDFs omit contact details and birth dates. Choose WhatsApp in the device share menu, or attach the downloaded PDF manually.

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
- **Recovery** generates a single-use backup code. Save it privately before you need it, especially if you are the only admin. Replacing it invalidates your old backup code. Changing roles or disabling an account also clears recovery codes.
- At sign-in, choose **Forgot password?** and enter your staff email or team reference, recovery code and a new password. The app uses codes for recovery and does not send reset emails.
- If a user has no backup code, another admin can verify their identity and select **Users → Reset code**. The admin enters their own password and privately delivers the temporary code. It expires in 30 minutes and leaves the current password valid until used.

## Deployment and storage

- Vercel serves the site root and the same-origin Node function in `api/court.js`. No build command is required. Opening `index.html` from disk provides a local preview only.
- An isolated Supabase schema named `court3` holds tournament accounts, hashed credentials, sessions, events, teams and games. Existing basketball platform tables and Auth accounts are separate.
- For a fresh deployment, install pgcrypto in the extensions schema. Apply `db/tournament.sql`, `db/002_admin_edits.sql`, `db/003_team_management.sql` and `db/004_profiles.sql` in order. Existing installations only need unapplied migrations. Run the rollback-only SQL tests in `tests/` on a local database with `psql -v ON_ERROR_STOP=1`.
- Deploy `court3-gateway` using Supabase Functions with JWT verification off. It handles registration logins and verifies app sessions via the service-only database function. Set Vercel's `COURT_GATEWAY` to the deployed function URL when using a different project. Keep service credentials in Supabase.
- Provision the initial admin privately with an expiring setup hash. Use a random 32-byte token encoded as hexadecimal, store the SHA-256 digest of its hex text in `court3.accounts.setup_hash` and deliver the token in a private URL fragment on the portal. Never commit setup links, passwords or secret keys.
- The server uses bcrypt password hashes and twelve-hour sessions. The browser receives a secure HttpOnly cookie. Registration drafts and the latest ticket per event stay on the device. Use a trusted device and clear local entries after printing on shared equipment. Account sign-out is separate from clearing a local ticket.
- Review the sample fees, place counts and age cutoffs in `app.js`, payment instructions and waiver wording in `translations.js` before opening an event. Age checks use the Riyadh registration date. Open categories are 18+. Spot counts are display settings, not a reservation system. The app does not collect payments.
- Inter, Cairo and Barlow Condensed are bundled under their font licenses. The QR encoder uses qrcode and dijkstrajs. The report writer uses jsPDF. License files accompany the assets.
