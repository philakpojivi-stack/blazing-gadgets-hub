# Testing Report — Blazing Gadgets Hub

Last verified: December 2026
Environment: Next.js 14 production build (`npm run build` + `next start -p 3000`), Supabase Account Project `ohylryrmyvzcevtthwsn`, Microsoft Edge via Playwright.

---

## 1. Automated checks

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Pass (exit 0) |
| `npm run build` | Pass |
| Storefront overflow at 375 / 768 / 1440 | Pass (0 px overflow on all tested pages) |
| Product grid columns | 2 at 375, 2 at 768, 4 at 1440 |
| Admin pages render correct `h1` at 375 / 768 / 1440 | Pass (15 pages) |
| Page errors during responsive run | 0 |
| Footer edit → storefront render → restore | Pass |
| Cart page title edit → storefront render → restore | Pass |
| Warranty policy tab present in Pages editor | Pass |
| Admin payments page shows bank transfer payer + reference | Pass (`QA Tester`, `QA-TRANSFER-REF-001`) |

### Pages covered by the responsive run
Storefront: `/`, `/products`, product detail, `/categories`, `/deals`, `/about`, `/contact`, `/faq`, `/policies/{shipping,returns,warranty,privacy,terms}`, `/order-lookup`, `/account/login`, `/admin/login`, `/cart`, `/checkout`.

Admin: `/admin`, `/admin/analytics`, `/admin/orders`, `/admin/payments`, `/admin/products`, `/admin/inventory`, `/admin/procurement`, `/admin/suppliers`, `/admin/categories`, `/admin/coupons`, `/admin/customers`, `/admin/media`, `/admin/storefront`, `/admin/settings`, `/admin/seo`.

---

## 2. End-to-end purchase flow (verified)

Product: QA test power bank, availability **Supplier Available**, stock 5.

1. Product appears on home, listing, search and detail pages.
2. Detail page shows Supplier Available badge, features, use cases and a WhatsApp link using the exact template:
   `Hello Blazing Gadgets Hub, I am interested in [Product Name]. Kindly confirm availability, current price and delivery options.`
3. Add to cart, cart drawer and cart page work; coupon applied at cart and checkout (₦2,500 discount).
4. Bank transfer checkout created order `ORD-10003` for ₦26,500 with a confirmation link.
5. Confirmation page displayed bank transfer details and the transfer submission form.
6. Customer submitted payer name, reference and note.
7. Admin confirmed payment in **Admin → Payments**.
8. Order became **Paid / Confirmed**; timeline recorded Order Placed → Awaiting Bank Transfer → Bank Transfer Submitted → Payment Verified.
9. Stock decremented 5 → 4 exactly once.
10. Procurement record `PROC-1001` created automatically for the supplier-linked item (cost ₦15,000 + direct ₦500).
11. Confirmation page then showed “Thank you! Your payment is confirmed.”, Payment Confirmed/Order Confirmed badges, discount line and timeline.
12. Admin payments/orders display the bank transfer payer name, reference and note.

---

## 3. Storefront editability verification

Verified in the admin storefront editor:

- Homepage: hero slides CRUD, default hero copy, trust badges, section headings/empty states, deals promo eyebrow, solutions cards, “why shop” cards, testimonials/social headings, newsletter copy + consent, support strip.
- Shop/Cart/Checkout/Order: shop headings and empty states, categories page copy, product page labels, cart copy, checkout copy, order lookup/confirmation copy and bank transfer form labels.
- About/FAQ/Contact/Policies: full page fields, help box, contact cards/form/success copy, all five policies including **Warranty**.
- Header: links and UI labels.
- Footer: description, link groups, payment badges, copyright.

Round-trip test: changed footer description and cart page title → saved → confirmed on storefront → restored original values. Persistence uses `page_content` with RLS (admin write, public read).

---

## 4. Security and data-integrity checks

- Payment confirmation requires server-side verification or an explicit admin bank-transfer confirmation.
- Uploaded bank receipts are not trusted as payment proof.
- Duplicate paid-order finalisation is idempotent; stock is decremented once.
- `payments` is SELECT-only for clients; order creation and payment marking use service-role RPCs.
- Admin routes guarded by `requireAdmin()`; admin pages rely on `is_admin()` RLS.
- Service-role and payment secret keys are server-only.
- Admin allowlist is the sole source of admin status; non-admin self-promotion is blocked.
- Coupon validation is server-side; invalid/expired codes are rejected.
- Newsletter and contact forms include honeypot/rate limiting.

---

## 5. Known limitations / not tested

- **Live card payments were not tested** because Paystack/Flutterwave secret keys were not available. The code paths exist and are server-verified, but a real test transaction must be run after keys are configured.
- Google sign-in is blocked by a deleted Google OAuth Client ID. Email/password auth works.
- Bank transfer was tested with QA bank details that were removed after testing.
- No real product/supplier data was entered, so best sellers and reviews remain empty by design.
- Email delivery (order notifications) is not implemented; the owner should add an email provider if required.
- SMS notifications are not implemented.
- Load/performance testing under heavy traffic was not performed.
- Accessibility was spot-checked (labels, focus states, semantic headings) but no full WCAG audit was run.

---

## 6. QA data cleanup

All temporary QA data was removed after testing:

- QA admin allowlist row and auth user (`qa.bgh@example.com`)
- QA customer profile (`lordphil6@gmail.com`) and QA order `ORD-10003` with items, payments, timeline, delivery records and procurement `PROC-1001`
- QA product, supplier, supplier link, coupon and media
- QA bank transfer settings and SEO verification value
- QA-created `page_content` rows (footer/cart) reverted to defaults

The legacy paid order `ORD-10001` was preserved.
