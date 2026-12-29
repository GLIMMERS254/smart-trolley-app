import React, { useState, useEffect } from 'react';
import { Download, Share, PlusSquare, CheckCircle2, X } from 'lucide-react';
import BrandLogo from './BrandLogo.jsx';

export default function InstallAppBanner({ apkUrl = '/smart-trolley.apk' }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('install') === '1';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    // Detect if already running as an installed standalone app
    const standalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true;
    if (standalone) {
      setIsInstalled(true);
      return undefined;
    }

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowGuideModal(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowGuideModal(true);
  };

  if (isInstalled) return null;

  return (
    <>
      {/* WhatsApp-Web Style Top/Bottom App Install Suggestion Bar */}
      {!dismissed && (
        <div className="bg-emerald-950 text-white border-b border-emerald-800 px-3 sm:px-6 py-2.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo size="sm" className="!w-8 !h-8" />
              <div className="min-w-0 text-xs">
                <span className="font-extrabold text-emerald-300">
                  Get the Smart Trolley App
                </span>{' '}
                <span className="text-slate-200 hidden sm:inline">
                  — Faster checkout, instant chat alerts &amp; offline access on your phone!
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleInstallClick}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                Install App
              </button>
              <button
                type="button"
                onClick={() => setDismissed(true)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
                title="Hide banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detailed Download / Add-to-Home-Screen Modal (Triggered via ?install=1 or iPhone/Browser fallback) */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2.5">
                <BrandLogo size="sm" />
                <div>
                  <h3 className="text-sm font-extrabold">Install Smart Trolley App</h3>
                  <p className="text-[11px] text-slate-500">
                    Free Official App • Works on Android, iPhone &amp; PC
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>

            {deferredPrompt ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3 text-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" />
                <div className="text-xs font-extrabold text-emerald-950">
                  Ready for 1-Tap Instant Installation!
                </div>
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Install Smart Trolley Now
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border space-y-1.5">
                  <div className="font-extrabold text-slate-900">
                    Option 1: Android Chrome (1-Tap Install)
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Tap the <strong>3 dots (⋮)</strong> at the top-right corner of Chrome and select{' '}
                    <strong>&ldquo;Install app&rdquo;</strong> or{' '}
                    <strong>&ldquo;Add to Home screen&rdquo;</strong>.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border space-y-1.5">
                  <div className="font-extrabold text-slate-900">
                    Option 2: iPhone / iPad (Safari)
                  </div>
                  <p className="text-slate-600 leading-relaxed flex flex-wrap items-center gap-1">
                    Tap <Share className="w-3.5 h-3.5 inline text-sky-700" />{' '}
                    <strong>Share</strong> at the bottom of Safari, then tap{' '}
                    <PlusSquare className="w-3.5 h-3.5 inline text-slate-800" />{' '}
                    <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
                  </p>
                </div>

                {apkUrl && (
                  <>
                    <a
                      href={apkUrl}
                      download="Smart-Trolley-Kenya.apk"
                      className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      Direct Android APK Download (.apk)
                    </a>
                    <p className="text-[10px] text-slate-500 text-center">
                      The updated logo appears in browser-installed apps. The direct APK needs a signed
                      app update before its installed icon can change.
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}