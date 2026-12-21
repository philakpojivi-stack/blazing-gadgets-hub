import React from 'react';
import type { Metadata } from 'next';
import { getPageContent, getSiteSettings } from '@/lib/data';
import {
  DEFAULT_CONTACT_CONTENT,
  type ContactContent,
} from '@/lib/storefront-content';
import { ContactClient } from '@/components/storefront/ContactClient';

export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Contact Us',
  description:
    'Reach Blazing Gadgets Hub for product enquiries, availability checks, shopping assistance and order support by phone, WhatsApp, email or contact form.',
  alternates: { canonical: '/contact' },
};

export default async function ContactPage() {
  const [settings, content] = await Promise.all([
    getSiteSettings(),
    getPageContent<ContactContent>('contact', DEFAULT_CONTACT_CONTENT),
  ]);

  return <ContactClient settings={settings} content={content} />;
}
