import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Camera,
  Image as ImageIcon,
  Trash2,
  Truck,
  X
} from 'lucide-react';
import { formatKES } from '../lib/formatters.js';
import WhatsAppChatBox from '../components/WhatsAppChatBox.jsx';

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function SellerWorkspace({
  shop,
  sellerAccount,
  onSaveShop,
  onAddProduct,
  onBulkUpdateProducts,
  onDeleteProduct,
  onAdjustStock,
  chats = {},
  typingByShop = {},
  navigationTarget = null,
  onNotifyTyping,
  onMarkChatRead,
  onSendChat,
  onPushPaymentRequest,
  orders = [],
  onAdvanceOrder,
  auditLogs = [],
  lockedBalance = 0,
  clearedBalance = 0,
  onWithdrawCleared
}) {
  const [tab, setTab] = useState('studio');
  const [studioSection, setStudioSection] = useState('catalogue');

  const [name, setName] = useState(shop?.name || sellerAccount?.displayName || '');
  const [area, setArea] = useState(shop?.area || sellerAccount?.location || '');
  const [address, setAddress] = useState(shop?.pinnedAddress || sellerAccount?.location || '');
  const [description, setDescription] = useState(shop?.description || sellerAccount?.description || '');
  const [directPaybillInfo, setDirectPaybillInfo] = useState(shop?.directPaybillInfo || '');
  const [avatar, setAvatar] = useState(shop?.avatar || sellerAccount?.avatar || '');

  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('20');
  const [prodImage, setProdImage] = useState('');

  const [bulkDiscountPct, setBulkDiscountPct] = useState('15');
  const [bulkDiscountReason, setBulkDiscountReason] = useState('Special Offer');

  const [activeThreadId, setActiveThreadId] = useState('');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedProdIds, setSelectedProdIds] = useState([]);
  const [agreedTotalInput, setAgreedTotalInput] = useState('');
  const [reqPinInput, setReqPinInput] = useState('');

  const [wdAmt, setWdAmt] = useState('');
  const [wdPin, setWdPin] = useState('');

  const [dispatchOrderTarget, setDispatchOrderTarget] = useState(null);
  const [riderNameInput, setRiderNameInput] = useState('');
  const [riderPhoneInput, setRiderPhoneInput] = useState('');

  const prodPhotoRef = useRef(null);
  const shopLogoRef = useRef(null);

  useEffect(() => {
    if (!navigationTarget) return;
    if (navigationTarget.shopId) setActiveThreadId(navigationTarget.shopId);
    if (navigationTarget.tab) setTab(navigationTarget.tab);
  }, [navigationTarget]);

  const sellerChatThreads = useMemo(() => {
    const myShopId = shop?.id || '';
    if (!myShopId) return [];
    return Object.entries(chats || {})
      .filter(([threadKey, list]) => {
        const keyShopId = String(threadKey).split('::')[0];
        return keyShopId === myShopId && Array.isArray(list) && list.length > 0;
      })
      .map(([threadKey, list]) => {
        const last = list[list.length - 1];
        const buyerMsg = [...list].reverse().find((m) => m.sender === 'buyer');
        const unreadCount = list.filter((m) => m.sender !== 'seller' && !m.read).length;
        const isTyping = typingByShop[threadKey]?.role === 'buyer';
        return {
          id: threadKey,
          name: buyerMsg?.senderName || 'Customer',
          subtitle: buyerMsg?.senderPhone || 'Buyer',
          phone: buyerMsg?.senderPhone || '',
          avatar: '',
          unreadCount,
          isTyping,
          lastText: last?.text || 'New enquiry',
          lastTime: last?.time || ''
        };
      });
  }, [chats, shop?.id, typingByShop]);

  const resolvedThreadId = activeThreadId || sellerChatThreads[0]?.id || '';
  const activeThreadObj = sellerChatThreads.find((t) => t.id === resolvedThreadId) || null;
  const activeMessages = (resolvedThreadId && chats[resolvedThreadId]) || [];

  useEffect(() => {
    if (tab !== 'inbox' || !resolvedThreadId || !onMarkChatRead) return;
    const hasUnread = activeMessages.some((m) => m.sender !== 'seller' && !m.read);
    if (hasUnread) onMarkChatRead(resolvedThreadId);
  }, [tab, resolvedThreadId, activeMessages, onMarkChatRead]);

  const handleImagePick = (e, setter) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setter(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handlePublishProduct = (e) => {
    e.preventDefault();
    if (!prodName.trim() || Number(prodPrice) <= 0) return;
    const qty = Math.max(0, Number(prodStock || 0));
    onAddProduct({
      name: prodName.trim(),
      productCategory: prodCategory.trim() || 'General Items',
      price: Number(prodPrice),
      stock: qty,
      stockTier: qty <= 0 ? 'out' : qty <= 5 ? 'low' : qty < 25 ? 'medium' : 'large',
      image: prodImage
    });
    setProdName('');
    setProdCategory('');
    setProdPrice('');
    setProdImage('');
    setStudioSection('catalogue');
  };

  const handleApplyBulkDiscount = (e) => {
    e.preventDefault();
    const pct = Math.max(0, Math.min(95, Number(bulkDiscountPct || 0)));
    const ids = (shop?.products || []).map((p) => p.id);
    if (ids.length === 0 || !onBulkUpdateProducts) return;
    onBulkUpdateProducts(ids, (p) => {
      const orig = Number(p.originalPrice || p.price || 0);
      if (pct <= 0) {
        return { ...p, price: orig, originalPrice: undefined, discountLabel: '', discountReason: '' };
      }
      const nextPrice = Math.max(1, Math.round(orig * (1 - pct / 100)));
      return {
        ...p,
        price: nextPrice,
        originalPrice: orig > nextPrice ? orig : undefined,
        discountLabel: `SAVE ${pct}%`,
        discountReason: bulkDiscountReason.trim()
      };
    });
  };

  const sellerOrders = useMemo(() => {
    if (!shop?.id) return orders;
    return orders.filter((o) => o.shopId === shop.id);
  }, [orders, shop?.id]);

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-2 sm:px-6 py-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-2xl border border-[#3b7a1f]/20 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['studio', 'Products'],
            ['profile', 'Profile'],
            ['inbox', `Chats (${sellerChatThreads.length})`],
            ['orders', `Orders (${sellerOrders.length})`],
            ['audit', 'Audit'],
            ['wallet', `Wallet (${formatKES(clearedBalance)})`]
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                tab === id
                  ? 'bg-[#3b7a1f] text-white shadow-xs'
                  : 'text-[#255213] hover:bg-[#e8f4e2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-bold text-[#3b7a1f] px-2">
          {shop?.kycVerified ? '✓ Pro Verified Seller' : 'Unverified Seller'}
        </span>
      </div>

      {tab === 'studio' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {[
              ['catalogue', `Catalogue (${shop?.products?.length || 0})`],
              ['add', '+ Add Product'],
              ['discounts', 'Discounts']
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStudioSection(id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer border ${
                  studioSection === id
                    ? 'bg-[#255213] text-white border-[#255213]'
                    : 'bg-white text-[#255213] border-[#3b7a1f]/30'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {studioSection === 'add' && (
            <form
              onSubmit={handlePublishProduct}
              className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-4 space-y-3 text-xs max-w-2xl"
            >
              <h3 className="text-sm font-extrabold text-[#255213]">Add New Product</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input required value={prodName} onChange={(e) => setProdName(e.target.value)} placeholder="Product Name *" className="px-3 py-2 border border-[#3b7a1f]/30 rounded-xl font-bold" />
                <input value={prodCategory} onChange={(e) => setProdCategory(e.target.value)} placeholder="Category" className="px-3 py-2 border border-[#3b7a1f]/30 rounded-xl" />
                <input type="number" required value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} placeholder="Price in KES *" className="px-3 py-2 border border-[#3b7a1f]/30 rounded-xl font-extrabold" />
                <input type="number" value={prodStock} onChange={(e) => setProdStock(e.target.value)} placeholder="Stock Quantity" className="px-3 py-2 border border-[#3b7a1f]/30 rounded-xl font-bold" />
              </div>
              <div className="flex items-center gap-3">
                <input ref={prodPhotoRef} type="file" accept="image/*" onChange={(e) => handleImagePick(e, setProdImage)} className="hidden" />
                <button type="button" onClick={() => prodPhotoRef.current?.click()} className="px-3.5 py-2 rounded-xl bg-[#e8f4e2] text-[#255213] font-extrabold flex items-center gap-1.5 cursor-pointer">
                  <ImageIcon className="w-4 h-4" /> Photo
                </button>
                {prodImage && <img src={prodImage} alt="Preview" className="w-12 h-12 rounded-xl object-cover border border-[#3b7a1f]" />}
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">
                Publish Product
              </button>
            </form>
          )}

          {studioSection === 'discounts' && (
            <form onSubmit={handleApplyBulkDiscount} className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-4 space-y-3 text-xs max-w-md">
              <h3 className="text-sm font-extrabold text-[#255213]">Storewide Discount</h3>
              <input type="number" min={0} max={95} value={bulkDiscountPct} onChange={(e) => setBulkDiscountPct(e.target.value)} className="w-full px-3 py-2 border border-[#3b7a1f]/30 rounded-xl font-extrabold" />
              <input value={bulkDiscountReason} onChange={(e) => setBulkDiscountReason(e.target.value)} placeholder="Reason" className="w-full px-3 py-2 border border-[#3b7a1f]/30 rounded-xl" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">
                Apply to All Products
              </button>
            </form>
          )}

          {studioSection === 'catalogue' && (
            <div className="grid grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-1.5 sm:gap-4">
              {(!shop?.products || shop.products.length === 0) ? (
                <div className="col-span-full bg-white rounded-2xl border border-[#3b7a1f]/20 p-10 text-center text-xs text-slate-500">
                  No products yet. Tap <strong>+ Add Product</strong> above!
                </div>
              ) : (
                shop.products.map((p) => (
                  <div key={p.id} className="bg-white rounded-xl sm:rounded-2xl border border-[#3b7a1f]/20 overflow-hidden flex flex-col justify-between p-1.5 sm:p-3 space-y-1.5 text-[10px] sm:text-xs">
                    <div className="space-y-1">
                      {p.image && <img src={p.image} alt={p.name} className="w-full h-24 sm:h-40 object-contain rounded-lg bg-[#f4f9f1]" />}
                      <div className="font-extrabold text-slate-900 line-clamp-2 leading-tight">{p.name}</div>
                      <div className="text-[11px] sm:text-sm font-extrabold text-[#3b7a1f]">{formatKES(p.price)}</div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#255213]">Stk: {p.stock}</span>
                        <div className="flex gap-0.5">
                          <button type="button" onClick={() => onAdjustStock(p.id, -1)} className="w-5 h-5 border border-[#3b7a1f]/40 rounded font-bold cursor-pointer">-</button>
                          <button type="button" onClick={() => onAdjustStock(p.id, 1)} className="w-5 h-5 border border-[#3b7a1f]/40 rounded font-bold cursor-pointer">+</button>
                        </div>
                      </div>
                    </div>
                    <button type="button" onClick={() => onDeleteProduct(p.id)} className="w-full py-1 rounded-lg bg-rose-50 text-rose-700 font-bold flex items-center justify-center gap-1 cursor-pointer">
                      <Trash2 className="w-3 h-3" /> <span className="hidden sm:inline">Remove</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-5 space-y-3 text-xs max-w-xl">
          <div className="flex items-center gap-3">
            {avatar ? (
              <img src={avatar} alt="logo" className="w-14 h-14 rounded-full object-cover border border-[#3b7a1f]" />
            ) : (
              <div className="w-14 h-14 rounded-full bg-[#e8f4e2] flex items-center justify-center font-extrabold text-[#3b7a1f]">
                {(name || 'SH').slice(0, 2).toUpperCase()}
              </div>
            )}
            <input ref={shopLogoRef} type="file" accept="image/*" onChange={(e) => handleImagePick(e, setAvatar)} className="hidden" />
            <button type="button" onClick={() => shopLogoRef.current?.click()} className="px-3 py-1.5 rounded-lg bg-[#e8f4e2] text-[#255213] font-extrabold flex items-center gap-1 cursor-pointer">
              <Camera className="w-3.5 h-3.5" /> Change Logo
            </button>
          </div>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Shop Name" className="w-full px-3 py-2 border border-[#3b7a1f]/30 rounded-xl font-bold" />
          <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Area / Town" className="w-full px-3 py-2 border border-[#3b7a1f]/30 rounded-xl" />
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street / Building" className="w-full px-3 py-2 border border-[#3b7a1f]/30 rounded-xl" />
          <input value={directPaybillInfo} onChange={(e) => setDirectPaybillInfo(e.target.value)} placeholder="Direct Till / Paybill" className="w-full px-3 py-2 border border-[#3b7a1f]/30 rounded-xl" />
          <button
            type="button"
            onClick={() => onSaveShop({ name, area, pinnedAddress: address, description, directPaybillInfo, avatar, openDays: ALL_DAYS })}
            className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer"
          >
            Save Profile
          </button>
        </div>
      )}

      {tab === 'inbox' && (
        <WhatsAppChatBox
          role="seller"
          threads={sellerChatThreads}
          activeThreadId={resolvedThreadId}
          messages={activeMessages}
          isOtherTyping={Boolean(resolvedThreadId && typingByShop[resolvedThreadId]?.role === 'buyer')}
          otherPhone={activeThreadObj?.phone || ''}
          headerTitle={activeThreadObj?.name || 'Customer Chats'}
          headerSubtitle={activeThreadObj?.subtitle || 'Buyers who messaged you'}
          onSelectThread={(threadId) => setActiveThreadId(threadId)}
          onSendMessage={(threadId, payload) => onSendChat(threadId, payload)}
          onNotifyTyping={(threadId) => onNotifyTyping && onNotifyTyping(threadId)}
          onOpenPushLinkModal={() => setPaymentModalOpen(true)}
        />
      )}

      {paymentModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs border border-[#3b7a1f]/30">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-extrabold text-[#255213]">Push Payment Link</h3>
              <button type="button" onClick={() => setPaymentModalOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1">
              {(shop?.products || []).map((p) => (
                <label key={p.id} className="flex items-center justify-between p-2 rounded-lg border border-[#3b7a1f]/20 cursor-pointer">
                  <span className="font-bold">{p.name} ({formatKES(p.price)})</span>
                  <input
                    type="checkbox"
                    checked={selectedProdIds.includes(p.id)}
                    onChange={() =>
                      setSelectedProdIds((prev) =>
                        prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                      )
                    }
                    className="accent-[#3b7a1f]"
                  />
                </label>
              ))}
            </div>
            <input type="number" value={agreedTotalInput} onChange={(e) => setAgreedTotalInput(e.target.value)} placeholder="Agreed Total (KES)" className="w-full px-3 py-2 border rounded-xl font-extrabold" />
            <input type="password" maxLength={4} value={reqPinInput} onChange={(e) => setReqPinInput(e.target.value.replace(/\D/g, ''))} placeholder="Seller 4-Digit PIN" className="w-full px-3 py-2 border rounded-xl font-mono" />
            <button
              type="button"
              onClick={() => {
                const chosen = (shop?.products || []).filter((p) => selectedProdIds.includes(p.id)).map((p) => ({ id: p.id, name: p.name, qty: 1 }));
                if (chosen.length === 0 || Number(agreedTotalInput) <= 0) return;
                onPushPaymentRequest(resolvedThreadId, chosen, Number(agreedTotalInput), reqPinInput);
                setPaymentModalOpen(false);
                setSelectedProdIds([]);
                setAgreedTotalInput('');
                setReqPinInput('');
              }}
              className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer"
            >
              Send Link to Buyer Chat
            </button>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          {sellerOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-10 text-center text-xs text-slate-500">No orders yet.</div>
          ) : (
            sellerOrders.map((ord) => (
              <div key={ord.id} className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <strong className="text-[#255213]">{ord.id} • {ord.buyerName}</strong>
                  <span className="px-2 py-0.5 rounded bg-[#e8f4e2] text-[#255213] font-extrabold">{ord.status.replace(/_/g, ' ')}</span>
                </div>
                <div>{formatKES(ord.buyerPaidTotal)} • {ord.deliveryLocation} • {ord.arrivalPhone}</div>
                {ord.status === 'NEW_PAID_ORDER' && (
                  <button type="button" onClick={() => setDispatchOrderTarget(ord)} className="px-3 py-1.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold flex items-center gap-1 cursor-pointer">
                    <Truck className="w-3.5 h-3.5" /> Dispatch Rider
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {dispatchOrderTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-3 text-xs border border-[#3b7a1f]/30">
            <h3 className="font-extrabold text-sm text-[#255213]">Dispatch Rider ({dispatchOrderTarget.id})</h3>
            <input value={riderNameInput} onChange={(e) => setRiderNameInput(e.target.value)} placeholder="Rider Name" className="w-full px-3 py-2 border rounded-xl" />
            <input value={riderPhoneInput} onChange={(e) => setRiderPhoneInput(e.target.value)} placeholder="Rider Phone" className="w-full px-3 py-2 border rounded-xl" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setDispatchOrderTarget(null)} className="flex-1 py-2 border rounded-xl cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  onAdvanceOrder(dispatchOrderTarget.id, 'IN_TRANSIT', { riderName: riderNameInput, riderPhone: riderPhoneInput });
                  setDispatchOrderTarget(null);
                }}
                className="flex-1 py-2 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-5 text-xs space-y-2">
          <h3 className="font-extrabold text-sm text-[#255213]">Stock Audit Log</h3>
          {auditLogs.length === 0 ? (
            <p className="text-slate-500">No stock adjustments yet.</p>
          ) : (
            auditLogs.map((l) => (
              <div key={l.id} className="flex justify-between py-2 border-b border-[#e8f4e2]">
                <span><strong>{l.productName}</strong> — {l.note}</span>
                <span className="font-extrabold text-[#3b7a1f]">{l.qtyDelta}</span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wallet' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-5 space-y-3">
            <div className="p-4 rounded-xl bg-[#e8f4e2] border border-[#3b7a1f]/30">
              <div className="font-bold text-[#255213]">Pending Clearance</div>
              <div className="text-xl font-extrabold text-[#255213]">{formatKES(lockedBalance)}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#3b7a1f] text-white">
              <div className="font-bold text-[#e8f4e2]">Cleared &amp; Ready</div>
              <div className="text-xl font-extrabold">{formatKES(clearedBalance)}</div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-5 space-y-3 h-fit">
            <input type="number" value={wdAmt} onChange={(e) => setWdAmt(e.target.value)} placeholder="Amount (KES)" className="w-full px-3 py-2 border rounded-xl font-extrabold" />
            <input type="password" maxLength={4} value={wdPin} onChange={(e) => setWdPin(e.target.value.replace(/\D/g, ''))} placeholder="4-Digit PIN" className="w-full px-3 py-2 border rounded-xl font-mono" />
            <button
              type="button"
              onClick={() => {
                onWithdrawCleared(Number(wdAmt), wdPin);
                setWdAmt('');
                setWdPin('');
              }}
              className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer"
            >
              Withdraw to M-Pesa
            </button>
          </div>
        </div>
      )}
    </main>
  );
}