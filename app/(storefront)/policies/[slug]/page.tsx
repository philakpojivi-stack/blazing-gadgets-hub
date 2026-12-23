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
import { DELIVERY_ZONES } from '@/lib/delivery-zones';
import { formatCurrency } from '@/lib/utils';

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
  return {
    title: policy.title,
    description: `${policy.title} at Blazing Gadgets Hub.`,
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
                  {POLICY_LABELS[slug]}
                </Link>
              ))}
            </div>
          </div>
        </aside>

        <article className="lg:col-span-9 min-w-0 max-w-3xl">
          <div className="space-y-2 pb-6 border-b border-border-subtle mb-8">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple">
              Last Updated: {policy.updated}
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
            <section className="mt-10" aria-labelledby="delivery-rates-heading">
              <h2
                id="delivery-rates-heading"
                className="mb-2 font-display font-bold text-[20px] text-text-primary"
              >
                Door Delivery Rates by Location
              </h2>
              <p className="mb-4 text-[14px] leading-relaxed text-text-secondary">
                Door delivery is charged once per order based on your delivery state. Pickup in
                Lagos is free.
              </p>
              <div className="overflow-x-auto rounded-2xl border border-border-subtle">
                <table className="w-full min-w-[560px] text-left text-[13.5px]">
                  <thead className="bg-soft_lavender_grey text-text-primary">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Location
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Door delivery fee
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Estimated delivery
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Free delivery from
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {DELIVERY_ZONES.map((zone) => (
                      <tr key={zone.id} className="border-t border-border-subtle">
                        <th
                          scope="row"
                          className="px-4 py-3 font-semibold text-text-primary"
                        >
                          {zone.label}
                        </th>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-royal_purple">
                          {formatCurrency(zone.price, '₦', 'NGN')}
                        </td>
                        <td className="px-4 py-3 text-text-secondary">
                          {zone.estimatedDelivery}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-text-secondary">
                          {formatCurrency(zone.freeShippingThreshold, '₦', 'NGN')}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-border-subtle">
                      <th scope="row" className="px-4 py-3 font-semibold text-text-primary">
                        Pickup (Lagos)
                      </th>
                      <td className="px-4 py-3 font-semibold text-success">Free</td>
                      <td className="px-4 py-3 text-text-secondary">
                        Confirmed after order review
                      </td>
                      <td className="px-4 py-3 text-text-secondary">—</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-[12.5px] leading-relaxed text-text-secondary">
                Fees are shown in Naira and added once per order. Delivery timelines start after
                order confirmation. Cash on Delivery over ₦50,000, and every delivery outside Lagos,
                requires a 10% confirmation deposit at checkout.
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
