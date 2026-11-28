import React from 'react';

export default function BrandLogo({ size = 'md' }) {
  const dim = size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  return (
    <div className={`${dim} rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center shrink-0`} title="Smart Trolley">
      <svg viewBox="0 0 120 120" className="w-4/5 h-4/5" fill="none">
        <circle cx="24" cy="44" r="4.5" stroke="#84CC16" strokeWidth="3.5" />
        <line x1="28.5" y1="44" x2="43" y2="44" stroke="#84CC16" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="34" y1="53" x2="46" y2="53" stroke="#84CC16" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="18" cy="61" r="4.5" stroke="#84CC16" strokeWidth="3.5" />
        <line x1="22.5" y1="61" x2="49" y2="61" stroke="#84CC16" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="28" cy="70" r="4.5" stroke="#84CC16" strokeWidth="3.5" />
        <line x1="32.5" y1="70" x2="52" y2="70" stroke="#84CC16" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M22 30H35L48 77H88C91 77 93.5 75 94.5 72L102 47C103 43.5 100.5 40 97 40H40" fill="#84CC16" />
        <line x1="47" y1="52" x2="94" y2="52" stroke="#F1F5F9" strokeWidth="3" strokeLinecap="round" />
        <line x1="51" y1="64" x2="90" y2="64" stroke="#F1F5F9" strokeWidth="3" strokeLinecap="round" />
        <path d="M49 77C43 81 42 89 47 93H88" stroke="#84CC16" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="51" cy="95" r="7.5" stroke="#84CC16" strokeWidth="4.5" fill="#F1F5F9" />
        <circle cx="83" cy="95" r="7.5" stroke="#84CC16" strokeWidth="4.5" fill="#F1F5F9" />
        <path d="M62 42V36C62 30.5 66.5 26 72 26C77.5 26 82 30.5 82 36V42" stroke="#64748B" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M72 39L57 44V56C57 65.5 63.5 73.5 72 76.5C80.5 73.5 87 65.5 87 56V44L72 39Z" fill="#84CC16" stroke="#64748B" strokeWidth="3.2" />
        <circle cx="72" cy="54" r="3" fill="#FFFFFF" />
        <path d="M70.5 56L69.5 63H74.5L73.5 56H70.5Z" fill="#FFFFFF" />
      </svg>
    </div>
  );
}