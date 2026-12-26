import type { Product } from '@/types';

/**
 * Shared copy helpers for product-backed hero slides. The builder uses these
 * as placeholders/fallbacks while the storefront renders admin overrides on
 * top of them.
 */
export function heroHook(product: Product): string {
  const slug = `${product.slug} ${product.title}`.toLowerCase();
  const cat = (product.category?.slug || '').toLowerCase();
  if (/power.?bank|powerbank/.test(slug) || cat === 'power-banks-and-chargers') {
    if (/charger|gan|adapter/.test(slug)) return 'One charger every device fully charged';
    return 'Power that outlasts the outage';
  }
  if (/inverter|solar|ups|stabil/.test(slug) || cat === 'solar-and-inverters') {
    return 'When NEPA leaves, your home stays on';
  }
  if (/laptop|notebook/.test(slug) || cat === 'laptops' || cat === 'laptop-computers') {
    return 'Work faster study smarter never fall behind';
  }
  if (/earbud|headphone|speaker|sound/.test(slug) || cat === 'headphones-and-earbuds') {
    return 'Big sound small budget zero wires';
  }
  if (/\btv\b|television|home theatre/.test(slug) || cat === 'tvs-and-home-theatre') {
    return 'Movie night, minus the generator noise';
  }
  if (/mifi|pocket wifi|mobile wifi|hotspot|portable wifi/.test(slug)) {
    return 'Fast Wi-Fi that goes wherever you go';
  }
  if (/router|broadband|\bwifi\b/.test(slug) || cat === 'routers-and-networking') {
    return 'Reliable Wi-Fi for every room';
  }
  if (/watch|wearable|\bband\b/.test(slug) || cat === 'smartwatches-and-wearables') {
    return 'Your health, your calls — right on your wrist';
  }
  if (/hub|dock|adapter/.test(slug) || cat === 'hubs-and-docking') {
    return 'One port a whole workstation';
  }
  if (/memory|sd card|flash|microsd/.test(slug) || cat === 'memory-cards-and-flash') {
    return 'Room for every photo, movie and memory';
  }
  if (/phone|smartphone|tablet/.test(slug) || cat === 'smartphones' || cat === 'tablets') {
    return 'A big screen, a long battery and zero excuses';
  }
  return product.title;
}

/** Keep product-backed hero copy short and clean (never dump a full spec sheet). */
export function heroSubheading(product: Product): string {
  const blurb = (product.short_description || '').replace(/\s+/g, ' ').trim();
  const looksLikeSpecs =
    blurb.length > 180 ||
    /(?:^|\s)(?:model|processor|cpu|ram|memory|storage|display|battery|operating system|graphics)\s*:/i.test(
      blurb
    );
  if (blurb && !looksLikeSpecs) return blurb;
  const brand = product.brand ? `${product.brand} ` : '';
  const category = (product.category?.name || 'gadget').toLowerCase();
  return `Genuine ${brand}${category} with verified stock, clear Naira pricing and fast nationwide delivery.`;
}

export function heroEyebrow(product: Product): string {
  return product.brand ? `Featured · ${product.brand}` : 'Featured';
}

export type HeroProductOverrideField = 'hook' | 'eyebrow' | 'subheading';

/** Dot path inside HomepageContent for one featured hero item's override. */
export function heroOverridePath(
  productId: string,
  field: HeroProductOverrideField
): string {
  return `heroProductOverrides.${productId}.${field}`;
}
