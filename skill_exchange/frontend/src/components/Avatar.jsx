import React, { useState } from 'react';

export default function Avatar({ src, name = '', size = 'md', className = '' }) {
  const [imageError, setImageError] = useState(false);

  const sizeClasses = {
    sm: 'w-10 h-10 text-sm',
    md: 'w-16 h-16 text-xl',
    lg: 'w-24 h-24 text-3xl',
    xl: 'w-32 h-32 text-4xl',
  }[size] || 'w-16 h-16 text-xl';

  const getInitials = (fullName) => {
    if (!fullName) return '?';
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  };

  const hasValidImage = src && !imageError;

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-2xl overflow-hidden flex-shrink-0 shadow-md ${sizeClasses} ${className}`}
    >
      {hasValidImage ? (
        <img
          src={src}
          alt={name ? `${name}'s profile` : 'Profile'}
          onError={() => setImageError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-peach-600 to-peach-500 flex items-center justify-center font-bold text-white tracking-wider border border-white/20">
          {getInitials(name)}
        </div>
      )}
    </div>
  );
}
