import React from 'react';

export default function BrandLogo({ size = 'md', className = '' }) {
  const dimensions =
    size === 'xl'
      ? 'w-24 h-24'
      : size === 'lg'
      ? 'w-16 h-16'
      : size === 'sm'
      ? 'w-10 h-10'
      : 'w-12 h-12';

  return (
    <div
      className={`inline-flex items-center justify-center rounded-full bg-white border-2 border-[#4d8c32]/40 shadow-sm overflow-hidden shrink-0 ${dimensions} ${className}`}
    >
      <img
        src="/logo.png"
        alt="Smart Trolley Logo"
        className="w-full h-full object-cover object-center scale-125"
      />
    </div>
  );
}