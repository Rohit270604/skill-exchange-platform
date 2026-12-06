import React from 'react';

export default function LoadingSpinner({ message = 'Loading...', size = 'md' }) {
  const sizeClasses = {
    sm: 'h-5 w-5',
    md: 'h-8 w-8',
    lg: 'h-12 w-12',
  }[size] || 'h-8 w-8';

  return (
    <div className="flex flex-col items-center justify-center p-8 space-y-3">
      <div className="relative">
        <div className={`animate-spin rounded-full border-2 border-gray-200 border-t-peach-500 ${sizeClasses}`} />
        <div className={`absolute inset-0 rounded-full blur-sm bg-peach-500/20 animate-pulse ${sizeClasses}`} />
      </div>
      {message && (
        <p className="text-sm font-medium text-gray-600 animate-pulse tracking-wide">
          {message}
        </p>
      )}
    </div>
  );
}
