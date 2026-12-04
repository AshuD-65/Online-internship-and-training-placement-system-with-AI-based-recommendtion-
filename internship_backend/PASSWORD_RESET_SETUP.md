# Password reset delivery setup

The backend reads environment variables from `internship_backend/.env`.
The local `.env` is ignored by Git so credentials do not enter source control.
Restart Django after editing `.env`.

## Email

For cloud hosts that block outbound SMTP (such as Railway Trial/Hobby), set
`BREVO_API_KEY` (and ensure `DEFAULT_FROM_EMAIL` or `BREVO_SENDER_EMAIL` is set
to a verified sender address in Brevo). When `BREVO_API_KEY` is set, reset emails
are sent over HTTPS via Brevo's v3 API instead of SMTP.

For Gmail SMTP, use `smtp.gmail.com` on port `587`, set `EMAIL_USE_TLS=True`, set
`EMAIL_HOST_USER` and `DEFAULT_FROM_EMAIL` to the Gmail address, and use a Google
App Password as `EMAIL_HOST_PASSWORD`. Set `EMAIL_BACKEND` to
`django.core.mail.backends.smtp.EmailBackend`. The console email backend prints
reset messages to the Django terminal during local development.

Reset codes are delivered via email and expire after 10 minutes. A new code can
be requested once per minute, and five invalid code attempts invalidate the
current code.
