import React from 'react';

export default function AmbientBackground({ subtle = false }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
    >
      {/* Base green mesh gradient */}
      <div className="absolute inset-0 bg-saas-mesh" />

      {/* Subtle 4% grid pattern */}
      <div
        className={`absolute inset-0 bg-grid-subtle ${
          subtle ? 'opacity-70' : 'opacity-100'
        }`}
      />

      {/* Top-right soft radial green glow */}
      <div
        className="absolute -top-32 -right-32 w-[34rem] h-[34rem] rounded-full bg-peach-400/15 blur-3xl animate-float-slow"
      />

      {/* Bottom-left soft radial green glow */}
      <div
        className="absolute -bottom-36 -left-36 w-[32rem] h-[32rem] rounded-full bg-peach-500/10 blur-3xl animate-float-slow"
        style={{ animationDelay: '4s' }}
      />

      {/* Lightweight abstract decorative SVG rings */}
      <svg
        className="absolute top-16 right-8 w-64 h-64 text-peach-500/[0.06] hidden lg:block"
        viewBox="0 0 200 200"
        fill="none"
      >
        <circle cx="100" cy="100" r="82" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
        <circle cx="100" cy="100" r="56" stroke="currentColor" strokeWidth="1" />
        <circle cx="158" cy="42" r="5" fill="currentColor" />
      </svg>

      <svg
        className="absolute bottom-12 left-10 w-56 h-56 text-peach-600/[0.05] hidden lg:block"
        viewBox="0 0 200 200"
        fill="none"
      >
        <circle cx="100" cy="100" r="72" stroke="currentColor" strokeWidth="1" />
        <circle cx="100" cy="100" r="42" stroke="currentColor" strokeWidth="1" strokeDasharray="3 5" />
      </svg>
    </div>
  );
}
