'use client';

import React, { useRef } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { useStorefrontBuilder } from '@/components/storefront/StorefrontBuilderContext';

interface HeroHookHeadingProps {
  text: string;
  className?: string;
  active?: boolean;
  /** Builder field path, used by the visual page builder to target this heading. */
  field?: string;
}

/**
 * Hero hook headline with a word-by-word slide-up entrance and a continuous,
 * looping 3D float on every word. Text always stays sharp — movement is pure
 * slide/3D motion with no blur on the letters. As the page scrolls down the
 * heading slides up; scrolling back up slides it down again.
 */
export function HeroHookHeading({
  text,
  className = '',
  active = true,
  field,
}: HeroHookHeadingProps) {
  const reduceMotion = useReducedMotion();
  const inBuilder = useStorefrontBuilder();
  const { scrollY: pageScrollY } = useScroll();
  // Scroll-linked slide: scrolling down slides the heading up, scrolling back
  // up slides it down.
  const scrollSlideY = useTransform(pageScrollY, [0, 520], [0, -64]);
  const words = text.trim().split(/\s+/).filter(Boolean);

  if (reduceMotion || inBuilder) {
    return (
      <h1 data-bg-field={field} className={className}>
        {text}
      </h1>
    );
  }

  return (
    <motion.h1
      data-bg-field={field}
      style={{ y: scrollSlideY }}
      className={`[perspective:900px] ${className}`}
    >
      {words.map((word, index) => (
        <React.Fragment key={`${text}-${index}`}>
          <motion.span
            className="inline-block will-change-transform [transform-style:preserve-3d]"
            initial={{ opacity: 0, y: 40, z: -36 }}
            animate={active ? { opacity: 1, y: 0, z: 0 } : { opacity: 0.45 }}
            transition={{
              duration: 0.62,
              delay: index * 0.05,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <motion.span
              className="inline-block will-change-transform [text-shadow:0_1px_0_rgba(255,255,255,0.85),0_12px_26px_rgba(91,46,145,0.2)]"
              animate={
                active
                  ? {
                      rotateX: [0, 7, 0, -7, 0],
                      y: [0, -1.5, 0, 1.5, 0],
                      z: [0, 14, 0, -9, 0],
                    }
                  : { rotateX: 0, y: 0, z: 0 }
              }
              transition={{
                duration: 7.5,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: 0.6 + index * 0.12,
              }}
            >
              {word}
            </motion.span>
          </motion.span>
          {/* Plain spaces between inline-block words keep natural wrapping and line-clamp working. */}
          {index < words.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </motion.h1>
  );
}

interface RevealHeading3DProps {
  text: string;
  className?: string;
  /** Heading level used for semantics. */
  as?: 'h1' | 'h2' | 'h3';
  delay?: number;
  /** Builder field path, used by the visual page builder to target this text. */
  field?: string;
}

interface SlideWordProps {
  word: string;
  index: number;
  total: number;
  progress: MotionValue<number>;
}

/**
 * One word of a scroll-scrubbed heading. Its slide position is tied directly
 * to scroll progress, so moving down the page slides it up into place and
 * moving back up the page slides it down again. Text is never blurred.
 */
function SlideWord({ word, index, total, progress }: SlideWordProps) {
  const span = Math.max(total, 1);
  const start = (index / span) * 0.42;
  const end = Math.min(start + 0.58, 1);
  const y = useTransform(progress, [start, end], [52, 0]);
  const z = useTransform(progress, [start, end], [-30, 0]);
  const opacity = useTransform(progress, [start, end], [0, 1]);

  return (
    <motion.span
      className="inline-block will-change-transform [transform-style:preserve-3d]"
      style={{ y, z, opacity }}
    >
      {word}
    </motion.span>
  );
}

/**
 * Scroll-scrubbed slide reveal for section titles across the storefront.
 * Words slide up (with a little 3D depth) as the heading rises into view when
 * scrolling down, and slide back down when scrolling up the page.
 */
export function RevealHeading3D({
  text,
  className = '',
  as = 'h2',
  delay = 0,
  field,
}: RevealHeading3DProps) {
  const reduceMotion = useReducedMotion();
  const inBuilder = useStorefrontBuilder();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const words = text.trim().split(/\s+/).filter(Boolean);
  const { scrollYProgress } = useScroll({
    target: headingRef,
    offset: ['start end', 'start center'],
  });
  const progress = useTransform(scrollYProgress, (value) =>
    Math.min(1, Math.max(0, value + delay * 0.1))
  );
  const Tag = as;

  if (reduceMotion || inBuilder) {
    return (
      <Tag data-bg-field={field} className={className}>
        {text}
      </Tag>
    );
  }

  return (
    <Tag
      ref={headingRef as React.RefObject<HTMLHeadingElement>}
      data-bg-field={field}
      className={`[perspective:800px] ${className}`}
    >
      {words.map((word, index) => (
        <React.Fragment key={`${text}-${index}`}>
          <SlideWord word={word} index={index} total={words.length} progress={progress} />
          {index < words.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </Tag>
  );
}
