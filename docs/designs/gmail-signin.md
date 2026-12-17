# Gmail through Sign in with Google (plan, not started)

Status: research and plan only, 2026-12-16. Nothing built, nothing applied for at Google. Resume
in a new session. Building it reverses decision G6 in `google-workspace.md` ("Gmail stays on the
app password IMAP connection"), so the owner decides first (see Open decisions).

## Why

Gmail mailboxes connect with an address and a Google app password over IMAP and SMTP
(`src/shared/mailboxes.ts`, `src/main/mail.ts`). App passwords were chosen because Gmail through
OAuth looked like it needed a hosted OAuth server. It does not: Calendar and Drive already use Sign
in with Google with no server at all (`src/main/googleAuth.ts`: desktop client, PKCE S256, loopback
return on `127.0.0.1`, tokens kept on the owner's computer). The owner asked what it would take to
sign in to Gmail the same way.

## Where things stand

- Google Cloud project `dontbemichael1`, desktop client "Don't Be Michael desktop app". Checked in
  the Cloud console 2026-12-16: **branding verified, data access verified**. Approved scopes:
  `auth/calendar` (sensitive), `auth/drive.file`, `openid`, `userinfo.email` (non sensitive). No
  restricted scopes. The console is reached with the Google account the owner opens it under in
  Chrome (`authuser=6` on 2026-12-16); vikram@moblize.it has no access to the project, and Google's
  verification mail does not reach that inbox.
- The Google key is injected at build time (`electron.vite.config.ts`: `GOOGLE_CLIENT_ID`,
  `GOOGLE_CLIENT_SECRET` into `__GOOGLE_CLIENT_ID__` / `__GOOGLE_CLIENT_SECRET__`, read in
  `src/main/index.ts` through `googleClientFrom`). Decision G4: never in the repo.
- Scopes live in `GOOGLE_SCOPES` in `src/shared/google.ts`.

## The hard part is Google's review, not code

Every scope that reads Gmail is **restricted**: `https://mail.google.com/` (needed for IMAP and SMTP
with XOAUTH2), `gmail.readonly`, `gmail.modify`, `gmail.compose`, `gmail.metadata`. `gmail.send`
alone is only **sensitive** (same free review Calendar passed), but sending alone does not replace
the mailbox.

Restricted scopes need restricted scope verification plus a CASA security assessment.

Confirmed on Google's own pages (2026-12-16):
- Google charges nothing. The assessor's fee "is agreed on between the developer and the assessor
  without any involvement from Google" (Cloud FAQ).
- A free path exists: the FAQ refers to "the free tier 2 assessment"; you pay only if you choose an
  authorized assessor.
- The only dollar figure Google gives is on the Google Health API page: "$500 to $4,500 USD,
  depending on your app's complexity". Different API; a guide only.
- Google assigns the level (Tier 2 / Tier 3, now AL1 / AL2) from data sensitivity, user count and
  "internal risk indicators". No published thresholds.
- Annual, a complete test "whether you have made any changes or not".
- The assessment starts only when Google's Trust and Safety team says so.
- Health API page timing: Tier 2 about 2 to 3 weeks, Tier 3 about 4 to 6 weeks.

Not confirmed:
- How the free Tier 2 self scan works, and whether a lab must validate it for a fee.
- An exemption for apps that keep data only on the device. Only a 2019 Google blog post says so;
  current pages do not. The members send mail text to the AI model service (Claude), which likely
  counts as data passing through a third party server anyway.
- Lab list prices seen in blogs (TAC Security AL1 from about $675, AL2 about $5,400; Eydle AL1
  $1,000 to $3,000, AL2 $3,000 to $9,000). Not checked with the labs.

Expected outcome: possibly free each year if Google assigns Tier 2 and the self scan is truly free;
otherwise a lab fee, likely hundreds to low thousands of dollars a year. Known only after applying.

## Recommended shape

1. **A separate Google Cloud project for Gmail.** Adding a restricted scope to `dontbemichael1`
   would put the verified Calendar and Drive project back into review. A second project, its own
   desktop client, its own consent screen and verification. Its key is injected by CI the same way
   (new secrets, for example `GMAIL_CLIENT_ID` / `GMAIL_CLIENT_SECRET`).
2. **Keep IMAP and SMTP; swap the password for a token.** Scope `https://mail.google.com/`.
   imapflow takes `auth: { user, accessToken }` and nodemailer takes `auth: { type: 'OAuth2', user,
   accessToken }` (XOAUTH2). Only `imapOptions` / `smtpOptions` in `src/main/mail.ts` (around line
   386 and 394) change; the rest of the mail engine stays as it is. The Gmail API instead would mean
   rewriting reading and sending for no gain.
3. **Reuse the sign in flow.** `googleAuth.ts` (PKCE, loopback, token refresh, `GoogleTokens`) with
   the Gmail client and scope. Refresh before each IMAP connect and SMTP send; a refused refresh
   marks the mailbox Needs attention like a wrong app password does today.
4. **Mailbox screen.** A Gmail or Google Workspace address offers Sign in with Google as the way in;
   app password stays as the fallback (and the only way in builds without the Gmail key, decision
   G4). Existing app password mailboxes keep working; an optional "Switch to Sign in with Google".
5. **Until verified:** the unverified app screen and a cap of 100 users. Ship the code dark (behind
   the key being present) until Google approves.

## Steps when resumed

Google side (owner):
1. Decide (Open decisions below).
2. Create the second Cloud project, desktop client, consent screen (same branding and privacy
   policy pages; add Gmail limited use wording to the privacy policy).
3. Record a demo video of each Gmail scope in use; submit for restricted scope verification.
4. When Trust and Safety asks, do the CASA assessment at the level Google assigns.
5. Put the new client ID and secret in GitHub secrets.

App side:
1. `/plan-eng-review` on this doc (scope choice, token refresh per connection, migration, tests).
2. `src/shared/google.ts` / `googleAuth.ts`: a second client and the Gmail scope.
3. `src/main/mail.ts`: XOAUTH2 options for Gmail mailboxes with a token.
4. Mailbox settings UI and stored mailbox shape (sign in kind next to app password).
5. Tests: options built with a token, refresh on expiry, refused sign in to Needs attention, build
   without the Gmail key falls back to app password.
6. Update `docs/google-verification.md` with the Gmail project's form text.

## Open decisions (owner)

- **Do it at all?** Reverses G6. Weigh the yearly assessment against easier Gmail setup (no 2 step
  verification plus app password dance).
- **Separate project** (recommended above) or add to `dontbemichael1`.
- **Scope**: full `https://mail.google.com/` to keep IMAP and SMTP (recommended), or Gmail API
  scopes with a rewrite.
- **App password**: keep as a fallback (recommended) or retire for Gmail once verified.

## Sources

- Choose Gmail API scopes: https://developers.google.com/workspace/gmail/api/auth/scopes
- Restricted scope verification: https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification
- Restricted Scopes: https://support.google.com/cloud/answer/13464325
- Security Assessment: https://support.google.com/cloud/answer/13465431
- Cloud FAQ: https://support.google.com/cloud/answer/13463817
- Annual Recertification: https://support.google.com/cloud/answer/13463816
- OAuth API verification FAQs: https://support.google.com/cloud/answer/9110914
- Google Health API app verification (the $500 to $4,500 figure): https://developers.google.com/health/app-verification
- Workspace user data and developer policy: https://developers.google.com/workspace/workspace-api-user-data-developer-policy
- 2019 blog (on device exemption, dated): https://developers.googleblog.com/en/elevating-user-trust-in-our-api-ecosystem/
- Lab prices (blog, unverified): https://www.stingrai.io/blog/google-casa-assessment-2026
