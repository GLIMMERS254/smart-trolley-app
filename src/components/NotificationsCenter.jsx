import React, { useState } from 'react';
import { Bell, Package, Truck, Wallet, RotateCcw, CalendarCheck, CheckCheck } from 'lucide-react';

const TYPE_META = {
  order: { label: 'New Order', Icon: Package, cls: 'bg-[#e8f4e2] text-[#255213]' },
  booking: { label: 'Booking', Icon: CalendarCheck, cls: 'bg-[#e8f4e2] text-[#255213]' },
  delivery: { label: 'Delivered', Icon: Truck, cls: 'bg-sky-50 text-sky-900' },
  payment: { label: 'Paid', Icon: Wallet, cls: 'bg-emerald-50 text-emerald-900' },
  refund: { label: 'Refunded', Icon: RotateCcw, cls: 'bg-rose-50 text-rose-800' }
};

export default function NotificationsCenter({
  notifications = [],
  roleFilter = 'all',
  onMarkAllRead,
  onMarkOneRead
}) {
  const [filter, setFilter] = useState('all');

  const visible = notifications.filter((n) => {
    const roleMatch = roleFilter === 'all' || n.audience === 'all' || n.audience === roleFilter;
    const typeMatch = filter === 'all' || n.type === filter;
    return roleMatch && typeMatch;
  });

  return (
    <div className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-4 sm:p-5 space-y-4 text-xs shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e8f4e2] pb-3">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#3b7a1f]" />
          <h3 className="text-sm font-extrabold text-[#255213]">Notifications</h3>
          <span className="px-2 py-0.5 rounded-full bg-[#e8f4e2] text-[#255213] text-[10px] font-extrabold">
            {visible.filter((n) => !n.read).length} unread
          </span>
        </div>
        {onMarkAllRead && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="px-3 py-1.5 rounded-xl bg-[#f4f9f1] hover:bg-[#e8f4e2] text-[#255213] font-extrabold flex items-center gap-1 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" /> Mark all read
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {['all', 'order', 'booking', 'delivery', 'payment', 'refund'].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${
              filter === k
                ? 'bg-[#3b7a1f] text-white'
                : 'bg-[#f4f9f1] text-[#255213] hover:bg-[#e8f4e2]'
            }`}
          >
            {k === 'all' ? 'All' : TYPE_META[k]?.label || k}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="p-8 text-center text-slate-500 border border-dashed border-[#3b7a1f]/20 rounded-xl">
          No notifications for orders, deliveries, payments, or refunds yet.
        </div>
      ) : (
        <div className="divide-y divide-[#e8f4e2]">
          {visible.map((n) => {
            const meta = TYPE_META[n.type] || TYPE_META.order;
            const Icon = meta.Icon;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => onMarkOneRead && onMarkOneRead(n.id)}
                className={`w-full py-3 px-2.5 text-left flex items-start justify-between gap-3 cursor-pointer transition ${
                  n.read ? 'bg-white' : 'bg-[#f4f9f1]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${meta.cls}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-extrabold text-[#255213] flex items-center gap-1.5">
                      <span>{n.title}</span>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-[#3b7a1f] inline-block" />}
                    </div>
                    <p className="text-slate-600 mt-0.5">{n.body}</p>
                  </div>
                </div>
                <span className="text-[10px] text-slate-500 shrink-0">{n.time}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}