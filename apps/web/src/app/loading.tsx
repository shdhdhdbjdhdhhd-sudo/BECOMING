import React from 'react';

export default function Loading() {
  return (
    <div className="space-y-6 p-4 md:p-7">
      <div className="flex items-center gap-3">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        <span className="text-xs font-medium text-muted">جاري تحميل البيانات...</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-36 animate-pulse rounded-lg border border-borderSubtle bg-surface"
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-lg border border-borderSubtle bg-surface" />
        <div className="h-64 animate-pulse rounded-lg border border-borderSubtle bg-surface" />
      </div>
    </div>
  );
}
