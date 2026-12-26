'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Fan,
  Laptop,
  Lightbulb,
  MessageCircle,
  Monitor,
  ShieldCheck,
  Snowflake,
  Sun,
  Zap,
} from 'lucide-react';
import { buildWhatsAppUrl } from '@/lib/utils';
import type { Product, SiteSettings } from '@/types';

export function isSolarOrInverterProduct(product: Product): boolean {
  const categorySlug = (product.category?.slug || '').toLowerCase();
  const haystack = [
    product.title,
    product.slug,
    product.short_description,
    product.category?.slug,
    product.category?.name,
    ...(product.tags || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  // Air conditioners, fridges, fans and other appliances can use an "inverter"
  // compressor/technology. They are cooling appliances, not solar/power
  // inverters, so never show the solar inverter engineering showcase on them.
  const applianceText = `${categorySlug} ${(product.title || '').toLowerCase()}`;
  if (
    categorySlug === 'air-conditioners' ||
    /\bair[\s-]?condition(?:er|ers|ing)?\b/.test(haystack) ||
    /\b(fridge|freezer|refrigerator|washing machine|standing fan|ceiling fan|rechargeable fan|solar fan)\b/.test(
      applianceText
    ) ||
    /\b(generator|petrol|diesel|stabilizer|voltage regulator|surge protector)\b/.test(
      applianceText
    ) ||
    /\b(camera|cctv|surveillance)\b/.test(applianceText)
  ) {
    return false;
  }

  return /\b(solar|inverter|hybrid|mppt|photovoltaic|pv|lithium|lifepo4|kva|kw|off-grid|backup power)\b/.test(
    haystack
  );
}

function findSpec(product: Product, pattern: RegExp): string | null {
  const match = (product.specifications || []).find(
    (s) => pattern.test(s.label) || pattern.test(s.value)
  );
  return match ? match.value : null;
}

function parseRatedWatts(product: Product): number {
  const text = `${product.title} ${product.short_description || ''} ${(product.specifications || [])
    .map((s) => `${s.label} ${s.value}`)
    .join(' ')}`;

  const wMatch = text.match(/(\d[\d,]*)\s*w\b/i);
  if (wMatch) {
    const val = Number(wMatch[1].replace(/,/g, ''));
    if (val >= 300 && val <= 50000) return val;
  }
  const kwMatch = text.match(/(\d+(?:\.\d+)?)\s*k(?:w|va)\b/i);
  if (kwMatch) {
    const val = Math.round(Number(kwMatch[1]) * 1000);
    if (val >= 300 && val <= 50000) return val;
  }
  return 3000;
}

interface ApplianceItem {
  id: string;
  label: string;
  watts: number;
  icon: React.ComponentType<{ className?: string }>;
  defaultOn: boolean;
}

const APPLIANCES: ApplianceItem[] = [
  { id: 'lights', label: '10× LED Bulbs', watts: 100, icon: Lightbulb, defaultOn: true },
  { id: 'tv', label: '55" Smart TV', watts: 120, icon: Monitor, defaultOn: true },
  { id: 'fans', label: '3× Ceiling Fans', watts: 210, icon: Fan, defaultOn: true },
  { id: 'laptops', label: 'Laptops & Wi-Fi', watts: 150, icon: Laptop, defaultOn: true },
  { id: 'fridge', label: 'Inverter Fridge', watts: 180, icon: Snowflake, defaultOn: true },
  { id: 'pump', label: '1HP Pumping / AC', watts: 950, icon: Zap, defaultOn: false },
];

export function SolarInverterShowcase({
  product,
  settings,
}: {
  product: Product;
  settings: SiteSettings;
}) {
  const ratedWatts = useMemo(() => parseRatedWatts(product), [product]);
  const [selectedAppliances, setSelectedAppliances] = useState<string[]>(() =>
    APPLIANCES.filter((a) => a.defaultOn).map((a) => a.id)
  );

  const systemVoltage =
    findSpec(product, /battery|system voltage|dc voltage/i) ||
    (product.title.match(/\b(12V|24V|48V)\b/i)?.[1]?.toUpperCase() ?? '24V');
  const pvInput =
    findSpec(product, /pv|solar input|mppt power/i) ||
    `${Math.round(ratedWatts * 1.33).toLocaleString()}W Max PV`;
  const ipRating =
    findSpec(product, /ip\s*\d+|ingress|protection rating/i) ||
    (product.title.match(/\b(IP\d{2})\b/i)?.[1]?.toUpperCase() ?? 'IP54 Dust & Splash');

  const totalLoadWatts = useMemo(
    () =>
      APPLIANCES.filter((a) => selectedAppliances.includes(a.id)).reduce(
        (sum, a) => sum + a.watts,
        0
      ),
    [selectedAppliances]
  );

  const loadPercent = Math.min(100, Math.round((totalLoadWatts / ratedWatts) * 100));
  const overloaded = totalLoadWatts > ratedWatts;

  const toggleAppliance = (id: string) => {
    setSelectedAppliances((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const whatsappSizingUrl = buildWhatsAppUrl(
    settings,
    `Hello ${settings.site_name}, I am viewing *${product.title}* and would like help sizing my solar panels & battery bank.`
  );

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5 }}
      className="space-y-6"
    >
      {/* 1. Engineering Hero Spec Grid (itel Solar style) */}
      <div className="rounded-2xl bg-gradient-to-br from-[#16121F] via-[#1F1830] to-[#2B1B4A] text-white p-6 sm:p-8 border border-white/10 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 text-amber-300 text-[11px] font-semibold uppercase tracking-[0.1em] mb-2">
              <Sun className="w-3.5 h-3.5" />
              Solar &amp; Hybrid Power Engineering
            </span>
            <h2 className="font-display font-bold text-[22px] sm:text-[26px] text-white">
              Built for Nigerian Power &amp; Solar Conditions
            </h2>
          </div>
          {whatsappSizingUrl && (
            <a
              href={whatsappSizingUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[13px] font-semibold transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Ask Solar Engineer
            </a>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: Zap,
              label: 'Rated Output Power',
              value: `${ratedWatts.toLocaleString()}W`,
              sub: 'Pure Sine Wave AC',
            },
            {
              icon: Sun,
              label: 'Max Solar PV Input',
              value: pvInput,
              sub: '≥99.9% MPPT Efficiency',
            },
            {
              icon: BatteryCharging,
              label: 'Battery Architecture',
              value: systemVoltage,
              sub: 'LiFePO4 & Lead-Acid Ready',
            },
            {
              icon: ShieldCheck,
              label: 'Enclosure & Surge',
              value: ipRating,
              sub: '105%–200% Overload Guard',
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-xl bg-white/[0.06] border border-white/10 p-4 space-y-2"
              >
                <div className="w-8 h-8 rounded-lg bg-amber-400/15 text-amber-300 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <p className="text-[11px] uppercase tracking-[0.08em] text-white/60">
                  {stat.label}
                </p>
                <p className="font-display font-bold text-[18px] text-white leading-tight">
                  {stat.value}
                </p>
                <p className="text-[12px] text-white/70">{stat.sub}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Interactive "What Can It Power?" Load Estimator */}
      <div className="rounded-2xl border border-border-subtle bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-[19px] text-text-primary">
              What Can This System Power?
            </h3>
            <p className="text-[13px] text-text-secondary">
              Toggle appliances below to estimate simultaneous running load against{' '}
              {ratedWatts.toLocaleString()}W capacity.
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[12px] font-semibold ${
              overloaded
                ? 'bg-red-50 text-destructive'
                : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            {totalLoadWatts.toLocaleString()}W / {ratedWatts.toLocaleString()}W ({loadPercent}%)
          </span>
        </div>

        {/* Capacity Bar */}
        <div className="w-full h-2.5 rounded-full bg-background-lavender overflow-hidden">
          <div
            style={{ width: `${loadPercent}%` }}
            className={`h-full transition-all duration-300 rounded-full ${
              overloaded ? 'bg-destructive' : 'bg-royal_purple'
            }`}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {APPLIANCES.map((item) => {
            const Icon = item.icon;
            const active = selectedAppliances.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleAppliance(item.id)}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'border-royal_purple bg-royal_purple-soft/50 text-text-primary'
                    : 'border-border-subtle bg-white text-text-secondary hover:border-ink-300'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-royal_purple text-white'
                      : 'bg-background-lavender text-text-secondary'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate">{item.label}</p>
                  <p className="text-[11px] text-text-secondary">~{item.watts}W</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Core Protection & Warranty Highlights */}
      <div className="grid sm:grid-cols-2 gap-4">
        {[
          {
            icon: Activity,
            title: 'Pure Sine Wave Output',
            body: 'Delivers clean utility-grade 220V–240V AC power that keeps inverter fridges, smart TVs, and workstations humming quietly without overheating.',
          },
          {
            icon: Cpu,
            title: 'High-Efficiency MPPT Solar Controller',
            body: 'Tracks maximum solar power point at ≥99.9% efficiency to harvest more energy during morning, evening, and cloudy weather.',
          },
          {
            icon: ShieldCheck,
            title: 'Multi-Stage Surge & Short-Circuit Guard',
            body: 'Handles 105%–150% load for 10s and 150%–200% surge for 2s with automatic overload, over-temperature, and deep-discharge protection.',
          },
          {
            icon: CheckCircle2,
            title: 'Manufacturer Warranty & Local Support',
            body: 'Backed by official manufacturer warranty coverage, pre-dispatch quality inspection, and direct WhatsApp technical support.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="rounded-2xl border border-border-subtle bg-white p-5 flex items-start gap-3.5"
            >
              <div className="w-9 h-9 rounded-xl bg-royal_purple-soft text-royal_purple flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-display font-bold text-[15px] text-text-primary mb-1">
                  {card.title}
                </h4>
                <p className="text-[13px] text-text-secondary leading-relaxed">
                  {card.body}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
}
