import React from 'react';

export default function BrandLogo({ size = 'md', className = '' }) {
  const dimensions =
    size === 'xl'
      ? 'w-36 h-24 px-4 py-2.5'
      : size === 'lg'
      ? 'w-28 h-20 px-3 py-2'
      : size === 'sm'
      ? 'w-14 h-10 px-2 py-1'
      : 'w-20 h-14 px-2.5 py-1.5';

  return (
    <div
      className={`inline-flex items-center justify-center rounded-full bg-white border-2 border-[#3b7a1f]/30 shadow-md ring-4 ring-[#e8f4e2] overflow-hidden shrink-0 ${dimensions} ${className}`}
    >
      <img
        src="/logo.png"
        alt="Smart Trolley Logo"
        className="w-full h-full object-contain scale-105"
      />
    </div>
  );
}