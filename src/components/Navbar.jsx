import React from 'react';
import { ArrowLeftRight, PlusCircle } from 'lucide-react';
import BrandLogo from './BrandLogo.jsx';

export default function Navbar({
  currentAccount,
  sameEmailAccounts,
  onSwitchAccount,
  onOpenAuthAddAccount,
  onSignOut
}) {
  if (!currentAccount) return null;
  const isBuyer = currentAccount.role === 'customer';

  return (
    <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-slate-800 px-3 sm:px-6 py-3">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BrandLogo size="md" />
          {currentAccount.avatar && (
            <img
              src={currentAccount.avatar}
              alt={currentAccount.displayName}
              className="w-9 h-9 rounded-full object-cover border-2 border-emerald-400"
            />
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm sm:text-base">
                {currentAccount.displayName}
              </span>
              <span
                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                  isBuyer
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                    : 'bg-sky-950 text-sky-300 border border-sky-700/60'
                }`}
              >
                {isBuyer ? 'Buyer Account' : 'Seller Shop'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Verified Email: {currentAccount.email} • {currentAccount.phone}
            </p>
          </div>
        </div>

        {/* Strict Email-Bound Account Switcher (Only shows accounts registered to THIS email) */}
        <div className="flex flex-wrap items-center gap-2 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
          <div className="flex items-center gap-1.5 px-2 text-[11px] text-slate-400">
            <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-400" />
            <span>My Accounts ({sameEmailAccounts.length}):</span>
          </div>
          <select
            value={currentAccount.id}
            onChange={(e) => onSwitchAccount(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-extrabold border border-slate-700 cursor-pointer"
          >
            {sameEmailAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.displayName} ({acc.role === 'customer' ? 'Buyer' : 'Shop'})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenAuthAddAccount}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            title="Create another Shop or Buyer account under your email"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Add Shop / Buyer
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="px-2.5 py-1.5 rounded-lg text-[11px] text-slate-400 hover:text-white border-l border-slate-800 cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    </header>
  );
}