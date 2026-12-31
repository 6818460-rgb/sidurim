# Magenta CRM – private SMTP connection test (LiveDNS)

This is an **internal smoke test only**. It always sends one fixed test email from
`roni@magentap.co.il` to `magent@012.net.il`. It does not send to any contact
from the CRM, does not read customer records, and does not log marketing activity.

## Requirements before deploying

In Vercel project **sidurim** → Settings → Environment Variables, add to the
**Preview** environment for the test branch:

| Name | Value | Secret? |
|---|---|---|
| `MAGENTA_AUTH_EMAIL` | The **verified Google email** used to sign into SIDURIM (not necessarily the new LiveDNS mailbox) | Prefer secret |
| `MAGENTA_SMTP_PASSWORD` | The **new, rotated password** of `roni@magentap.co.il` | **Secret, required** |
| `MAGENTA_SMTP_HOST` | `mail.magentap.co.il` (default if omitted; consult LiveDNS if TLS name fails) | No |

SMTP uses TLS on port **465**. Credentials are used only inside the Vercel function.
No `VITE_` prefix; never add the password to GitHub, Vite, Firebase documents,
browser state, screenshots, chat messages or a `.env` file committed to Git.

Set a Preview branch scope if available, not Production. Redeploy after creating
the variables. The endpoint returns 503 until the required variables exist.

## Testing

1. Log into the **Preview** SIDURIM with the Google account matching
   `MAGENTA_AUTH_EMAIL`.
2. Open Magenta CRM and click **"שלח מייל בדיקה ל־012"**.
3. Confirm the one-off test and check `magent@012.net.il` in Outlook.
4. If it fails, inspect Vercel Function logs for code only; never share secrets.

A 200 OK means the SMTP server accepted the message, **not** that the recipient
actually received it. Check the inbox, spam and delivery reports separately.

## Safety rules for further work

- Keep the test recipient hard-coded until a reviewed production sending feature
  implements strong **server-side** consent checks against Firestore, recipient
  validation, audit logging, abuse/rate limiting with shared durable state,
  unsubscribe handling, appropriate legal compliance, and preview/test controls.
- Do not use raw client SMTP; do not expose the mailbox password to the frontend.
- No bulk mailing is enabled by this change.
- The LiveDNS allowance is 50 emails per hour, but this test alone does **not**
  enforce that quota; avoid repeatedly clicking the test button.
