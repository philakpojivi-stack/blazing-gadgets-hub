'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import type { HomepageContent, TrustBadge } from '@/lib/storefront-content';

const textareaClass =
  'w-full p-3 rounded-lg border border-border-subtle text-[14px] bg-white text-text-primary focus:outline-none focus:border-royal_purple';
const labelClass =
  'block text-[12px] uppercase tracking-[0.08em] text-text-secondary font-medium mb-1.5';

const TRUST_ICON_OPTIONS: { value: TrustBadge['icon']; label: string }[] = [
  { value: 'truck', label: 'Shipping Truck' },
  { value: 'shield', label: 'Shield / Warranty' },
  { value: 'refresh', label: 'Returns / Refresh' },
  { value: 'award', label: 'Award / Sparkles' },
  { value: 'globe', label: 'Package / Delivery' },
];

const smallBtn =
  'h-11 px-3 rounded-lg border border-border-subtle text-text-secondary hover:text-destructive hover:border-destructive/40 cursor-pointer inline-flex items-center justify-center shrink-0';
const addBtn = 'text-[13px] font-medium text-royal_purple hover:underline cursor-pointer inline-flex items-center gap-1';

function TextArea({
  label,
  value,
  onChange,
  rows = 2,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={textareaClass}
      />
    </div>
  );
}

function GroupTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="pt-4 border-t border-border-subtle first:pt-0 first:border-t-0">
      <h3 className="font-display text-[18px] text-text-primary">{title}</h3>
      {hint && <p className="text-[12px] text-text-secondary mt-0.5">{hint}</p>}
    </div>
  );
}

export function HomepageCopyEditor({
  value,
  onChange,
}: {
  value: HomepageContent;
  onChange: (next: HomepageContent) => void;
}) {
  const set = (patch: Partial<HomepageContent>) => onChange({ ...value, ...patch });

  const setSection = <K extends keyof HomepageContent>(
    key: K,
    patch: Partial<HomepageContent[K]>
  ) => {
    set({ [key]: { ...(value[key] as object), ...(patch as object) } } as Partial<HomepageContent>);
  };

  const gridSection = (
    key: 'categories' | 'featured' | 'newArrivals' | 'bestSellers' | 'deals',
    title: string
  ) => (
    <div className="space-y-4" key={key}>
      <GroupTitle title={title} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Eyebrow"
          value={value[key].eyebrow}
          onChange={(e) => setSection(key, { eyebrow: e.target.value })}
        />
        <Input
          label="Title"
          value={value[key].title}
          onChange={(e) => setSection(key, { title: e.target.value })}
        />
        <Input
          label="Link Label"
          value={value[key].linkLabel}
          onChange={(e) => setSection(key, { linkLabel: e.target.value })}
        />
        {'emptyText' in value[key] && (
          <Input
            label="Empty State Text"
            value={(value[key] as { emptyText: string }).emptyText}
            onChange={(e) => setSection(key, { emptyText: e.target.value } as never)}
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* HERO FALLBACK */}
      <div className="space-y-4">
        <GroupTitle
          title="Default Hero Banner"
          hint="Shown when there are no active hero slides. Adding an active hero slide replaces this banner."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Eyebrow Label"
            value={value.hero.eyebrow}
            onChange={(e) => setSection('hero', { eyebrow: e.target.value })}
          />
          <Input
            label="Title Line 1"
            value={value.hero.title}
            onChange={(e) => setSection('hero', { title: e.target.value })}
          />
          <Input
            label="Highlighted Title Words"
            value={value.hero.titleHighlight}
            onChange={(e) => setSection('hero', { titleHighlight: e.target.value })}
          />
          <Input
            label="Primary Button Label"
            value={value.hero.primaryLabel}
            onChange={(e) => setSection('hero', { primaryLabel: e.target.value })}
          />
          <Input
            label="Primary Button Link"
            value={value.hero.primaryHref}
            onChange={(e) => setSection('hero', { primaryHref: e.target.value })}
          />
          <Input
            label="Secondary Button Label"
            value={value.hero.secondaryLabel}
            onChange={(e) => setSection('hero', { secondaryLabel: e.target.value })}
          />
          <Input
            label="Secondary Button Link"
            value={value.hero.secondaryHref}
            onChange={(e) => setSection('hero', { secondaryHref: e.target.value })}
          />
        </div>
        <TextArea
          label="Description"
          rows={3}
          value={value.hero.description}
          onChange={(v) => setSection('hero', { description: v })}
        />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className={labelClass}>Highlight Points</label>
            <button
              type="button"
              className={addBtn}
              onClick={() =>
                setSection('hero', { highlights: [...value.hero.highlights, 'New highlight'] })
              }
            >
              <Plus className="w-3.5 h-3.5" /> Add highlight
            </button>
          </div>
          {value.hero.highlights.map((item, idx) => (
            <div key={idx} className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label={`Highlight ${idx + 1}`}
                  value={item}
                  onChange={(e) =>
                    setSection('hero', {
                      highlights: value.hero.highlights.map((h, i) =>
                        i === idx ? e.target.value : h
                      ),
                    })
                  }
                />
              </div>
              <button
                type="button"
                className={smallBtn}
                title="Remove highlight"
                onClick={() =>
                  setSection('hero', {
                    highlights: value.hero.highlights.filter((_, i) => i !== idx),
                  })
                }
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
        <div className="rounded-xl border border-border-subtle bg-background-secondary/30 p-4 space-y-4">
          <p className="text-[13px] font-semibold text-text-primary">Hero Side Panel</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Panel Eyebrow"
              value={value.hero.panelEyebrow}
              onChange={(e) => setSection('hero', { panelEyebrow: e.target.value })}
            />
            <Input
              label="Panel Title"
              value={value.hero.panelTitle}
              onChange={(e) => setSection('hero', { panelTitle: e.target.value })}
            />
          </div>
          <Input
            label="Panel Note"
            value={value.hero.panelNote}
            onChange={(e) => setSection('hero', { panelNote: e.target.value })}
          />
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className={labelClass}>Panel Items</label>
              <button
                type="button"
                className={addBtn}
                onClick={() =>
                  setSection('hero', {
                    panelItems: [...value.hero.panelItems, { title: 'New category', sub: '' }],
                  })
                }
              >
                <Plus className="w-3.5 h-3.5" /> Add item
              </button>
            </div>
            {value.hero.panelItems.map((item, idx) => (
              <div key={idx} className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label="Title"
                    value={item.title}
                    onChange={(e) =>
                      setSection('hero', {
                        panelItems: value.hero.panelItems.map((p, i) =>
                          i === idx ? { ...p, title: e.target.value } : p
                        ),
                      })
                    }
                  />
                </div>
                <div className="flex-1">
                  <Input
                    label="Subtitle"
                    value={item.sub}
                    onChange={(e) =>
                      setSection('hero', {
                        panelItems: value.hero.panelItems.map((p, i) =>
                          i === idx ? { ...p, sub: e.target.value } : p
                        ),
                      })
                    }
                  />
                </div>
                <button
                  type="button"
                  className={smallBtn}
                  title="Remove item"
                  onClick={() =>
                    setSection('hero', {
                      panelItems: value.hero.panelItems.filter((_, i) => i !== idx),
                    })
                  }
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* TRUST BADGES */}
      <div className="space-y-3">
        <GroupTitle title="Trust Badges" hint="Icon + text row below the hero." />
        <div className="flex justify-end">
          <button
            type="button"
            className={addBtn}
            onClick={() =>
              set({ trustBadges: [...value.trustBadges, { icon: 'shield', label: 'New Badge' }] })
            }
          >
            <Plus className="w-3.5 h-3.5" /> Add badge
          </button>
        </div>
        {value.trustBadges.length === 0 ? (
          <p className="text-[13px] text-text-secondary">
            No badges â€” the trust strip will be hidden on the storefront.
          </p>
        ) : (
          <div className="space-y-3">
            {value.trustBadges.map((badge, idx) => (
              <div key={idx} className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                <div className="sm:w-48">
                  <label className={labelClass}>Icon</label>
                  <select
                    value={badge.icon}
                    onChange={(e) =>
                      set({
                        trustBadges: value.trustBadges.map((b, i) =>
                          i === idx ? { ...b, icon: e.target.value as TrustBadge['icon'] } : b
                        ),
                      })
                    }
                    className="w-full h-11 px-3 rounded-lg border border-border-subtle text-[14px] bg-white"
                  >
                    {TRUST_ICON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1">
                  <Input
                    label="Badge Text"
                    value={badge.label}
                    onChange={(e) =>
                      set({
                        trustBadges: value.trustBadges.map((b, i) =>
                          i === idx ? { ...b, label: e.target.value } : b
                        ),
                      })
                    }
                  />
                </div>
                <button
                  type="button"
                  className={smallBtn}
                  title="Remove badge"
                  onClick={() => set({ trustBadges: value.trustBadges.filter((_, i) => i !== idx) })}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION HEADINGS */}
      <div className="space-y-5">
        <GroupTitle title="Product Section Headings" hint="Eyebrow, title, link label and empty-state text for each product grid." />
        <div className="grid grid-cols-1 gap-5">
          {gridSection('categories', 'Categories Section')}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Empty Grid Link Label"
              value={value.shopLinkLabel}
              onChange={(e) => set({ shopLinkLabel: e.target.value })}
            />
          </div>
          {gridSection('featured', 'Featured Products')}
          {gridSection('deals', 'Deals & Promotions')}
          {gridSection('bestSellers', 'Best Sellers')}
          {gridSection('newArrivals', 'New Arrivals')}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Promo Banner Eyebrow"
              value={value.promo.eyebrow}
              onChange={(e) => setSection('promo', { eyebrow: e.target.value })}
            />
          </div>
        </div>
      </div>

      {/* SOLUTIONS */}
      <div className="space-y-4">
        <GroupTitle title="Everyday Technology Solutions" hint="Audience-based solution cards." />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Eyebrow"
            value={value.solutions.eyebrow}
            onChange={(e) => setSection('solutions', { eyebrow: e.target.value })}
          />
          <Input
            label="Title"
            value={value.solutions.title}
            onChange={(e) => setSection('solutions', { title: e.target.value })}
          />
        </div>
        <TextArea
          label="Introduction"
          value={value.solutions.intro}
          onChange={(v) => setSection('solutions', { intro: v })}
        />
        <div className="flex items-center justify-between">
          <label className={labelClass}>Solution Cards</label>
          <button
            type="button"
            className={addBtn}
            onClick={() =>
              setSection('solutions', {
                items: [
                  ...value.solutions.items,
                  {
                    title: 'New Collection',
                    audience: 'For Everyone',
                    description: '',
                    linkLabel: 'Browse products',
                    href: '/products',
                  },
                ],
              })
            }
          >
            <Plus className="w-3.5 h-3.5" /> Add card
          </button>
        </div>
        {value.solutions.items.map((item, idx) => (
          <div
            key={idx}
            className="border border-border-subtle rounded-xl p-4 space-y-3 bg-background-secondary/30"
          >
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Input
                  label="Audience Label"
                  value={item.audience}
                  onChange={(e) =>
                    setSection('solutions', {
                      items: value.solutions.items.map((row, i) =>
                        i === idx ? { ...row, audience: e.target.value } : row
                      ),
                    })
                  }
                />
              </div>
              <button
                type="button"
                className={smallBtn}
                title="Remove card"
                onClick={() =>
                  setSection('solutions', {
                    items: value.solutions.items.filter((_, i) => i !== idx),
                  })
                }
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Card Title"
                value={item.title}
                onChange={(e) =>
                  setSection('solutions', {
                    items: value.solutions.items.map((row, i) =>
                      i === idx ? { ...row, title: e.target.value } : row
                    ),
                  })
                }
              />
              <Input
                label="Link Label"
                value={item.linkLabel}
                onChange={(e) =>
                  setSection('solutions', {
                    items: value.solutions.items.map((row, i) =>
                      i === idx ? { ...row, linkLabel: e.target.value } : row
                    ),
                  })
                }
              />
            </div>
            <Input
              label="Link URL"
              value={item.href}
              onChange={(e) =>
                setSection('solutions', {
                  items: value.solutions.items.map((row, i) =>
                    i === idx ? { ...row, href: e.target.value } : row
                  ),
                })
              }
            />
            <TextArea
              label="Description"
              value={item.description}
              onChange={(v) =>
                setSection('solutions', {
                  items: value.solutions.items.map((row, i) =>
                    i === idx ? { ...row, description: v } : row
                  ),
                })
              }
            />
          </div>
        ))}
      </div>

      {/* WHY SHOP */}
      <div className="space-y-4">
        <GroupTitle title="Why Shop With Us" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Eyebrow"
            value={value.whyShop.eyebrow}
            onChange={(e) => setSection('whyShop', { eyebrow: e.target.value })}
          />
          <Input
            label="Title"
            value={value.whyShop.title}
            onChange={(e) => setSection('whyShop', { title: e.target.value })}
          />
        </div>
        <div className="flex items-center justify-between">
          <label className={labelClass}>Reason Cards</label>
          <button
            type="button"
            className={addBtn}
            onClick={() =>
              setSection('whyShop', {
                items: [...value.whyShop.items, { title: 'New Reason', body: '' }],
              })
            }
          >
            <Plus className="w-3.5 h-3.5" /> Add reason
          </button>
        </div>
        {value.whyShop.items.map((item, idx) => (
          <div
            key={idx}
            className="border border-border-subtle rounded-xl p-4 space-y-3 bg-background-secondary/30"
          >
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Input
                  label="Title"
                  value={item.title}
                  onChange={(e) =>
                    setSection('whyShop', {
                      items: value.whyShop.items.map((row, i) =>
                        i === idx ? { ...row, title: e.target.value } : row
                      ),
                    })
                  }
                />
              </div>
              <button
                type="button"
                className={smallBtn}
                title="Remove reason"
                onClick={() =>
                  setSection('whyShop', {
                    items: value.whyShop.items.filter((_, i) => i !== idx),
                  })
                }
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <TextArea
              label="Body"
              value={item.body}
              onChange={(v) =>
                setSection('whyShop', {
                  items: value.whyShop.items.map((row, i) =>
                    i === idx ? { ...row, body: v } : row
                  ),
                })
              }
            />
          </div>
        ))}
      </div>

      {/* TESTIMONIALS & SOCIAL */}
      <div className="space-y-4">
        <GroupTitle title="Testimonials & Social Headings" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Testimonials Eyebrow"
            value={value.testimonials.eyebrow}
            onChange={(e) => setSection('testimonials', { eyebrow: e.target.value })}
          />
          <Input
            label="Testimonials Title"
            value={value.testimonials.title}
            onChange={(e) => setSection('testimonials', { title: e.target.value })}
          />
          <Input
            label="Social Eyebrow"
            value={value.social.eyebrow}
            onChange={(e) => setSection('social', { eyebrow: e.target.value })}
          />
          <Input
            label="Social Title"
            value={value.social.title}
            onChange={(e) => setSection('social', { title: e.target.value })}
          />
        </div>
      </div>

      {/* NEWSLETTER */}
      <div className="space-y-4">
        <GroupTitle title="Newsletter Section" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Eyebrow"
            value={value.newsletter.eyebrow}
            onChange={(e) => setSection('newsletter', { eyebrow: e.target.value })}
          />
          <Input
            label="Title"
            value={value.newsletter.title}
            onChange={(e) => setSection('newsletter', { title: e.target.value })}
          />
          <Input
            label="Email Placeholder"
            value={value.newsletter.placeholder}
            onChange={(e) => setSection('newsletter', { placeholder: e.target.value })}
          />
          <Input
            label="Button Text"
            value={value.newsletter.buttonText}
            onChange={(e) => setSection('newsletter', { buttonText: e.target.value })}
          />
          <Input
            label="Success Message"
            value={value.newsletter.successText}
            onChange={(e) => setSection('newsletter', { successText: e.target.value })}
          />
        </div>
        <TextArea
          label="Description"
          value={value.newsletter.body}
          onChange={(v) => setSection('newsletter', { body: v })}
        />
        <TextArea
          label="Consent Label"
          value={value.newsletter.consentLabel}
          onChange={(v) => setSection('newsletter', { consentLabel: v })}
        />
      </div>

      {/* SUPPORT STRIP */}
      <div className="space-y-4">
        <GroupTitle title="Support Strip" hint="Dark call-to-action strip near the bottom of the homepage." />
        <Input
          label="Title"
          value={value.support.title}
          onChange={(e) => setSection('support', { title: e.target.value })}
        />
        <TextArea
          label="Body"
          value={value.support.body}
          onChange={(v) => setSection('support', { body: v })}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Primary Button Label"
            value={value.support.primaryLabel}
            onChange={(e) => setSection('support', { primaryLabel: e.target.value })}
          />
          <Input
            label="Primary Button Link"
            value={value.support.primaryHref}
            onChange={(e) => setSection('support', { primaryHref: e.target.value })}
          />
          <Input
            label="WhatsApp Button Label"
            value={value.support.whatsappLabel}
            onChange={(e) => setSection('support', { whatsappLabel: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
}
