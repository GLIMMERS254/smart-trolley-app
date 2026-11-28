import React, { useState } from 'react';
import { formatKES, formatCountdown } from '../lib/formatters.js';

export default function BuyerWorkspace({
  currentAccount,
  shops,
  cart,
  onUpdateCart,
  orders,
  chats,
  onSendChat,
  onSendCartSlip,
  paymentRequests,
  walletBalance,
  securityPin,
  onWithdrawWallet,
  onOpenCheckout,
  onAdvanceOrder,
  onRateShop,
  onCreateShopAccount,
  notify
}) {
  const [tab, setTab] = useState('market');
  const [selectedShopId, setSelectedShopId] = useState(shops[0]?.id || '');
  const [activeThreadId, setActiveThreadId] = useState('');
  const [search, setSearch] = useState('');
  const [chatText, setChatText] = useState('');
  const [wdAmt, setWdAmt] = useState('');
  const [wdPin, setWdPin] = useState('');

  const buyerThreads = Object.values(chats).filter(
    (t) => t.buyerAccountId === currentAccount?.id
  );
  const currentThreadObj =
    chats[activeThreadId] ||
    buyerThreads.find((t) => t.shopId === selectedShopId) ||
    buyerThreads[0] ||
    null;

  const activeShop =
    shops.find((s) => s.id === (currentThreadObj?.shopId || selectedShopId)) || shops[0] || null;

  // Group Cart items by Shop so a customer can fill a cart from a shop's catalog and send a Cart Slip!
  const cartByShop = {};
  shops.forEach((s) => {
    const items = [];
    s.products.forEach((p) => {
      const q = cart[p.id] || 0;
      if (q > 0) {
        items.push({
          id: p.id,
          name: p.name,
          unitPrice: p.price,
          qty: q,
          lineTotal: p.price * q
        });
      }
    });
    if (items.length > 0) {
      cartByShop[s.id] = {
        shop: s,
        items,
        subtotal: items.reduce((sum, x) => sum + x.lineTotal, 0)
      };
    }
  });
  const totalCartCount = Object.values(cart).reduce((s, q) => s + q, 0);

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
      return { ...s, products: matched };
    })
    .filter((s) => s.products.length > 0);

  const openChatWithShop = (shop, initialMessage = '') => {
    const tid = `thread-${shop.id}-${currentAccount.id}`;
    setSelectedShopId(shop.id);
    setActiveThreadId(tid);
    if (initialMessage) {
      onSendChat(tid, 'buyer', initialMessage, null, shop);
    } else if (!chats[tid]) {
      onSendChat(tid, 'buyer', `Hi ${shop.name}, I would like to inquire about your products.`, null, shop);
    }
    setTab('inbox');
  };

  const renderStockBadge = (p) => {
    const threshold = Number(p.lowStockThreshold || 5);
    if (p.stock <= 0) {
      return (
        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-rose-100 text-rose-800">
          Out of Stock (0)
        </span>
      );
    }
    if (p.stock <= threshold) {
      return (
        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
          Limited Stock ({p.stock} left)
        </span>
      );
    }
    return (
      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
        In Stock ({p.stock} units)
      </span>
    );
  };

  const renderProductCard = (shop, p) => {
    const out = p.stock <= 0;
    const inCartQty = cart[p.id] || 0;
    return (
      <div
        key={p.id}
        className="border rounded-xl overflow-hidden flex flex-col justify-between bg-white"
      >
        <div>
          {p.image && (
            <img
              src={p.image}
              alt={p.name}
              className={`w-full h-36 object-cover ${out ? 'opacity-50 grayscale' : ''}`}
            />
          )}
          <div className="p-3.5 space-y-1.5">
            <div className="flex justify-between items-center">{renderStockBadge(p)}</div>
            <h4 className="text-xs font-extrabold whitespace-pre-line">{p.name}</h4>
            {p.tiers && p.tiers.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {p.tiers.map((t, i) => (
                  <span
                    key={i}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 font-bold text-slate-700"
                  >
                    {t.label}: {formatKES(t.price)}
                  </span>
                ))}
              </div>
            )}
            <div className="text-sm font-extrabold">{formatKES(p.price)}</div>
            <div className="text-[10px] font-semibold text-sky-800 bg-sky-50 px-2 py-1 rounded">
              {p.deliveryPolicyText || 'Delivery varies by location'}
            </div>
          </div>
        </div>
        <div className="p-3 pt-0 space-y-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={out || inCartQty >= p.stock}
              onClick={() => {
                onUpdateCart(p.id, 1);
                notify(`Added to ${shop.name} cart (${inCartQty + 1}).`);
              }}
              className="py-1.5 rounded-lg border text-[11px] font-bold disabled:opacity-40 cursor-pointer"
            >
              {inCartQty > 0 ? `+ In Cart (${inCartQty})` : '+ Add to Cart'}
            </button>
            <button
              type="button"
              disabled={out}
              onClick={() =>
                onOpenCheckout({ type: 'direct', shopId: shop.id, productId: p.id, qty: 1 })
              }
              className="py-1.5 rounded-lg bg-emerald-700 text-white text-[11px] font-extrabold disabled:bg-slate-300 cursor-pointer"
            >
              Buy Direct
            </button>
          </div>
          <button
            type="button"
            onClick={() =>
              openChatWithShop(shop, `Hi, I'm asking about ${p.name} (${formatKES(p.price)}).`)
            }
            className="w-full py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
          >
            Chat &amp; Bargain with Shop
          </button>
        </div>
      </div>
    );
  };

  const boundRequest = currentThreadObj ? paymentRequests[currentThreadObj.threadId] : null;

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['market', 'Marketplace'],
            ['shop_profile', 'Shop Profile'],
            ['cart', `Shop Cart & Slip (${totalCartCount})`],
            ['inbox', `Shop Chats (${buyerThreads.length})`],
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
      </div>

      {tab === 'market' && (
        <>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shops, products, or pinned locations..."
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl"
            />
          </div>
          {filteredShops.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
              <h3 className="text-base font-extrabold">No Shops or Products Listed Yet</h3>
              <p className="text-xs text-slate-500">
                Create a Seller / Shop account under your email to publish your first shop and
                catalog.
              </p>
              <button
                type="button"
                onClick={onCreateShopAccount}
                className="px-5 py-2.5 rounded-xl bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
              >
                + Register a Shop Under My Email
              </button>
            </div>
          ) : (
            filteredShops.map((shop) => (
              <div
                key={shop.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
              >
                <div className="p-4 bg-slate-50 border-b flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedShopId(shop.id);
                      setTab('shop_profile');
                    }}
                    className="text-left group cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-extrabold group-hover:text-emerald-700 group-hover:underline">
                        {shop.name}
                      </h3>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                        ★ {shop.rating.toFixed(1)} ({shop.reviewCount})
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${
                          shop.isOpen
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {shop.isOpen ? 'OPEN NOW' : 'CLOSED'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">{shop.pinnedAddress}</p>
                  </button>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedShopId(shop.id);
                        setTab('shop_profile');
                      }}
                      className="px-3 py-2 rounded-xl border bg-white text-xs font-bold cursor-pointer"
                    >
                      Open Catalog
                    </button>
                    <button
                      type="button"
                      onClick={() => openChatWithShop(shop)}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                    >
                      Chat in Inbox
                    </button>
                  </div>
                </div>
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {shop.products.map((p) => renderProductCard(shop, p))}
                </div>
              </div>
            ))
          )}
        </>
      )}

      {tab === 'shop_profile' && (
        <div className="space-y-4">
          {!activeShop ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              Select a shop from the Marketplace first.
            </div>
          ) : (
            <>
              <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-extrabold">{activeShop.name}</h2>
                  <p className="text-xs text-slate-300 mt-1">{activeShop.pinnedAddress}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('cart')}
                    className="px-4 py-2.5 rounded-xl bg-white text-slate-900 text-xs font-extrabold cursor-pointer"
                  >
                    View Cart &amp; Send Slip ({totalCartCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => openChatWithShop(activeShop)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Chat with Shop
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeShop.products.map((p) => renderProductCard(activeShop, p))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Same-Shop Cart & Send Cart Slip to Seller for Bargaining */}
      {tab === 'cart' && (
        <div className="space-y-4">
          {Object.keys(cartByShop).length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              Your cart is empty. Add products from any shop&apos;s catalog to checkout directly or
              send a Cart Slip to bargain with the seller.
            </div>
          ) : (
            Object.values(cartByShop).map(({ shop, items, subtotal }) => (
              <div key={shop.id} className="bg-white rounded-2xl border p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                  <div>
                    <h3 className="text-sm font-extrabold">{shop.name} — Cart Slip</h3>
                    <p className="text-[11px] text-slate-500">{shop.pinnedAddress}</p>
                  </div>
                  <span className="text-sm font-extrabold">
                    Listed Subtotal: {formatKES(subtotal)}
                  </span>
                </div>

                <div className="divide-y">
                  {items.map((it) => (
                    <div key={it.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <strong>{it.name}</strong>
                        <div className="text-slate-500">{formatKES(it.unitPrice)} each</div>
                      </div>
                      <div className="flex items-center gap-2.5">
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

                <div className="flex flex-wrap justify-end gap-2.5 pt-2 border-t">
                  <button
                    type="button"
                    onClick={() => {
                      const tid = `thread-${shop.id}-${currentAccount.id}`;
                      onSendCartSlip(tid, shop, items, subtotal);
                      setSelectedShopId(shop.id);
                      setActiveThreadId(tid);
                      setTab('inbox');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Send Cart Slip to {shop.name} to Bargain
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCheckout({ type: 'cart', shopId: shop.id })}
                    className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Pay Listed Price in Escrow ({formatKES(subtotal)})
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Multi-Shop Chat List + Thread-Bound Bargain & Payment Prompt */}
      {tab === 'inbox' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Chats List From Different Shops */}
          <div className="lg:col-span-4 bg-white rounded-2xl border overflow-hidden flex flex-col h-[540px]">
            <div className="p-3.5 bg-slate-900 text-white text-xs font-extrabold">
              Chats From Different Shops ({buyerThreads.length})
            </div>
            <div className="flex-1 overflow-y-auto divide-y">
              {buyerThreads.length === 0 ? (
                <p className="text-xs text-slate-400 p-6 text-center">
                  No shop chats yet. Tap &quot;Chat &amp; Bargain&quot; on any shop or send a Cart
                  Slip.
                </p>
              ) : (
                buyerThreads.map((th) => {
                  const last = th.messages[th.messages.length - 1];
                  const isActive = currentThreadObj?.threadId === th.threadId;
                  return (
                    <button
                      key={th.threadId}
                      type="button"
                      onClick={() => {
                        setActiveThreadId(th.threadId);
                        setSelectedShopId(th.shopId);
                      }}
                      className={`w-full p-3.5 text-left cursor-pointer ${
                        isActive ? 'bg-emerald-50 border-l-4 border-emerald-600' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-extrabold text-slate-900">{th.shopName}</span>
                        <span className="text-[10px] text-slate-400">{last?.time || ''}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-1">
                        {last?.text || 'Open chat'}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Active Shop Thread */}
          <div className="lg:col-span-8 bg-white rounded-2xl border flex flex-col h-[540px]">
            <div className="p-3.5 bg-slate-900 text-white text-xs font-extrabold flex justify-between">
              <span>{currentThreadObj?.shopName || 'Select a Shop Chat'}</span>
              <span className="text-slate-400 text-[10px]">{currentThreadObj?.threadId || ''}</span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50">
              {(currentThreadObj?.messages || []).map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[85%] p-3 rounded-2xl text-xs whitespace-pre-line ${
                    m.sender === 'buyer' ? 'ml-auto bg-emerald-700 text-white' : 'bg-white border'
                  }`}
                >
                  {m.cartSlip && (
                    <div className="mb-1.5 p-2 rounded-lg bg-emerald-900/40 text-[11px] space-y-0.5">
                      <div className="font-extrabold">
                        Sent Cart Slip ({m.cartSlip.items.length} items • Listed{' '}
                        {formatKES(m.cartSlip.listedTotal)})
                      </div>
                      {m.cartSlip.items.map((it) => (
                        <div key={it.id}>
                          • {it.qty}x {it.name} ({formatKES(it.lineTotal)})
                        </div>
                      ))}
                    </div>
                  )}
                  <div>{m.text}</div>
                  <div className="text-[9px] opacity-75 mt-1">{m.time}</div>
                </div>
              ))}

              {boundRequest && (
                <div className="p-4 rounded-2xl bg-white border-2 border-emerald-600 space-y-2 text-xs">
                  <div className="font-extrabold text-emerald-800">
                    Seller Agreed Payment Prompt • Total: {formatKES(boundRequest.agreedTotal)}
                  </div>
                  <div className="text-[11px] text-slate-600 space-y-0.5">
                    {(boundRequest.items || []).map((it) => (
                      <div key={it.id} className="flex justify-between">
                        <span>
                          {it.qty}x {it.name} (@ {formatKES(it.unitPrice)})
                        </span>
                        <strong>{formatKES(it.lineTotal)}</strong>
                      </div>
                    ))}
                    <div className="flex justify-between pt-1 border-t">
                      <span>Delivery Fee:</span>
                      <strong>{formatKES(boundRequest.deliveryFee || 0)}</strong>
                    </div>
                  </div>
                  {boundRequest.status === 'PENDING_CUSTOMER_PAYMENT' && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenCheckout({
                          type: 'request',
                          shopId: boundRequest.shopId,
                          threadId: currentThreadObj.threadId
                        })
                      }
                      className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-extrabold cursor-pointer"
                    >
                      Pay Agreed Prompt Now ({formatKES(boundRequest.agreedTotal)})
                    </button>
                  )}
                </div>
              )}
            </div>

            {currentThreadObj && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatText.trim()) return;
                  onSendChat(currentThreadObj.threadId, 'buyer', chatText.trim());
                  setChatText('');
                }}
                className="p-3 border-t flex gap-2"
              >
                <input
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Type your bargain offer or message..."
                  className="flex-1 px-3 py-2 text-xs border rounded-xl"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  Send
                </button>
              </form>
            )}
          </div>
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

                {(ord.status === 'NEW_PAID_ORDER' ||
                  ord.status === 'SCHEDULED_FOR_OPENING' ||
                  ord.status === 'IN_TRANSIT' ||
                  ord.status === 'ARRIVED_AWAITING_RECEIPT') && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-sky-950">
                      Tick <strong>Product Received</strong> once handed over by the rider to start
                      your 6-hour inspection window.
                    </span>
                    <button
                      type="button"
                      onClick={() => onAdvanceOrder(ord.id, 'INSPECTION_WINDOW')}
                      className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      ✓ Tick Product Received
                    </button>
                  </div>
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
                      Report Issue &amp; Refund to Wallet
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
            <div className="text-xs font-bold text-slate-500">Buyer Sandbox Wallet</div>
            <div className="text-2xl font-extrabold">{formatKES(walletBalance)}</div>
          </div>
          <div className="bg-white rounded-2xl border p-5 space-y-3">
            <h4 className="text-sm font-extrabold">Withdraw Refunded Balance</h4>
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
              placeholder="Your 4-Digit PIN"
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