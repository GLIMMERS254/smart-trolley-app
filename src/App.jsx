import React, { useState, useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import Navbar from './components/Navbar.jsx';
import AuthPortal, { getPortalMode } from './auth/AuthPortal.jsx';
import BuyerWorkspace from './buyer/BuyerWorkspace.jsx';
import SellerWorkspace from './seller/SellerWorkspace.jsx';
import CheckoutModal from './components/CheckoutModal.jsx';
import { formatKES } from './lib/formatters.js';
import {
  supabase,
  isSupabaseConfigured,
  fetchAllCloudState,
  upsertCloudAccount,
  upsertCloudShop,
  insertCloudChat,
  upsertCloudOrder
} from './lib/supabaseClient.js';

const STORAGE_KEY = 'smart_trolley_production_clean_v1';
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export default function App() {
  const portalMode = getPortalMode();
  const isRiderWeb = portalMode === 'rider';

  const [accounts, setAccounts] = useState([]);
  const [currentAccountId, setCurrentAccountId] = useState(null);
  const [activeEmail, setActiveEmail] = useState('');
  const [toast, setToast] = useState('');
  const [completionBanner, setCompletionBanner] = useState('');
  const [riderOnline, setRiderOnline] = useState(true);

  const [shops, setShops] = useState([]);
  const [cart, setCart] = useState({});
  const [chats, setChats] = useState({});
  const [paymentRequests, setPaymentRequests] = useState({});
  const [orders, setOrders] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [buyerWallet, setBuyerWallet] = useState(0);
  const [sellerLocked, setSellerLocked] = useState(0);
  const [sellerCleared, setSellerCleared] = useState(0);
  const [checkoutModal, setCheckoutModal] = useState(null);
  const [sellerSessionPinInput, setSellerSessionPinInput] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (Array.isArray(d.accounts)) setAccounts(d.accounts);
      if (d.currentAccountId) setCurrentAccountId(d.currentAccountId);
      if (d.activeEmail) setActiveEmail(d.activeEmail);
      if (Array.isArray(d.shops)) setShops(d.shops);
      if (d.cart) setCart(d.cart);
      if (d.chats) setChats(d.chats);
      if (d.paymentRequests) setPaymentRequests(d.paymentRequests);
      if (Array.isArray(d.orders)) setOrders(d.orders);
      if (Array.isArray(d.auditLogs)) setAuditLogs(d.auditLogs);
      if (typeof d.buyerWallet === 'number') setBuyerWallet(d.buyerWallet);
      if (typeof d.sellerLocked === 'number') setSellerLocked(d.sellerLocked);
      if (typeof d.sellerCleared === 'number') setSellerCleared(d.sellerCleared);
    } catch {
      // Ignore storage read errors
    }
  }, []);

  // Real-time cloud sync connecting Web 1 (Buyers & Shops) and Web 2 (Delivery Riders)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const syncFromCloud = async () => {
      try {
        const cloud = await fetchAllCloudState();
        if (!cloud) return;
        if (cloud.accounts.length > 0) setAccounts(cloud.accounts);
        if (cloud.shops.length > 0) setShops(cloud.shops);
        if (Object.keys(cloud.chats).length > 0) setChats(cloud.chats);
        if (Object.keys(cloud.paymentRequests).length > 0) {
          setPaymentRequests(cloud.paymentRequests);
        }
        if (cloud.orders.length > 0) setOrders(cloud.orders);
      } catch {
        // Ignore transient sync errors
      }
    };

    syncFromCloud();

    const channel = supabase
      .channel('smart-trolley-two-webs-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'st_accounts' }, syncFromCloud)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'st_shops' }, syncFromCloud)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'st_chats' }, syncFromCloud)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'st_orders' }, syncFromCloud)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          accounts,
          currentAccountId,
          activeEmail,
          shops,
          cart,
          chats,
          paymentRequests,
          orders,
          auditLogs,
          buyerWallet,
          sellerLocked,
          sellerCleared
        })
      );
    } catch {
      // Ignore storage write errors
    }
  }, [
    accounts,
    currentAccountId,
    activeEmail,
    shops,
    cart,
    chats,
    paymentRequests,
    orders,
    auditLogs,
    buyerWallet,
    sellerLocked,
    sellerCleared
  ]);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? '' : p)), 4500);
  };

  const triggerSuccessRedirect = (label, returnHomeFn) => {
    setCompletionBanner(label || 'Application Completed Successfully');
    setTimeout(() => {
      setCompletionBanner('');
      if (typeof returnHomeFn === 'function') returnHomeFn();
    }, 1800);
  };

  useEffect(() => {
    const t = setInterval(() => {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.status !== 'INSPECTION_WINDOW') return o;
          if (o.remainingSeconds <= 1) {
            setSellerLocked((b) => Math.max(0, b - o.sellerNetPayout));
            setSellerCleared((b) => b + o.sellerNetPayout);
            return { ...o, remainingSeconds: 0, status: 'RELEASED' };
          }
          return { ...o, remainingSeconds: o.remainingSeconds - 1 };
        })
      );
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const rawAccount = accounts.find((a) => a.id === currentAccountId) || null;
  // Enforce portal isolation: Rider Web only keeps rider accounts signed in; Marketplace Web only keeps buyer/shop accounts signed in
  const currentAccount =
    rawAccount &&
    ((isRiderWeb && rawAccount.role === 'rider') || (!isRiderWeb && rawAccount.role !== 'rider'))
      ? rawAccount
      : null;

  const handleRegisterAccount = (newAcc) => {
    setAccounts((prev) => [...prev.filter((a) => a.id !== newAcc.id), newAcc]);
    setActiveEmail(newAcc.email);
    upsertCloudAccount(newAcc);

    if (newAcc.role === 'merchant') {
      const shopId = `shop-${newAcc.id}`;
      const createdShop = {
        id: shopId,
        ownerAccountId: newAcc.id,
        name: newAcc.displayName,
        area: newAcc.location,
        pinnedAddress: newAcc.location,
        category: newAcc.category || 'General Retail & Wholesale',
        description: newAcc.description || '',
        avatar: newAcc.avatar || '',
        kycVerified: !!newAcc.kycVerified,
        kycDocType: newAcc.docType || 'bn2',
        kycSummary: newAcc.kycScanResult?.summary || 'Verified Business Document',
        scheduleMode: 'open_forever',
        openDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        opensAt: '08:00 AM',
        closesAt: '08:00 PM',
        tempClosedActive: false,
        closedNote: 'Closed temporarily until further notice',
        isOpen: true,
        deliveryCostBearer: 'buyer',
        deliveryFeeKes: 150,
        rating: 5.0,
        reviewCount: 0,
        products: []
      };
      setShops((prev) => [createdShop, ...prev.filter((s) => s.id !== shopId)]);
      upsertCloudShop(createdShop);
    }
  };

  const handleResetPinForEmail = (email, { sellerPin, walletPin }) => {
    setAccounts((prev) =>
      prev.map((acc) => {
        if (acc.email.toLowerCase() !== email.toLowerCase()) return acc;
        const updated = {
          ...acc,
          pin: acc.role === 'merchant' ? sellerPin : acc.pin,
          walletPin
        };
        upsertCloudAccount(updated);
        return updated;
      })
    );
  };

  const handleLoginSuccess = (acc) => {
    const stamped = { ...acc, lastAuthenticatedAt: Date.now() };
    setAccounts((prev) => [...prev.filter((item) => item.id !== acc.id), stamped]);
    upsertCloudAccount(stamped);
    setActiveEmail(acc.email);
    setCurrentAccountId(acc.id);
    const roleLabel =
      acc.role === 'customer'
        ? 'Buyer'
        : acc.role === 'rider'
        ? 'Delivery Rider'
        : 'Seller';
    notify(`Signed in as ${acc.displayName} (${roleLabel}).`);
  };

  const handleLogOut = () => {
    setCurrentAccountId(null);
    setCheckoutModal(null);
    notify('Logged out cleanly.');
  };

  const appFooter = (
    <footer className="mt-auto py-3 px-4 text-center text-[11px] font-semibold text-slate-600 border-t border-slate-200 bg-white">
      @right reserved Raymond Mutua
    </footer>
  );

  if (!currentAccount) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="flex-1 flex flex-col">
          <AuthPortal
            accounts={accounts}
            activeEmail={activeEmail}
            onRegisterAccount={handleRegisterAccount}
            onResetPinForEmail={handleResetPinForEmail}
            onLoginSuccess={handleLoginSuccess}
          />
        </div>
        {appFooter}
      </div>
    );
  }

  const isSellerSessionExpired =
    currentAccount.role === 'merchant' &&
    Date.now() - Number(currentAccount.lastAuthenticatedAt || 0) >= TWENTY_FOUR_HOURS_MS;

  if (isSellerSessionExpired) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md w-full p-6 space-y-4 text-center">
            <h2 className="text-lg font-extrabold text-slate-950">Seller 24-Hour PIN Check</h2>
            <p className="text-xs text-slate-600">
              Enter your 4-digit Seller Login PIN for <strong>{currentAccount.displayName}</strong>.
            </p>
            <input
              type="password"
              maxLength={4}
              value={sellerSessionPinInput}
              onChange={(e) => setSellerSessionPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-full px-4 py-3 text-center text-lg border border-slate-300 rounded-xl font-mono font-extrabold tracking-[0.5em]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleLogOut}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Log Out
              </button>
              <button
                type="button"
                onClick={() => {
                  if (sellerSessionPinInput !== currentAccount.pin) {
                    notify('Incorrect Seller 4-Digit Login PIN.');
                    setSellerSessionPinInput('');
                    return;
                  }
                  setAccounts((prev) =>
                    prev.map((a) =>
                      a.id === currentAccount.id ? { ...a, lastAuthenticatedAt: Date.now() } : a
                    )
                  );
                  setSellerSessionPinInput('');
                  notify('Seller session unlocked for 24 hours!');
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
              >
                Unlock Shop
              </button>
            </div>
          </div>
        </div>
        {appFooter}
      </div>
    );
  }

  const ownedSellerShop =
    shops.find((s) => s.ownerAccountId === currentAccount.id) || shops[0] || null;

  const handleSaveShop = (patch) => {
    setShops((prev) => {
      if (ownedSellerShop) {
        const updated = { ...ownedSellerShop, ...patch };
        upsertCloudShop(updated);
        return prev.map((s) => (s.id === ownedSellerShop.id ? updated : s));
      }
      const created = {
        id: `shop-${currentAccount.id}`,
        ownerAccountId: currentAccount.id,
        rating: 5.0,
        reviewCount: 0,
        isOpen: true,
        scheduleMode: 'open_forever',
        openDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        opensAt: '08:00 AM',
        closesAt: '08:00 PM',
        tempClosedActive: false,
        closedNote: 'Closed temporarily until further notice',
        products: [],
        ...patch
      };
      upsertCloudShop(created);
      return [created, ...prev];
    });
    notify('Shop profile, description, photo & schedule saved to cloud!');
  };

  const handleAddProduct = (prod) => {
    if (!ownedSellerShop) {
      notify('Save your Shop Profile first.');
      return;
    }
    const updatedShop = {
      ...ownedSellerShop,
      products: [{ id: `prod-${Date.now()}`, ...prod }, ...ownedSellerShop.products]
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    upsertCloudShop(updatedShop);
    triggerSuccessRedirect(`Completed: "${prod.name}" is now live on all devices!`);
  };

  const handleDeleteProduct = (prodId) => {
    if (!ownedSellerShop) return;
    const updatedShop = {
      ...ownedSellerShop,
      products: ownedSellerShop.products.filter((p) => p.id !== prodId)
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    upsertCloudShop(updatedShop);
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[prodId];
      return copy;
    });
    notify('Product removed completely from your shop.');
  };

  const handleAdjustStock = (prodId, delta) => {
    if (!ownedSellerShop) return;
    const prod = ownedSellerShop.products.find((p) => p.id === prodId);
    if (!prod) return;
    const nextStock = Math.max(0, Number(prod.stock || 0) + delta);
    const actual = nextStock - Number(prod.stock || 0);
    const nextTier =
      nextStock <= 0 ? 'out' : nextStock <= 5 ? 'low' : nextStock < 25 ? 'medium' : 'large';
    const updatedShop = {
      ...ownedSellerShop,
      products: ownedSellerShop.products.map((p) =>
        p.id === prodId ? { ...p, stock: nextStock, stockTier: nextTier } : p
      )
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    upsertCloudShop(updatedShop);
    setAuditLogs((prev) => [
      {
        id: `AUD-${Date.now()}`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        productName: prod.name,
        qtyDelta: actual,
        note: actual < 0 ? 'Physical shop sale / stock reduced' : 'Stock added / restocked'
      },
      ...prev
    ]);
    notify('Stock updated across all devices!');
  };

  const handleSetExactStock = (prodId, exactQty, stockTier) => {
    if (!ownedSellerShop) return;
    const prod = ownedSellerShop.products.find((p) => p.id === prodId);
    if (!prod) return;
    const target = Math.max(0, Math.floor(Number(exactQty)));
    if (Number.isNaN(target)) return;
    const diff = target - Number(prod.stock || 0);
    const updatedShop = {
      ...ownedSellerShop,
      products: ownedSellerShop.products.map((p) =>
        p.id === prodId
          ? { ...p, stock: target, stockTier: stockTier || p.stockTier }
          : p
      )
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    upsertCloudShop(updatedShop);
    if (diff !== 0) {
      setAuditLogs((prev) => [
        {
          id: `AUD-${Date.now()}`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          productName: prod.name,
          qtyDelta: diff,
          note: `Stock availability updated to ${(stockTier || 'updated').toUpperCase()}`
        },
        ...prev
      ]);
    }
    notify(`Stock level updated to ${stockTier ? stockTier.toUpperCase() : `${target} units`}!`);
  };

  const handleSendChat = (shopId, senderRole, payload) => {
    const targetShopId = shopId || ownedSellerShop?.id || shops[0]?.id || 'default';
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const msgObj =
      typeof payload === 'string'
        ? {
            id: `m-${Date.now()}`,
            sender: senderRole,
            senderName: currentAccount.displayName,
            type: 'text',
            text: payload,
            time
          }
        : {
            id: `m-${Date.now()}`,
            sender: senderRole,
            senderName: currentAccount.displayName,
            time,
            ...payload
          };

    setChats((prev) => ({
      ...prev,
      [targetShopId]: [...(prev[targetShopId] || []), msgObj]
    }));
    insertCloudChat(targetShopId, msgObj);
  };

  const handlePushRequest = (shopId, selectedItems, agreedTotal, sellerPinInput) => {
    const targetShop = shops.find((s) => s.id === shopId) || ownedSellerShop;
    if (!targetShop) return;
    if (sellerPinInput !== currentAccount.pin) {
      notify('Invalid Seller 4-Digit Login PIN.');
      return;
    }
    const fee =
      targetShop.deliveryCostBearer === 'buyer' ? Number(targetShop.deliveryFeeKes || 0) : 0;
    const reqObj = {
      id: `REQ-${Math.floor(1000 + Math.random() * 9000)}`,
      shopId: targetShop.id,
      shopName: targetShop.name,
      buyerName: 'Buyer',
      items: selectedItems,
      itemsSubtotal: agreedTotal,
      agreedTotal: agreedTotal + fee,
      status: 'PENDING_CUSTOMER_PAYMENT'
    };
    setPaymentRequests((prev) => ({
      ...prev,
      [targetShop.id]: reqObj
    }));
    handleSendChat(targetShop.id, 'seller', {
      type: 'payment_link',
      request: reqObj,
      text: `Payment Link Ready (${formatKES(agreedTotal + fee)}): ${selectedItems
        .map((i) => `${i.qty}x ${i.name}`)
        .join(', ')} — Pay via M-Pesa or Buyer Wallet.`
    });
    notify('Payment link pushed to Buyer chat!');
  };

  const modalShop =
    (checkoutModal?.shopId && shops.find((s) => s.id === checkoutModal.shopId)) ||
    shops[0] ||
    null;

  const modalSubtotal = (() => {
    if (!checkoutModal || !modalShop) return 0;
    if (checkoutModal.type === 'direct') {
      const p = modalShop.products.find((x) => x.id === checkoutModal.productId);
      return (p?.price || 0) * (checkoutModal.qty || 1);
    }
    if (checkoutModal.type === 'cart') {
      return modalShop.products.reduce((s, p) => s + p.price * (cart[p.id] || 0), 0);
    }
    if (checkoutModal.type === 'request') {
      return paymentRequests[modalShop.id]?.itemsSubtotal || 0;
    }
    return 0;
  })();

  const handleConfirmOrder = ({
    orderCode,
    location,
    phone,
    paymentLabel,
    usedWallet,
    breakdown
  }) => {
    if (!modalShop) return;
    if (usedWallet) setBuyerWallet((b) => Math.max(0, b - breakdown.buyerGrossTotal));
    const newOrd = {
      id: orderCode,
      shopId: modalShop.id,
      shopName: modalShop.name,
      buyerName: currentAccount.displayName,
      deliveryLocation: location,
      arrivalPhone: phone,
      paymentMethod: paymentLabel,
      buyerPaidTotal: breakdown.buyerGrossTotal,
      sellerNetPayout: breakdown.sellerNetTarget,
      status: modalShop.isOpen ? 'NEW_PAID_ORDER' : 'SCHEDULED_FOR_OPENING',
      remainingSeconds: 6 * 3600,
      rating: 0
    };
    setOrders((prev) => [newOrd, ...prev]);
    upsertCloudOrder(newOrd);
    setSellerLocked((b) => b + breakdown.sellerNetTarget);

    if (checkoutModal.type === 'direct') {
      const prod = modalShop.products.find((p) => p.id === checkoutModal.productId);
      if (prod) {
        const updatedModalShop = {
          ...modalShop,
          products: modalShop.products.map((p) =>
            p.id === prod.id
              ? { ...p, stock: Math.max(0, p.stock - (checkoutModal.qty || 1)) }
              : p
          )
        };
        setShops((prev) => prev.map((s) => (s.id === modalShop.id ? updatedModalShop : s)));
        upsertCloudShop(updatedModalShop);
      }
    } else if (checkoutModal.type === 'cart') {
      setCart({});
    } else if (checkoutModal.type === 'request') {
      setPaymentRequests((p) => ({
        ...p,
        [modalShop.id]: { ...p[modalShop.id], status: 'PAID_IN_ESCROW' }
      }));
    }

    setCheckoutModal(null);
    triggerSuccessRedirect(`Completed: Escrow Order ${orderCode} Confirmed!`);
  };

  const handleAdvanceOrder = (orderId, nextStatus) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        if (nextStatus === 'RELEASED') {
          setSellerLocked((b) => Math.max(0, b - o.sellerNetPayout));
          setSellerCleared((b) => b + o.sellerNetPayout);
        } else if (nextStatus === 'REFUNDED_TO_WALLET') {
          setSellerLocked((b) => Math.max(0, b - o.sellerNetPayout));
          setBuyerWallet((b) => b + o.buyerPaidTotal);
        }
        const updatedOrd = {
          ...o,
          status: nextStatus,
          remainingSeconds: nextStatus === 'INSPECTION_WINDOW' ? 6 * 3600 : 0
        };
        upsertCloudOrder(updatedOrd);
        return updatedOrd;
      })
    );
    notify(`Order updated to ${nextStatus.replace(/_/g, ' ')}.`);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <Navbar
        currentAccount={currentAccount}
        shopName={ownedSellerShop?.name}
        onLogOut={handleLogOut}
        onClearAll={() => {
          localStorage.removeItem(STORAGE_KEY);
          setAccounts([]);
          setCurrentAccountId(null);
          setShops([]);
          setOrders([]);
          setChats({});
          setAuditLogs([]);
          setBuyerWallet(0);
          setSellerLocked(0);
          setSellerCleared(0);
          notify('Workspace reset to clean empty state.');
        }}
      />

      {toast && (
        <div className="bg-slate-900 text-emerald-300 text-xs font-semibold px-4 py-2.5 text-center border-b border-slate-800">
          {toast}
        </div>
      )}

      {completionBanner && (
        <div className="bg-emerald-700 text-white text-xs font-extrabold px-4 py-2.5 flex items-center justify-center gap-2 border-b border-emerald-500 shadow-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-200 shrink-0" />
          <span>{completionBanner} — Returning to Dashboard Home...</span>
        </div>
      )}

      {currentAccount.role === 'rider' ? (
        <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-amber-100 text-amber-900">
                  Connected Rider Web
                </span>
                <button
                  type="button"
                  onClick={() => setRiderOnline((v) => !v)}
                  className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded cursor-pointer ${
                    riderOnline ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-800'
                  }`}
                >
                  {riderOnline ? 'ONLINE & ACCEPTING JOBS' : 'OFFLINE'}
                </button>
              </div>
              <h2 className="text-lg font-extrabold text-slate-950 mt-1">
                {currentAccount.displayName}
              </h2>
              <p className="text-xs text-slate-600">
                Stage / Area: <strong>{currentAccount.location}</strong> • Phone:{' '}
                <strong>{currentAccount.phone}</strong>
                {currentAccount.vehicleInfo ? ` • ${currentAccount.vehicleInfo}` : ''}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-right">
              <div className="text-[10px] font-bold text-emerald-800">Rider Wallet PIN</div>
              <div className="text-sm font-mono font-extrabold text-emerald-950">
                {currentAccount.walletPin}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-950">
              Live Shop &amp; Buyer Delivery Dispatches ({orders.length})
            </h3>
            {!riderOnline ? (
              <p className="text-xs text-amber-800 bg-amber-50 p-4 rounded-xl font-semibold">
                You are currently OFFLINE. Toggle ONLINE above to receive live delivery orders from
                Smart Trolley shops and buyers.
              </p>
            ) : orders.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No active delivery dispatches right now. When a buyer pays on the Marketplace Web,
                the order appears here immediately.
              </p>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="font-extrabold text-slate-950">
                      {ord.id} • Pickup: {ord.shopName} → Drop-off: {ord.deliveryLocation}
                    </div>
                    <div className="text-slate-600">
                      Customer: <strong>{ord.buyerName}</strong> • Arrival Phone:{' '}
                      <strong>{ord.arrivalPhone}</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(ord.status === 'NEW_PAID_ORDER' ||
                      ord.status === 'SCHEDULED_FOR_OPENING') && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceOrder(ord.id, 'IN_TRANSIT')}
                        className="px-3.5 py-2 rounded-xl bg-sky-700 text-white font-extrabold cursor-pointer"
                      >
                        Accept &amp; Pick Up Order
                      </button>
                    )}
                    {ord.status === 'IN_TRANSIT' && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceOrder(ord.id, 'ARRIVED_AWAITING_RECEIPT')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white font-extrabold cursor-pointer"
                      >
                        Mark Arrived at Buyer ({ord.arrivalPhone})
                      </button>
                    )}
                    <span className="px-3 py-1.5 rounded-xl bg-slate-100 font-extrabold">
                      {ord.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </main>
      ) : currentAccount.role === 'customer' ? (
        <BuyerWorkspace
          buyerName={currentAccount.displayName}
          shops={shops}
          cart={cart}
          onUpdateCart={(pid, delta) =>
            setCart((prev) => {
              const next = Math.max(0, (prev[pid] || 0) + delta);
              const copy = { ...prev };
              if (next === 0) delete copy[pid];
              else copy[pid] = next;
              return copy;
            })
          }
          orders={orders}
          chats={chats}
          onSendChat={(shopId, payload) => handleSendChat(shopId, 'buyer', payload)}
          paymentRequests={paymentRequests}
          walletBalance={buyerWallet}
          walletPin={currentAccount.walletPin}
          onWithdrawWallet={(amt, pin) => {
            if (pin !== currentAccount.walletPin || amt <= 0 || amt > buyerWallet) {
              notify('Check amount or your 4-Digit Wallet PIN.');
              return;
            }
            setBuyerWallet((b) => b - amt);
            notify(`${formatKES(amt)} withdrawn to M-Pesa!`);
          }}
          onOpenCheckout={(m) => setCheckoutModal(m)}
          onAdvanceOrder={handleAdvanceOrder}
          onRateShop={(ordId, stars) => {
            setOrders((p) => p.map((o) => (o.id === ordId ? { ...o, rating: stars } : o)));
            notify(`Rated ${stars}/5 stars!`);
          }}
          onLogOutToSwitch={handleLogOut}
          notify={notify}
        />
      ) : (
        <SellerWorkspace
          shop={ownedSellerShop}
          sellerAccount={currentAccount}
          onSaveShop={(patch) => {
            handleSaveShop(patch);
            triggerSuccessRedirect('Completed: Shop Profile & Hours Saved!');
          }}
          onAddProduct={handleAddProduct}
          onDeleteProduct={handleDeleteProduct}
          onAdjustStock={handleAdjustStock}
          onSetExactStock={handleSetExactStock}
          chats={chats}
          onSendChat={(shopId, payload) => handleSendChat(shopId, 'seller', payload)}
          onPushPaymentRequest={handlePushRequest}
          orders={orders}
          onAdvanceOrder={handleAdvanceOrder}
          auditLogs={auditLogs}
          lockedBalance={sellerLocked}
          clearedBalance={sellerCleared}
          sellerLoginPin={currentAccount.pin}
          walletPin={currentAccount.walletPin}
          onWithdrawCleared={(amt, pin) => {
            if (pin !== currentAccount.walletPin || amt <= 0 || amt > sellerCleared) {
              notify('Check cleared amount or your 4-Digit Wallet PIN.');
              return;
            }
            setSellerCleared((b) => b - amt);
            triggerSuccessRedirect(`Completed: ${formatKES(amt)} Withdrawn!`);
          }}
          onTriggerSuccessRedirect={triggerSuccessRedirect}
        />
      )}

      <CheckoutModal
        modal={checkoutModal}
        shop={modalShop}
        itemsSubtotal={modalSubtotal}
        walletBalance={buyerWallet}
        securityPin={currentAccount.walletPin}
        defaultLocation={currentAccount.location}
        defaultPhone={currentAccount.phone}
        onClose={() => setCheckoutModal(null)}
        onConfirmOrder={handleConfirmOrder}
        notify={notify}
      />

      {appFooter}
    </div>
  );
}