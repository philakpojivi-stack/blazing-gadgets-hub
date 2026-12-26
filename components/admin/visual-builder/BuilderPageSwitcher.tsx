'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  CreditCard,
  HelpCircle,
  Home,
  Info,
  LayoutPanelTop,
  Mail,
  Menu,
  PanelBottom,
  Settings,
  Shield,
  ShoppingBag,
  Store,
  Tag,
  Truck,
} from 'lucide-react';
import {
  SITE_PAGES,
  SITE_PAGE_GROUPS,
  type SitePageDef,
  type SitePageGroup,
  type SitePageId,
} from '@/lib/site-builder';

const PAGE_ICONS: Record<SitePageDef['icon'], React.ComponentType<{ className?: string }>> = {
  home: Home,
  shop: Store,
  tag: Tag,
  cart: ShoppingBag,
  card: CreditCard,
  truck: Truck,
  info: Info,
  help: HelpCircle,
  mail: Mail,
  shield: Shield,
  menu: Menu,
  footer: PanelBottom,
  settings: Settings,
};

interface BuilderPageSwitcherProps {
  activePage: SitePageId;
  onPageChange: (page: SitePageId) => void;
}

export function BuilderPageSwitcher({
  activePage,
  onPageChange,
}: BuilderPageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = SITE_PAGES.find((page) => page.id === activePage) ?? SITE_PAGES[0];
  const CurrentIcon = PAGE_ICONS[current.icon];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex h-9 max-w-[190px] cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-white px-2.5 text-[12.5px] font-semibold text-text-primary transition-colors hover:border-royal_purple/50 hover:text-royal_purple"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-royal_purple-soft text-royal_purple">
          <CurrentIcon className="h-3.5 w-3.5" />
        </span>
        <span className="truncate">{current.label}</span>
        <ChevronDown
          className={`ml-auto h-3.5 w-3.5 shrink-0 text-text-secondary transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-[calc(100%+6px)] z-50 max-h-[min(76vh,620px)] w-[300px] overflow-y-auto rounded-2xl border border-border-subtle bg-white p-2 shadow-[0_28px_70px_-24px_rgba(31,27,36,0.5)]"
        >
          <div className="flex items-center gap-2 px-2 pb-2 pt-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-text-secondary">
            <LayoutPanelTop className="h-3.5 w-3.5 text-royal_purple" />
            Edit any page or global section
          </div>
          {SITE_PAGE_GROUPS.map((group: SitePageGroup) => {
            const pages = SITE_PAGES.filter((page) => page.group === group);
            if (pages.length === 0) return null;
            return (
              <div key={group} className="mb-2 last:mb-0">
                <p className="px-2 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.12em] text-text-secondary/80">
                  {group}
                </p>
                <div className="space-y-0.5">
                  {pages.map((page) => {
                    const Icon = PAGE_ICONS[page.icon];
                    const selected = page.id === activePage;
                    return (
                      <button
                        key={page.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpen(false);
                          if (page.id !== activePage) onPageChange(page.id);
                        }}
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors ${
                          selected
                            ? 'bg-royal_purple text-white'
                            : 'text-text-primary hover:bg-ink-50'
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                            selected
                              ? 'bg-white/15 text-white'
                              : 'bg-royal_purple-soft text-royal_purple'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-semibold">
                            {page.label}
                          </span>
                          <span
                            className={`block truncate text-[10.5px] ${
                              selected ? 'text-white/70' : 'text-text-secondary'
                            }`}
                          >
                            {page.livePath}
                          </span>
                        </span>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
