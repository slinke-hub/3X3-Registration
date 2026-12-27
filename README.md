# 3X3 Tournament · 2026

Open `index.html` in a modern browser or use the directory containing it as the Vercel project root. The site has no install or build step. All fonts, images and scripts are local. The project includes Inter, Cairo and Barlow Condensed with their respective font licenses.

## How check-in works

1. A captain selects a division and category, fills in the team and roster, acknowledges the rules and signs.
2. The captain chooses a payment method. The review screen lists the amount due. Submitting creates a local ticket. No money changes hands in the app.
3. The captain prints the check-in sheet or uses the browser's Save as PDF option. The organizer receives the ticket directly from the captain and verifies the roster, consent and payment at check-in.

## Event settings to review before use

- In `app.js`, edit `categories`. Fees in SAR and available places are sample values. Each pair lists recreational first, competitive second. Availability is static and does not reserve capacity.
- The two Open categories use a minimum age of 18. Youth categories apply a strict upper age limit. Eligibility is evaluated on the device's current local date. Jersey numbers are unique from 0 through 99. Heights use whole centimeters from 50 to 280.
- In `translations.js`, update both versions of the event rules, waiver, media and medical release, and payment instructions. The waiver is sample wording for organizer and legal review, including guardian consent for minors. The bank details are placeholders.
- In `app.js`, the registration year appears in the storage key and reference format. Keep the season and reference preview consistent when changing events.

## Storage and limitations

The current draft or completed ticket stays in localStorage in one browser profile, including player names, birth dates, contact details and signatures. Use a trusted device. Clear draft or Register another team removes that entry after confirmation. Print first. With storage disabled, refreshing loses progress. Local-file storage support varies by browser.

The reference suffix is generated on the device and checked against recent references in that browser. For centralized entries, unique references across devices, live capacity, verification of consent or online payment, connect an authenticated service with server-side validation and a defined retention policy. This static project does not send player data to a server.
