'use client';

import React, { useRef } from 'react';
import Image from 'next/image';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  BadgeCheck,
  Banknote,
  BatteryCharging,
  Headphones,
  Laptop,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Truck,
} from 'lucide-react';
import type { HeroSlide, SiteSettings } from '@/types';
import type { HeroFallbackContent } from '@/lib/storefront-content';

interface Hero3DSceneProps {
  slide?: HeroSlide | null;
  hero: HeroFallbackContent;
  settings: SiteSettings;
}

const PANEL_ICONS = [Laptop, Smartphone, BatteryCharging, Headphones];

/**
 * Hero centrepiece: a pointer-tracked 3D stage with floating glass panels,
 * orbiting gold rings and depth-shifted gadget tiles. Purely CSS/Framer 3D
 * (no WebGL payload) and fully disabled for reduced-motion users.
 */
export function Hero3DScene({ slide, hero, settings }: Hero3DSceneProps) {
  const reduceMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springConfig = { stiffness: 110, damping: 18, mass: 0.7 };
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-13, 13]), springConfig);
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [10, -10]), springConfig);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion || event.pointerType === 'touch') return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
  };

  const resetTilt = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const hasImage = Boolean(slide?.image_url);
  const payOnDeliveryAvailable =
    settings.pay_on_delivery_enabled !== false && Boolean(settings.whatsapp_number);
  const items = hero.panelItems.slice(0, 4);

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      className="relative mx-auto h-[340px] w-full max-w-[560px] select-none sm:h-[410px] lg:h-[460px]"
      style={{ perspective: 1400 }}
    >
      {/* Ambient depth glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9A63E0]/35 blur-[78px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[4%] top-[8%] h-36 w-36 rounded-full bg-champagne_gold/25 blur-3xl"
      />

      {/* 3D perspective floor */}
      <div
        aria-hidden="true"
        className="scene-floor pointer-events-none absolute left-1/2 top-[60%] h-[280px] w-[720px] opacity-70"
        style={{ transform: 'translateX(-50%) rotateX(72deg)' }}
      />

      {/* Tilt plane */}
      <motion.div
        style={reduceMotion ? undefined : { rotateX, rotateY }}
        className="preserve-3d relative h-full w-full"
      >
        {/* Orbiting halo rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[330px] w-[330px] -translate-x-1/2 -translate-y-[52%] sm:h-[400px] sm:w-[400px]"
          style={{ transform: 'translate(-50%, -52%) rotateX(66deg)', transformStyle: 'preserve-3d' }}
        >
          <motion.div
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
            className="relative h-full w-full rounded-full border-2 border-dashed border-champagne_gold/40"
          >
            <span className="absolute -top-1.5 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-champagne_gold shadow-[0_0_22px_rgba(212,175,55,0.9)]" />
            <span className="absolute bottom-[12%] right-[6%] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_14px_rgba(255,255,255,0.8)]" />
          </motion.div>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[410px] w-[410px] -translate-x-1/2 -translate-y-[52%] rounded-full border border-white/10"
          style={{ transform: 'translate(-50%, -52%) rotateX(66deg) translateZ(-30px)' }}
        />

        {/* Rear floating glass card */}
        <div
          aria-hidden="true"
          className="absolute left-[5%] top-[8%] h-[62%] w-[54%] rounded-[2rem] border border-white/15 bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-md"
          style={{ transform: 'translateZ(-46px) rotateY(-18deg) rotateZ(-6deg)' }}
        />
        <div
          aria-hidden="true"
          className="absolute bottom-[9%] right-[4%] h-[40%] w-[42%] rounded-[1.75rem] border border-champagne_gold/20 bg-champagne_gold/[0.08] backdrop-blur-sm"
          style={{ transform: 'translateZ(-28px) rotateY(14deg) rotateZ(5deg)' }}
        />

        {/* Main product / hub console */}
        <div className="preserve-3d absolute left-1/2 top-1/2 w-[84%] max-w-[410px] -translate-x-1/2 -translate-y-1/2">
          <div
            className="preserve-3d"
            style={{ transform: 'rotateY(-8deg) rotateX(4deg) translateZ(24px)' }}
          >
            <div className="hero-float rounded-[2rem] border border-white/20 bg-white/[0.1] p-2 shadow-[0_42px_70px_-24px_rgba(13,4,28,0.85)] backdrop-blur-xl sm:p-2.5">
              <div className="overflow-hidden rounded-[1.55rem] border border-white/10 bg-[#211134]">
                {/* Console top bar */}
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-4">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-champagne_gold to-[#A8841E] text-[#241338] shadow-[0_4px_10px_rgba(212,175,55,0.35)]">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate font-display text-[10px] font-extrabold uppercase tracking-[0.16em] text-white sm:text-[11px]">
                      Blazing Gadgets Hub
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
                    <span className="h-1.5 w-1.5 rounded-full bg-champagne_gold" />
                    <span className="h-1.5 w-1.5 rounded-full bg-white/35" />
                    <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
                  </div>
                </div>

                {hasImage ? (
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-t border-white/10 bg-[#2C1748]">
                    <Image
                      src={slide!.image_url}
                      alt={slide?.image_alt || slide?.heading || 'Blazing Gadgets Hub'}
                      fill
                      sizes="(max-width: 640px) 80vw, (max-width: 1024px) 70vw, 410px"
                      className="object-cover"
                      priority
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#190B2B]/85 via-transparent to-transparent" />
                    <p className="absolute inset-x-3 bottom-3 line-clamp-2 font-display text-[13px] font-bold leading-snug text-white drop-shadow sm:text-[15px]">
                      {slide?.heading}
                    </p>
                  </div>
                ) : (
                  <div className="border-t border-white/10 px-3.5 pb-3.5 pt-3 sm:px-4 sm:pb-4 sm:pt-3.5">
                    <p className="mb-2.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-champagne_gold/90 sm:text-[10px]">
                      {hero.panelEyebrow}
                    </p>
                    <div className="preserve-3d grid grid-cols-2 gap-2 sm:gap-2.5">
                      {items.map((item, idx) => {
                        const Icon = PANEL_ICONS[idx % PANEL_ICONS.length];
                        return (
                          <div
                            key={`${item.title}-${idx}`}
                            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.07] px-2 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] sm:px-2.5 sm:py-2.5"
                            style={{ transform: `translateZ(${idx % 2 === 0 ? 14 : 28}px)` }}
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-champagne_gold">
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[10px] font-semibold leading-tight text-white line-clamp-2 sm:text-[11px]">
                                {item.title}
                              </span>
                              <span className="mt-0.5 hidden text-[9px] leading-tight text-white/55 sm:block">
                                {item.sub}
                              </span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <p className="mt-3 hidden items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-[10px] font-medium leading-snug text-white/75 sm:flex">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-champagne_gold" />
                      {hero.panelNote}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Depth-shifted floating badges */}
        <div className="pointer-events-none absolute inset-0 preserve-3d">
          <div
            className="absolute left-0 top-[1%] z-20 sm:left-1"
            style={{ transform: 'translateZ(92px)' }}
          >
            <div className="hero-float-delayed flex items-center gap-2 rounded-2xl border border-white/70 bg-white/95 px-2.5 py-2 text-text-primary shadow-[0_18px_30px_-12px_rgba(20,8,38,0.55)] backdrop-blur">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-royal_purple-soft text-royal_purple">
                <Truck className="h-4 w-4" />
              </span>
              <span className="text-[10px] font-semibold leading-tight sm:text-[11px]">
                Nationwide delivery
                <span className="block text-[9px] font-medium text-text-secondary sm:text-[10px]">
                  Across Nigeria
                </span>
              </span>
            </div>
          </div>

          <div
            className="absolute right-0 top-[9%] z-20 sm:right-0"
            style={{ transform: 'translateZ(78px)' }}
          >
            <div className="hero-float flex items-center gap-2 rounded-2xl border border-white/70 bg-white/95 px-2.5 py-2 text-text-primary shadow-[0_18px_30px_-12px_rgba(20,8,38,0.55)] backdrop-blur">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-champagne_gold-soft text-[#7C6116]">
                <BadgeCheck className="h-4 w-4" />
              </span>
              <span className="text-[10px] font-semibold leading-tight sm:text-[11px]">
                Verified details
                <span className="block text-[9px] font-medium text-text-secondary sm:text-[10px]">
                  Clear Naira pricing
                </span>
              </span>
            </div>
          </div>

          <div
            className="absolute bottom-[1%] right-0 z-20"
            style={{ transform: 'translateZ(100px)' }}
          >
            <div className="hero-float-reverse flex items-center gap-2 rounded-2xl border border-white/70 bg-white/95 px-2.5 py-2 text-text-primary shadow-[0_18px_30px_-12px_rgba(20,8,38,0.55)] backdrop-blur">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-royal_purple text-white">
                {payOnDeliveryAvailable ? (
                  <Banknote className="h-4 w-4" />
                ) : (
                  <MessageCircle className="h-4 w-4" />
                )}
              </span>
              <span className="text-[10px] font-semibold leading-tight sm:text-[11px]">
                {payOnDeliveryAvailable ? 'Pay on Delivery' : 'Responsive support'}
                <span className="block text-[9px] font-medium text-text-secondary sm:text-[10px]">
                  {payOnDeliveryAvailable ? 'Available in Nigeria' : 'Chat with our team'}
                </span>
              </span>
            </div>
          </div>

          {/* Small orbiting gadget tokens */}
          <div
            aria-hidden="true"
            className="hero-float-reverse absolute left-[47%] top-[0%] h-7 w-7 rounded-full bg-[radial-gradient(circle_at_30%_30%,#FBEDB6,#D4AF37_55%,#8C6B14)] shadow-[0_10px_20px_rgba(0,0,0,0.4)]"
          />
          <div
            aria-hidden="true"
            className="hero-float-delayed absolute bottom-[15%] left-[1%] hidden h-11 w-11 items-center justify-center rounded-2xl border border-white/25 bg-[#7A45BE]/80 text-white shadow-[0_16px_28px_-10px_rgba(20,8,38,0.65)] backdrop-blur sm:flex"
            style={{ transform: 'translateZ(64px)' }}
          >
            <Laptop className="h-5 w-5" />
          </div>
          <div
            aria-hidden="true"
            className="hero-float absolute right-[2%] top-[47%] hidden h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F6E5A5] to-champagne_gold text-[#2C1748] shadow-[0_16px_28px_-10px_rgba(20,8,38,0.5)] sm:flex"
            style={{ transform: 'translateZ(70px)' }}
          >
            <Headphones className="h-5 w-5" />
          </div>
          <div
            aria-hidden="true"
            className="hero-float-delayed absolute bottom-[2%] left-[44%] h-4 w-4 rounded-full bg-[radial-gradient(circle_at_30%_30%,#FFFFFF,#C9B3EA_55%,#6D43A8)] shadow-[0_8px_16px_rgba(0,0,0,0.35)]"
          />
        </div>
      </motion.div>
    </div>
  );
}
