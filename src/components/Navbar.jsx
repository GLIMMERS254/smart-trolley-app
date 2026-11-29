import React, { useState, useEffect } from 'react';
import { ShoppingCart, Store, LogOut, Download, CheckCircle2 } from 'lucide-react';
import BrandLogo from './BrandLogo.jsx';
import { isSupabaseConfigured } from '../lib/supabaseClient.js';

export default function Navbar({ currentAccount, shopName, onLogOut, onClearAll }) {
  const isBuyer = currentAccount?.role === 'customer';
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
      setIsInstalled(true);
    }

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowInstallHelp(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleDownloadAppClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowInstallHelp((prev) => !prev);
  };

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
                {isSupabaseConfigured ? 'Live Cloud & Escrow' : 'Local Mode'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {isBuyer
                ? `Buyer: ${currentAccount.displayName} (${currentAccount.email})`
                : `Seller: ${shopName || currentAccount.displayName} • 30-Day Free Trial`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800">
          {!isInstalled ? (
            <button
              type="button"
              onClick={handleDownloadAppClick}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Install Smart Trolley directly onto your phone App List or Home Screen"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download App</span>
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-700/60 text-[11px] font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>App Installed</span>
            </span>
          )}

          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1.5 ${
              isBuyer ? 'bg-slate-800 text-emerald-300' : 'bg-sky-700 text-white'
            }`}
          >
            {isBuyer ? (
              <>
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Buyer</span>
              </>
            ) : (
              <>
                <Store className="w-3.5 h-3.5" />
                <span>Seller</span>
              </>
            )}
          </span>

          <button
            type="button"
            onClick={onClearAll}
            className="px-2 py-1.5 rounded-lg text-[11px] text-rose-300 hover:text-white border-l border-slate-800 cursor-pointer"
          >
            Reset
          </button>

          <button
            type="button"
            onClick={onLogOut}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {showInstallHelp && (
        <div className="max-w-7xl mx-auto mt-2.5 p-3 rounded-xl bg-slate-900 border border-emerald-600/60 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="text-slate-200">
            <strong className="text-emerald-400">Install Smart Trolley to Your Phone App List:</strong>{' '}
            On <strong>Android (Chrome)</strong> tap <strong>⋮ (3 dots) → Install app / Add to Home screen</strong>. On{' '}
            <strong>iPhone (Safari)</strong> tap <strong>Share (↑) → Add to Home Screen</strong>. Or continue using it right here in your browser!
          </div>
          <button
            type="button"
            onClick={() => setShowInstallHelp(false)}
            className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-bold cursor-pointer"
          >
            Got It
          </button>
        </div>
      )}
    </header>
  );
}