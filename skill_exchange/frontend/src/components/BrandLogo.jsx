import React from 'react';

export default function BrandLogo({ compact = false, subtitle = null }) {
  return (
    <div className="flex items-center space-x-2.5 min-w-0">
      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-peach-500 to-peach-600 text-white flex items-center justify-center font-display font-extrabold text-base shadow-sm ring-1 ring-peach-600/20 flex-shrink-0">
        S
      </div>
      {!compact && (
        <div className="min-w-0">
          <span className="text-base sm:text-lg font-display font-bold text-gray-900 tracking-tight block leading-none truncate">
            Skill Exchange
          </span>
          {subtitle && (
            <span className="text-[10px] font-semibold uppercase tracking-wider text-peach-700 block mt-0.5 truncate">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
