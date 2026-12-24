# MASTER BUILD PROMPT — "Blazing-Class" Nigerian Ecommerce Store

> Copy everything below into a fresh AI coding session (or hand to a dev team) to build the
> same complete ecommerce system for another client. Replace every `[BRACKET]` with the new
> client's details. The prompt encodes every subsystem, rule and pitfall learned while
> building blazinggadgetshub.com.ng so the next build starts finished, not improvised.

---

## THE PROMPT

You are a senior full-stack engineer. Build a complete, production-ready ecommerce website
for **[CLIENT NAME]**, a Nigerian gadgets/electronics store, and take it from empty repo to
deployed live site. Work in this order: schema → backend logic → storefront → admin →
content → launch. Never ship placeholder states ("coming soon", empty sections) — if real
data is missing, seed realistic starter data and make every section degrade gracefully.

### 1. Business context (design every decision around this)

- Market: Nigeria. Currency: Naira (₦, formatted `₦395,000` with Intl.NumberFormat `en-NG`).
- Shoppers are price-sensitive, trust-conscious and WhatsApp-first. Trust signals must be
  everywhere: pay-on-delivery, verified in-stock, doorstep nationwide delivery, real phone
  number, "team calls to confirm before dispatch".
- Delivery rule (owner-set): **Lagos** deliveries can be paid on delivery; **every delivery
  outside Lagos requires a `10%` upfront payment** — balance paid when the order arrives.
  Keep the percentage in ONE exported constant (e.g. `OUTSIDE_LAGOS_UPFRONT_PERCENT`) and
  reuse it in the top notice marquee, checkout copy and policy pages so it can never drift.
- Support channels: phone + email + floating WhatsApp button (deep link `wa.me/<number>`
  with `?text=` prefilled enquiry per product).
- Owner is non-technical: everything editable (texts, prices, banners, notices, policies,
  SEO, delivery fees) must be changeable from the admin dashboard — no code deploys for copy.

### 2. Non-negotiables

1. **Brand system first**: define Tailwind tokens from the client palette (here: royal
   purple `#5B2E91` + champagne gold `#D4AF37`) with ramps (`brand-50…900`, `ink-*` neutrals).
   Never hardcode hex in components. Fonts: Inter (body) + Space Grotesk (display).
2. **Mobile-first**: every page must measure `scrollWidth === viewport` at 390px. Floating
   labels are the ONLY in-field text — a passed `placeholder` becomes a hint below the field,
   never rendered inside it (they collide otherwise).
3. **Real catalogue from day one**: seed ≥10 real products with Naira prices, stock counts,
   categories, descriptions and generated artwork so no section ever renders empty.
4. **Every form works end-to-end** and saves to the database even when third parties
   (email/SMS) are unconfigured — data loss is unacceptable.
5. Respect `prefers-reduced-motion` for every animation.

### 3. Stack

- Next.js 14 (App Router) + TypeScript, strict mode.
- Tailwind CSS with design tokens; framer-motion for reveals; lucide-react icons.
- Supabase: Postgres + Auth + Storage + Row Level Security everywhere.
- Vercel hosting; `sharp` for image rasterization; `server-only` service-role client for
  admin/checkout API routes.
- Payments: Paystack + Flutterwave (webhook + verify double-check), bank transfer with
  customer-submitted proof, cash-on-delivery/POD gated by settings.

### 4. Routes (information architecture)

Storefront: `/` `/products` (PLP with filters) `/products/[slug]` (PDP) `/categories`
`/categories/[slug]` `/deals` `/cart` `/checkout` `/order-confirmation/[orderNumber]`
`/order-lookup` `/account` `/account/login` `/account/reset-password` `/account/wishlist`
`/about` `/contact` `/faq` `/policies/[slug]`.
Admin: `/admin` dashboard, `/admin/products` (+ new/[id]), `/admin/orders/[orderId]`,
`/admin/inventory`, `/admin/categories`, `/admin/customers`, `/admin/messages`,
`/admin/coupons`, `/admin/payments`, `/admin/procurement`, `/admin/suppliers`,
`/admin/analytics`, `/admin/media`, `/admin/seo`, `/admin/storefront`, `/admin/settings`,
`/admin/login`.
Add 301 redirects for human-typed aliases: `/shop`, `/store` → `/products`; `/terms`,
`/privacy`, `/returns`, `/shipping`, `/warranty` → `/policies/*`; `/login`, `/register`,
`/signup` → `/account/login` (support `?mode=signup`).

### 5. Design system & homepage anatomy

Homepage section order (Correct-Gadgets-inspired): announcement strip → header → category
rail → hero slider → featured bento → trust badges → featured rail → categories → promo →
solutions → new arrivals → deals → best sellers → why-shop → testimonials → social proof →
newsletter → support strip → footer.

Required patterns:
- **Notice marquee** (from CG checkout): bullet-separated policy notices scrolling
  continuously on all breakpoints, pause on hover, `translateX(-50%)` loop with duplicated
  content, static fallback for reduced motion. Content = announcement + delivery notices.
- **Hero slider**: native track (`translate3d(calc(-index*100% + dragOffset))`, 700ms
  cubic-bezier(0.22,1,0.36,1)), autoplay ~6s, progress dots, round arrows, pointer drag with
  click-suppression after drag. Benefit-driven headlines per product category
  ("When NEPA leaves, your home stays on") — never raw product names.
- Horizontal product rails with scroll-snap + floating arrows; card hover lift + image zoom;
  bento grid for featured products; marquee trust strip; floating WhatsApp button.
- Header: announcement bar (marquee) → sticky header with logo, primary nav
  (Home/Deals/Support/Contact Us) with active underline, prominent search, wishlist/account/
  cart → "All Categories" mega-dropdown + scrollable category rail.
- Skeletons/loading states for every async section; empty states with clear next actions.

### 6. Data model (Supabase, all with RLS)

Core: `profiles` (role, phone — powers phone sign-in), `addresses`, `categories` (self-
referencing parent_id), `products`, `product_images`, `product_options`,
`product_option_values`, `product_variants`, `reviews`, `wishlist`.
Commerce: `orders`, `order_items`, `order_timeline`, `payments`, `delivery_records`,
`coupons`, `shipping_methods` (per-region fees), `order_item_costs`, `product_costs`,
`procurement_records`, `suppliers`, `supplier_products`.
Content/CMS: `site_settings` (single row: branding, contact, announcement bar, payment
toggles, delivery fees, SEO defaults), `page_content` (per-page JSON edited in admin),
`page_seo`, `seo_settings`, `promo_banners`, `hero_slides`, `testimonials`, `social_posts`,
`media`.
Engagement: `contact_messages` (status new/read), `subscribers` (newsletter),
`webhook_events` (idempotency), `admin_activity_logs`, `admin_allowlist`.
Stock rule: stock decrements inside a SECURITY DEFINER function `mark_order_paid(order_id,
provider, reference, …)` invoked by webhooks/verify — the API layer never updates stock
directly; cancellation/restock handled in the same function. RLS pattern: public SELECT on
catalog + settings; INSERT-anyone only for `contact_messages`; everything else admin-only
via `is_admin()` helper checking profiles.role + admin_allowlist.

### 7. Commerce engine rules

- Cart: context + localStorage persistence, variant-aware, live totals.
- Checkout: contact info → delivery (Lagos zones vs nationwide; fee from shipping_methods,
  free-above threshold) → payment method (Paystack, Flutterwave, bank transfer with proof
  upload/notes, POD if enabled & allowed) → coupon validation (percentage/fixed, min spend,
  usage caps) → order creation with order_number (`BGH-…`), timeline entries, stock
  reservation; **outside-Lagos orders enforce the upfront % rule in copy and (if POD)
  block/adjust flow**.
- Order lookup: order number + checkout email must both match (privacy).
- PDP: gallery with thumbnails, variant selection, stock badge, quantity stepper, Add to
  Cart + Buy Now + WhatsApp enquiry, delivery-fee-by-location selector, warranty/delivery
  panels, reviews with rating breakdown + "No customer reviews yet" empty state, related
  products by category.
- Emails on order events (provider-abstracted — see §9): order confirmation, payment
  confirmation, bank-transfer instructions, POD confirmation-call notice.

### 8. Payments

- Paystack + Flutterwave: initialize → redirect/inline → webhook (signature-verified,
  idempotent via webhook_events) → `payments.verify` fallback poll → mark_order_paid.
- Never trust client callbacks alone; verify server-side with secret key.
- Bank transfer: unique narration = order number; admin confirms in /admin/payments.
- POD: settings toggle + per-order admin confirmation; COD over ₦50,000 optional
  confirmation-call rule.

### 9. Transactional email (provider-abstracted, never a hard dependency)

`lib/email.ts` tries providers in order: Resend (`RESEND_API_KEY`) → SMTP
(`SMTP_*`/`GMAIL_USER`+`GMAIL_APP_PASSWORD`). Templates in `lib/email-templates.ts`
(branded HTML, Africa/Lagos times). Every send logs outcome; contact API returns
`{ emailDelivered }`; `/api/admin/integration-status` reports provider config so the admin
Messages page can show a live "delivery active / not configured" banner with the exact env
var names. **Every submission is saved to the DB first** — email is a notification, not the
system of record. Document setup steps (Resend domain verification, Gmail app password) in
DEPLOYMENT.md.

### 10. Auth & security

- Supabase Auth: email+password (with confirmation email flow), Google OAuth (feature-
  detected via `/api/auth/providers`), **sign-in with email OR phone number**: new
  `/api/auth/resolve-phone` (rate-limited, service-role) maps a profile's phone to its
  account email, then normal password sign-in; sign-up captures phone into metadata and the
  profile. Reset flow accepts phone too.
- Mandatory two-factor gate after password sign-in (`TwoFactorGate`, aal2 check) with
  enrollment path.
- Middleware protects `/admin/*` + `/account/*`; admin login uses allowlist + role check;
  admin signup endpoint gated.
- Public APIs: honeypot fields (newsletter), in-memory rate limits (phone lookup 8/min/IP),
  input validation everywhere; RLS is the real wall — never trust the client.
- Secrets only in Vercel env vars; `.env.example` documents every key; never commit values.

### 11. Admin dashboard (owner-operable)

Pattern: sidebar layout, stat cards, tables with search/filter/pagination, modals for
create/edit, toasts, `Button`/`Input` UI kit, optimistic updates + real APIs
(`/api/admin/*`). Areas: overview KPIs; products CRUD (variants, options, images incl.
multi-upload to Storage, cost/price, SEO fields); orders (status pipeline, timeline, payment
records, delivery fee override, invoice/cancel actions); inventory (stock adjustments with
history); categories (icons, banners, ordering); customers (profiles, orders, notes);
messages inbox (search, unread badges, reply-by-email, mark-as-read, email-delivery
banner); coupons CRUD; payments (confirm bank transfers, view gateway records);
procurement (auto-created from orders for supplier-sourced items); suppliers + supplier
product links; analytics (revenue, AOV, top products, traffic); media library; SEO editor
(per-page title/description/OG, sitemap ping); storefront content editor (edits the
`page_content` JSON per page with field forms); settings (branding, logo upload, contact,
announcement bar text/color/link, delivery fees per zone, upfront-% copy, payment toggles,
SEO defaults, Google verification/analytics/pixel ids).

### 12. SEO, performance, analytics

- Metadata API per page (title/description/canonical/OG), JSON-LD (Organization, WebSite
  SearchAction, Product with offers/availability), `sitemap.xml` (products/categories/
  policies), `robots.txt`, dynamic OG image.
- `next/image` everywhere with sizes; SVG allowed via config with CSP sandbox; font
  `display: swap`; lazy sections; minimal client JS (native sliders over libraries).
- GA4 + Meta Pixel wired from settings (admin-paste IDs), only rendered when configured.

### 13. Deployment & launch checklist

1. Supabase project → run migrations in order → seed starter catalogue/settings.
2. Vercel: env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `PAYSTACK_SECRET_KEY`,
   `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_WEBHOOK_HASH`, `RESEND_API_KEY` (or SMTP vars).
3. Domain + HTTPS; webhook URLs registered at Paystack/Flutterwave.
4. Verify: `tsc --noEmit` clean; `next build` green; crawl every internal link for 404s;
   mobile overflow audit (puppeteer script) scrollWidth===viewport on every route; form
   label/placeholder overlap audit clean; test contact form (DB row + email), test order
   with each payment method, webhook idempotency, phone sign-in, admin flows.
5. Post-launch: Lighthouse ≥ 90 mobile; monitor Vercel logs; replace seeded content with
   real photos/copy as the owner provides it.

### 14. Tone & copy rules

Benefit-driven Nigerian English: "Pay on delivery", "When NEPA leaves, your home stays on",
"Nationwide doorstep delivery", "Genuine sealed products · 7-day return window". Short
sentences. No jargon. Never promise what settings don't enable. Every claim the owner can't
honor must stay behind a settings toggle.

---

*End of master prompt. Keep this file in the repo and update it when a subsystem changes —
it is the client-duplication blueprint.*
