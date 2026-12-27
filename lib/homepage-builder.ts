import {
  normalizeHomepageLayout,
  type HomepageContent,
  type HomepageSectionId,
  type HomepageSectionSetting,
  type HomepageSectionSpacing,
} from '@/lib/storefront-content';
import type { HeroSlide, PromoBanner, SocialPost, Testimonial } from '@/types';

export type BuilderFieldKind =
  | 'text'
  | 'textarea'
  | 'url'
  | 'trust-badges'
  | 'string-list'
  | 'solutions'
  | 'why-items';

export interface BuilderFieldDef {
  /** Dot path inside HomepageContent, e.g. "featured.title" or "trustBadges". */
  path: string;
  label: string;
  kind?: BuilderFieldKind;
  placeholder?: string;
  hint?: string;
  rows?: number;
}

export interface BuilderFieldGroup {
  title: string;
  hint?: string;
  fields: BuilderFieldDef[];
  collapsible?: boolean;
}

export type BuilderEntityKind = 'heroSlides' | 'promo' | 'testimonials' | 'social';

export interface BuilderSectionSchema {
  groups: BuilderFieldGroup[];
  entity?: BuilderEntityKind;
}

export const BUILDER_SECTION_SCHEMAS: Record<HomepageSectionId, BuilderSectionSchema> = {
  hero: {
    entity: 'heroSlides',
    groups: [
      {
        title: 'Hero highlights',
        hint: 'Short reassurances shown beneath the hero buttons.',
        fields: [
          { path: 'hero.highlights', label: 'Highlights', kind: 'string-list' },
        ],
      },
      {
        title: 'Featured item button',
        hint: 'Button label shown on the automatic hero slides built from featured products.',
        fields: [{ path: 'hero.productCtaLabel', label: 'Button label' }],
      },
      {
        title: 'Secondary button',
        hint: 'The outlined button beside the primary hero button.',
        fields: [
          { path: 'hero.secondaryLabel', label: 'Button label' },
          { path: 'hero.secondaryHref', label: 'Button link', kind: 'url', placeholder: '#categories' },
        ],
      },
      {
        title: 'Default banner copy',
        hint: 'Used when a custom hero slide omits its own copy, or when there are no custom slides or featured product images.',
        collapsible: true,
        fields: [
          { path: 'hero.eyebrow', label: 'Eyebrow label' },
          { path: 'hero.title', label: 'Title line 1' },
          { path: 'hero.titleHighlight', label: 'Highlighted title words' },
          { path: 'hero.description', label: 'Description', kind: 'textarea', rows: 3 },
          { path: 'hero.primaryLabel', label: 'Primary button label' },
          { path: 'hero.primaryHref', label: 'Primary button link', kind: 'url' },
        ],
      },
    ],
  },
  trustBadges: {
    groups: [
      {
        title: 'Trust strip',
        hint: 'Icon + text highlights shown under the hero.',
        fields: [{ path: 'trustBadges', label: 'Trust badges', kind: 'trust-badges' }],
      },
    ],
  },
  featured: {
    groups: [
      {
        title: 'Section heading',
        fields: [
          { path: 'featured.eyebrow', label: 'Eyebrow' },
          { path: 'featured.title', label: 'Title' },
          { path: 'featured.subtitle', label: 'Subtitle', kind: 'textarea', rows: 2 },
          { path: 'featured.linkLabel', label: 'View all button label' },
        ],
      },
      {
        title: 'Empty state',
        hint: 'Only shown when the entire catalogue has no products yet.',
        collapsible: true,
        fields: [
          { path: 'featured.emptyTitle', label: 'Empty state title' },
          { path: 'featured.emptyText', label: 'Empty state text', kind: 'textarea', rows: 2 },
          { path: 'featured.emptyCtaLabel', label: 'Shop button label' },
          { path: 'featured.emptyWhatsappLabel', label: 'WhatsApp button label' },
        ],
      },
    ],
  },
  categories: {
    groups: [
      {
        title: 'Section heading',
        fields: [
          { path: 'categories.eyebrow', label: 'Eyebrow' },
          { path: 'categories.title', label: 'Title' },
          { path: 'categories.subtitle', label: 'Subtitle', kind: 'textarea', rows: 2 },
          { path: 'categories.linkLabel', label: 'Link label' },
        ],
      },
      {
        title: 'Empty state',
        hint: 'Only shown if no storefront categories exist yet.',
        collapsible: true,
        fields: [{ path: 'categories.emptyText', label: 'Empty state text', kind: 'textarea', rows: 2 }],
      },
    ],
  },
  promo: {
    entity: 'promo',
    groups: [
      {
        title: 'Banner eyebrow',
        fields: [{ path: 'promo.eyebrow', label: 'Eyebrow' }],
      },
    ],
  },
  solutions: {
    groups: [
      {
        title: 'Section heading',
        fields: [
          { path: 'solutions.eyebrow', label: 'Eyebrow' },
          { path: 'solutions.title', label: 'Title' },
          { path: 'solutions.intro', label: 'Intro text', kind: 'textarea', rows: 2 },
          { path: 'shopLinkLabel', label: 'Link label' },
        ],
      },
      {
        title: 'Shop-by-need cards',
        hint: 'Up to four cards are shown on the homepage.',
        fields: [{ path: 'solutions.items', label: 'Cards', kind: 'solutions' }],
      },
    ],
  },
  newArrivals: {
    groups: [
      {
        title: 'Section heading',
        fields: [
          { path: 'newArrivals.eyebrow', label: 'Eyebrow' },
          { path: 'newArrivals.title', label: 'Title' },
          { path: 'newArrivals.subtitle', label: 'Subtitle', kind: 'textarea', rows: 2 },
          { path: 'newArrivals.linkLabel', label: 'Link label' },
        ],
      },
    ],
  },
  deals: {
    groups: [
      {
        title: 'Section heading',
        fields: [
          { path: 'deals.eyebrow', label: 'Eyebrow' },
          { path: 'deals.title', label: 'Title' },
          { path: 'deals.description', label: 'Description', kind: 'textarea', rows: 2 },
          { path: 'deals.linkLabel', label: 'Link label' },
        ],
      },
    ],
  },
  bestSellers: {
    groups: [
      {
        title: 'Section heading',
        fields: [
          { path: 'bestSellers.eyebrow', label: 'Eyebrow' },
          { path: 'bestSellers.title', label: 'Title' },
          { path: 'bestSellers.linkLabel', label: 'Link label' },
        ],
      },
    ],
  },
  whyShop: {
    groups: [
      {
        title: 'Section heading & buttons',
        fields: [
          { path: 'whyShop.eyebrow', label: 'Eyebrow' },
          { path: 'whyShop.title', label: 'Title' },
          { path: 'whyShop.intro', label: 'Intro text', kind: 'textarea', rows: 3 },
          { path: 'whyShop.primaryLabel', label: 'Primary button label' },
          { path: 'whyShop.primaryHref', label: 'Primary button link', kind: 'url' },
          { path: 'whyShop.whatsappLabel', label: 'WhatsApp button label' },
        ],
      },
      {
        title: 'Reasons',
        hint: 'The first six reasons are shown on the homepage.',
        fields: [{ path: 'whyShop.items', label: 'Reasons', kind: 'why-items' }],
      },
    ],
  },
  testimonials: {
    entity: 'testimonials',
    groups: [
      {
        title: 'Section heading',
        fields: [
          { path: 'testimonials.eyebrow', label: 'Eyebrow' },
          { path: 'testimonials.title', label: 'Title' },
        ],
      },
    ],
  },
  social: {
    entity: 'social',
    groups: [
      {
        title: 'Section heading',
        fields: [
          { path: 'social.eyebrow', label: 'Eyebrow' },
          { path: 'social.title', label: 'Title' },
        ],
      },
    ],
  },
  newsletter: {
    groups: [
      {
        title: 'Newsletter block',
        fields: [
          { path: 'newsletter.eyebrow', label: 'Eyebrow' },
          { path: 'newsletter.title', label: 'Title' },
          { path: 'newsletter.body', label: 'Body', kind: 'textarea', rows: 3 },
          { path: 'newsletter.placeholder', label: 'Email placeholder' },
          { path: 'newsletter.buttonText', label: 'Button label' },
          { path: 'newsletter.consentLabel', label: 'Consent label', kind: 'textarea', rows: 2 },
          { path: 'newsletter.successText', label: 'Success message' },
        ],
      },
      {
        title: 'Email preview card copy',
        hint: 'Small text inside the decorative email illustration beside the signup form.',
        collapsible: true,
        fields: [
          { path: 'newsletter.mockupEyebrow', label: 'Preview eyebrow' },
          { path: 'newsletter.mockupTitle', label: 'Preview title' },
          { path: 'newsletter.mockupNote', label: 'Preview note' },
        ],
      },
    ],
  },
  support: {
    groups: [
      {
        title: 'Support strip',
        fields: [
          { path: 'support.eyebrow', label: 'Eyebrow' },
          { path: 'support.title', label: 'Title' },
          { path: 'support.body', label: 'Body', kind: 'textarea', rows: 3 },
          { path: 'support.primaryLabel', label: 'Primary button label' },
          { path: 'support.primaryHref', label: 'Primary button link', kind: 'url' },
          { path: 'support.whatsappLabel', label: 'WhatsApp button label' },
        ],
      },
    ],
  },
};

/** Reads a dot-path value from a nested object/array. */
export function getValueAtPath(root: unknown, path: string): unknown {
  let current: unknown = root;
  for (const segment of path.split('.')) {
    if (current === null || current === undefined) return undefined;
    if (Array.isArray(current)) {
      const index = Number(segment);
      current = Number.isInteger(index) ? current[index] : undefined;
    } else if (typeof current === 'object') {
      current = (current as Record<string, unknown>)[segment];
    } else {
      return undefined;
    }
    if (current === undefined) return undefined;
  }
  return current;
}

/** Immutably writes a dot-path value into a nested object/array. */
export function setValueAtPath<T>(root: T, path: string, value: unknown): T {
  const segments = path.split('.');
  const write = (node: unknown, index: number): unknown => {
    const segment = segments[index];
    const isLast = index === segments.length - 1;
    if (Array.isArray(node)) {
      const arrIndex = Number(segment);
      if (!Number.isInteger(arrIndex) || arrIndex < 0 || arrIndex >= node.length) {
        return node;
      }
      const next = node.slice();
      next[arrIndex] = isLast ? value : write(node[arrIndex], index + 1);
      return next;
    }
    const record =
      node !== null && typeof node === 'object' ? (node as Record<string, unknown>) : {};
    const next: Record<string, unknown> = { ...record };
    next[segment] = isLast ? value : write(record[segment], index + 1);
    return next;
  };
  return write(root, 0) as T;
}

export function patchHomepageLayout(
  content: HomepageContent,
  id: HomepageSectionId,
  patch: Partial<Pick<HomepageSectionSetting, 'visible' | 'spacing'>>
): HomepageContent {
  const sections = normalizeHomepageLayout(content.layout).map((section) =>
    section.id === id ? { ...section, ...patch } : section
  );
  return { ...content, layout: { sections } };
}

export function moveHomepageSection(
  content: HomepageContent,
  id: HomepageSectionId,
  direction: -1 | 1
): HomepageContent {
  const sections = normalizeHomepageLayout(content.layout).slice();
  const index = sections.findIndex((section) => section.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= sections.length) return content;
  const next = sections.slice();
  [next[index], next[target]] = [next[target], next[index]];
  return { ...content, layout: { sections: next } };
}

export function sectionHasEntityPanel(id: HomepageSectionId): BuilderEntityKind | null {
  return BUILDER_SECTION_SCHEMAS[id]?.entity ?? null;
}

export interface ParsedBuilderEntity {
  kind: 'heroSlide' | 'promo' | 'testimonial' | 'social';
  id: string | null;
}

export function parseBuilderEntity(value: string): ParsedBuilderEntity | null {
  const [kind, ...rest] = value.split(':');
  const id = rest.join(':') || null;
  if (kind === 'heroSlide') return { kind: 'heroSlide', id };
  if (kind === 'promo') return { kind: 'promo', id: null };
  if (kind === 'testimonial') return { kind: 'testimonial', id };
  if (kind === 'social') return { kind: 'social', id };
  return null;
}

/** Human-friendly breadcrumb for a selected field path. */
export function describeBuilderField(
  sectionId: HomepageSectionId,
  path: string
): { group: string; label: string } | null {
  const schema = BUILDER_SECTION_SCHEMAS[sectionId];
  if (!schema) return null;
  for (const group of schema.groups) {
    for (const field of group.fields) {
      if (field.path === path) return { group: group.title, label: field.label };
      if (path.startsWith(`${field.path}.`)) {
        const rest = path.slice(field.path.length + 1).split('.');
        if (/^\d+$/.test(rest[0])) {
          const itemNumber = Number(rest[0]) + 1;
          const prop = (rest[1] || '')
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .replace(/^./, (c) => c.toUpperCase());
          return {
            group: group.title,
            label: `${field.label.replace(/s$/, '')} ${itemNumber}${prop ? ` · ${prop}` : ''}`,
          };
        }
      }
    }
  }
  return null;
}

export interface HomepageAdminEntities {
  slides: HeroSlide[];
  banners: PromoBanner[];
  testimonials: Testimonial[];
  socialPosts: SocialPost[];
}

export const SECTION_SPACING_OPTIONS: Array<{ value: HomepageSectionSpacing; label: string }> = [
  { value: 'compact', label: 'Compact' },
  { value: 'normal', label: 'Normal' },
  { value: 'roomy', label: 'Roomy' },
];

/* --------------------------------------------------------------------------
 * Live-storefront selection rules for the homepage collections. These mirror
 * the public query filters in lib/data.ts so the builder preview stays in
 * sync with what customers actually see after each entity save.
 * ------------------------------------------------------------------------ */

export function activeHeroSlides(rows: HeroSlide[]): HeroSlide[] {
  return rows
    .filter((row) => row.is_active)
    .slice()
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
}

export function isPromoBannerLive(banner: PromoBanner, now = Date.now()): boolean {
  if (!banner.is_active) return false;
  if (banner.start_date && new Date(banner.start_date).getTime() > now) return false;
  if (banner.end_date && new Date(banner.end_date).getTime() < now) return false;
  return true;
}

export function pickLivePromoBanner(banners: PromoBanner[], now = Date.now()): PromoBanner | null {
  return banners.find((banner) => isPromoBannerLive(banner, now)) ?? null;
}

export function activeTestimonials(rows: Testimonial[]): Testimonial[] {
  return rows.filter((row) => row.is_active);
}

export function activeSocialPosts(rows: SocialPost[]): SocialPost[] {
  return rows
    .filter((row) => row.is_active)
    .slice()
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
}
