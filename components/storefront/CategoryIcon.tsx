import React from 'react';
import {
  BatteryCharging,
  Cable,
  Gamepad2,
  Headphones,
  Laptop,
  Monitor,
  Projector,
  Router,
  Smartphone,
  Sparkles,
  Tablet,
  Tv,
  Watch,
} from 'lucide-react';

/**
 * Maps a category slug to a consistent line icon used across the header
 * category rail and the homepage category tiles.
 */
export function getCategoryIcon(slug: string) {
  const s = (slug || '').toLowerCase();
  if (/laptop|computer|computing/.test(s)) return Laptop;
  if (/desktop|monitor/.test(s)) return Monitor;
  if (/tablet/.test(s)) return Tablet;
  if (/phone/.test(s)) return Smartphone;
  if (/power|solar|energy|generator|inverter|stabilizer|ups/.test(s)) return BatteryCharging;
  if (/wearable|smartwatch|watch/.test(s)) return Watch;
  if (/audio|headphone|earbud|speaker/.test(s)) return Headphones;
  if (/network|router/.test(s)) return Router;
  if (/projector|projection/.test(s)) return Projector;
  if (/tv|theatre|home|entertainment/.test(s)) return Tv;
  if (/gaming|stream/.test(s)) return Gamepad2;
  if (/cable|adapter|accessor|connect|storage|drive|hub|memory/.test(s)) return Cable;
  return Sparkles;
}

export function CategoryIcon({
  slug,
  className,
}: {
  slug: string;
  className?: string;
}) {
  const Icon = getCategoryIcon(slug);
  return <Icon className={className} aria-hidden="true" />;
}
