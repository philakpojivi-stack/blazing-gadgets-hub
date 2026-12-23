# Two-Factor Authentication — Authenticator App (optional)

2FA in this store is an **optional, self-service extra layer**:

- **Nothing is required at sign-up or sign-in.** Accounts are created and used
  with email + password exactly as before.
- An **existing account** can turn on an authenticator app from
  **Account → Profile & Security → Two-Factor Authentication**.
- The user can turn it off again at any time.
- There is **no 2FA gate on the login screen** and no server-side blocking.
  Login enforcement can be switched on later if desired (see "Re-enabling
  enforcement" at the bottom).

---

## 1. What you need

| Item | Required? | Notes |
|---|---|---|
| Supabase Auth with TOTP enabled | ✅ | On by default — no setup needed |
| An authenticator app on the user's phone | ✅ | Google Authenticator, Authy, Microsoft Authenticator, 1Password, etc. |
| Email provider (Resend/SMTP) | ❌ | Only needed if you later turn on **email** 2FA codes |
| SMS provider (Termii/Twilio) | ❌ | Only needed if you later turn on **phone** 2FA codes |
| Database migration `015` | ❌ | Only needed for email/SMS codes, not for the authenticator app |

**No new npm packages and no new environment variables are needed for the
authenticator app.** TOTP is handled natively by Supabase Auth.

---

## 2. Supabase settings (one check)

Dashboard → **Authentication**:

1. **Multi-Factor Auth → TOTP**: enabled (default).
2. **Email → Confirm email**: ON — recommended, so new accounts verify their
   email address before signing in. The app also refuses to start a session for
   an unconfirmed address.

Nothing else is required.

---

## 3. How it works for the user

1. Sign in normally (email + password, or Google).
2. Go to **Account → Profile & Security**.
3. In the **Two-Factor Authentication** card, click **Set up authenticator app**.
4. Scan the QR code (or copy the setup key) in their authenticator app.
5. Enter the 6-digit code from the app → **Verify & Enable 2FA**.
6. The card then shows **Enabled** with the enrollment date and a
   **Turn off 2FA** button (with confirmation).

Behind the scenes:

| Step | Supabase call | Result |
|---|---|---|
| Set up | `auth.mfa.enroll({ factorType: 'totp' })` | Unverified factor + QR code + secret |
| Confirm | `auth.mfa.challengeAndVerify({ factorId, code })` | Factor becomes `verified` |
| Turn off | `auth.mfa.unenroll({ factorId })` | Factor removed |

Stale (never-confirmed) enrollments are cleaned up automatically each time setup
starts, so the QR code is always fresh. If the user loses the app before
confirming, nothing is enabled and they can simply start again.

---

## 4. Files involved

| File | Purpose |
|---|---|
| `components/auth/TwoFactorSettings.tsx` | The optional setup/enable/disable card (account page) |
| `lib/mfa.ts` | Reads AAL + factors, maps Supabase MFA errors, normalises the QR code |
| `app/(storefront)/account/page.tsx` | Renders `TwoFactorSettings` in the Profile & Security tab |
| `middleware.ts` | Authentication-only gate for `/account/*`, `/admin/*`, `/api/admin/*` |
| `lib/admin-auth.ts` | Requires an authenticated admin (2FA not required) |

---

## 5. Already included, but not surfaced yet

These pieces exist and compile, ready for when you want to add **email** and
**SMS** codes as extra 2FA options (or to enforce 2FA at login):

| File | Purpose |
|---|---|
| `components/auth/TwoFactorGate.tsx` | Multi-method gate UI (authenticator / email / SMS) |
| `app/api/auth/mfa/status`, `send`, `verify` | Email/SMS one-time-code endpoints |
| `lib/mfa-otp.ts`, `lib/sms.ts`, `lib/mfa-token.ts`, `lib/server-two-factor.ts` | Code hashing, SMS providers (Termii/Twilio), signed session cookie |
| `supabase/migrations/015_two_factor_auth.sql` | `mfa_challenges` / `mfa_verifications` tables |
| `.env.example` (2FA section) | Provider keys, `MFA_CODE_SECRET`, `MFA_SESSION_SECRET` |

To enable email/SMS later: apply migration `015`, set an email provider
(`RESEND_API_KEY` or `GMAIL_*` or `SMTP_*`) and/or an SMS provider
(`TERMII_API_KEY` or `TWILIO_*`), then wire those options into the UI.

---

## 6. Re-enabling enforcement (later, if you want it)

The enforcement code is intentionally not active. When you want "2FA required
for everyone" again:

1. In `middleware.ts`, after the session check, verify the session is second
   factor complete (`isSessionTwoFactorVerified` from `lib/mfa-token.ts`) and
   redirect to `login?mfa=1` otherwise.
2. Wrap protected pages in `TwoFactorGate`, or reinstate it on the login pages.
3. In `lib/admin-auth.ts`, restore the AAL2 / signed-cookie check.

`MFA_SETUP.md` history and all supporting libraries are still in the repo, so
this is a small, contained change.

---

## 7. Security notes

- TOTP secrets never touch this app's database — Supabase Auth stores them.
- Disabling 2FA requires an authenticated session (and the password to sign in
  again on a new device), so a bystander cannot turn it off.
- Phone/email code paths (currently dormant) hash codes with HMAC-SHA256, expire
  them after 10 minutes, allow one use and 5 wrong attempts, and rate-limit
  sends (30 s cooldown).
