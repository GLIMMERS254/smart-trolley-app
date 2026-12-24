import React from 'react';
import { Store, Briefcase, ShoppingBag } from 'lucide-react';

const ROLES = [
  { id: 'seller', label: 'Seller Account', Icon: Store },
  { id: 'provider', label: 'Service Provider', Icon: Briefcase },
  { id: 'buyer', label: 'Buyer Account', Icon: ShoppingBag }
];

export default function PortalRoleSwitcher({
  identity = '',
  activeRole = 'seller',
  onSwitchRole,
  unreadNotifications = 0,
  onOpenNotifications
}) {
  return (
    <div className="bg-white border-b border-[#3b7a1f]/20 px-3 sm:px-6 py-2.5">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {ROLES.map(({ id, label, Icon }) => {
            const active = activeRole === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSwitchRole && onSwitchRole(id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                  active
                    ? 'bg-[#3b7a1f] text-white shadow-2xs'
                    : 'bg-[#f4f9f1] text-[#255213] hover:bg-[#e8f4e2]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          {identity && (
            <span className="hidden sm:inline text-[11px] font-bold text-[#255213] bg-[#e8f4e2] px-2.5 py-1 rounded-full">
              {identity}
            </span>
          )}
          {onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="px-3 py-1.5 rounded-xl bg-[#255213] hover:bg-[#2f6318] text-white text-[11px] font-extrabold cursor-pointer"
            >
              Notifications ({unreadNotifications})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}