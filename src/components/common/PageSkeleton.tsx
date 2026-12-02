import React from 'react';
import { Skeleton } from '../ui';

/** Loading placeholder that matches a list page's layout, so nothing jumps when it arrives. */
export const PageSkeleton: React.FC = () => (
  <div className="space-y-5" role="status" aria-label="Loading">
    <div className="flex justify-center pt-2" aria-hidden>
      <span className="flex flex-col items-center justify-end h-10">
        <span className="ball-bounce block w-4 h-4 rounded-full bg-lime shadow-[inset_-3px_-3px_0_rgb(31_90_62/0.45),0_0_0_1.5px_var(--color-forest-600)]" />
        <span className="ball-shadow block mt-1 w-4 h-1 rounded-full bg-zinc-900" />
      </span>
    </div>
    <div className="space-y-2">
      <Skeleton className="h-12 w-64" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
    <div className="flex gap-3">
      <Skeleton className="h-8 w-72" />
      <div className="flex-1" />
      <Skeleton className="h-8 w-56" />
    </div>
    <div className="border-t-2 border-zinc-900">
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-3.5 border-b border-zinc-200 last:border-0">
          <Skeleton className="w-9 h-9" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-44" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="h-3.5 w-20" />
        </div>
      ))}
    </div>
    <span className="sr-only">Loading…</span>
  </div>
);
