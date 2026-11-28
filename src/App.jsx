import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar.jsx';
import AuthPortal from './auth/AuthPortal.jsx';
import BuyerWorkspace from './buyer/BuyerWorkspace.jsx';
import SellerWorkspace from './seller/SellerWorkspace.jsx';
import CheckoutModal from './components/CheckoutModal.jsx';
import { formatKES } from './lib/formatters.js';

const STORAGE_KEY = 'smart_trolley_multifile_v5';

export default function App() {
  // Multi-account registry bound strictly by verified email
  const [accounts, setAccounts] = useState([]);
  const [currentAccountId, setCurrentAccountId] = useState(null);
  const [toast, setToast] = useState('');

  // Multi-shop catalog, per-thread chats, payment requests, orders & audit logs
  const [shops, setShops] = useState([]);
  const [cart, setCart] = useState({});
  const [chats, setChats] = useState({}); // { [threadId]: { threadId, shopId, shopName, buyerAccountId, buyerName, buyerEmail, messages: [] } }
  const [paymentRequests, setPaymentRequests] = useState({});
  const [orders, setOrders] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Balances keyed by account ID
  const [walletByAccount, setWalletByAccount] = useState({});
  const [lockedByShop, setLockedByShop] = useState({});
  const [clearedByShop, setClearedByShop] = useState({});
  const [checkoutModal, setCheckoutModal] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.accounts) setAccounts(d.accounts);
      if (d.shops) setShops(d.shops);
      if (d.chats) setChats(d.chats);
      if (d.paymentRequests) setPaymentRequests(d.paymentRequests);
      if (d.orders) setOrders(d.orders);
      if (d.auditLogs) setAuditLogs(d.auditLogs);
      if (d.walletByAccount) setWalletByAccount(d.walletByAccount);
      if (d.lockedByShop) setLockedByShop(d.lockedByShop);
      if (d.clearedByShop) setClearedByShop(d.clearedByShop);
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          accounts,
          shops,
          chats,
          paymentRequests,
          orders,
          auditLogs,
          walletByAccount,
          lockedByShop,
          clearedByShop
        })
      );
    } catch {}
  }, [
    accounts,
    shops,
    chats,
    paymentRequests,
    orders,
    auditLogs,
    walletByAccount,
    lockedByShop,
    clearedByShop
  ]);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? '' : p)), 4500);
  };

  useEffect(() => {
    const t = setInterval(() => {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.status !== 'INSPECTION_WINDOW') return o;
          if (o.remainingSeconds <= 1) {
            setLockedByShop((b) => ({
              ...b,
              [o.shopId]: Math.max(0, (b[o.shopId] || 0) - o.sellerNetPayout)
            }));
            setClearedByShop((b) => ({
              ...b,
              [o.shopId]: (b[o.shopId] || 0) + o.sellerNetPayout
            }));
            return { ...o, remainingSeconds: 0, status: 'RELEASED' };
          }
          return { ...o, remainingSeconds: o.remainingSeconds - 1 };
        })
      );
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const currentAccount = accounts.find((a) => a.id === currentAccountId) || null;

  const handleRegisterAccount = (newAcc) => {
    setAccounts((prev) => [...prev, newAcc]);
    if (newAcc.role === 'merchant') {
      const shopId = `shop-${newAcc.id}`;
      setShops((prev) => [
        {
          id: shopId,
          ownerAccountId: newAcc.id,
          ownerEmail: newAcc.email,
          name: newAcc.displayName,
          area: newAcc.location || 'Nairobi',
          pinnedAddress: newAcc.location || 'Nairobi',
          avatar: newAcc.avatar || '',
          rating: 5.0,
          reviewCount: 0,
          isOpen: true,
          products: []
        },
        ...prev
      ]);
    }
    notify(`Account "${newAcc.displayName}" verified and created under ${newAcc.email}!`);
  };

  const handleResetPinForEmail = (email, nextPin) => {
    setAccounts((prev) =>
      prev.map((a) => (a.email.toLowerCase() === email.toLowerCase() ? { ...a, pin: nextPin } : a))
    );
  };

  if (!currentAccount) {
    return (
      <AuthPortal
        accounts={accounts}
        activeEmail=""
        onRegisterAccount={handleRegisterAccount}
        onResetPinForEmail={handleResetPinForEmail}
        onLoginSuccess={(acc) => setCurrentAccountId(acc.id)}
      />
    );
  }

  // Strict Email-Bound Switcher: ONLY accounts registered to currentAccount.email!
  const sameEmailAccounts = accounts.filter(
    (a) => a.email.toLowerCase() === currentAccount.email.toLowerCase()
  );

  const handleSwitchAccount = (targetAccountId) => {
    const allowed = sameEmailAccounts.find((a) => a.id === targetAccountId);
    if (!allowed) {
      notify('You can only switch to accounts registered under your own verified email.');
      return;
    }
    setCurrentAccountId(allowed.id);
    notify(`Switched to ${allowed.displayName} (${allowed.role === 'customer' ? 'Buyer' : 'Shop'})`);
  };

  const activeSellerShop =
    currentAccount.role === 'merchant'
      ? shops.find((s) => s.ownerAccountId === currentAccount.id) || null
      : null;

  const handleSaveShop = (patch) => {
    if (!activeSellerShop) return;
    setShops((prev) =>
      prev.map((s) => (s.id === activeSellerShop.id ? { ...s, ...patch } : s))
    );
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === currentAccount.id
          ? { ...a, displayName: patch.name || a.displayName, location: patch.pinnedAddress || a.location }
          : a
      )
    );
    notify('Shop profile & location saved!');
  };

  const handleAddProduct = (prod) => {
    if (!activeSellerShop) return;
    setShops((prev) =>
      prev.map((s) =>
        s.id === activeSellerShop.id
          ? { ...s, products: [{ id: `prod-${Date.now()}`, ...prod }, ...s.products] }
          : s
      )
    );
    notify(`Published "${prod.name}" (${prod.stock} in stock)!`);
  };

  const handleAdjustStock = (prodId, delta, note = 'Stock adjusted') => {
    const targetShop =
      activeSellerShop ||
      shops.find((s) => s.products.some((p) => p.id === prodId)) ||
      null;
    if (!targetShop) return;
    const prod = targetShop.products.find((p) => p.id === prodId);
    if (!prod) return;
    const nextStock = Math.max(0, prod.stock + delta);
    const actual = nextStock - prod.stock;
    setShops((prev) =>
      prev.map((s) =>
        s.id === targetShop.id
          ? {
              ...s,
              products: s.products.map((p) => (p.id === prodId ? { ...p, stock: nextStock } : p))
            }
          : s
      )
    );
    setAuditLogs((prev) => [
      {
        id: `AUD-${Date.now()}`,
        shopId: targetShop.id,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        productName: prod.name,
        qtyDelta: actual,
        note: `${note} (Remaining: ${nextStock})`
      },
      ...prev
    ]);
    notify(`Stock updated (${nextStock} remaining).`);
  };

  const handleSetExactStock = (prodId, exactCount) => {
    if (!activeSellerShop) return;
    const prod = activeSellerShop.products.find((p) => p.id === prodId);
    if (!prod) return;
    const safeVal = Math.max(0, Math.floor(Number(exactCount)));
    const diff = safeVal - prod.stock;
    if (diff !== 0) {
      handleAdjustStock(prodId, diff, 'Set exact stock count');
    }
  };

  const handleSendChat = (threadId, sender, text, cartSlip = null, shopOverride = null) => {
    const targetShop = shopOverride || activeSellerShop || shops[0];
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setChats((prev) => {
      const existing = prev[threadId] || {
        threadId,
        shopId: targetShop?.id || '',
        shopName: targetShop?.name || 'Shop',
        buyerAccountId: currentAccount.role === 'customer' ? currentAccount.id : '',
        buyerName: currentAccount.role === 'customer' ? currentAccount.displayName : 'Customer',
        buyerEmail: currentAccount.role === 'customer' ? currentAccount.email : '',
        messages: []
      };
      return {
        ...prev,
        [threadId]: {
          ...existing,
          messages: [
            ...existing.messages,
            { id: `m-${Date.now()}`, sender, text, cartSlip, time }
          ]
        }
      };
    });
  };

  const handleSendCartSlip = (threadId, shop, items, listedTotal) => {
    handleSendChat(
      threadId,
      'buyer',
      `Sent my Cart Slip (${items.length} items, listed total ${formatKES(
        listedTotal
      )}). Please review and send an agreed price prompt!`,
      { items, listedTotal },
      shop
    );
    notify(`Cart Slip sent to ${shop.name}!`);
  };

  const handlePushRequest = (threadId, items, deliveryFee, pin) => {
    if (!activeSellerShop || items.length === 0) {
      notify('Select at least one product to include in the payment prompt.');
      return;
    }
    if (pin !== currentAccount.pin) {
      notify('Invalid 4-Digit PIN.');
      return;
    }
    const itemsSubtotal = items.reduce((s, it) => s + it.lineTotal, 0);
    const agreedTotal = itemsSubtotal + Number(deliveryFee || 0);
    setPaymentRequests((prev) => ({
      ...prev,
      [threadId]: {
        threadId,
        shopId: activeSellerShop.id,
        items,
        itemsSubtotal,
        deliveryFee: Number(deliveryFee || 0),
        agreedTotal,
        status: 'PENDING_CUSTOMER_PAYMENT'
      }
    }));
    const lines = items.map((it) => `${it.qty}x ${it.name} = ${formatKES(it.lineTotal)}`).join(', ');
    handleSendChat(
      threadId,
      'seller',
      `Agreed Payment Prompt (${lines}) + Delivery ${formatKES(
        deliveryFee
      )} = Total ${formatKES(agreedTotal)}.`
    );
    notify(`Payment prompt (${formatKES(agreedTotal)}) pushed to this chat!`);
  };

  const modalShop = checkoutModal
    ? shops.find((s) => s.id === checkoutModal.shopId) || shops[0]
    : null;

  const activeReqForModal =
    checkoutModal?.type === 'request' && checkoutModal.threadId
      ? paymentRequests[checkoutModal.threadId]
      : null;

  const targetModalProduct =
    checkoutModal?.type === 'direct' && modalShop
      ? modalShop.products.find((x) => x.id === checkoutModal.productId) || null
      : null;

  const modalSubtotal = (() => {
    if (!checkoutModal || !modalShop) return 0;
    if (checkoutModal.type === 'direct') {
      return (targetModalProduct?.price || 0) * (checkoutModal.qty || 1);
    }
    if (checkoutModal.type === 'cart') {
      return modalShop.products.reduce((s, p) => s + p.price * (cart[p.id] || 0), 0);
    }
    if (checkoutModal.type === 'request' && activeReqForModal) {
      return activeReqForModal.itemsSubtotal || 0;
    }
    return 0;
  })();

  const handleConfirmOrder = ({ orderCode, location, phone, paymentLabel, usedWallet, breakdown }) => {
    if (!modalShop) return;
    if (usedWallet) {
      setWalletByAccount((b) => ({
        ...b,
        [currentAccount.id]: Math.max(0, (b[currentAccount.id] || 0) - breakdown.buyerGrossTotal)
      }));
    }
    const newOrd = {
      id: orderCode,
      shopId: modalShop.id,
      shopName: modalShop.name,
      buyerAccountId: currentAccount.id,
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
    setLockedByShop((b) => ({
      ...b,
      [modalShop.id]: (b[modalShop.id] || 0) + breakdown.sellerNetTarget
    }));

    if (checkoutModal.type === 'direct') {
      handleAdjustStock(checkoutModal.productId, -(checkoutModal.qty || 1), `Order ${orderCode}`);
    } else if (checkoutModal.type === 'cart') {
      const nextCart = { ...cart };
      modalShop.products.forEach((p) => {
        const q = nextCart[p.id] || 0;
        if (q > 0) {
          handleAdjustStock(p.id, -q, `Order ${orderCode}`);
          delete nextCart[p.id];
        }
      });
      setCart(nextCart);
    } else if (checkoutModal.type === 'request' && activeReqForModal) {
      (activeReqForModal.items || []).forEach((it) =>
        handleAdjustStock(it.id, -it.qty, `Order ${orderCode}`)
      );
      setPaymentRequests((p) => ({
        ...p,
        [checkoutModal.threadId]: {
          ...p[checkoutModal.threadId],
          status: 'PAID_IN_ESCROW'
        }
      }));
    }
    setCheckoutModal(null);
    notify(`Order ${orderCode} paid in Sandbox Escrow!`);
  };

  const handleAdvanceOrder = (orderId, nextStatus) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        if (nextStatus === 'RELEASED') {
          setLockedByShop((b) => ({
            ...b,
            [o.shopId]: Math.max(0, (b[o.shopId] || 0) - o.sellerNetPayout)
          }));
          setClearedByShop((b) => ({
            ...b,
            [o.shopId]: (b[o.shopId] || 0) + o.sellerNetPayout
          }));
        } else if (nextStatus === 'REFUNDED_TO_WALLET') {
          setLockedByShop((b) => ({
            ...b,
            [o.shopId]: Math.max(0, (b[o.shopId] || 0) - o.sellerNetPayout)
          }));
          setWalletByAccount((b) => ({
            ...b,
            [o.buyerAccountId]: (b[o.buyerAccountId] || 0) + o.buyerPaidTotal
          }));
        }
        return {
          ...o,
          status: nextStatus,
          remainingSeconds: nextStatus === 'INSPECTION_WINDOW' ? 6 * 3600 : 0
        };
      })
    );
    notify(`Order updated to ${nextStatus.replace(/_/g, ' ')}.`);
  };

  const buyerOrders = orders.filter((o) => o.buyerAccountId === currentAccount.id);
  const sellerOrders = activeSellerShop
    ? orders.filter((o) => o.shopId === activeSellerShop.id)
    : [];
  const sellerAuditLogs = activeSellerShop
    ? auditLogs.filter((l) => l.shopId === activeSellerShop.id)
    : [];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        currentAccount={currentAccount}
        sameEmailAccounts={sameEmailAccounts}
        onSwitchAccount={handleSwitchAccount}
        onOpenAuthAddAccount={() => setCurrentAccountId(null)}
        onSignOut={() => setCurrentAccountId(null)}
      />
      {toast && (
        <div className="bg-slate-900 text-emerald-300 text-xs font-semibold px-4 py-2.5 text-center">
          {toast}
        </div>
      )}

      {currentAccount.role === 'customer' ? (
        <BuyerWorkspace
          currentAccount={currentAccount}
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
          orders={buyerOrders}
          chats={chats}
          onSendChat={handleSendChat}
          onSendCartSlip={handleSendCartSlip}
          paymentRequests={paymentRequests}
          walletBalance={walletByAccount[currentAccount.id] || 0}
          securityPin={currentAccount.pin}
          onWithdrawWallet={(amt, pin) => {
            const bal = walletByAccount[currentAccount.id] || 0;
            if (pin !== currentAccount.pin || amt <= 0 || amt > bal) {
              notify('Check amount or your 4-digit PIN.');
              return;
            }
            setWalletByAccount((b) => ({ ...b, [currentAccount.id]: bal - amt }));
            notify(`${formatKES(amt)} withdrawn!`);
          }}
          onOpenCheckout={(m) => setCheckoutModal(m)}
          onAdvanceOrder={handleAdvanceOrder}
          onRateShop={(ordId, stars) => {
            setOrders((p) => p.map((o) => (o.id === ordId ? { ...o, rating: stars } : o)));
            notify(`Rated ${stars}/5 stars!`);
          }}
          onCreateShopAccount={() => setCurrentAccountId(null)}
          notify={notify}
        />
      ) : (
        <SellerWorkspace
          shop={activeSellerShop}
          onSaveShop={handleSaveShop}
          onToggleOpen={() =>
            activeSellerShop &&
            setShops((p) =>
              p.map((s) => (s.id === activeSellerShop.id ? { ...s, isOpen: !s.isOpen } : s))
            )
          }
          onAddProduct={handleAddProduct}
          onAdjustStock={handleAdjustStock}
          onSetExactStock={handleSetExactStock}
          chats={chats}
          onSendChat={handleSendChat}
          onPushPaymentRequest={handlePushRequest}
          orders={sellerOrders}
          onAdvanceOrder={handleAdvanceOrder}
          auditLogs={sellerAuditLogs}
          lockedBalance={activeSellerShop ? lockedByShop[activeSellerShop.id] || 0 : 0}
          clearedBalance={activeSellerShop ? clearedByShop[activeSellerShop.id] || 0 : 0}
          securityPin={currentAccount.pin}
          onWithdrawCleared={(amt, pin) => {
            if (!activeSellerShop) return;
            const bal = clearedByShop[activeSellerShop.id] || 0;
            if (pin !== currentAccount.pin || amt <= 0 || amt > bal) {
              notify('Check cleared amount or your 4-digit PIN.');
              return;
            }
            setClearedByShop((b) => ({ ...b, [activeSellerShop.id]: bal - amt }));
            notify(`${formatKES(amt)} withdrawn!`);
          }}
        />
      )}

      <CheckoutModal
        modal={checkoutModal}
        shop={modalShop}
        targetProduct={targetModalProduct}
        itemsSubtotal={modalSubtotal}
        presetDeliveryFee={activeReqForModal ? activeReqForModal.deliveryFee : 0}
        walletBalance={walletByAccount[currentAccount.id] || 0}
        securityPin={currentAccount.pin}
        defaultLocation={currentAccount.location}
        defaultPhone={currentAccount.phone}
        onClose={() => setCheckoutModal(null)}
        onConfirmOrder={handleConfirmOrder}
        notify={notify}
      />
    </div>
  );
}