import React from 'react';
import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton-shimmer rounded-md', className)} />;
}

export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-black/[0.06] shadow-card overflow-hidden p-4 space-y-4">
      <Skeleton className="w-full aspect-[4/5] rounded-lg" />
      <div className="space-y-2">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-4 w-1/4" />
      </div>
    </div>
  );
}
