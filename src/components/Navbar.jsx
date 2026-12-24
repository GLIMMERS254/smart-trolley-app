import React from 'react';
import { ArrowLeft, Bell, LogOut, User } from 'lucide-react';
import BrandLogo from './BrandLogo.jsx';

export default function Navbar({
  currentAccount,
  shopName,
  portalMode = 'buyer',
  isGuestBuyer = false,
  unreadCount = 0,
  onOpenBuyerAuth,
  onOpenNotifications,
  onBack,
  onLogOut
}) {
  const isSeller = currentAccount?.role === 'merchant';

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#4d8c32]/20 px-3 sm:px-6 py-2 shadow-2xs">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        {/* Left: Back Button + Oval Logo */}
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-9 h-9 rounded-full bg-[#edf5e6] hover:bg-[#dcebcf] text-[#4d8c32] flex items-center justify-center cursor-pointer shrink-0 transition"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <BrandLogo size="sm" />
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-[#254a1c] truncate">
              SMART <span className="font-normal text-slate-800">Trolley</span>
            </div>
            {isSeller && shopName && (
              <div className="text-[10px] font-bold text-[#4d8c32] truncate">
                {shopName}
              </div>
            )}
          </div>
        </div>

        {/* Right: Notification Bell + Switch Portal + Auth */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenNotifications}
            className="relative w-9 h-9 rounded-full bg-[#edf5e6] hover:bg-[#dcebcf] text-[#4d8c32] flex items-center justify-center cursor-pointer transition"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-extrabold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {(!isSeller || portalMode === 'provider') && (
            <a
              href="?portal=seller"
              className="inline-flex px-2.5 py-1.5 rounded-full bg-[#edf5e6] hover:bg-[#dcebcf] text-[#254a1c] border border-[#4d8c32]/30 text-[10px] sm:text-[11px] font-extrabold transition"
            >
              Seller
            </a>
          )}
          {(!isSeller || portalMode === 'seller') && (
            <a
              href="?portal=provider"
              className="inline-flex px-2.5 py-1.5 rounded-full bg-[#edf5e6] hover:bg-[#dcebcf] text-[#254a1c] border border-[#4d8c32]/30 text-[10px] sm:text-[11px] font-extrabold transition"
            >
              Provider
            </a>
          )}

          {isGuestBuyer ? (
            <button
              type="button"
              onClick={onOpenBuyerAuth}
              className="px-3.5 py-1.5 rounded-full bg-[#4d8c32] hover:bg-[#356e24] text-white text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer transition"
            >
              <User className="w-3.5 h-3.5" />
              Login / Register
            </button>
          ) : (
            <button
              type="button"
              onClick={onLogOut}
              className="px-3 py-1.5 rounded-full bg-[#edf5e6] hover:bg-[#dcebcf] text-[#254a1c] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer transition"
              title="Log out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}