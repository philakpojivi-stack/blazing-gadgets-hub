'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AutoSaveStatus } from '@/components/admin/AutoSaveStatus';
import { useToast } from '@/context/ToastContext';
import { useAutoSave } from '@/hooks/useAutoSave';
import { readDraft } from '@/lib/admin-drafts';
import { saveStorefrontContent } from '@/lib/storefront-admin';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  DEFAULT_NAVIGATION_CONTENT,
  mergePageContent,
  type NavigationContent,
} from '@/lib/storefront-content';

const DRAFT_KEY = 'bg_draft_v1_storefront_navigation';

export function NavigationEditor() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [links, setLinks] = useState<NavigationContent['links']>(
    DEFAULT_NAVIGATION_CONTENT.links
  );
  const [primaryLinks, setPrimaryLinks] = useState<NavigationContent['primaryLinks']>(
    DEFAULT_NAVIGATION_CONTENT.primaryLinks
  );
  const [ui, setUi] = useState<NavigationContent['ui']>(DEFAULT_NAVIGATION_CONTENT.ui);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const draft = readDraft<NavigationContent>(DRAFT_KEY);
      if (!isSupabaseConfigured()) {
        if (active && draft) {
          setLinks(draft.links);
          setPrimaryLinks(draft.primaryLinks ?? DEFAULT_NAVIGATION_CONTENT.primaryLinks);
          setUi({ ...DEFAULT_NAVIGATION_CONTENT.ui, ...draft.ui });
        }
        setLoading(false);
        return;
      }
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('page_content')
          .select('content')
          .eq('slug', 'navigation')
          .maybeSingle();
        if (error) throw error;
        if (active) {
          const merged = mergePageContent<NavigationContent>(
            DEFAULT_NAVIGATION_CONTENT,
            draft ?? data?.content ?? null
          );
          setLinks(merged.links);
          setPrimaryLinks(merged.primaryLinks);
          setUi(merged.ui);
        }
      } catch (err) {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'Could not load navigation',
            'error'
          );
          if (draft) {
            setLinks(draft.links);
            setPrimaryLinks(draft.primaryLinks ?? DEFAULT_NAVIGATION_CONTENT.primaryLinks);
            setUi({ ...DEFAULT_NAVIGATION_CONTENT.ui, ...draft.ui });
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [showToast]);

  const updateLink = (index: number, patch: Partial<{ label: string; href: string }>) => {
    setLinks((prev) =>
      prev.map((link, idx) => (idx === index ? { ...link, ...patch } : link))
    );
  };

  const updatePrimaryLink = (
    index: number,
    patch: Partial<{ label: string; href: string }>
  ) => {
    setPrimaryLinks((prev) =>
      prev.map((link, idx) => (idx === index ? { ...link, ...patch } : link))
    );
  };

  const navigationContent = useMemo<NavigationContent>(
    () => ({ links, primaryLinks, ui }),
    [links, primaryLinks, ui]
  );

  const auto = useAutoSave<NavigationContent>({
    storageKey: DRAFT_KEY,
    value: navigationContent,
    enabled: !loading,
    save: (value) => saveStorefrontContent('navigation', 'Navigation', value),
  });

  const saveNavigation = async () => {
    setSaving(true);
    try {
      const ok = await auto.saveNow();
      if (ok) showToast('Header navigation saved', 'success');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-border-subtle shadow-card p-10 text-center text-[14px] text-text-secondary">
        Loading navigation…
      </div>
    );
  }

  return (
    <section className="bg-white rounded-xl border border-border-subtle shadow-card p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[22px] font-bold text-text-primary">Header Navigation</h2>
          <p className="text-[13px] text-text-secondary">
            Edit the links shown in the storefront header on desktop and mobile. Link URLs can be
            paths like <code>/products</code> or query links like{' '}
            <code>/products?category=power-and-solar-solutions</code>.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Button
            type="button"
            variant="primary"
            isLoading={saving}
            onClick={() => void saveNavigation()}
          >
            <Save className="w-4 h-4" />
            Save Navigation
          </Button>
          <AutoSaveStatus
            status={auto.status}
            error={auto.error}
            onRetry={() => void auto.saveNow()}
          />
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <h3 className="font-display text-[18px] font-bold text-text-primary">
            Desktop Primary Links
          </h3>
          <p className="text-[12px] text-text-secondary">
            The main row of links shown beside the logo on large screens.
          </p>
        </div>
        {primaryLinks.length === 0 && (
          <p className="text-[13px] text-text-secondary">
            No primary links. Add one below.
          </p>
        )}
        {primaryLinks.map((link, idx) => (
          <div key={idx} className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <div className="sm:w-56">
              <Input
                label="Link Label"
                value={link.label}
                onChange={(e) => updatePrimaryLink(idx, { label: e.target.value })}
              />
            </div>
            <div className="flex-1">
              <Input
                label="Link URL"
                value={link.href}
                onChange={(e) => updatePrimaryLink(idx, { href: e.target.value })}
              />
            </div>
            <button
              type="button"
              onClick={() => setPrimaryLinks((prev) => prev.filter((_, i) => i !== idx))}
              className="h-11 px-3 rounded-lg border border-border-subtle text-text-secondary hover:text-destructive hover:border-destructive/40 cursor-pointer inline-flex items-center justify-center"
              title="Remove link"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setPrimaryLinks((prev) => [...prev, { label: 'New Link', href: '/products' }])
          }
          className="text-[13px] font-medium text-royal_purple hover:underline cursor-pointer inline-flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" /> Add primary link
        </button>
      </div>

      <div className="space-y-3 pt-5 border-t border-border-subtle">
        <div>
          <h3 className="font-display text-[18px] font-bold text-text-primary">
            Mobile &amp; Quick Links
          </h3>
          <p className="text-[12px] text-text-secondary">
            Shown in the mobile menu drawer and the announcement-bar quick links.
          </p>
        </div>
        {links.length === 0 && (
          <p className="text-[13px] text-text-secondary">
            No navigation links. Add one below.
          </p>
        )}
        {links.map((link, idx) => (
          <div key={idx} className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <div className="sm:w-56">
              <Input
                label="Link Label"
                value={link.label}
                onChange={(e) => updateLink(idx, { label: e.target.value })}
              />
            </div>
            <div className="flex-1">
              <Input
                label="Link URL"
                value={link.href}
                onChange={(e) => updateLink(idx, { href: e.target.value })}
              />
            </div>
            <button
              type="button"
              onClick={() => setLinks((prev) => prev.filter((_, i) => i !== idx))}
              className="h-11 px-3 rounded-lg border border-border-subtle text-text-secondary hover:text-destructive hover:border-destructive/40 cursor-pointer inline-flex items-center justify-center"
              title="Remove link"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setLinks((prev) => [...prev, { label: 'New Link', href: '/products' }])}
          className="text-[13px] font-medium text-royal_purple hover:underline cursor-pointer inline-flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" /> Add navigation link
        </button>
      </div>

      <div className="space-y-4 pt-5 border-t border-border-subtle">
        <div>
          <h3 className="font-display text-[18px] font-bold text-text-primary">Header UI Labels</h3>
          <p className="text-[12px] text-text-secondary">
            Button and menu labels used in the header and mobile menu.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="View All Categories Label"
            value={ui.viewAllCategories}
            onChange={(e) => setUi((prev) => ({ ...prev, viewAllCategories: e.target.value }))}
          />
          <Input
            label="Shop by Category Label"
            value={ui.shopByCategory}
            onChange={(e) => setUi((prev) => ({ ...prev, shopByCategory: e.target.value }))}
          />
          <Input
            label="Sign In / Register Label"
            value={ui.signIn}
            onChange={(e) => setUi((prev) => ({ ...prev, signIn: e.target.value }))}
          />
          <Input
            label="My Account Label"
            value={ui.myAccount}
            onChange={(e) => setUi((prev) => ({ ...prev, myAccount: e.target.value }))}
          />
          <Input
            label="Wishlist Label"
            value={ui.wishlist}
            onChange={(e) => setUi((prev) => ({ ...prev, wishlist: e.target.value }))}
          />
          <Input
            label="Admin Link Label"
            value={ui.admin}
            onChange={(e) => setUi((prev) => ({ ...prev, admin: e.target.value }))}
          />
        </div>
      </div>
    </section>
  );
}
