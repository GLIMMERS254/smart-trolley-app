import React from 'react';
import BrandLogo from './BrandLogo.jsx';

export default function Navbar({
  currentAccount,
  shopName,
  isGuestBuyer = false,
  onOpenBuyerAuth,
  onLogOut
}) {
  if (!currentAccount && !isGuestBuyer) return null;

  const isBuyer = !currentAccount || currentAccount.role === 'customer';

  return (
    <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <BrandLogo size="sm" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xs sm:text-sm tracking-tight">
                {isBuyer ? 'SMART TROLLEY MARKETPLACE' : 'SMART TROLLEY SELLER STUDIO'}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                  isBuyer ? 'bg-emerald-600' : 'bg-sky-600'
                }`}
              >
                {currentAccount
                  ? isBuyer
                    ? 'BUYER PORTAL'
                    : 'SHOP PORTAL'
                  : 'EXPLORE SHOPS'}
              </span>
            </div>
            <p className="text-[10px] text-slate-300">
              {currentAccount ? (
                <>
                  Signed in: <strong>{shopName || currentAccount.displayName}</strong> (
                  {currentAccount.email})
                </>
              ) : (
                <>Browsing as Guest — Sign in or register to chat, bargain &amp; buy</>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={isBuyer ? '?portal=seller' : '?portal=buyer'}
            className="hidden sm:inline-block px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] font-bold text-emerald-300 border border-slate-700"
          >
            {isBuyer ? 'Open Shop Portal' : 'Open Buyer Portal'}
          </a>
          {currentAccount ? (
            <button
              type="button"
              onClick={onLogOut}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold border border-slate-700 cursor-pointer"
            >
              Log Out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenBuyerAuth}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
            >
              Sign In / Register
            </button>
          )}
        </div>
      </div>
    </header>
  );
}