'use client';

import React from 'react';

/**
 * CG-style continuous notice strip (mirrors correctgadgets.com/checkout):
 * bullet-separated notices scrolling right-to-left on every breakpoint,
 * pausing on hover, static when the user prefers reduced motion.
 */
export function NoticeMarquee({
  items,
  className = '',
  itemClassName = '',
  ariaLabel = 'Store notices',
}: {
  items: string[];
  className?: string;
  itemClassName?: string;
  ariaLabel?: string;
}) {
  const notices = items.filter(Boolean);
  if (notices.length === 0) return null;

  const group = (copy: number) => (
    <div key={copy} className="flex shrink-0 items-center">
      {notices.map((notice, i) => (
        <span key={`${copy}-${i}`} className={`inline-flex items-center whitespace-nowrap ${itemClassName}`}>
          <span aria-hidden="true" className="mx-3 text-[9px] opacity-60">
            ●
          </span>
          {notice}
        </span>
      ))}
    </div>
  );

  return (
    <div
      role="marquee"
      aria-label={ariaLabel}
      data-bg-ignore="true"
      className={`marquee-paused relative flex min-w-0 items-center overflow-hidden ${className}`}
    >
      {/* Decorative, continuously scrolling copy — hidden from screen readers. */}
      <div className="marquee-track items-center" aria-hidden="true">
        {group(0)}
        {group(1)}
      </div>
      {/* Screen-reader friendly static copy */}
      <span className="sr-only">{notices.join('. ')}</span>
    </div>
  );
}
