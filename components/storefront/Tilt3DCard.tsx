'use client';

import React, { useRef } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  /** Maximum rotation in degrees on each axis while the pointer is inside. */
  intensity?: number;
  /** Soft light glare that follows the pointer across the card surface. */
  glare?: boolean;
  /** Reveal the card with a smooth 3D rack-focus entrance when it scrolls into view. */
  reveal?: boolean;
  /** Stagger delay (ms-style seconds) for scroll reveals. */
  delay?: number;
  /** Scale applied while hovering. */
  hoverScale?: number;
  /** Soft out-of-focus halo behind the card (depth of field). */
  depthOfField?: boolean;
}

/**
 * Shared 3D card surface used by product, category and feature cards.
 *
 * Pointer movement feeds a pair of springs (rotateX / rotateY) so the card
 * tilts smoothly with real perspective, while children sit on different Z
 * planes with `translateZ(...)` classes for genuine depth. A blurred halo
 * plane sits far behind the card (translateZ -46px) and drifts out of focus
 * as the card tilts, giving a depth-of-field layer; cards also rack-focus
 * from blur to sharp when they enter the viewport. Touch and reduced-motion
 * users get the plain, stable card.
 */
export function Tilt3DCard({
  children,
  className = '',
  intensity = 9,
  glare = true,
  reveal = false,
  delay = 0,
  hoverScale = 1.015,
  depthOfField = true,
}: Tilt3DCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const glareOpacity = useMotionValue(0);

  const spring = { stiffness: 210, damping: 26, mass: 0.5 };
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-intensity, intensity]), spring);
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [intensity, -intensity]), spring);

  const glareX = useTransform(pointerX, [-0.5, 0.5], ['8%', '92%']);
  const glareY = useTransform(pointerY, [-0.5, 0.5], ['8%', '92%']);
  const glareBackground = useMotionTemplate`radial-gradient(circle at ${glareX} ${glareY}, rgba(255,255,255,0.45), rgba(255,255,255,0.08) 34%, rgba(255,255,255,0) 62%)`;

  // Depth-of-field halo: far behind the card, always soft, pulling slightly
  // further out of focus toward the tilt extremes and brightening on hover.
  const auraOpacity = useSpring(0.42, { stiffness: 170, damping: 24, mass: 0.5 });
  const auraBlur = useTransform(pointerX, [-0.5, 0, 0.5], [24, 15, 24]);
  const auraFilter = useMotionTemplate`blur(${auraBlur}px)`;
  const auraBackground =
    'radial-gradient(60% 70% at 22% 18%, rgba(124,58,237,0.55), rgba(124,58,237,0) 70%), radial-gradient(55% 65% at 82% 85%, rgba(226,180,98,0.5), rgba(226,180,98,0) 72%), radial-gradient(45% 55% at 75% 15%, rgba(45,212,191,0.35), rgba(45,212,191,0) 70%)';

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion || event.pointerType === 'touch') return;
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
    glareOpacity.set(1);
    auraOpacity.set(0.85);
  };

  const resetTilt = () => {
    pointerX.set(0);
    pointerY.set(0);
    glareOpacity.set(0);
    auraOpacity.set(0.42);
  };

  const showDof = depthOfField && !reduceMotion;

  return (
    <motion.div
      className="h-full [perspective:1100px]"
      initial={
        reveal && !reduceMotion ? { opacity: 0, y: 20, scale: 0.985, filter: 'blur(9px)' } : false
      }
      whileInView={
        reveal && !reduceMotion
          ? { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
          : reveal
            ? { opacity: 1, y: 0 }
            : undefined
      }
      viewport={reveal ? { once: true, margin: '-30px' } : undefined}
      transition={
        reveal
          ? {
              duration: 0.55,
              delay: reduceMotion ? 0 : delay,
              ease: [0.22, 1, 0.36, 1],
            }
          : undefined
      }
    >
      <motion.div
        ref={ref}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetTilt}
        className={`relative h-full [transform-style:preserve-3d] will-change-transform ${className}`}
        style={reduceMotion ? undefined : { rotateX, rotateY }}
        whileHover={reduceMotion ? undefined : { scale: hoverScale }}
        transition={{ type: 'spring', stiffness: 260, damping: 24, mass: 0.6 }}
      >
        {showDof && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 rounded-[inherit] [transform:translateZ(-46px)_scale(1.04)]"
            style={{
              background: auraBackground,
              opacity: auraOpacity,
              filter: auraFilter,
            }}
          />
        )}
        {children}
        {glare && !reduceMotion && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 rounded-[inherit] mix-blend-soft-light"
            style={{ background: glareBackground, opacity: glareOpacity }}
          />
        )}
      </motion.div>
    </motion.div>
  );
}
