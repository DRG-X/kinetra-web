# Email subscriptions

**Inactive. Requires legal, security and operational review.** This directory is separate from the public static output. The example Worker refuses requests by default. No domain, mail provider, credentials or live data are included.

## Consent draft v1

Show the applicable sentence beside an unchecked, required checkbox. A person may use KBeacon without joining any list.

| List | Checkbox |
| --- | --- |
| kinex | I agree to receive Kinex 01 notices by email. I can unsubscribe or request deletion at any time. |
| pro | I agree to receive KBeacon Pro availability notices by email. I can unsubscribe or request deletion at any time. |
| kbeacon-updates | I agree to receive KBeacon updates by email. I can unsubscribe or request deletion at any time. |

Show the privacy link before the button. Proposed supporting text follows.

> Kinatrel uses your email to confirm this choice and send the notices you select. Our hosting and email processors handle delivery. We record your email, selected list, time and the consent wording version. We discard unconfirmed requests on the next cleanup after 24 hours. We keep confirmed entries until you unsubscribe, request deletion or the list closes. Each update includes an unsubscribe link. You can also request deletion of all your subscriptions on the privacy page. Contact our privacy team to request access or correction, make a complaint or ask about your rights.

**Needs lawyer review under India's DPDP Act 2023 and GDPR.** Before collection, identify the actual controller and grievance contact, review audience age and languages, territories, processors, international transfers, lawful basis, data rights, complaint and escalation routes, D1 recovery window and backups. Provide a verified privacy contact, delete data when a purpose ends and confirm processor deletion procedures. Keep the original wording in revision history. When changing consent, increment VERSION and the checkbox value together, review prior subscriber scope and allow stale pending rows to expire.

## Contract

Use HTTPS forms on either approved origin. Submit URL-encoded POST requests with a blank, visually hidden `website` field, excluded from keyboard navigation. Keep previews disabled until separately approved. The Worker returns HTML by default, or an object with a `message` property when the client accepts JSON.

| Endpoint | Fields | Purpose |
| --- | --- | --- |
| /api/waitlist | email, list, consent=v1, website | Reserve a request and send an email for explicit confirmation |
| /api/waitlist/delete | email, website | Request mailbox verification for deletion across lists |
| /api/waitlist/confirm | token | Move one matching pending row into subscribers |
| /api/waitlist/unsubscribe | token | Remove the named subscription at its original confirmation timestamp |
| /api/waitlist/erase | token | Remove all pending and confirmed records for that mailbox through the request timestamp |

A 202 response means the request was received. It never establishes that a subscription exists. Show a neutral acknowledgement. Reject invalid input with 400, foreign origins with 403, unsupported methods with 405, excessive client requests with 429 and unavailable dependencies with 503. A later subscription requires new consent. A mailbox owner should repeat the deletion request if another confirmation was accepted after requesting removal.

The three token pages use GET for review and require a deliberate POST to change data. Tokens are opaque URL fragments. The local script clears the fragment after reading it. Manual entry is supported when scripting is disabled. Use `unsubscribeURL(env, origin, row)` on a freshly read subscriber row for every future update. Check membership immediately before dispatch and never use pending rows. No campaign sender is included.

## Offline verification

Run `node --test worker/*.test.mjs` from the website repository with Node 24. The tests use the migration and actual SQLite statements, a D1-shaped transactional adapter, Web Crypto, disposable in-memory records and a local mail double. They perform no delivery. They do not validate Cloudflare routing, limits or provider configuration.

## Founder setup after review

1. Review [threats](THREAT_MODEL.md), agree retention terms with processors and verify the privacy and deletion pages. Keep production disabled.
2. Prepare separate D1 databases per environment. Apply `migrations/0001_waitlist.sql` once per database. Bind DB. Verify the cleanup trigger runs every 15 minutes. The maximum normal pending retention is 24 hours plus the cleanup interval.
3. Configure the approved origin array with exact HTTPS origins without trailing slashes. Route both the exact path and its subpaths on each site to this Worker, ahead of page redirects. Ensure browser policy permits same-origin form submission. Keep Worker preview URLs disabled.
4. Set LINK_KEY through the platform secret store to a unique random 32-byte base64 value per environment. Use dedicated rate-limit namespace IDs. Configure a private MAILER service binding accepting POST /transactional with JSON fields to, subject and text. Its 2xx response must mean the message is queued. Verify sender identity and disable tracking pixels, link rewriting, click logging and recipient export. Only the approved service may deliver email.
5. Verify all paths with synthetic data in isolation before considering an approved staging test. Check cron health, deletion, replay, deliverability, backup policy and processor handling. Require separate approval before changing ENABLED to the string true, routing traffic or enabling site forms. In a rollback, disable new signups while keeping an approved removal path available. Never put secret-bearing configuration in Git.

The public form uses `kbeacon-updates`. The Worker maps it to the existing D1 identifier `roslens-updates` so older links and duplicate suppression keep working.
