import React, { useState } from 'react';
import { formatKES, formatCountdown } from '../lib/formatters.js';

export default function BuyerWorkspace({
  buyerName,
  shops,
  cart,
  onUpdateCart,
  orders,
  chats,
  onSendChat,
  paymentRequests,
  walletBalance,
  walletPin,
  onWithdrawWallet,
  onOpenCheckout,
  onAdvanceOrder,
  onRateShop,
  onLogOutToSwitch,
  notify
}) {
  const [tab, setTab] = useState('market');
  const [search, setSearch] = useState('');
  const [activeShopId, setActiveShopId] = useState(shops[0]?.id || '');
  const [chatText, setChatText] = useState('');
  const [wdAmt, setWdAmt] = useState('');
  const [wdPin, setWdPin] = useState('');

  const currentShop = shops.find((s) => s.id === activeShopId) || shops[0] || null;

  const buyerChatThreads = shops.map((s) => {
    const msgs = chats[s.id] || [];
    const last = msgs[msgs.length - 1];
    return {
      shopId: s.id,
      shopName: s.name,
      area: s.area,
      avatar: s.avatar,
      lastText: last?.text || 'Tap to message this shop',
      lastTime: last?.time || '',
      hasMessages: msgs.length > 0 || Boolean(paymentRequests[s.id])
    };
  });

  const cartItems = [];
  shops.forEach((s) =>
    s.products.forEach((p) => {
      const qty = cart[p.id] || 0;
      if (qty > 0) {
        cartItems.push({
          ...p,
          shopId: s.id,
          shopName: s.name,
          qty,
          lineTotal: p.price * qty
        });
      }
    })
  );
  const cartSubtotal = cartItems.reduce((s, i) => s + i.lineTotal, 0);
  const totalCartCount = cartItems.reduce((s, i) => s + i.qty, 0);

  const getCustomerStockLabel = (product) => {
    const tier = product.stockTier;
    const qty = Number(product.stock ?? 0);
    if (tier === 'out' || qty <= 0) {
      return { text: 'Out of Stock', cls: 'text-rose-600 font-extrabold', out: true };
    }
    if (tier === 'low' || (qty > 0 && qty <= 5)) {
      return { text: 'Low Stock', cls: 'text-orange-700 font-extrabold', out: false };
    }
    if (tier === 'medium' || (qty > 5 && qty < 25)) {
      return { text: 'Medium Stock', cls: 'text-amber-700 font-extrabold', out: false };
    }
    return { text: 'Large Stock', cls: 'text-emerald-700 font-extrabold', out: false };
  };

  const getShopScheduleBadge = (shop) => {
    if (shop.tempClosedActive || shop.isOpen === false) {
      return {
        label: shop.closedNote || 'Closed temporarily until further notice',
        cls: 'bg-rose-100 text-rose-800 border border-rose-200'
      };
    }
    if (shop.scheduleMode === 'open_forever') {
      return {
        label: 'OPEN FOREVER (24/7)',
        cls: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
      };
    }
    const days = (shop.openDays || []).join(', ');
    return {
      label: `OPEN (${days || 'Daily'} • ${shop.opensAt} - ${shop.closesAt})`,
      cls: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
    };
  };

  const filteredShops = shops
    .map((s) => {
      const q = search.trim().toLowerCase();
      if (!q) return s;
      const matched = s.products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          s.area.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q)
      );
      return matched.length > 0
        ? { ...s, products: matched }
        : s.name.toLowerCase().includes(q) || s.area.toLowerCase().includes(q)
        ? s
        : { ...s, products: [] };
    })
    .filter((s) => s.products.length > 0);

  const handleSendCartCatalogue = () => {
    if (cartItems.length === 0) {
      notify('Your cart is empty! Add products to your cart first.');
      return;
    }
    const targetShopId = cartItems[0].shopId || currentShop?.id;
    if (!targetShopId) return;

    onSendChat(targetShopId, {
      type: 'cart_catalogue',
      buyerName,
      items: cartItems.map((it) => ({
        id: it.id,
        name: it.name,
        qty: it.qty,
        unitPrice: it.price,
        lineTotal: it.lineTotal
      })),
      subtotal: cartSubtotal,
      text: `Sent Cart Catalogue (${cartItems.length} products, Subtotal ${formatKES(
        cartSubtotal
      )})`
    });
    setActiveShopId(targetShopId);
    setTab('inbox');
    notify('Cart Catalogue sent to Seller Chat! Now type your message or proposed prices below.');
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['market', 'Browse Shops'],
            ['cart', `Cart (${totalCartCount})`],
            ['inbox', 'Shop Chat'],
            ['orders', `Orders & 6h Escrow (${orders.length})`],
            ['wallet', `Wallet (${formatKES(walletBalance)})`]
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                tab === id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onLogOutToSwitch}
          className="text-[11px] font-bold text-sky-700 hover:underline px-2 cursor-pointer"
        >
          Switch Account / Log Out
        </button>
      </div>

      {/* TAB 1: BROWSE SHOPS */}
      {tab === 'market' && (
        <>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shops, towns, or products..."
            className="w-full px-4 py-3 text-xs bg-white border border-slate-300 rounded-2xl"
          />

          {filteredShops.length === 0 ? (
            <div className="bg-white rounded-2xl border p-12 text-center space-y-2">
              <h3 className="text-base font-extrabold text-slate-900">
                No Shops or Products Listed Yet
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Register as a Seller / Shop Owner to add your business profile, opening schedule,
                and product photos—they will immediately appear here.
              </p>
            </div>
          ) : (
            filteredShops.map((shop) => {
              const sched = getShopScheduleBadge(shop);
              return (
                <div
                  key={shop.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
                >
                  <div className="p-4 bg-slate-50 border-b flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {shop.avatar && (
                        <img
                          src={shop.avatar}
                          alt={shop.name}
                          className="w-12 h-12 rounded-xl object-cover border"
                        />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-extrabold">{shop.name}</h3>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                            ★ {Number(shop.rating || 5).toFixed(1)} ({shop.reviewCount || 0})
                          </span>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${sched.cls}`}
                          >
                            {sched.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {shop.pinnedAddress} •{' '}
                          {shop.deliveryCostBearer === 'seller'
                            ? 'Free Delivery (Seller Cost)'
                            : `Buyer Pays Delivery (+${formatKES(shop.deliveryFeeKes)})`}
                        </p>
                        {shop.description && (
                          <p className="text-[11px] text-slate-500 mt-0.5 italic">
                            {shop.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveShopId(shop.id);
                        setTab('inbox');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                    >
                      Open Shop Chat
                    </button>
                  </div>

                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {shop.products.map((p) => {
                      const st = getCustomerStockLabel(p);
                      return (
                        <div
                          key={p.id}
                          className="border rounded-xl overflow-hidden flex flex-col justify-between"
                        >
                          <div>
                            {p.image && (
                              <img
                                src={p.image}
                                alt={p.name}
                                className={`w-full h-36 object-cover ${
                                  st.out ? 'opacity-50 grayscale' : ''
                                }`}
                              />
                            )}
                            <div className="p-3.5 space-y-1">
                              <div className="flex justify-between text-[10px]">
                                <span className={st.cls}>{st.text}</span>
                              </div>
                              <h4 className="text-xs font-extrabold">{p.name}</h4>
                              <div className="text-sm font-extrabold">
                                {formatKES(p.price)}{' '}
                                {p.unitLabel && (
                                  <span className="text-[11px] font-semibold text-slate-600">
                                    {p.unitLabel}
                                  </span>
                                )}
                              </div>
                              {p.conversionNote && (
                                <div className="text-[10px] text-emerald-700 font-semibold">
                                  {p.conversionNote}
                                </div>
                              )}
                              {p.deliveryPolicyText && (
                                <div className="text-[10px] text-slate-600 font-semibold">
                                  Delivery: {p.deliveryPolicyText}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="p-3 pt-0 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={st.out}
                              onClick={() => {
                                onUpdateCart(p.id, 1);
                                notify(`Added ${p.name} to Cart (${totalCartCount + 1} items).`);
                              }}
                              className="py-2 rounded-lg border text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                            >
                              {st.out ? 'Out of Stock' : '+ Add to Cart'}
                            </button>
                            <button
                              type="button"
                              disabled={st.out}
                              onClick={() =>
                                onOpenCheckout({
                                  type: 'direct',
                                  shopId: shop.id,
                                  productId: p.id,
                                  qty: 1
                                })
                              }
                              className="py-2 rounded-lg bg-emerald-700 text-white text-[11px] font-extrabold disabled:bg-slate-300 cursor-pointer"
                            >
                              Buy Direct
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </>
      )}

      {/* TAB 2: CART & SEND CATALOGUE TO SELLER INBOX */}
      {tab === 'cart' && (
        <div className="bg-white rounded-2xl border p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <h2 className="text-base font-extrabold">
                Selected Cart ({totalCartCount} items across {cartItems.length} products)
              </h2>
              <p className="text-[11px] text-slate-500">
                Send this Cart Catalogue to the seller&apos;s chat so you can type and discuss your
                prices directly in messages.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSendCartCatalogue}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
            >
              Send Cart Catalogue to Seller Chat
            </button>
          </div>

          {cartItems.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Your cart is empty.</p>
          ) : (
            <>
              <div className="divide-y">
                {cartItems.map((it) => (
                  <div key={it.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <strong>{it.name}</strong>
                      <div className="text-slate-500">
                        {formatKES(it.price)} each • {it.shopName}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onUpdateCart(it.id, -1)}
                        className="px-2 py-1 border rounded cursor-pointer"
                      >
                        -
                      </button>
                      <span className="font-extrabold">{it.qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateCart(it.id, 1)}
                        className="px-2 py-1 border rounded cursor-pointer"
                      >
                        +
                      </button>
                      <span className="font-extrabold w-24 text-right">
                        {formatKES(it.lineTotal)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t">
                <span className="text-sm font-extrabold">
                  Listed Subtotal: {formatKES(cartSubtotal)}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSendCartCatalogue}
                    className="px-4 py-2.5 rounded-xl border-2 border-emerald-700 text-emerald-800 text-xs font-extrabold cursor-pointer"
                  >
                    Send Catalogue &amp; Discuss Price in Chat
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCheckout({ type: 'cart', shopId: cartItems[0]?.shopId })
                    }
                    className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Pay Listed Price Now
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: MULTI-SHOP CHAT LIST & NATURAL HUMAN CONVERSATION */}
      {tab === 'inbox' && (
        <div className="bg-white rounded-2xl border grid grid-cols-1 md:grid-cols-12 h-[560px] overflow-hidden">
          <div className="md:col-span-4 border-r border-slate-200 bg-slate-50 flex flex-col">
            <div className="p-3.5 bg-slate-950 text-white text-xs font-extrabold">
              Your Business Chats ({buyerChatThreads.length})
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
              {buyerChatThreads.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No shops available yet.
                </div>
              ) : (
                buyerChatThreads.map((th) => {
                  const isSelected = currentShop?.id === th.shopId;
                  return (
                    <button
                      key={th.shopId}
                      type="button"
                      onClick={() => setActiveShopId(th.shopId)}
                      className={`w-full p-3 text-left flex items-center gap-2.5 transition cursor-pointer ${
                        isSelected ? 'bg-emerald-50 border-l-4 border-emerald-700' : 'hover:bg-white'
                      }`}
                    >
                      {th.avatar ? (
                        <img
                          src={th.avatar}
                          alt={th.shopName}
                          className="w-9 h-9 rounded-lg object-cover border shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-slate-200 flex items-center justify-center text-xs font-extrabold text-slate-700 shrink-0">
                          {th.shopName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between items-center gap-1">
                          <span className="text-xs font-extrabold text-slate-900 truncate">
                            {th.shopName}
                          </span>
                          <span className="text-[10px] text-slate-500 shrink-0">
                            {th.lastTime}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 truncate">{th.lastText}</p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="md:col-span-8 flex flex-col h-full">
            <div className="p-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold">
                Shop Chat — {currentShop?.name || 'Select a Shop'}
              </div>
              {cartItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleSendCartCatalogue}
                  className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold cursor-pointer"
                >
                  + Attach Cart Catalogue ({totalCartCount} items)
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50">
              {(chats[currentShop?.id] || []).map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[82%] p-3 rounded-2xl text-xs ${
                    m.sender === 'buyer'
                      ? 'ml-auto bg-emerald-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="text-[10px] font-extrabold opacity-80 mb-0.5">
                    {m.senderName || (m.sender === 'buyer' ? buyerName : currentShop?.name)}
                  </div>

                  {m.type === 'cart_catalogue' ? (
                    <div className="space-y-1.5 min-w-[220px]">
                      <div className="font-extrabold border-b border-emerald-500/40 pb-1">
                        🛒 Cart Catalogue ({m.items?.length || 0} products)
                      </div>
                      {(m.items || []).map((it) => (
                        <div key={it.id} className="flex justify-between gap-3 text-[11px]">
                          <span>
                            {it.qty}x {it.name}
                          </span>
                          <span className="font-bold">{formatKES(it.lineTotal)}</span>
                        </div>
                      ))}
                      <div className="pt-1 border-t border-emerald-500/40 flex justify-between font-extrabold">
                        <span>Subtotal:</span>
                        <span>{formatKES(m.subtotal)}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                  )}

                  <div className="text-[9px] opacity-75 mt-1">{m.time}</div>
                </div>
              ))}

              {currentShop && paymentRequests[currentShop.id] && (
                <div className="p-4 rounded-2xl bg-white border-2 border-emerald-600 space-y-2 text-xs">
                  <div className="font-extrabold text-emerald-800">
                    🔗 Payment Link From {currentShop.name} •{' '}
                    {formatKES(paymentRequests[currentShop.id].agreedTotal)} (
                    {paymentRequests[currentShop.id].status.replace(/_/g, ' ')})
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {(paymentRequests[currentShop.id].items || [])
                      .map((i) => `${i.qty}x ${i.name}`)
                      .join(', ')}
                  </div>
                  {paymentRequests[currentShop.id].status === 'PENDING_CUSTOMER_PAYMENT' && (
                    <button
                      type="button"
                      onClick={() => onOpenCheckout({ type: 'request', shopId: currentShop.id })}
                      className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-extrabold cursor-pointer"
                    >
                      Pay via M-Pesa or Buyer Wallet
                    </button>
                  )}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatText.trim() || !currentShop) return;
                onSendChat(currentShop.id, chatText.trim());
                setChatText('');
              }}
              className="p-3 border-t flex gap-2 bg-white"
            >
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Write your message and type the prices you would like to pay..."
                className="flex-1 px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS & 6-HOUR ESCROW */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              No escrow orders yet.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs">
                  <div className="font-extrabold">
                    {ord.id} • {ord.shopName} • {formatKES(ord.buyerPaidTotal)}
                  </div>
                  <div className="text-slate-600">{ord.paymentMethod}</div>
                  <div className="text-slate-600">
                    Delivery: <strong>{ord.deliveryLocation}</strong> • Phone:{' '}
                    <strong>{ord.arrivalPhone}</strong>
                  </div>
                  {ord.status === 'INSPECTION_WINDOW' && (
                    <div className="font-mono font-extrabold text-amber-800">
                      6h Inspection Countdown: {formatCountdown(ord.remainingSeconds)}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {ord.status === 'ARRIVED_AWAITING_RECEIPT' && (
                    <button
                      type="button"
                      onClick={() => onAdvanceOrder(ord.id, 'INSPECTION_WINDOW')}
                      className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Confirm Package Received (Start 6h Timer)
                    </button>
                  )}
                  {ord.status === 'INSPECTION_WINDOW' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onAdvanceOrder(ord.id, 'RELEASED')}
                        className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Verify Good &amp; Release Early
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdvanceOrder(ord.id, 'REFUNDED_TO_WALLET')}
                        className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                      >
                        Dispute / Refund
                      </button>
                    </>
                  )}
                  {ord.status === 'RELEASED' && (
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onRateShop(ord.id, st)}
                          className={`px-2 py-1 rounded text-xs font-bold cursor-pointer ${
                            ord.rating >= st ? 'bg-amber-400' : 'bg-slate-100'
                          }`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 5: BUYER WALLET */}
      {tab === 'wallet' && (
        <div className="bg-white rounded-2xl border p-6 max-w-md space-y-3">
          <div className="text-xs font-bold text-slate-500">Buyer Refund &amp; Escrow Wallet</div>
          <div className="text-2xl font-extrabold">{formatKES(walletBalance)}</div>
          <input
            type="number"
            value={wdAmt}
            onChange={(e) => setWdAmt(e.target.value)}
            placeholder="Amount to Withdraw (KES)"
            className="w-full px-3 py-2 text-xs border rounded-lg font-extrabold"
          />
          <input
            type="password"
            maxLength={4}
            value={wdPin}
            onChange={(e) => setWdPin(e.target.value.replace(/\D/g, ''))}
            placeholder="Enter 4-Digit Wallet PIN"
            className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
          />
          <button
            type="button"
            onClick={() => {
              onWithdrawWallet(Number(wdAmt), wdPin);
              setWdAmt('');
              setWdPin('');
            }}
            className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
          >
            Withdraw to M-Pesa
          </button>
        </div>
      )}
    </main>
  );
}