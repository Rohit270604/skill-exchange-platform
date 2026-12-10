import React from 'react';

export function SkeletonCardGrid({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="glass-card border border-gray-200/80 rounded-2xl p-5 sm:p-6 shadow-glass animate-pulse space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-peach-100/80" />
              <div className="space-y-2">
                <div className="h-4 w-28 bg-gray-200/80 rounded-md" />
                <div className="h-3 w-20 bg-gray-100 rounded-md" />
              </div>
            </div>
            <div className="h-6 w-20 bg-peach-100/80 rounded-full" />
          </div>
          <div className="h-1.5 w-full bg-gray-100 rounded-full" />
          <div className="flex gap-2">
            <div className="h-6 w-16 bg-peach-50 rounded-lg border border-peach-100" />
            <div className="h-6 w-20 bg-peach-50 rounded-lg border border-peach-100" />
            <div className="h-6 w-14 bg-peach-50 rounded-lg border border-peach-100" />
          </div>
          <div className="h-12 w-full bg-gray-100/80 rounded-xl" />
          <div className="flex gap-2 pt-2 border-t border-gray-100">
            <div className="h-9 flex-1 bg-gray-100 rounded-xl" />
            <div className="h-9 flex-1 bg-peach-100/70 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonList({ count = 3 }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="glass-card border border-gray-200/80 rounded-2xl p-5 sm:p-6 shadow-glass animate-pulse flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4 flex-1">
            <div className="w-14 h-14 rounded-2xl bg-peach-100/80 flex-shrink-0" />
            <div className="space-y-2.5 flex-1 max-w-md">
              <div className="h-4 w-44 bg-gray-200/80 rounded-md" />
              <div className="h-3 w-64 bg-gray-100 rounded-md" />
              <div className="h-8 w-full bg-gray-100/70 rounded-xl" />
            </div>
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-24 bg-gray-100 rounded-xl" />
            <div className="h-9 w-24 bg-peach-100/70 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
