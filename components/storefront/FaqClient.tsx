'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, MessageCircle, Phone } from 'lucide-react';
import type { FaqContent } from '@/lib/storefront-content';
import type { SiteSettings } from '@/types';
import { buildWhatsAppUrl } from '@/lib/utils';

export function FaqClient({
  content,
  settings,
}: {
  content: FaqContent;
  settings?: SiteSettings;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const whatsappUrl =
    settings && settings.whatsapp_number
      ? buildWhatsAppUrl(settings, `Hello ${settings.site_name}, I have a question.`)
      : null;

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-12 lg:py-20">
      <div className="max-w-2xl mb-10">
        <p
          data-bg-field="eyebrow"
          className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-2"
        >
          {content.eyebrow}
        </p>
        <h1
          data-bg-field="title"
          className="font-display font-extrabold text-[32px] sm:text-[42px] leading-[1.1] tracking-tight text-text-primary mb-3"
        >
          {content.title}
        </h1>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8">
          <div className="bg-white rounded-2xl border border-border-subtle divide-y divide-border-subtle px-5 sm:px-7">
            {content.items.length === 0 ? (
              <p
                data-bg-field="emptyText"
                className="py-10 text-center text-[15px] text-text-secondary"
              >
                {content.emptyText}
              </p>
            ) : (
              content.items.map((item, idx) => {
                const open = openIdx === idx;
                return (
                  <div key={`${item.q}-${idx}`} className="py-4">
                    <button
                      type="button"
                      onClick={() => setOpenIdx(open ? null : idx)}
                      aria-expanded={open}
                      className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span
                        data-bg-field={`items.${idx}.q`}
                        className="font-display font-bold text-[16px] sm:text-[17px] text-text-primary"
                      >
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-text-secondary shrink-0 transition-transform ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden"
                        >
                          <p
                            data-bg-field={`items.${idx}.a`}
                            className="pt-2.5 text-[14px] text-text-secondary leading-relaxed whitespace-pre-line"
                          >
                            {item.a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <aside className="lg:col-span-4">
          <div className="rounded-2xl bg-royal_purple-soft/70 border border-royal_purple/10 p-6 space-y-4 sticky top-24">
            <h2
              data-bg-field="helpTitle"
              className="font-display font-bold text-[19px] text-text-primary"
            >
              {content.helpTitle}
            </h2>
            <p
              data-bg-field="helpBody"
              className="text-[14px] text-text-secondary leading-relaxed"
            >
              {content.helpBody}
            </p>
            <div className="flex flex-col gap-2.5">
              {settings?.contact_phone && (
                <a
                  href={`tel:${settings.contact_phone}`}
                  className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-white border border-border-subtle text-[14px] font-semibold text-text-primary hover:border-royal_purple/30 transition-colors"
                >
                  <Phone className="w-4 h-4 text-royal_purple" />
                  {settings.contact_phone}
                </a>
              )}
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-[#1FA855] hover:bg-[#178A45] text-white text-[14px] font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span data-bg-field="whatsappLabel">{content.whatsappLabel}</span>
                </a>
              )}
              <Link
                href="/contact"
                className="inline-flex items-center justify-center h-11 px-4 rounded-xl bg-royal_purple hover:bg-royal_purple-hover text-white text-[14px] font-semibold transition-colors"
              >
                <span data-bg-field="contactLabel">{content.contactLabel}</span>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
