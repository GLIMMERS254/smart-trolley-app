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

  const cartItems = [];
  shops.forEach((s) =>
    s.products.forEach((p) => {
      const q = cart[p.id] || 0;
      if (q > 0) {
        cartItems.push({
          ...p,
          shopId: s.id,
          shopName: s.name,
          qty: q,
          lineTotal: p.price * q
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
      text: `${buyerName} shared a Cart Catalogue (${totalCartCount} items • Listed Subtotal: ${formatKES(
        cartSubtotal
      )})`
    });
    setActiveShopId(targetShopId);
    setTab('inbox');
    notify('Cart Catalogue sent to Seller Inbox! Type your preferred prices in the chat.');
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['market', 'Marketplace'],
            ['cart', `Cart (${totalCartCount})`],
            ['inbox', 'Shop Inbox (Chat)'],
            ['orders', `Escrow Orders (${orders.length})`],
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
        <span className="text-[11px] text-slate-500 px-2">
          Buyer Login: <strong>No PIN</strong> • Wallet PIN: <strong>{walletPin}</strong>
        </span>
      </div>

      {tab === 'market' && (
        <>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search real products or shop location..."
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl"
            />
          </div>

          {filteredShops.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
              <h3 className="text-base font-extrabold">No Real Products Listed Yet</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                There are zero fake demo products here. Log out and sign into your Seller account
                to upload your real shop profile and products!
              </p>
              <button
                type="button"
                onClick={onLogOutToSwitch}
                className="px-5 py-2.5 rounded-xl bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Log Out to Seller Account
              </button>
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
                            <div className="p-3.5 space-y-1.5">
                              <div className="flex justify-between text-[10px]">
                                <span className={st.cls}>{st.text}</span>
                              </div>
                              <h4 className="text-xs font-extrabold text-slate-950">{p.name}</h4>

                              {Array.isArray(p.sizeTiers) && p.sizeTiers.length > 0 ? (
                                <div className="divide-y divide-slate-100 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1">
                                  {p.sizeTiers.map((t, idx) => (
                                    <div
                                      key={idx}
                                      className="py-1 flex justify-between text-[11px] font-bold"
                                    >
                                      <span className="text-slate-700">{t.size}</span>
                                      <span className="text-slate-950 font-extrabold">
                                        @ {formatKES(t.price)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-sm font-extrabold">{formatKES(p.price)}</div>
                              )}

                              {p.deliveryPolicyText && (
                                <div className="text-[10px] text-slate-600 font-semibold">
                                  🚚 {p.deliveryPolicyText}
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

      {tab === 'inbox' && (
        <div className="bg-white rounded-2xl border flex flex-col h-[540px]">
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
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              No escrow orders yet.
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="bg-white rounded-2xl border p-5 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="text-xs font-extrabold">
                      {ord.id} • {ord.shopName}
                    </div>
                    <div className="text-[11px] text-slate-500">{ord.paymentMethod}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-extrabold">{formatKES(ord.buyerPaidTotal)}</div>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      {ord.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border text-xs flex justify-between">
                  <span>
                    <strong>Location:</strong> {ord.deliveryLocation} • <strong>Phone:</strong>{' '}
                    {ord.arrivalPhone}
                  </span>
                  {ord.status === 'INSPECTION_WINDOW' && (
                    <span className="font-mono font-extrabold text-amber-800">
                      6h Timer: {formatCountdown(ord.remainingSeconds)}
                    </span>
                  )}
                </div>
                {ord.status === 'ARRIVED_AWAITING_RECEIPT' && (
                  <button
                    type="button"
                    onClick={() => onAdvanceOrder(ord.id, 'INSPECTION_WINDOW')}
                    className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Product Received (Start 6h Inspection)
                  </button>
                )}
                {ord.status === 'INSPECTION_WINDOW' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onAdvanceOrder(ord.id, 'RELEASED')}
                      className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Confirm Satisfied &amp; Release to Seller
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdvanceOrder(ord.id, 'REFUNDED_TO_WALLET')}
                      className="px-4 py-2 rounded-xl border border-rose-300 text-rose-700 text-xs font-bold cursor-pointer"
                    >
                      Take Back Money to Wallet
                    </button>
                  </div>
                )}
                {(ord.status === 'INSPECTION_WINDOW' || ord.status === 'RELEASED') && (
                  <div className="pt-2 border-t flex items-center gap-1.5 text-xs">
                    <span className="font-bold">Rate Shop:</span>
                    {[1, 2, 3, 4, 5].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onRateShop(ord.id, st)}
                        className={`px-2 py-0.5 rounded border cursor-pointer ${
                          ord.rating >= st ? 'bg-amber-400 font-extrabold' : 'bg-slate-50'
                        }`}
                      >
                        ★ {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wallet' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border p-5 space-y-2">
            <div className="text-xs font-bold text-slate-500">Buyer Wallet Balance</div>
            <div className="text-2xl font-extrabold">{formatKES(walletBalance)}</div>
          </div>
          <div className="bg-white rounded-2xl border p-5 space-y-3">
            <h4 className="text-sm font-extrabold">
              Withdraw Wallet Balance to M-Pesa (Wallet PIN Required)
            </h4>
            <input
              type="number"
              value={wdAmt}
              onChange={(e) => setWdAmt(e.target.value)}
              placeholder="Amount (KES)"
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
              className="w-full py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
            >
              Withdraw to M-Pesa
            </button>
          </div>
        </div>
      )}
    </main>
  );
}