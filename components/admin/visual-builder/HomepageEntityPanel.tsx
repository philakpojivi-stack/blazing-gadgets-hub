'use client';

import React, { useMemo } from 'react';
import {
  isPromoBannerLive,
  pickLivePromoBanner,
  type BuilderEntityKind,
  type HomepageAdminEntities,
  type ParsedBuilderEntity,
} from '@/lib/homepage-builder';
import type { HomepageEntityAction, HomepageEntityTable } from '@/lib/storefront-admin';
import { EntityListEditor, type EntityFieldConfig } from '@/components/admin/visual-builder/EntityListEditor';
import type { HeroSlide, PromoBanner, SocialPost, Testimonial } from '@/types';

interface HomepageEntityPanelProps {
  kind: BuilderEntityKind;
  entities: HomepageAdminEntities;
  selectedEntity: ParsedBuilderEntity | null;
  onMutate: (
    table: HomepageEntityTable,
    action: HomepageEntityAction,
    id?: string | null,
    data?: Record<string, unknown>
  ) => Promise<unknown>;
}

const SLIDE_FIELDS: EntityFieldConfig[] = [
  { key: 'heading', label: 'Heading', required: true, placeholder: 'Short benefit-led headline' },
  { key: 'image_url', label: 'Image URL', required: true, placeholder: 'https://…' },
  { key: 'eyebrow', label: 'Eyebrow', placeholder: 'Featured · Brand' },
  { key: 'subheading', label: 'Subheading', type: 'textarea' },
  { key: 'cta_text', label: 'Primary button label', placeholder: 'Shop Now' },
  { key: 'cta_link', label: 'Primary button link', placeholder: '/products' },
  { key: 'secondary_cta_text', label: 'Secondary button label' },
  { key: 'secondary_cta_link', label: 'Secondary button link', placeholder: '#categories' },
  { key: 'image_alt', label: 'Image alt text' },
  { key: 'sort_order', label: 'Sort order', type: 'number' },
  { key: 'is_active', label: 'Show on homepage', type: 'checkbox' },
];

const BANNER_FIELDS: EntityFieldConfig[] = [
  { key: 'title', label: 'Headline', required: true },
  { key: 'subtitle', label: 'Subtitle', type: 'textarea' },
  { key: 'cta_text', label: 'Button label', placeholder: 'Shop the Edit' },
  { key: 'cta_link', label: 'Button link', placeholder: '/products' },
  { key: 'image_url', label: 'Background image URL' },
  { key: 'start_date', label: 'Start date (optional)', type: 'datetime' },
  { key: 'end_date', label: 'End date (optional)', type: 'datetime' },
  { key: 'is_active', label: 'Active', type: 'checkbox' },
];

const TESTIMONIAL_FIELDS: EntityFieldConfig[] = [
  { key: 'author_name', label: 'Customer name', required: true },
  { key: 'author_role', label: 'Role / location', placeholder: 'Lagos' },
  { key: 'quote', label: 'Quote', type: 'textarea', required: true },
  { key: 'rating', label: 'Rating (1–5)', type: 'number', min: 1, max: 5 },
  { key: 'is_active', label: 'Show on homepage', type: 'checkbox' },
];

const SOCIAL_FIELDS: EntityFieldConfig[] = [
  { key: 'image_url', label: 'Image URL', required: true, placeholder: 'https://…' },
  { key: 'caption', label: 'Caption', type: 'textarea' },
  { key: 'link_url', label: 'Link URL', placeholder: 'https://instagram.com/…' },
  { key: 'sort_order', label: 'Sort order', type: 'number' },
  { key: 'is_active', label: 'Show on homepage', type: 'checkbox' },
];

/**
 * Entity editors for the homepage sections whose items live in their own
 * tables (hero slides, promo banner, testimonials, social posts).
 */
export function HomepageEntityPanel({
  kind,
  entities,
  selectedEntity,
  onMutate,
}: HomepageEntityPanelProps) {
  const liveBanner = useMemo(() => pickLivePromoBanner(entities.banners), [entities.banners]);

  if (kind === 'heroSlides') {
    const blank = { ...SLIDE_BLANK, sort_order: String(entities.slides.length) };
    const focusId =
      selectedEntity?.kind === 'heroSlide' ? selectedEntity.id : null;
    return (
      <EntityListEditor<HeroSlide>
        table="hero_slides"
        title="Hero slides"
        description="Custom slides override the automatic featured-product hero."
        note="If no custom slide is active, the hero is built from your featured products using the editable hooks above. Add a custom slide only when you want to replace the featured products carousel."
        items={entities.slides}
        fields={SLIDE_FIELDS}
        blankValues={blank}
        summary={(item) => item.heading || 'Untitled slide'}
        meta={(item) =>
          `${item.is_active ? 'Active' : 'Inactive'} · Order ${item.sort_order ?? 0}`
        }
        addLabel="New hero slide"
        emptyText="No custom slides yet — the hero uses the featured items above."
        onMutate={onMutate}
        focusId={focusId}
      />
    );
  }

  if (kind === 'promo') {
    const focusId =
      selectedEntity?.kind === 'promo' ? liveBanner?.id ?? entities.banners[0]?.id ?? null : null;
    return (
      <EntityListEditor<PromoBanner>
        table="promo_banners"
        title="Promo banner"
        description="The dark offer strip shown between the category grid and Shop by Need."
        note="Only the newest active banner inside its start/end window is shown on the live homepage."
        items={entities.banners}
        fields={BANNER_FIELDS}
        blankValues={BANNER_BLANK}
        summary={(item) => item.title || 'Untitled banner'}
        meta={(item) =>
          isPromoBannerLive(item)
            ? 'Live now'
            : item.is_active
              ? 'Active but outside its schedule'
              : 'Inactive'
        }
        addLabel="New promo banner"
        emptyText="No promo banner exists yet. Add one to show the offer strip on the homepage."
        onMutate={onMutate}
        focusId={focusId}
      />
    );
  }

  if (kind === 'testimonials') {
    const focusId =
      selectedEntity?.kind === 'testimonial' ? selectedEntity.id : null;
    return (
      <EntityListEditor<Testimonial>
        table="testimonials"
        title="Testimonials"
        description="Customer quotes shown in the homepage testimonial grid."
        items={entities.testimonials}
        fields={TESTIMONIAL_FIELDS}
        blankValues={TESTIMONIAL_BLANK}
        summary={(item) => item.author_name || 'Unnamed customer'}
        meta={(item) => `${item.rating ?? 5}★ · ${item.is_active ? 'Active' : 'Inactive'}`}
        addLabel="New testimonial"
        emptyText="No testimonials yet. Add one to show the customer quotes section."
        onMutate={onMutate}
        focusId={focusId}
      />
    );
  }

  const focusId = selectedEntity?.kind === 'social' ? selectedEntity.id : null;
  const blank = { ...SOCIAL_BLANK, sort_order: String(entities.socialPosts.length) };
  return (
    <EntityListEditor<SocialPost>
      table="social_posts"
      title="Social gallery"
      description="Lifestyle / social images shown in the homepage social grid."
      items={entities.socialPosts}
      fields={SOCIAL_FIELDS}
      blankValues={blank}
      summary={(item) => item.caption || 'Social post'}
      meta={(item) =>
        `${item.is_active ? 'Active' : 'Inactive'} · Order ${item.sort_order ?? 0}`
      }
      addLabel="New social post"
      emptyText="No social posts yet. Add one to show the social gallery section."
      onMutate={onMutate}
      focusId={focusId}
    />
  );
}

const SLIDE_BLANK: Record<string, unknown> = {
  heading: '',
  image_url: '',
  eyebrow: '',
  subheading: '',
  cta_text: 'Shop Now',
  cta_link: '/products',
  secondary_cta_text: '',
  secondary_cta_link: '',
  image_alt: '',
  sort_order: '0',
  is_active: true,
};

const BANNER_BLANK: Record<string, unknown> = {
  title: '',
  subtitle: '',
  cta_text: 'Shop the Edit',
  cta_link: '/products',
  image_url: '',
  start_date: '',
  end_date: '',
  is_active: true,
};

const TESTIMONIAL_BLANK: Record<string, unknown> = {
  author_name: '',
  author_role: '',
  quote: '',
  rating: '5',
  is_active: true,
};

const SOCIAL_BLANK: Record<string, unknown> = {
  image_url: '',
  caption: '',
  link_url: '',
  sort_order: '0',
  is_active: true,
};
