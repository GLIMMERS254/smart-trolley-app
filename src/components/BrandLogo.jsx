import React from 'react';

export default function BrandLogo({ size = 'md', className = '' }) {
  const sizeClass =
    size === 'xl'
      ? 'w-28 h-28'
      : size === 'lg'
      ? 'w-20 h-20'
      : size === 'sm'
      ? 'w-9 h-9'
      : 'w-12 h-12';

  return (
    <img
      src="/logo.png"
      alt="Smart Trolley Logo"
      className={`${sizeClass} object-contain rounded-2xl bg-white p-1 shadow-sm ${className}`}
    />
  );
}