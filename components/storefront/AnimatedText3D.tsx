'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface HeroHookHeadingProps {
  text: string;
  className?: string;
  active?: boolean;
}

/**
 * Hero hook headline with a 3D word-by-word entrance and a continuous,
 * looping 3D float on every word. Each word also shifts through a gentle
 * depth-of-field blur as it moves back and forward in Z, so only the words
 * on the focal plane stay pin-sharp.
 */
export function HeroHookHeading({ text, className = '', active = true }: HeroHookHeadingProps) {
  const reduceMotion = useReducedMotion();
  const words = text.trim().split(/\s+/).filter(Boolean);

  if (reduceMotion) {
    return <h1 className={className}>{text}</h1>;
  }

  return (
    <h1 className={`[perspective:900px] ${className}`}>
      {words.map((word, index) => (
        <React.Fragment key={`${text}-${index}`}>
          <motion.span
            className="inline-block will-change-transform [transform-style:preserve-3d]"
            initial={{ opacity: 0, y: 28, z: -90, rotateX: -74 }}
            animate={active ? { opacity: 1, y: 0, z: 0, rotateX: 0 } : { opacity: 0.45 }}
            transition={{
              duration: 0.72,
              delay: index * 0.055,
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
                      // Depth of field: words soften as they travel away from
                      // the focal plane (back), and sharpen as they come forward.
                      filter: [
                        'blur(0px)',
                        'blur(0.5px)',
                        'blur(0px)',
                        'blur(1.15px)',
                        'blur(0px)',
                      ],
                    }
                  : { rotateX: 0, y: 0, z: 0, filter: 'blur(0px)' }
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
    </h1>
  );
}

interface RevealHeading3DProps {
  text: string;
  className?: string;
  /** Heading level used for semantics. */
  as?: 'h1' | 'h2' | 'h3';
  delay?: number;
}

/**
 * Scroll-triggered 3D word reveal for section titles across the storefront.
 * Words rack-focus from a soft blur at the back of the 3D space to sharp text.
 */
export function RevealHeading3D({
  text,
  className = '',
  as = 'h2',
  delay = 0,
}: RevealHeading3DProps) {
  const reduceMotion = useReducedMotion();
  const words = text.trim().split(/\s+/).filter(Boolean);
  const Tag = as;

  if (reduceMotion) {
    return <Tag className={className}>{text}</Tag>;
  }

  return (
    <Tag className={`[perspective:800px] ${className}`}>
      {words.map((word, index) => (
        <React.Fragment key={`${text}-${index}`}>
          <motion.span
            className="inline-block will-change-transform [transform-style:preserve-3d]"
            initial={{ opacity: 0, y: 18, z: -64, rotateX: -64, filter: 'blur(11px)' }}
            whileInView={{ opacity: 1, y: 0, z: 0, rotateX: 0, filter: 'blur(0px)' }}
            viewport={{ once: true, margin: '-45px' }}
            transition={{
              duration: 0.62,
              delay: delay + index * 0.045,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {word}
          </motion.span>
          {index < words.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </Tag>
  );
}
