import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getPageContent } from '@/lib/data';
import {
  DEFAULT_POLICIES_CONTENT,
  type PoliciesContent,
  type PolicySlug,
} from '@/lib/storefront-content';

export const revalidate = 0;

const POLICY_SLUGS: PolicySlug[] = ['shipping', 'returns', 'warranty', 'privacy', 'terms'];

const POLICY_LABELS: Record<PolicySlug, string> = {
  shipping: 'Shipping & Delivery',
  returns: 'Returns & Refunds',
  warranty: 'Warranty',
  privacy: 'Privacy Policy',
  terms: 'Terms & Conditions',
};

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const policies = await getPageContent<PoliciesContent>('policies', DEFAULT_POLICIES_CONTENT);
  const policy = policies[params.slug as PolicySlug];
  if (!policy || !policy.title) return { title: 'Policy Not Found' };
  const firstBody = policy.sections?.[0]?.body?.trim() || '';
  const description =
    firstBody.length > 0
      ? firstBody.replace(/\s+/g, ' ').slice(0, 155)
      : `${policy.title} for orders, delivery, and support at Blazing Gadgets Hub.`;
  return {
    title: policy.title,
    description,
    alternates: { canonical: `/policies/${params.slug}` },
  };
}

export default async function PolicyPage({ params }: { params: { slug: string } }) {
  const policies = await getPageContent<PoliciesContent>('policies', DEFAULT_POLICIES_CONTENT);
  if (!(POLICY_SLUGS as string[]).includes(params.slug)) notFound();
  const policy = policies[params.slug as PolicySlug];
  if (!policy) notFound();

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-10 lg:py-16">
      <nav aria-label="Breadcrumb" className="text-[12px] text-text-secondary mb-5">
        <Link href="/" className="hover:text-royal_purple">
          Home
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-text-primary font-medium">{policy.title}</span>
      </nav>

      <div className="grid lg:grid-cols-12 gap-8 lg:gap-12">
        <aside className="lg:col-span-3">
          <div className="rounded-2xl border border-border-subtle bg-white p-4 sticky top-24">
            <p className="px-2 pb-2 text-[12px] font-semibold uppercase tracking-wide text-text-secondary">
              {policies.sidebarTitle}
            </p>
            <div className="flex flex-col gap-1">
              {POLICY_SLUGS.map((slug) => (
                <Link
                  key={slug}
                  href={`/policies/${slug}`}
                  className={`px-3 py-2 rounded-lg text-[14px] font-medium transition-colors ${
                    slug === params.slug
                      ? 'bg-royal_purple text-white'
                      : 'text-text-secondary hover:bg-soft_lavender_grey hover:text-text-primary'
                  }`}
                >
                  {policies[slug]?.title || POLICY_LABELS[slug]}
                </Link>
              ))}
            </div>
          </div>
        </aside>

        <article className="lg:col-span-9 min-w-0 max-w-3xl">
          <div className="space-y-2 pb-6 border-b border-border-subtle mb-8">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple">
              {policies.lastUpdatedLabel || 'Last Updated:'} {policy.updated}
            </p>
            <h1 className="font-display font-extrabold text-[30px] sm:text-[38px] leading-tight tracking-tight text-text-primary">
              {policy.title}
            </h1>
          </div>

          <div className="space-y-8">
            {policy.sections.map((s, idx) => (
              <section key={`${s.heading}-${idx}`} className="space-y-2.5">
                <h2 className="font-display font-bold text-[20px] text-text-primary">
                  {s.heading}
                </h2>
                <p className="text-[15px] text-text-secondary leading-relaxed whitespace-pre-line">
                  {s.body}
                </p>
              </section>
            ))}
          </div>

          {params.slug === 'shipping' && (
            <section className="mt-10 space-y-2.5" aria-labelledby="delivery-rates-heading">
              <h2
                id="delivery-rates-heading"
                className="font-display font-bold text-[20px] text-text-primary"
              >
                Delivery Fees & Timeline
              </h2>
              <p className="text-[15px] leading-relaxed text-text-secondary">
                Delivery charges are calculated at checkout from your state route from Lagos and the
                items in your order. A single small or medium item is charged the route rate for
                your state; two or more small or medium items are charged double that rate. Heavy
                items in Appliances, Electronics and Solar &amp; Power (estimated at 15 kg or more)
                are charged ₦7,150 per item to Middle Belt / North Central states and ₦8,650 per
                item to Far North states, while other states charge the normal route rate per heavy
                item. The final delivery fee is confirmed before you complete your purchase, so
                there are no surprise charges.
              </p>
              <p className="text-[15px] leading-relaxed text-text-secondary">
                Delivery timelines begin after your order is confirmed and payment is received.
                Orders within Lagos are typically delivered in 1–2 business days, while other states
                and the FCT are usually delivered in 2–5 business days. Remote destinations may
                require additional time.
              </p>
              <p className="text-[15px] leading-relaxed text-text-secondary">
                For Pay on Delivery orders outside Lagos, the delivery fee is paid online by card
                before dispatch and the remaining balance is paid on delivery. Lagos Pay on Delivery
                orders are paid in full on delivery.
              </p>
            </section>
          )}

          <div className="mt-10 rounded-2xl bg-soft_lavender_grey p-5 text-[14px] text-text-secondary">
            {policies.support?.textBefore}{' '}
            <Link href={policies.support?.linkHref || '/contact'} className="font-semibold text-royal_purple hover:underline">
              {policies.support?.linkLabel || 'Contact our support team'}
            </Link>
            {policies.support?.textAfter}
          </div>
        </article>
      </div>
    </div>
  );
}
