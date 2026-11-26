# Password reset delivery setup

The backend reads environment variables from `internship_backend/.env`.
The local `.env` is ignored by Git so credentials do not enter source control.
Restart Django after editing `.env`.

## Email

For Gmail, use `smtp.gmail.com` on port `587`, set `EMAIL_USE_TLS=True`, set
`EMAIL_HOST_USER` and `DEFAULT_FROM_EMAIL` to the Gmail address, and use a Google
App Password as `EMAIL_HOST_PASSWORD`. Set `EMAIL_BACKEND` to
`django.core.mail.backends.smtp.EmailBackend`. The console email backend prints
reset messages to the Django terminal during local development.

## SMS

Set `TEXTBEE_API_KEY` and keep a default TextBee Android device connected and
enabled. The app sends through TextBee's default device, so a device ID is not
needed. `PHONE_COUNTRY_CODE` defaults to `+251` and converts local numbers
starting with `0` to international format. Set `TEXTBEE_API_BASE_URL` only when
using a different TextBee-compatible API endpoint.

Reset codes expire after 10 minutes. A new code can be requested once per
minute, and five invalid code attempts invalidate the current code.
