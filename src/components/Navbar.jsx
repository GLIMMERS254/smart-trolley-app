import React from 'react';
import BrandLogo from './BrandLogo.jsx';

export default function Navbar({
  currentAccount,
  shopName,
  onLogOut,
  onClearAll
}) {
  if (!currentAccount) return null;
  const isBuyer = currentAccount.role === 'customer';

  return (
    <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-slate-800 px-3 sm:px-6 py-3">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BrandLogo size="md"/>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm tracking-tight">SMART TROLLEY</span>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded uppercase ${
                  isBuyer ? 'bg-emerald-600' : 'bg-sky-600'
                }`}
              >
                {isBuyer ? 'Buyer Account' : 'Seller Account'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {isBuyer
                ? `${currentAccount.displayName} • ${currentAccount.email}`
                : `${shopName || currentAccount.displayName} • Seller Studio`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLogOut}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
          >
            Log Out
          </button>
          <button
            type="button"
            onClick={onClearAll}
            className="px-2.5 py-1.5 rounded-lg bg-rose-950 text-rose-300 border border-rose-800/60 text-[11px] font-semibold cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>
    </header>
  );
}