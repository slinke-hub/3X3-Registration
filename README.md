# 3X3 Tournament

Mobile-first English and Arabic registration, player cards, scoresheets and captain reports. The production site is [3X3 Registration](https://3x3-registration-xi.vercel.app/). Use [Sign in](https://3x3-registration-xi.vercel.app/?portal=1) for staff and captains.

## Tournament workflow

1. Activate the admin account with its private one-time setup link. Staff sign in with email and password.
2. In **QR registrations**, select the main registration or create a named tournament. Download the QR image or copy the link. Closing a tournament prevents new submissions. The home page uses the default event.
3. A captain submits the roster and chooses a password. Keep the returned reference. The confirmation includes one downloadable PNG per player. Captains log in with the team reference and password. Payment is arranged separately.
4. In **Staff**, invite a scorekeeper or referee and privately send them the generated link. Each link works once for 48 hours. Reissuing a pending link invalidates the old one. Disabling a staff account ends its sessions.
5. Schedule two teams in the same tournament under **Games**. Enter the tip-off in your local time. Both staff roles can edit scoresheets, run the game clock and finalize games. Only admins can correct finalized results.
6. Reorder rows with the grip or arrow keys. The first three players are highlighted. Record minutes, points, rebounds, assists, steals, blocks, turnovers and fouls. Saving recalculates totals from roster rows. Concurrent saves with stale revisions are rejected. The shared clock starts at ten minutes and has a separate revision.
7. Captains can filter reports by game or see combined stats. The record counts finished games. Color PDFs omit contact details and birth dates. Choose WhatsApp in the device share menu, or attach the downloaded PDF manually.

## Deployment and storage

- Vercel serves the site root and the same-origin Node function in `api/court.js`. No build command is required. Opening `index.html` from disk provides a local preview only.
- An isolated Supabase schema named `court3` holds tournament accounts, hashed credentials, sessions, events, teams and games. Existing basketball platform tables and Auth accounts are separate.
- For a fresh deployment, install pgcrypto in the extensions schema and apply `db/tournament.sql` once. Deploy `court3-gateway` using Supabase Functions with JWT verification off. It handles registration logins and verifies app sessions via the service-only database function. Set Vercel's `COURT_GATEWAY` to the deployed function URL when using a different project. Keep service credentials in Supabase.
- Provision the initial admin privately with an expiring setup hash. Use a random 32-byte token encoded as hexadecimal, store the SHA-256 digest of its hex text in `court3.accounts.setup_hash` and deliver the token in a private URL fragment on the portal. Never commit setup links, passwords or secret keys.
- The server uses bcrypt password hashes and twelve-hour sessions. The browser receives a secure HttpOnly cookie. Registration drafts and the latest ticket per event stay on the device. Use a trusted device and clear local entries after printing on shared equipment. Account sign-out is separate from clearing a local ticket.
- Review the sample fees, place counts and age cutoffs in `app.js`, payment instructions and waiver wording in `translations.js` before opening an event. Age checks use the Riyadh registration date. Open categories are 18+. Spot counts are display settings, not a reservation system. The app does not collect payments.
- Inter, Cairo and Barlow Condensed are bundled under their font licenses. The QR encoder uses qrcode and dijkstrajs. The report writer uses jsPDF. License files accompany the assets.
