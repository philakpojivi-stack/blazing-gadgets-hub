# Blazing Gadgets Hub

Nigerian gadget and electronics store — **Smart Tech. Better Life.**

Production-ready storefront, checkout, customer accounts and admin back office built with Next.js 14 (App Router), TypeScript, Tailwind CSS and Supabase (PostgreSQL + Auth + Storage).

- Live domain: `https://blazinggadgetshub.com.ng`
- Support phone: `07068591426` (calls only)
- WhatsApp Business: `08155226707` (WhatsApp only)
- Primary admin: `blazinggadgetshub@gmail.com`

> Contact details, logo, social links, bank transfer details and payment keys are configured in the admin, not hard-coded. Never invent an email address, address or extra phone number.

---

## 1. What is included

### Storefront
- Homepage with announcement bar, sticky header, hero slides (or an editable default hero), trust badges, six primary categories, featured products, real best sellers, new arrivals, deals, audience-based “everyday solutions”, “why shop with us”, testimonials (admin-entered only), social posts, newsletter consent form and support strip.
- Product listing with category/brand/availability/price/rating filters, search, sorting, pagination and responsive grid (2 columns mobile, 3 at smaller desktop, 4 on large desktop).
- Product detail page with image gallery, Naira pricing, availability badges (**In Stock**, **Supplier Available**, **Out of Stock**), key features, specifications, use cases, compatibility, box contents, warranty/delivery information, FAQs, reviews and related products.
- Cart with persisted state and coupon validation; guest checkout or signed-in checkout.
- Payments: Paystack, Flutterwave and bank transfer with manual verification. All gateway payments are verified server-side.
- Order confirmation with secure token access, payment verification, bank transfer submission, status timeline and delivery information.
- Order lookup by order number + checkout email.
- Customer account: orders, addresses, wishlist and profile.
- Informational pages: About, Contact, FAQ, Shipping & Delivery, Returns & Refunds, Warranty, Privacy, Terms.
- SEO: editable meta/OG, canonical URLs, Product/Organisation structured data, `sitemap.xml`, `robots.txt`, GA4 and Search Console verification fields.

### Admin
- Dashboard KPIs and charts from live data.
- Products (CRUD, images, pricing, discounts, specs, FAQs, availability, stock).
- Orders (statuses Pending → Confirmed → Processing → Dispatched → Delivered, plus Cancelled/Returned; payment confirmation, tracking, timeline).
- Payments (gateway status, bank transfer payer/reference/proof, verification actions).
- Customers and admin allowlist.
- Suppliers, supplier sourcing links and profit estimates.
- Procurement records (auto-created for paid supplier-available items).
- Inventory adjustments and low-stock view.
- Coupons and promotions.
- Media library.
- Storefront editor (homepage, shop/product/cart/checkout/order copy, About/FAQ/Contact/Policies, header navigation, footer).
- Brand & site settings (logo, contact details, WhatsApp, bank transfer details, delivery notes, socials).
- SEO & analytics settings.
- CSV exports for orders/customers.

### Data & security
- Supabase Row Level Security on all public tables.
- Admin access controlled by `admin_allowlist`; `profiles.role` is kept in sync by triggers.
- Service-role operations only in server routes; the service-role key never reaches the browser.
- Server-side payment verification, webhook signature checks, idempotent order marking, atomic stock decrement and duplicate-order protection.
- Audit log for admin actions.
- Bank transfer receipts are treated as claims only — an admin must verify the transfer before an order is marked paid.

---

## 2. Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 14 App Router (server components + route handlers) |
| Language | TypeScript |
| Styling | Tailwind CSS (custom brand tokens) |
| UI icons | lucide-react |
| Motion | Framer Motion (minimal, meaningful) |
| Charts | Recharts |
| Backend | Supabase Postgres, Auth, Storage |
| Payments | Paystack, Flutterwave, bank transfer |
| Hosting | Vercel (recommended) + Supabase |

Brand tokens: Royal Purple `#5B2E91`, Champagne Gold `#D4AF37`, Soft Lavender Grey surfaces, Dark Charcoal `#1F1B24` text, white-dominant backgrounds. Inter body font, Manrope display font.

---

## 3. Project structure

```
app/
  (storefront)/        Storefront pages (home, products, cart, checkout, account, policies…)
  (admin)/admin/       Admin dashboard pages
  api/                 Route handlers (checkout, payments, webhooks, admin actions…)
  auth/                Supabase auth callback
components/
  storefront/          Storefront UI components
  admin/               Admin editors, forms and tables
  ui/                  Shared UI primitives
context/               Auth, cart and toast providers
lib/
  data.ts              Server-side reads (products, settings, page content…)
  commerce.ts          Quote/total calculation
  payments.ts          Paystack/Flutterwave helpers
  payment-service.ts   Paid-order finalisation
  admin-auth.ts        Admin guard and audit logging
  storefront-content.ts Editable page content defaults and types
  utils.ts             Currency, WhatsApp, availability and date helpers
supabase/migrations/   Database schema, RLS, functions and seed data
types/                 Shared TypeScript types
```

---

## 4. Local setup

### Prerequisites
- Node.js 20+
- npm
- Supabase CLI (for migrations)
- A Supabase project (this build uses the Account Project `ohylryrmyvzcevtthwsn`)

### Steps

```bash
git clone <repo-url>
cd Ecommerce
npm install
cp .env.example .env.local
# fill in the values described in section 5
npm run dev
```

Open `http://localhost:3000`.

### Database migrations

Apply migrations in order to a fresh project:

```bash
supabase link --project-ref <project-ref>
supabase db push
```

Or apply individual files with `supabase db query --remote=<ref> --yes -f supabase/migrations/<file>.sql`.

Migration order:

1. `001_initial_schema.sql` — core commerce schema
2. `002_fix_shared_schema.sql` — **do not apply to the WACRM shared project**
3. `003_admin_allowlist.sql` — admin allowlist, role sync, RLS
4. `004_page_content.sql` — editable page content table and policies
5. `005_blazing_gadgets_hub.sql` — Nigerian commerce fields, bank transfer, suppliers, procurement, brand defaults
6. `006_nigerian_commerce_hardening.sql` — payment/order hardening and RPCs
7. `007_brand_defaults_and_features.sql` — brand defaults and feature flags
8. `007_paystack_integration.sql` — Paystack payment fields
9. `008_blazing_category_reconciliation.sql` — six primary categories and subcategories

After migrations, insert the admin allowlist row (SQL editor or service role):

```sql
insert into public.admin_allowlist (email, full_name)
values ('blazinggadgetshub@gmail.com', 'Blazing Gadgets Hub Admin')
on conflict (email) do nothing;
```

Then sign up / sign in with that email. Admin status is granted automatically by the allowlist trigger.

---

## 5. Environment variables

Copy `.env.example` to `.env.local`.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key (safe for browser, RLS enforced) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for privileged reads/writes and payment RPCs |
| `NEXT_PUBLIC_SITE_URL` | Public site URL for payment callbacks, canonical URLs and sitemap |
| `PAYSTACK_SECRET_KEY` | Paystack secret key; also verifies webhook signatures. Blank = Paystack hidden |
| `FLUTTERWAVE_SECRET_KEY` | Flutterwave secret key. Blank = Flutterwave hidden |
| `FLUTTERWAVE_WEBHOOK_HASH` | Secret hash configured on the Flutterwave webhook |

Bank transfer account details are **not** environment variables. They are stored in `site_settings` and edited in **Admin → Brand & Site Settings**.

Never commit `.env.local`. Never expose `SUPABASE_SERVICE_ROLE_KEY` or payment secret keys to the browser.

---

## 6. Storefront editor

Everything customer-facing is editable from **Admin → Storefront Editor**:

- **Homepage** — hero slides, default hero copy, trust badges, section headings/empty states, deals promo eyebrow, solutions cards, “why shop” cards, testimonials/social headings, newsletter copy and consent text, support strip.
- **Shop, Cart & Checkout** — shop/deals/search/category page copy, product page labels and section headings, cart copy, checkout copy, order lookup/confirmation copy and bank transfer submission form labels.
- **About, FAQ, Contact & Policies** — full page content including values cards, CTA banner, help box, contact cards/form/success copy, all five policies and the policy sidebar/support text.
- **Header** — navigation links and header UI labels.
- **Footer** — description, link groups, payment badges and copyright line.

Content is stored in `public.page_content` as JSONB keyed by slug (`home`, `shop`, `product`, `cart`, `checkout`, `order`, `about`, `faq`, `contact`, `policies`, `navigation`, `footer`). Defaults live in `lib/storefront-content.ts`; missing keys are filled from defaults so old content never breaks after a new field is added.

---

## 7. Payments, delivery and suppliers

### Payments
- Checkout only shows gateways whose secret keys are configured.
- Paystack/Flutterwave payments are verified server-side (`/api/payments/verify` and webhooks).
- Bank transfer orders remain **awaiting payment** until an admin confirms the transfer in **Admin → Payments** or **Admin → Orders**.
- Payment records include references, gateway references, amounts, currency, payer and metadata.
- Never trust frontend success callbacks or uploaded receipts.

### Delivery
- Nationwide Nigeria.
- Shipping methods support flat state/city rates, free-delivery thresholds, pickup and manual quotes.
- Fulfilment statuses: Pending → Confirmed → Processing → Dispatched → Delivered, plus Cancelled/Returned.
- Tracking number and estimated window are recorded when set by an admin.

### Suppliers and dropshipping
- Suppliers store contact person, phone, email, WhatsApp, location, categories, reference, payment terms and delivery arrangements.
- Supplier-product links hold private cost, supplier SKU, availability note and preferred flag (admin only).
- Profit estimate = selling price − supplier cost − direct costs.
- When a paid order contains a supplier-available item, a procurement record is created automatically (idempotent per order item).
- Internal cost and supplier notes are never exposed to customers.

---

## 8. Testing

See [TESTING.md](./TESTING.md) for the QA matrix, automated Playwright checks and known untested paths.

Quick checks:

```bash
npx tsc --noEmit
npm run build
```

---

## 9. Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Vercel + Supabase setup, webhook URLs, environment variables, backups and free-tier limits.

---

## 10. Still required before go-live

These are business credentials/content that must come from the owner — the code is ready for them but does not fake them:

1. Paystack secret key and public checkout configuration.
2. Flutterwave secret key and webhook secret hash.
3. Business bank account name, number and bank for bank transfers.
4. Official logo (upload in Brand & Settings) and favicon.
5. Business address and opening hours (if published).
6. Instagram / Facebook / TikTok / YouTube URLs.
7. Google OAuth Client ID + Secret (current one is deleted) with redirect `https://<project-ref>.supabase.co/auth/v1/callback`.
8. Real product catalogue, prices, images, specifications, warranty terms and stock.
9. Real supplier records and sourcing costs.
10. GA4 measurement ID and Search Console verification value.
11. Final domain/DNS and HTTPS setup.

No product, price, review, testimonial, discount, supplier or availability data is fabricated in this repository. Empty states are shown until real data is entered.
