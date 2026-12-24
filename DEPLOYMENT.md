# Deployment Guide — Blazing Gadgets Hub

Target stack: **Vercel** (Next.js 14) + **Supabase** (Postgres/Auth/Storage).

Domain: `https://blazinggadgetshub.com.ng`

---

## 1. Supabase setup

1. Use the existing Account Project (`ohylryrmyvzcevtthwsn`) or create a new project.
2. Apply migrations in order from `supabase/migrations/`:
   - `001_initial_schema.sql`
   - `002_fix_shared_schema.sql` (only for a dedicated project — **never** apply to the WACRM shared project)
   - `003_admin_allowlist.sql`
   - `004_page_content.sql`
   - `005_blazing_gadgets_hub.sql`
   - `006_nigerian_commerce_hardening.sql`
   - `007_brand_defaults_and_features.sql`
   - `007_paystack_integration.sql`
   - `008_blazing_category_reconciliation.sql`
3. Confirm RLS is enabled on all public tables.
4. Insert the permanent admin:

```sql
insert into public.admin_allowlist (email, full_name)
values ('blazinggadgetshub@gmail.com', 'Blazing Gadgets Hub Admin')
on conflict (email) do nothing;
```

5. Authentication → URL Configuration:
   - Site URL: `https://blazinggadgetshub.com.ng`
   - Redirect URLs: `https://blazinggadgetshub.com.ng/auth/callback`, `https://blazinggadgetshub.com.ng/**`
   - Local: `http://localhost:3000/auth/callback`
6. Authentication → Providers → Google: add a valid Client ID/Secret and callback `https://<project-ref>.supabase.co/auth/v1/callback`. (The previous Google Client ID was deleted and must be replaced.)
7. Storage: create a public bucket for product/media images (e.g. `media`) and use the Media Library to upload.
8. Copy the project URL, anon key and service-role key for Vercel.

### Free-tier notes
- Supabase Free: 500 MB database, 1 GB file storage, 50k monthly active users, projects pause after ~1 week of inactivity. Upgrade to Pro (about $25/month) for production reliability, daily backups and no pausing.
- Keep image sizes reasonable; the free storage limit is consumed quickly by large product photos.

---

## 2. Vercel setup

1. Import the repository into Vercel.
2. Framework preset: Next.js. Build command `npm run build`, output default.
3. Add environment variables (Production + Preview):

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | service-role key (server only) |
| `NEXT_PUBLIC_SITE_URL` | `https://blazinggadgetshub.com.ng` |
| `PAYSTACK_SECRET_KEY` | Paystack secret key |
| `FLUTTERWAVE_SECRET_KEY` | Flutterwave secret key |
| `FLUTTERWAVE_WEBHOOK_HASH` | Flutterwave webhook secret hash |

4. Deploy. Add the custom domain in Vercel → Domains and point DNS as instructed (A/CNAME). HTTPS is issued automatically.
5. Set `NEXT_PUBLIC_SITE_URL` to the final HTTPS domain before enabling payments, because payment callbacks and order links are built from it.

### Free-tier notes
- Vercel Hobby is free for personal/non-commercial use; a commercial store should use Pro (about $20/month) for team access, higher limits and commercial terms.
- Serverless function execution limits apply; payment webhooks and verification are lightweight and fit comfortably.

---

## 3. Payment configuration

### Paystack
1. Dashboard → Settings → API Keys → copy the **secret key** into `PAYSTACK_SECRET_KEY`.
2. Dashboard → Settings → Webhooks → add:
   `https://blazinggadgetshub.com.ng/api/payments/paystack/webhook`
3. Ensure the callback/redirect URL is the site domain (the app builds it from `NEXT_PUBLIC_SITE_URL`).
4. Redeploy after adding/changing keys.

### Flutterwave
1. Dashboard → Settings → API Keys → copy the **secret key** into `FLUTTERWAVE_SECRET_KEY`.
2. Dashboard → Settings → Webhooks → add:
   `https://blazinggadgetshub.com.ng/api/payments/flutterwave/webhook`
3. Set a **secret hash** and copy it into `FLUTTERWAVE_WEBHOOK_HASH`.
4. Redeploy.

### Bank transfer
- Add bank name, account name, account number and instructions in **Admin → Brand & Site Settings**.
- Customers see these details at checkout and on the order confirmation page.
- Orders stay **awaiting payment** until an admin verifies the transfer in **Admin → Payments** or **Admin → Orders**. Uploaded receipts are never treated as proof of payment.

### Test checklist after enabling a gateway
- Place a low-value live/test order and confirm the payment appears in admin.
- Replay the webhook to confirm duplicate handling is safe.
- Confirm stock decrements once and the order becomes Paid/Confirmed.
- Confirm a failed payment does not mark the order paid.

---

## 4. Email delivery (contact form + order notifications)

Contact form enquiries, new-order alerts and bank-transfer submissions are emailed to the
business inbox (`contact_email` in **Admin → Brand & Settings**, default
`blazinggadgetshub@gmail.com`). Every message is also saved in the `contact_messages`
table and visible under **Admin → Messages**, so an email outage never loses an enquiry.

Delivery activates as soon as ONE of these is set in Vercel → Settings → Environment
Variables (Production) **and** the project is redeployed:

### Option A — Resend (recommended, ~2 minutes)

1. Create a free account at https://resend.com using `blazinggadgetshub@gmail.com`.
2. API Keys → Create API Key → copy the `re_...` value.
3. In Vercel add environment variable `RESEND_API_KEY` = that key.
4. Redeploy (or push to main). Done — emails now deliver to the Gmail inbox.
   Without a verified domain Resend delivers from `onboarding@resend.dev` and only to
   the Resend account owner's own address — exactly the "receive it in my email" case.
5. Optional, later: verify `blazinggadgetshub.com.ng` in Resend → Domains, then set
   `EMAIL_FROM` = `Blazing Gadgets Hub <noreply@blazinggadgetshub.com.ng>` so mail
   comes from your own domain and can reach any customer.
6. Optional: set `ORDER_NOTIFICATION_EMAIL` to forward to a different inbox.

### Option B — Gmail SMTP with an App Password

1. On the Google account: Security → 2-Step Verification (enable if off).
2. Security → App passwords → create one for "Mail".
3. In Vercel add: `GMAIL_USER` = `blazinggadgetshub@gmail.com`,
   `GMAIL_APP_PASSWORD` = the 16-character app password.
4. Redeploy.

**Verify it works:** submit the live contact form once — the API responds with
`{"success":true,"emailDelivered":true}` and the message arrives in the inbox.
Admin → Messages shows the same enquiry with an "Email delivery active" banner.

## 4. Domain and email

- Point `blazinggadgetshub.com.ng` (and `www`) to Vercel.
- Set up business email separately if required; do not invent an email in the store settings. Leave `contact_email` empty until a real mailbox exists.
- Update `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS domain.
- Verify `https://blazinggadgetshub.com.ng/sitemap.xml` and `/robots.txt`.
- Submit the sitemap to Google Search Console and add the verification meta value in **Admin → SEO & Analytics**.

---

## 5. Backups and operations

- Supabase Pro provides daily backups. On Free, schedule manual `pg_dump` backups or upgrade before launch.
- Export orders/customers CSV regularly from the admin.
- Keep `SUPABASE_SERVICE_ROLE_KEY` and payment keys in Vercel environment variables only.
- Rotate keys immediately if they are ever exposed.
- Monitor Vercel function logs and Supabase logs for payment/webhook errors.
- Restrict admin access to `blazinggadgetshub@gmail.com` unless another admin is deliberately added to `admin_allowlist`.

---

## 6. Go-live checklist

- [ ] Migrations applied and RLS verified
- [ ] Admin allowlist contains only the intended admin(s)
- [ ] Logo, favicon, contact phone, WhatsApp number and social links set in admin
- [ ] Bank transfer details set and verified
- [ ] Paystack and/or Flutterwave keys set; webhooks reachable
- [ ] Test payment verified end-to-end; duplicate webhook safe
- [ ] Real products, prices, images, specs and stock entered
- [ ] Real suppliers and sourcing costs entered (if dropshipping)
- [ ] Shipping methods and free-delivery thresholds reviewed
- [ ] Policies reviewed for the business
- [ ] SEO title/description/OG image/GA4/Search Console configured
- [ ] 375 / 768 / 1440 responsive spot check
- [ ] `npx tsc --noEmit` and `npm run build` pass
- [ ] QA/test data removed (orders, products, coupons, suppliers, test admin)

---

## Two-factor authentication (2FA) — not used

This store does **not** use two-factor authentication. Customer sign-in uses
email confirmation plus password (or Google). Admin sign-in uses the admin
allowlist plus password. No authenticator-app, email-code or SMS-code prompts
are shown at login.
