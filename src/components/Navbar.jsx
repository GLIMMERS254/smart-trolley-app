import React from 'react';
import BrandLogo from './BrandLogo.jsx';

export default function Navbar({
  currentAccount,
  shopName,
  onLogOut
}) {
  if (!currentAccount) return null;
  const isBuyer = currentAccount.role === 'customer';

  return (
    <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo size="sm"/>
          <div className="min-w-0">
            <div className="font-extrabold text-sm tracking-tight truncate">
              {isBuyer ? 'SMART TROLLEY MARKETPLACE' : 'SMART TROLLEY SELLER STUDIO'}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {isBuyer
                ? `Buyer: ${currentAccount.displayName}`
                : `Shop: ${shopName || currentAccount.displayName}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`hidden sm:inline-block text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full ${
              isBuyer ? 'bg-emerald-900/70 text-emerald-300' : 'bg-sky-900/70 text-sky-300'
            }`}
          >
            {isBuyer ? 'Buyer Account' : 'Shop Account'}
          </span>
          <button
            type="button"
            onClick={onLogOut}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold border border-slate-700 cursor-pointer"
          >
            Log Out
          </button>
        </div>
      </div>
    </header>
  );
}