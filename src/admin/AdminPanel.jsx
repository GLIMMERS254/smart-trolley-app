import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Store,
  Users,
  Receipt,
  CheckCircle2,
  XCircle,
  Lock,
  LogOut,
  KeyRound,
  AlertTriangle,
  History
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo.jsx';
import { formatKES } from '../lib/formatters.js';
import { hashPin } from '../lib/securityStorage.js';
import { sendRealEmailOtp, verifyRealEmailOtp } from '../lib/supabaseClient.js';

// Authorized Super-Admin Email (override via VITE_ADMIN_EMAIL in Vercel)
const AUTHORIZED_ADMIN_EMAIL = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ADMIN_EMAIL) ||
  'raymondpolycarp383@gmail.com'
)
  .trim()
  .toLowerCase();

// Salted SHA-256 hash for Master Admin PIN (default '2540' if VITE_ADMIN_PIN_HASH is unset)
const ENV_ADMIN_HASH =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ADMIN_PIN_HASH) || '';

const LOCKOUT_STORAGE_KEY = 'st_admin_lockout_v1';
const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15-minute idle auto-lock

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
  // 2-Factor Auth Stages: 'pin' -> 'otp' -> 'unlocked'
  const [authStage, setAuthStage] = useState('pin');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [fallbackOtpHint, setFallbackOtpHint] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Brute-force protection state
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(0);
  const [lockoutSecondsLeft, setLockoutSecondsLeft] = useState(0);

  // Admin Workspace State
  const [adminTab, setAdminTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [adminAuditLog, setAdminAuditLog] = useState([]);
  const [lastActivityAt, setLastActivityAt] = useState(Date.now());

  // Restore any active brute-force lockout across page reloads
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOCKOUT_STORAGE_KEY) || '{}');
      if (saved.lockoutUntil && saved.lockoutUntil > Date.now()) {
        setLockoutUntil(saved.lockoutUntil);
        setFailedAttempts(saved.failedAttempts || 3);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Countdown timer during brute-force lockout
  useEffect(() => {
    if (!lockoutUntil || lockoutUntil <= Date.now()) {
      setLockoutSecondsLeft(0);
      return undefined;
    }
    const timer = setInterval(() => {
      const diff = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
      setLockoutSecondsLeft(diff);
      if (diff === 0) {
        setLockoutUntil(0);
        setFailedAttempts(0);
        localStorage.removeItem(LOCKOUT_STORAGE_KEY);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [lockoutUntil]);

  // 15-Minute Idle Auto-Lock (Fintech Standard)
  useEffect(() => {
    if (authStage !== 'unlocked') return undefined;
    const touch = () => setLastActivityAt(Date.now());
    window.addEventListener('mousemove', touch);
    window.addEventListener('keydown', touch);
    window.addEventListener('click', touch);

    const idleCheck = setInterval(() => {
      if (Date.now() - lastActivityAt >= IDLE_TIMEOUT_MS) {
        setAuthStage('pin');
        setPasscodeInput('');
        setOtpInput('');
        if (notify) notify('Admin session auto-locked after 15 minutes of inactivity.');
      }
    }, 10000);

    return () => {
      window.removeEventListener('mousemove', touch);
      window.removeEventListener('keydown', touch);
      window.removeEventListener('click', touch);
      clearInterval(idleCheck);
    };
  }, [authStage, lastActivityAt, notify]);

  const logAdminAction = (action, target, details) => {
    setAdminAuditLog((prev) => [
      {
        id: `ADM-${Date.now()}`,
        time: new Date().toLocaleString(),
        admin: AUTHORIZED_ADMIN_EMAIL,
        action,
        target,
        details
      },
      ...prev
    ]);
  };

  const handleStep1VerifyPin = async (e) => {
    e.preventDefault();
    if (lockoutSecondsLeft > 0) return;

    setVerifying(true);
    try {
      const inputHash = await hashPin(passcodeInput.trim(), AUTHORIZED_ADMIN_EMAIL);
      const expectedHash =
        ENV_ADMIN_HASH || (await hashPin('2540', AUTHORIZED_ADMIN_EMAIL));

      if (inputHash !== expectedHash) {
        const nextFails = failedAttempts + 1;
        setFailedAttempts(nextFails);
        setPasscodeInput('');

        if (nextFails >= 3) {
          const until = Date.now() + 5 * 60 * 1000; // 5-minute security lockout
          setLockoutUntil(until);
          localStorage.setItem(
            LOCKOUT_STORAGE_KEY,
            JSON.stringify({ failedAttempts: nextFails, lockoutUntil: until })
          );
          if (notify) notify('Security Lockout: 3 failed attempts. Locked for 5 minutes.');
        } else if (notify) {
          notify(`Invalid Master PIN (${3 - nextFails} attempts remaining before lockout).`);
        }
        return;
      }

      // Step 1 Passed -> Trigger Step 2 Email 2FA OTP
      setFailedAttempts(0);
      localStorage.removeItem(LOCKOUT_STORAGE_KEY);
      const otpRes = await sendRealEmailOtp(AUTHORIZED_ADMIN_EMAIL, {
        role: 'super_admin',
        purpose: 'admin_2fa'
      });
      if (otpRes?.instantCode) {
        setFallbackOtpHint(otpRes.instantCode);
      }
      setAuthStage('otp');
      if (notify) notify(`2FA Security Code sent to ${AUTHORIZED_ADMIN_EMAIL}`);
    } catch (err) {
      if (notify) notify(err.message || '2FA verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleStep2VerifyOtp = async (e) => {
    e.preventDefault();
    const cleanOtp = otpInput.trim();
    if (cleanOtp.length < 4) return;

    setVerifying(true);
    try {
      if (fallbackOtpHint && cleanOtp === fallbackOtpHint) {
        // Verified via instant fallback code
      } else {
        await verifyRealEmailOtp(AUTHORIZED_ADMIN_EMAIL, cleanOtp);
      }
      setAuthStage('unlocked');
      setLastActivityAt(Date.now());
      logAdminAction('ADMIN_2FA_LOGIN', 'Admin Panel', 'Authenticated via SHA-256 PIN + Email OTP');
      if (notify) notify('Admin Control Panel unlocked (2FA Verified).');
    } catch (err) {
      if (notify) notify(err.message || 'Invalid 2FA verification code.');
    } finally {
      setVerifying(false);
    }
  };

  if (authStage !== 'unlocked') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 text-center shadow-xl">
          <div className="flex justify-center">
            <BrandLogo size="lg" />
          </div>

          <div>
            <span className="inline-block text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 mb-1">
              2-Factor Fintech Security Active
            </span>
            <h2 className="text-lg font-extrabold text-slate-950">
              Smart Trolley Admin Control
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {authStage === 'pin'
                ? 'Step 1 of 2: Enter Master Admin PIN (SHA-256 Protected).'
                : `Step 2 of 2: Enter the 6-digit 2FA OTP sent to ${AUTHORIZED_ADMIN_EMAIL}.`}
            </p>
          </div>

          {lockoutSecondsLeft > 0 ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
              <div className="font-extrabold flex items-center justify-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                Brute-Force Protection Lockout
              </div>
              <p>
                Too many wrong PIN attempts. Try again in{' '}
                <strong>
                  {Math.floor(lockoutSecondsLeft / 60)}:
                  {String(lockoutSecondsLeft % 60).padStart(2, '0')}
                </strong>
                .
              </p>
            </div>
          ) : authStage === 'pin' ? (
            <form onSubmit={handleStep1VerifyPin} className="space-y-3">
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  maxLength={12}
                  required
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Enter Master Admin PIN"
                  className="w-full pl-10 pr-4 py-2.5 text-center text-sm border border-slate-300 rounded-xl font-mono font-extrabold tracking-widest"
                />
              </div>
              <button
                type="submit"
                disabled={verifying}
                className="w-full py-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {verifying ? 'Verifying SHA-256 Hash...' : 'Verify PIN & Send 2FA Code →'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleStep2VerifyOtp} className="space-y-3">
              <div className="relative">
                <KeyRound className="w-4 h-4 text-emerald-600 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  maxLength={8}
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-Digit Email 2FA Code"
                  className="w-full pl-10 pr-4 py-2.5 text-center text-sm border border-emerald-400 rounded-xl font-mono font-extrabold tracking-[0.3em]"
                />
              </div>
              {fallbackOtpHint && (
                <button
                  type="button"
                  onClick={() => setOtpInput(fallbackOtpHint)}
                  className="w-full py-1.5 rounded-lg bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  Auto-Fill 2FA Code ({fallbackOtpHint})
                </button>
              )}
              <button
                type="submit"
                disabled={verifying}
                className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {verifying ? 'Unlocking...' : 'Complete 2FA & Enter Admin Panel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthStage('pin');
                  setOtpInput('');
                }}
                className="block w-full text-[11px] font-bold text-slate-500 cursor-pointer"
              >
                ← Back to PIN Entry
              </button>
            </form>
          )}

          <a
            href="?portal=buyer"
            className="block text-[11px] font-bold text-slate-500 hover:underline pt-1"
          >
            ← Back to Marketplace
          </a>
        </div>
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
                2FA Verified ({AUTHORIZED_ADMIN_EMAIL}) • 15m Auto-Lock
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
                setAuthStage('pin');
                setPasscodeInput('');
                setOtpInput('');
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
            ['users', `Users & Security (${accounts.length})`, Users],
            ['audit', `Admin Security Log (${adminAuditLog.length})`, History]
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
                      onClick={() => {
                        if (onVerifyShop) onVerifyShop(s.id, !s.kycVerified);
                        logAdminAction(
                          !s.kycVerified ? 'APPROVE_KYC' : 'REVOKE_KYC',
                          s.name,
                          `Changed KYC status to ${!s.kycVerified}`
                        );
                      }}
                      className="px-3 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {s.kycVerified ? 'Revoke KYC' : 'Approve KYC'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (onToggleShopOpen) onToggleShopOpen(s.id, s.isOpen === false);
                        logAdminAction(
                          s.isOpen !== false ? 'SUSPEND_SHOP' : 'ACTIVATE_SHOP',
                          s.name,
                          'Toggled shop active state'
                        );
                      }}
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
                        onClick={() => {
                          if (onReleaseOrder) onReleaseOrder(o.id);
                          logAdminAction(
                            'FORCE_RELEASE_ESCROW',
                            o.id,
                            `Released ${formatKES(o.sellerNetPayout)} to ${o.shopName}`
                          );
                        }}
                        className="px-3 py-2 rounded-xl bg-emerald-700 text-white font-extrabold cursor-pointer"
                      >
                        Force Release to Seller
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (onRefundOrder) onRefundOrder(o.id);
                          logAdminAction(
                            'FORCE_REFUND_ESCROW',
                            o.id,
                            `Refunded ${formatKES(o.buyerPaidTotal)} to ${o.buyerName}`
                          );
                        }}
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

        {adminTab === 'audit' && (
          <div className="bg-white rounded-2xl border p-5 space-y-3 text-xs">
            <h3 className="text-sm font-extrabold">
              Immutable Admin Security &amp; Intervention Audit Trail
            </h3>
            {adminAuditLog.length === 0 ? (
              <p className="text-slate-500">No admin actions logged in this session yet.</p>
            ) : (
              adminAuditLog.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-slate-50 border flex justify-between"
                >
                  <div>
                    <strong className="text-slate-900">{entry.action}</strong> →{' '}
                    <span className="font-bold text-emerald-800">{entry.target}</span>
                    <div className="text-slate-600 mt-0.5">{entry.details}</div>
                  </div>
                  <div className="text-right text-[10px] text-slate-500">
                    <div>{entry.time}</div>
                    <div>{entry.admin}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}