'use client';

import React from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { RevealHeading3D } from '@/components/storefront/AnimatedText3D';

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  linkLabel?: string;
  linkHref?: string;
  light?: boolean;
  align?: 'left' | 'center';
  /** Builder field base, e.g. "featured" -> featured.eyebrow / featured.title. */
  fieldBase?: string;
  /** Optional explicit builder paths when they differ from the field base. */
  eyebrowField?: string;
  titleField?: string;
  subtitleField?: string;
  linkField?: string | null;
}

/** Section header with eyebrow + display title + optional "See All →" link. */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  linkLabel,
  linkHref,
  light = false,
  align = 'left',
  fieldBase,
  eyebrowField,
  titleField,
  subtitleField,
  linkField,
}: SectionHeadingProps) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`mb-5 flex flex-col gap-3 sm:mb-7 sm:flex-row sm:items-end sm:justify-between ${
        align === 'center' ? 'text-center sm:flex-col sm:items-center' : ''
      }`}
    >
      <div className={align === 'center' ? 'max-w-2xl' : 'max-w-2xl'}>
        <p
          data-bg-field={eyebrowField || (fieldBase ? `${fieldBase}.eyebrow` : undefined)}
          className={`mb-1.5 inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] sm:text-[11px] ${
            light ? 'text-brand-300' : 'text-brand-600'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-px w-5 ${light ? 'bg-brand-300' : 'bg-brand-600'}`}
          />
          {eyebrow}
        </p>
        <RevealHeading3D
          as="h2"
          text={title}
          field={titleField || (fieldBase ? `${fieldBase}.title` : undefined)}
          className={`font-display text-section font-bold tracking-tight ${
            light ? 'text-white' : 'text-ink-900'
          }`}
        />
        {subtitle && (
          <p
            data-bg-field={subtitleField || (fieldBase ? `${fieldBase}.subtitle` : undefined)}
            className={`mt-2 max-w-2xl text-[13px] leading-relaxed sm:text-[14px] ${
              light ? 'text-white/70' : 'text-ink-500'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
      {linkLabel && linkHref && (
        <Link
          href={linkHref}
          data-bg-field={
            linkField === null
              ? undefined
              : linkField || (fieldBase ? `${fieldBase}.linkLabel` : undefined)
          }
          className={`group inline-flex w-fit shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[12.5px] font-semibold transition-colors sm:text-[13px] ${
            light
              ? 'text-brand-300 hover:text-white'
              : 'text-brand-700 hover:text-brand-600'
          }`}
        >
          {linkLabel}
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      )}
    </motion.div>
  );
}
