import React from 'react';
import {
  Armchair,
  BatteryCharging,
  Briefcase,
  Cable,
  Cpu,
  FileText,
  Gamepad2,
  Headphones,
  Home,
  Laptop,
  Lamp,
  Monitor,
  Plug,
  Printer,
  Projector,
  Router,
  Shirt,
  Smartphone,
  Sparkles,
  Tablet,
  Tv,
  UtensilsCrossed,
  Watch,
} from 'lucide-react';

/**
 * Maps a category slug to a consistent line icon used across the header
 * category rail, homepage category tiles and category directory.
 */
export function getCategoryIcon(slug: string) {
  const s = (slug || '').toLowerCase();

  // Top-level departments and household/office groups.
  if (s === 'electronics') return Cpu;
  if (s === 'household-and-office') return Home;
  if (/kitchen|dining/.test(s)) return UtensilsCrossed;
  if (/home-appliances|appliance/.test(s)) return Plug;
  if (/cleaning|laundry/.test(s)) return Shirt;
  if (/home-essentials/.test(s)) return Lamp;
  if (/office-supplies|stationery/.test(s)) return FileText;
  if (/office-equipment|office-furniture/.test(s)) return Armchair;
  if (/office/.test(s)) return Briefcase;
  if (/printer/.test(s)) return Printer;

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
