import React from 'react';
import { ShoppingCart, Store, LogOut } from 'lucide-react';
import BrandLogo from './BrandLogo.jsx';
import { isSupabaseConfigured } from '../lib/supabaseClient.js';

export default function Navbar({ currentAccount, shopName, onLogOut, onClearAll }) {
  const isBuyer = currentAccount?.role === 'customer';

  return (
    <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-slate-800 px-3 sm:px-6 py-3 shadow-sm">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BrandLogo size="md" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm sm:text-base tracking-tight">
                SMART TROLLEY
              </span>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/60">
                {isSupabaseConfigured ? 'Live Email OTP & Escrow' : 'Local Mode'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {isBuyer
                ? `Buyer: ${currentAccount.displayName} (${currentAccount.email})`
                : `Seller: ${shopName || currentAccount.displayName} • 30-Day Free Trial`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800">
          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1.5 ${
              isBuyer ? 'bg-emerald-600 text-white' : 'bg-sky-600 text-white'
            }`}
          >
            {isBuyer ? (
              <>
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Buyer Account</span>
              </>
            ) : (
              <>
                <Store className="w-3.5 h-3.5" />
                <span>Seller Account</span>
              </>
            )}
          </span>

          <button
            type="button"
            onClick={onClearAll}
            className="px-2.5 py-1.5 rounded-lg text-[11px] text-rose-300 hover:text-white border-l border-slate-800 cursor-pointer"
          >
            Reset
          </button>

          <button
            type="button"
            onClick={onLogOut}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Out ({isBuyer ? 'Switch to Seller' : 'Switch to Buyer'})</span>
          </button>
        </div>
      </div>
    </header>
  );
}