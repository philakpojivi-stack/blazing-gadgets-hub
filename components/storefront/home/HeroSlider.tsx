'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { useStorefrontBuilder } from '@/components/storefront/StorefrontBuilderContext';
import { HeroHookHeading } from '@/components/storefront/AnimatedText3D';

export interface HeroItem {
  id: string;
  eyebrow?: string | null;
  /** Product name shown directly above the product image. */
  productName?: string | null;
  heading: string;
  subheading?: string | null;
  image_url?: string | null;
  image_alt?: string | null;
  cta_text?: string | null;
  cta_link?: string | null;
  secondary_cta_text?: string | null;
  secondary_cta_link?: string | null;
  price?: string | null;
  old_price?: string | null;
  badge?: string | null;
  /** Builder metadata: where this slide came from and its DB id when applicable. */
  source?: 'slide' | 'product' | 'fallback';
  entityId?: string | null;
  /** Builder field paths for product-backed slides (custom hook/eyebrow/subheading). */
  fieldPaths?: {
    eyebrow?: string;
    hook?: string;
    subheading?: string;
  };
}

interface HeroSliderProps {
  slides: HeroItem[];
  highlights?: string[];
}

const AUTOPLAY_MS = 10000;

/**
 * "Featured" top carousel — mirrors Correct Gadgets' hero:
 * a horizontal flex track translated by -100% per slide (slide/scroll, not a
 * fade), autoplay every 10s, pause on hover, swipe / drag to move slides,
 * round prev/next buttons bottom-left/right and pill dots bottom-centre
 * (active dot grows to w-8).
 */
export function HeroSlider({ slides, highlights = [] }: HeroSliderProps) {
  const safeSlides = slides.length > 0 ? slides : [];
  const count = safeSlides.length;
  const inBuilder = useStorefrontBuilder();

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartX = useRef<number | null>(null);
  const draggedRef = useRef(false);
  const trackRef = useRef<HTMLDivElement>(null);

  const goTo = useCallback(
    (next: number) => {
      if (count === 0) return;
      setIndex(((next % count) + count) % count);
    },
    [count]
  );

  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);

  // Autoplay — like the reference, the active slide advances on a timer and
  // the track glides to the next slide.
  useEffect(() => {
    if (inBuilder || count <= 1 || paused || isDragging) return;
    const timer = setInterval(() => setIndex((p) => (p + 1) % count), AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [count, paused, isDragging, inBuilder]);

  // Pause when the browser tab is in the background
  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  if (count === 0) return null;

  /* ---------- pointer drag / swipe ---------- */
  const onPointerDown = (e: React.PointerEvent) => {
    if (count <= 1 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    // Let visitors highlight/copy hero text with a mouse; swiping still works
    // on touch screens and dragging the product image still moves the slider.
    if (
      e.pointerType === 'mouse' &&
      (e.target as HTMLElement | null)?.closest('h1, p, a, button, ul, li')
    ) {
      return;
    }
    dragStartX.current = e.clientX;
    draggedRef.current = false;
    setIsDragging(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDragging || dragStartX.current === null) return;
    const delta = e.clientX - dragStartX.current;
    if (Math.abs(delta) > 6) draggedRef.current = true;
    const width = trackRef.current?.clientWidth || 1;
    // rubber-band at the ends
    const atEdge = (index === 0 && delta > 0) || (index === count - 1 && delta < 0);
    setDragOffset(atEdge ? delta * 0.25 : Math.max(-width, Math.min(width, delta)));
  };
  const endDrag = () => {
    if (!isDragging) return;
    const width = trackRef.current?.clientWidth || 1;
    const threshold = Math.min(90, width * 0.16);
    if (dragOffset < -threshold) next();
    else if (dragOffset > threshold) prev();
    setIsDragging(false);
    setDragOffset(0);
    dragStartX.current = null;
  };

  // Suppress accidental link clicks after a drag
  const onClickCapture = (e: React.MouseEvent) => {
    if (draggedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      draggedRef.current = false;
    }
  };

  const trackTransform = `translate3d(calc(${-index * 100}% + ${dragOffset}px), 0, 0)`;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured products"
      className="relative w-full overflow-hidden bg-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        setPaused(false);
        endDrag();
      }}
    >
      <div className="mx-auto max-w-container px-4 pt-4 sm:px-6 sm:pt-6 lg:px-10">
        <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(115deg,#FFFFFF_0%,#FAF8FD_46%,#F1EBF8_100%)] ring-1 ring-ink-100 sm:rounded-[1.5rem]">
          {/* ambient shapes (stay fixed while slides scroll) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-[360px] w-[360px] rounded-full bg-brand-600/[0.07] blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 left-[8%] h-[300px] w-[300px] rounded-full bg-champagne_gold/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:radial-gradient(rgba(91,46,145,0.10)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_30%_40%,black,transparent_72%)]"
          />

          {/* ---------- Sliding track ---------- */}
          <div
            ref={trackRef}
            className="relative flex cursor-grab touch-pan-y active:cursor-grabbing"
            style={{
              transform: trackTransform,
              transition: isDragging ? 'none' : 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform',
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={endDrag}
            onClickCapture={onClickCapture}
            aria-live="polite"
          >
            {safeSlides.map((slide, i) => {
              const active = i === index;
              const primaryField =
                slide.source === 'fallback'
                  ? 'hero.primaryLabel'
                  : slide.source === 'product'
                    ? 'hero.productCtaLabel'
                    : undefined;
              const eyebrowField =
                slide.source === 'fallback' ? 'hero.eyebrow' : slide.fieldPaths?.eyebrow;
              const headingField =
                slide.source === 'fallback' ? 'hero.title' : slide.fieldPaths?.hook;
              const subheadingField =
                slide.source === 'fallback'
                  ? 'hero.description'
                  : slide.fieldPaths?.subheading;
              // Product-backed and fallback heroes both use the default
              // secondary button copy stored in HomepageContent.hero.
              const secondaryField =
                slide.source === 'slide' ? undefined : 'hero.secondaryLabel';
              return (
                <div
                  key={slide.id}
                  className="w-full shrink-0"
                  aria-hidden={!active}
                  aria-roledescription="slide"
                  aria-label={`${i + 1} of ${count}: ${slide.heading}`}
                >
                  <div
                    data-bg-entity={
                      slide.source === 'slide' && slide.entityId
                        ? `heroSlide:${slide.entityId}`
                        : undefined
                    }
                    className="grid min-h-[440px] items-center gap-2 px-5 pb-16 pt-8 sm:min-h-[460px] sm:px-8 sm:pb-16 sm:pt-10 lg:min-h-[500px] lg:grid-cols-[minmax(0,44%)_minmax(0,1fr)] lg:gap-6 lg:px-14 lg:pb-16 lg:pt-12"
                  >
                    {/* ---- Text column ---- */}
                    <div className="relative z-10 order-2 flex flex-col items-center text-center lg:order-1 lg:items-start lg:text-left">
                      <p
                        data-bg-field={eyebrowField}
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-brand-700 ring-1 ring-brand-100 sm:text-[11px]"
                      >
                        <Sparkles className="h-3 w-3" />
                        {slide.eyebrow || 'Featured'}
                      </p>

                      <HeroHookHeading
                        key={slide.id}
                        text={slide.heading}
                        active={active}
                        field={headingField}
                        className={`mx-auto mt-4 line-clamp-3 max-w-[20ch] font-display text-[clamp(1.9rem,4.1vw,3.25rem)] font-bold leading-[1.06] tracking-[-0.03em] text-ink-900 lg:mx-0 lg:max-w-[15ch] ${
                          active ? '' : 'lg:translate-x-2 lg:opacity-0'
                        } transition-all duration-500`}
                      />

                      {slide.subheading && (
                        <p
                          data-bg-field={subheadingField}
                          className={`mx-auto mt-4 max-w-[46ch] text-[13.5px] leading-relaxed text-ink-500 sm:text-[15px] lg:mx-0 ${
                            active ? '' : 'opacity-0'
                          } transition-opacity duration-500 delay-100`}
                        >
                          {slide.subheading}
                        </p>
                      )}

                      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                        <Link
                          href={slide.cta_link || '/products'}
                          tabIndex={active ? 0 : -1}
                          data-bg-field={primaryField}
                          className="btn-glow ripple-effect group inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-6 text-[13.5px] font-semibold text-white transition-colors hover:bg-brand-700 sm:h-12 sm:px-7 sm:text-[14px]"
                        >
                          {slide.cta_text || 'Shop Now'}
                          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                        </Link>
                        {slide.secondary_cta_text && slide.secondary_cta_link && (
                          <Link
                            href={slide.secondary_cta_link}
                            tabIndex={active ? 0 : -1}
                            data-bg-field={secondaryField}
                            className="group inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-ink-200 bg-white px-6 text-[13.5px] font-semibold text-ink-900 transition-all hover:-translate-y-0.5 hover:border-ink-300 hover:shadow-sm sm:h-12"
                          >
                            {slide.secondary_cta_text}
                            <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </Link>
                        )}
                      </div>

                      {highlights.length > 0 && (
                        <ul
                          data-bg-field="hero.highlights"
                          className="mt-6 hidden flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-ink-500 lg:flex"
                        >
                          {highlights.slice(0, 3).map((item, hi) => (
                            <li key={`${item}-${hi}`} className="inline-flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden="true" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* ---- Media column ---- */}
                    <div className="relative z-0 order-1 mx-auto flex h-full min-h-[200px] w-full max-w-[420px] flex-col items-center justify-center sm:min-h-[260px] lg:order-2 lg:max-w-none">
                      {slide.productName && (
                        <p className="relative z-10 mb-2 line-clamp-2 max-w-[92%] text-center text-[11px] font-semibold leading-snug text-ink-600 sm:mb-2.5 sm:text-[12px]">
                          {slide.productName}
                        </p>
                      )}
                      <div
                        aria-hidden="true"
                        className="hero-spotlight pointer-events-none absolute inset-x-4 bottom-2 top-2 rounded-[2rem]"
                      />
                      {slide.image_url ? (
                        <div
                          className={`relative h-[210px] w-full [perspective:1000px] transition-all duration-700 sm:h-[260px] lg:h-[360px] ${
                            active ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
                          }`}
                        >
                          <div className={`${active ? 'hero-product-3d' : 'hero-product-float'} relative h-full w-full`}>
                            <Image
                              src={slide.image_url}
                              alt={slide.image_alt || slide.heading}
                              fill
                              priority={i === 0}
                              sizes="(max-width: 1024px) 80vw, 620px"
                              className="pointer-events-none object-contain drop-shadow-[0_28px_40px_rgba(31,27,36,0.18)]"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="relative flex h-[190px] w-full max-w-[320px] items-center justify-center rounded-2xl bg-white/70 text-ink-300 ring-1 ring-ink-100">
                          <Sparkles className="h-10 w-10" />
                        </div>
                      )}

                      {/* Floating price tag */}
                      {(slide.price || slide.badge) && (
                        <div className="pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-white/95 px-3.5 py-2 shadow-[0_18px_36px_-18px_rgba(31,27,36,0.35)] ring-1 ring-ink-100 backdrop-blur sm:bottom-4 lg:bottom-6 lg:left-4 lg:translate-x-0">
                          {slide.price ? (
                            <>
                              <span className="font-display text-[17px] font-bold leading-none tracking-tight text-ink-900 sm:text-[19px]">
                                {slide.price}
                              </span>
                              {slide.old_price && (
                                <span className="text-[12px] leading-none text-ink-400 line-through">
                                  {slide.old_price}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-[12.5px] font-semibold leading-none text-brand-700">
                              {slide.badge}
                            </span>
                          )}
                          {slide.price && slide.badge && (
                            <span className="rounded-md bg-brand-600 px-1.5 py-1 text-[10.5px] font-bold leading-none text-white">
                              {slide.badge}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ---------- Controls ---------- */}
          {count > 1 && (
            <>
              <div className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
                {safeSlides.map((item, i) => (
                  <button
                    key={`dot-${item.id}-${i}`}
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={`Show slide ${i + 1}: ${item.heading}`}
                    aria-current={i === index ? 'true' : undefined}
                    data-bg-allow-click={inBuilder ? 'true' : undefined}
                    className={`relative h-1.5 overflow-hidden rounded-full transition-all duration-300 ${
                      i === index ? 'w-8 bg-brand-600' : 'w-2 bg-ink-900/25 hover:bg-ink-900/45'
                    }`}
                  >
                    {i === index && !inBuilder && !paused && !isDragging && (
                      <span
                        key={`progress-${index}`}
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 rounded-full bg-white/70"
                        style={{ animation: `hero-progress ${AUTOPLAY_MS}ms linear forwards` }}
                      />
                    )}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={prev}
                aria-label="Previous slide"
                data-bg-allow-click={inBuilder ? 'true' : undefined}
                className="absolute bottom-4 left-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/85 text-ink-700 shadow-sm ring-1 ring-ink-100 backdrop-blur transition-all hover:scale-105 hover:bg-white hover:text-brand-600 sm:left-5 sm:h-10 sm:w-10 lg:left-8"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="Next slide"
                data-bg-allow-click={inBuilder ? 'true' : undefined}
                className="absolute bottom-4 right-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/85 text-ink-700 shadow-sm ring-1 ring-ink-100 backdrop-blur transition-all hover:scale-105 hover:bg-white hover:text-brand-600 sm:right-5 sm:h-10 sm:w-10 lg:right-8"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* autoplay progress keyframes (scoped to the slider) */}
      <style>{`@keyframes hero-progress { from { width: 0% } to { width: 100% } }`}</style>
    </section>
  );
}
