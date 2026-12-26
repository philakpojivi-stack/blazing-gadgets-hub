'use client';

import { createContext, useContext } from 'react';

/**
 * True only inside the admin visual page builder preview. Storefront
 * components use this to pause carousels, keep scroll-reveal headings fully
 * visible in the nested canvas scroller, and allow harmless preview controls
 * (carousel arrows/dots) to keep working while clicks are captured for editing.
 */
export const StorefrontBuilderContext = createContext(false);

export function useStorefrontBuilder(): boolean {
  return useContext(StorefrontBuilderContext);
}
