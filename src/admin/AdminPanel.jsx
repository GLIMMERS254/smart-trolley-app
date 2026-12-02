import React, { useState } from 'react';
import {
  ShieldCheck,
  Store,
  Users,
  Receipt,
  CheckCircle2,
  XCircle,
  Lock,
  LogOut
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo.jsx';
import { formatKES } from '../lib/formatters.js';

const ADMIN_PASSCODE = '2540';

export default function AdminPanel({
  accounts = [],
  shops = [],
  orders = [],
  transactions = [],
  onVerifyShop,
  onToggleShopOpen,
  onReleaseOrder,
  onRefundOrder,
  notify
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [adminTab, setAdminTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (passcodeInput.trim() === ADMIN_PASSCODE) {
              setUnlocked(true);
              if (notify) notify('Admin Control Panel unlocked.');
            } else if (notify) {
              notify('Incorrect Admin Passcode.');
            }
          }}
          className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 text-center shadow-xl"
        >
          <div className="flex justify-center">
            <BrandLogo size="lg" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-950">
              Smart Trolley Admin Control
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter your Master Admin PIN to manage shops, KYC verification, orders, and
              transaction codes.
            </p>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="password"
              maxLength={8}
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="Admin PIN (Default: 2540)"
              className="w-full pl-10 pr-4 py-2.5 text-center text-sm border border-slate-300 rounded-xl font-mono font-extrabold tracking-widest"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
          >
            Enter Admin Panel
          </button>
          <a
            href="?portal=buyer"
            className="block text-[11px] font-bold text-slate-500 hover:underline"
          >
            ← Back to Marketplace
          </a>
        </form>
      </div>
    );
  }

  const totalEscrowVolume = transactions
    .filter((t) => t.type === 'ESCROW_PAYMENT')
    .reduce((sum, t) => sum + Number(t.amountKes || 0), 0);

  const totalReleasedVolume = transactions
    .filter((t) => t.type === 'ESCROW_RELEASE')
    .reduce((sum, t) => sum + Number(t.amountKes || 0), 0);

  const filteredTxns = transactions.filter((t) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(t.txCode || '').toLowerCase().includes(q) ||
      String(t.orderId || '').toLowerCase().includes(q) ||
      String(t.shopName || '').toLowerCase().includes(q) ||
      String(t.accountName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-12">
      <header className="bg-slate-950 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <div>
              <div className="font-extrabold text-sm">SMART TROLLEY ADMIN PANEL</div>
              <div className="text-[10px] text-emerald-400">
                Platform Oversight • KYC • Escrow &amp; Transaction Codes
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="?portal=buyer"
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold"
            >
              Marketplace
            </a>
            <button
              type="button"
              onClick={() => {
                setUnlocked(false);
                setPasscodeInput('');
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-900/80 hover:bg-rose-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Lock Admin
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border">
            <div className="text-[11px] font-bold text-slate-500">Registered Accounts</div>
            <div className="text-2xl font-extrabold text-slate-950 mt-1">{accounts.length}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              {accounts.filter((a) => a.role === 'merchant').length} Shops •{' '}
              {accounts.filter((a) => a.role === 'customer').length} Buyers
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border">
            <div className="text-[11px] font-bold text-slate-500">Active Shops</div>
            <div className="text-2xl font-extrabold text-sky-900 mt-1">{shops.length}</div>
            <div className="text-[10px] text-emerald-700 font-bold mt-0.5">
              {shops.filter((s) => s.kycVerified).length} KYC Verified
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border">
            <div className="text-[11px] font-bold text-slate-500">Escrow Payments Volume</div>
            <div className="text-2xl font-extrabold text-emerald-800 mt-1">
              {formatKES(totalEscrowVolume)}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">{orders.length} Total Orders</div>
          </div>

          <div className="bg-white p-4 rounded-2xl border">
            <div className="text-[11px] font-bold text-slate-500">Cleared Payouts</div>
            <div className="text-2xl font-extrabold text-slate-950 mt-1">
              {formatKES(totalReleasedVolume)}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              {transactions.length} Recorded Txn Codes
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border">
          {[
            ['overview', 'Transaction Codes Ledger', Receipt],
            ['shops', `Shops & KYC (${shops.length})`, Store],
            ['orders', `Escrow Orders (${orders.length})`, ShieldCheck],
            ['users', `Users & Security (${accounts.length})`, Users]
          ].map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setAdminTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                adminTab === id ? 'bg-slate-950 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {adminTab === 'overview' && (
          <div className="bg-white rounded-2xl border p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold">
                Verified Transaction Codes Ledger ({filteredTxns.length})
              </h3>
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Txn Code (STE-...), Order ID, Shop, or User..."
                className="px-3.5 py-2 text-xs border rounded-xl w-full sm:w-80"
              />
            </div>

            {filteredTxns.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 border border-dashed rounded-xl">
                No transactions recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b bg-slate-50 text-[11px] text-slate-600">
                      <th className="p-2.5 font-extrabold">Transaction Code</th>
                      <th className="p-2.5 font-extrabold">Type</th>
                      <th className="p-2.5 font-extrabold">Order / Ref</th>
                      <th className="p-2.5 font-extrabold">Account / Shop</th>
                      <th className="p-2.5 font-extrabold">Amount</th>
                      <th className="p-2.5 font-extrabold">Method</th>
                      <th className="p-2.5 font-extrabold">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredTxns.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono font-extrabold text-emerald-800">
                          {t.txCode}
                        </td>
                        <td className="p-2.5 font-bold">{t.type.replace(/_/g, ' ')}</td>
                        <td className="p-2.5 font-mono text-[11px]">{t.orderId || t.mpesaRef}</td>
                        <td className="p-2.5">
                          {t.shopName || t.accountName || 'Smart Trolley User'}
                        </td>
                        <td className="p-2.5 font-extrabold">{formatKES(t.amountKes)}</td>
                        <td className="p-2.5 text-slate-600">{t.paymentMethod}</td>
                        <td className="p-2.5 text-[11px] text-slate-500">
                          {t.createdAt ? new Date(t.createdAt).toLocaleString() : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {adminTab === 'shops' && (
          <div className="space-y-3">
            {shops.length === 0 ? (
              <div className="bg-white rounded-2xl border p-8 text-center text-xs text-slate-500">
                No shops registered yet.
              </div>
            ) : (
              shops.map((s) => (
                <div
                  key={s.id}
                  className="bg-white rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2">
                      <strong className="text-sm">{s.name}</strong>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${
                          s.kycVerified
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {s.kycVerified ? 'KYC Verified' : 'Pending KYC'}
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${
                          s.isOpen !== false
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {s.isOpen !== false ? 'OPEN' : 'SUSPENDED / CLOSED'}
                      </span>
                    </div>
                    <div className="text-slate-600">
                      {s.pinnedAddress} ({s.area}) • {s.products?.length || 0} Products
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onVerifyShop && onVerifyShop(s.id, !s.kycVerified)}
                      className="px-3 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {s.kycVerified ? 'Revoke KYC' : 'Approve KYC'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleShopOpen && onToggleShopOpen(s.id, s.isOpen === false)}
                      className="px-3 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      {s.isOpen !== false ? 'Suspend Shop' : 'Activate Shop'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {adminTab === 'orders' && (
          <div className="space-y-3">
            {orders.length === 0 ? (
              <div className="bg-white rounded-2xl border p-8 text-center text-xs text-slate-500">
                No escrow orders yet.
              </div>
            ) : (
              orders.map((o) => (
                <div
                  key={o.id}
                  className="bg-white rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="font-extrabold">
                      {o.id} • Txn: <span className="font-mono text-emerald-800">{o.txCode}</span>{' '}
                      • {formatKES(o.buyerPaidTotal)}
                    </div>
                    <div className="text-slate-600">
                      Buyer: {o.buyerName} → Shop: {o.shopName} • Status:{' '}
                      <strong>{o.status}</strong>
                    </div>
                  </div>

                  {o.status !== 'RELEASED' && o.status !== 'REFUNDED_TO_WALLET' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onReleaseOrder && onReleaseOrder(o.id)}
                        className="px-3 py-2 rounded-xl bg-emerald-700 text-white font-extrabold cursor-pointer"
                      >
                        Force Release to Seller
                      </button>
                      <button
                        type="button"
                        onClick={() => onRefundOrder && onRefundOrder(o.id)}
                        className="px-3 py-2 rounded-xl bg-rose-700 text-white font-extrabold cursor-pointer"
                      >
                        Refund Buyer Wallet
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {adminTab === 'users' && (
          <div className="bg-white rounded-2xl border p-5 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b bg-slate-50 text-[11px] text-slate-600">
                  <th className="p-2.5 font-extrabold">Name</th>
                  <th className="p-2.5 font-extrabold">Role</th>
                  <th className="p-2.5 font-extrabold">Email &amp; Phone</th>
                  <th className="p-2.5 font-extrabold">Login PIN Status</th>
                  <th className="p-2.5 font-extrabold">Wallet PIN Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {accounts.map((a) => (
                  <tr key={a.id}>
                    <td className="p-2.5 font-extrabold">{a.displayName}</td>
                    <td className="p-2.5 uppercase font-bold">{a.role}</td>
                    <td className="p-2.5">
                      {a.email} • {a.phone}
                    </td>
                    <td className="p-2.5 font-mono text-[11px] text-emerald-700">
                      {a.pin ? 'SHA-256 Encrypted' : 'OTP Only (Buyer)'}
                    </td>
                    <td className="p-2.5 font-mono text-[11px] text-emerald-700">
                      {a.walletPin ? 'SHA-256 Encrypted' : 'Not Set'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}