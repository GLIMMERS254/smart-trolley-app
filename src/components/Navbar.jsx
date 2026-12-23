import React from 'react';
import { ArrowLeft, Bell, LogOut, User } from 'lucide-react';
import BrandLogo from './BrandLogo.jsx';

export default function Navbar({
  currentAccount,
  shopName,
  isGuestBuyer = false,
  unreadCount = 0,
  onOpenBuyerAuth,
  onOpenNotifications,
  onBack,
  onLogOut
}) {
  const isSeller = currentAccount?.role === 'merchant';

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-emerald-900/15 px-3 sm:px-6 py-2.5 shadow-2xs">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        {/* Left: Back Button + Logo */}
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-9 h-9 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#1b4d3e] flex items-center justify-center cursor-pointer shrink-0"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <BrandLogo size="sm" />
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-[#1b4d3e] truncate">
              SMART Trolley
            </div>
            {isSeller && shopName && (
              <div className="text-[10px] font-bold text-emerald-700 truncate">
                {shopName}
              </div>
            )}
          </div>
        </div>

        {/* Right: Notification Bar Bell + Switch Portal + Auth */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenNotifications}
            className="relative w-9 h-9 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#1b4d3e] flex items-center justify-center cursor-pointer"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-extrabold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {!isSeller && (
            <a
              href="?portal=seller"
              className="hidden sm:inline-flex px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#1b4d3e] border border-emerald-300 text-[11px] font-extrabold"
            >
              Seller Login
            </a>
          )}

          {isGuestBuyer ? (
            <button
              type="button"
              onClick={onOpenBuyerAuth}
              className="px-3.5 py-1.5 rounded-full bg-[#1b4d3e] hover:bg-emerald-800 text-white text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              Login / Register
            </button>
          ) : (
            <button
              type="button"
              onClick={onLogOut}
              className="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#1b4d3e] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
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