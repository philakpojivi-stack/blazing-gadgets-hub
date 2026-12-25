import React from 'react';
import {
  AirVent,
  BatteryCharging,
  Cable,
  Camera,
  Cctv,
  Cpu,
  Fan,
  Gamepad2,
  HardDrive,
  Headphones,
  Home,
  Laptop,
  Microwave,
  Plug,
  Projector,
  Refrigerator,
  Router,
  Smartphone,
  Sparkles,
  Tablet,
  Tv,
  WashingMachine,
  Watch,
  Wifi,
} from 'lucide-react';

/**
 * Maps a category slug to a consistent line icon used across the header
 * category rail, homepage category tiles and category directory.
 */
export function getCategoryIcon(slug: string) {
  const s = (slug || '').toLowerCase();

  // Top-level departments.
  if (s === 'appliances') return Plug;
  if (/electronics/.test(s)) return Cpu;
  if (/storage-routers-and-mifi/.test(s)) return HardDrive;

  // Appliances subcategories.
  if (/air-conditioner/.test(s)) return AirVent;
  if (/fridge|freezer/.test(s)) return Refrigerator;
  if (/washing|dryer/.test(s)) return WashingMachine;
  if (/kitchen-appliance/.test(s)) return Microwave;
  if (/home-appliances/.test(s)) return Plug;
  if (/fan|cooling/.test(s)) return Fan;

  // Shared product groups.
  if (/laptop|computer|computing/.test(s)) return Laptop;
  if (/tablet/.test(s)) return Tablet;
  if (/phone/.test(s)) return Smartphone;
  if (/power|solar|energy|generator|inverter|stabilizer|ups/.test(s)) return BatteryCharging;
  if (/wearable|smartwatch|watch/.test(s)) return Watch;
  if (/audio|headphone|earbud|speaker/.test(s)) return Headphones;
  if (/mifi/.test(s)) return Wifi;
  if (/router|network/.test(s)) return Router;
  if (/projector|projection/.test(s)) return Projector;
  if (/camera|photograph/.test(s)) return Camera;
  if (/security|surveillance|cctv/.test(s)) return Cctv;
  if (/smart-home/.test(s)) return Home;
  if (/tv|theatre|entertainment/.test(s)) return Tv;
  if (/gaming|stream/.test(s)) return Gamepad2;
  if (/storage|drive|memory|flash/.test(s)) return HardDrive;
  if (/cable|adapter|accessor|connect|hub/.test(s)) return Cable;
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
