'use client';

import React from 'react';
import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl, buildProductEnquiryMessage } from '@/lib/utils';
import type { SiteSettings } from '@/types';

interface WhatsAppButtonProps {
  settings: Pick<SiteSettings, 'whatsapp_number' | 'whatsapp_enquiry_template' | 'site_name'>;
  productTitle?: string;
  label?: string;
}

export function WhatsAppButton({ settings, productTitle, label }: WhatsAppButtonProps) {
  const message = productTitle
    ? buildProductEnquiryMessage(settings, productTitle)
    : buildProductEnquiryMessage(settings, 'your products');
  const url = buildWhatsAppUrl(settings, message);
  if (!url) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label || 'Chat with us on WhatsApp'}
      className={
        productTitle
          ? 'inline-flex items-center justify-center gap-2 h-13 px-6 rounded-xl bg-[#1FA855] hover:bg-[#178A45] text-white text-[15px] font-semibold transition-colors w-full sm:w-auto'
          : 'fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 h-12 pl-3.5 pr-4 rounded-full bg-[#1FA855] hover:bg-[#178A45] text-white text-[14px] font-semibold shadow-lg shadow-black/15 transition-transform hover:-translate-y-0.5'
      }
    >
      <MessageCircle className="w-5 h-5" />
      <span className={productTitle ? '' : 'hidden sm:inline'}>{label || (productTitle ? 'WhatsApp Enquiry' : 'Chat on WhatsApp')}</span>
    </a>
  );
}
