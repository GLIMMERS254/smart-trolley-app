import React, { useState, useEffect } from 'react';
import { formatKES } from '../lib/formatters.js';
import {
  analyzeProductText,
  analyzeDeliveryPolicyText,
  analyzeChatBargainText
} from '../lib/smartParser.js';

export default function SellerWorkspace({
  shop,
  onSaveShop,
  onToggleOpen,
  onAddProduct,
  onAdjustStock,
  onSetExactStock,
  chats,
  onSendChat,
  onPushPaymentRequest,
  orders,
  onAdvanceOrder,
  auditLogs,
  lockedBalance,
  clearedBalance,
  securityPin,
  onWithdrawCleared
}) {
  const [tab, setTab] = useState('studio');
  const [name, setName] = useState(shop?.name || '');
  const [area, setArea] = useState(shop?.area || '');
  const [address, setAddress] = useState(shop?.pinnedAddress || '');
  const [gpsStatus, setGpsStatus] = useState('');

  useEffect(() => {
    setName(shop?.name || '');
    setArea(shop?.area || '');
    setAddress(shop?.pinnedAddress || '');
  }, [shop?.id, shop?.name, shop?.area, shop?.pinnedAddress]);

  // Typable Product & Delivery Text with Live System Analysis
  const [prodText, setProdText] = useState('');
  const [prodPriceOverride, setProdPriceOverride] = useState('');
  const [prodStockOverride, setProdStockOverride] = useState('');
  const [prodLowThreshold, setProdLowThreshold] = useState('5');
  const [prodDeliveryText, setProdDeliveryText] = useState(
    'Free delivery Nairobi, paid outside Nairobi'
  );
  const [prodImage, setProdImage] = useState('');
  const [stockDeltas, setStockDeltas] = useState({});

  // Multi-Customer Thread-Bound Inbox & Cart Slip Bargain Builder
  const shopThreads = Object.values(chats).filter((t) => t.shopId === shop?.id);
  const [activeThreadId, setActiveThreadId] = useState(shopThreads[0]?.threadId || '');
  const [replyText, setReplyText] = useState('');
  const [selectedReqItems, setSelectedReqItems] = useState({});
  const [customDeliveryFee, setCustomDeliveryFee] = useState('0');
  const [reqPin, setReqPin] = useState('');

  const [wdAmt, setWdAmt] = useState('');
  const [wdPin, setWdPin] = useState('');

  useEffect(() => {
    if ((!activeThreadId || !chats[activeThreadId]) && shopThreads.length > 0) {
      setActiveThreadId(shopThreads[0].threadId);
    }
  }, [shopThreads.length, activeThreadId]);

  const parsedProduct = analyzeProductText(prodText);
  const parsedDelivery = analyzeDeliveryPolicyText(prodDeliveryText);
  const effectivePrice =
    Number(prodPriceOverride) > 0 ? Number(prodPriceOverride) : parsedProduct.suggestedPrice;
  const effectiveStock =
    prodStockOverride !== ''
      ? Math.max(0, Number(prodStockOverride))
      : parsedProduct.detectedStock ?? 0;

  const handlePinShopGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS unavailable on this device. Type your street/building manually.');
      return;
    }
    setGpsStatus('Pinning shop GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pin = `Pinned GPS (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)})`;
        setAddress((prev) => (prev ? `${prev} • ${pin}` : pin));
        setGpsStatus('Exact shop coordinates pinned!');
      },
      () => setGpsStatus('GPS permission blocked. Write your exact address manually.')
    );
  };

  const handleImage = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setProdImage(reader.result);
    reader.readAsDataURL(f);
  };

  const toggleProductInOffer = (prod) => {
    setSelectedReqItems((prev) => {
      if (prev[prod.id]?.checked) {
        const copy = { ...prev };
        delete copy[prod.id];
        return copy;
      }
      return {
        ...prev,
        [prod.id]: { checked: true, qty: 1, agreedUnitPrice: prod.price }
      };
    });
  };

  const updateOfferItemField = (prodId, field, value) => {
    setSelectedReqItems((prev) => ({
      ...prev,
      [prodId]: { ...prev[prodId], [field]: Math.max(0, Number(value)) }
    }));
  };

  // Load a Buyer's Sent Cart Slip directly into the Seller's Offer Builder so the Seller can adjust prices!
  const handleLoadCartSlipIntoOffer = (slipItems) => {
    const next = {};
    (slipItems || []).forEach((it) => {
      next[it.id] = {
        checked: true,
        qty: Number(it.qty || 1),
        agreedUnitPrice: Number(it.proposedUnitPrice ?? it.unitPrice ?? 0)
      };
    });
    setSelectedReqItems(next);
  };

  const offerLineItems = (shop?.products || [])
    .filter((p) => selectedReqItems[p.id]?.checked)
    .map((p) => {
      const cfg = selectedReqItems[p.id];
      const qty = Math.max(1, Number(cfg.qty || 1));
      const unitPrice = Math.max(0, Number(cfg.agreedUnitPrice ?? p.price));
      return {
        id: p.id,
        name: p.name,
        qty,
        unitPrice,
        lineTotal: qty * unitPrice
      };
    });

  const offerItemsSubtotal = offerLineItems.reduce((s, it) => s + it.lineTotal, 0);
  const offerDeliveryNum = Math.max(0, Number(customDeliveryFee || 0));
  const offerGrandTotal = offerItemsSubtotal + offerDeliveryNum;

  const activeThreadObj = chats[activeThreadId] || shopThreads[0] || null;
  const threadMessages = activeThreadObj?.messages || [];

  const applyAnalyzedBargain = (analysis) => {
    if (!analysis) return;
    const targetProd = analysis.matchedProduct || shop?.products?.[0];
    if (!targetProd) return;
    const qty = analysis.detectedQty || 1;
    const unit =
      analysis.detectedPrice && qty > 1 && analysis.detectedPrice > targetProd.price
        ? Math.round(analysis.detectedPrice / qty)
        : analysis.detectedPrice || targetProd.price;
    setSelectedReqItems((prev) => ({
      ...prev,
      [targetProd.id]: { checked: true, qty, agreedUnitPrice: unit }
    }));
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['studio', 'Shop Studio & Stock Control'],
            ['inbox', `Customer Inbox (${shopThreads.length})`],
            ['orders', `Paid Orders (${orders.length})`],
            ['audit', 'Sales & Stock Audit'],
            ['wallet', `Shop Wallet (${formatKES(clearedBalance)})`]
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                tab === id ? 'bg-sky-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-bold text-emerald-700 px-2">
          First 30 Days Free Trial Active
        </span>
      </div>

      {tab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-5">
            {/* 1. Shop Profile + Write or Pin Location */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveShop({ name, area, pinnedAddress: address });
              }}
              className="bg-white rounded-2xl border p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-extrabold">1. Shop Profile &amp; Pinned Location</h3>
                {shop && (
                  <button
                    type="button"
                    onClick={onToggleOpen}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold text-white cursor-pointer ${
                      shop.isOpen ? 'bg-emerald-600' : 'bg-rose-600'
                    }`}
                  >
                    {shop.isOpen ? 'OPEN NOW' : 'CLOSED'}
                  </button>
                )}
              </div>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Shop Name *"
                className="w-full px-3 py-2 text-xs border rounded-xl font-bold"
              />
              <input
                required
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="City / Area (e.g. Nairobi, Kisumu CBD) *"
                className="w-full px-3 py-2 text-xs border rounded-xl"
              />
              <div className="flex gap-1.5">
                <input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Write exact location or click Pin GPS *"
                  className="flex-1 px-3 py-2 text-xs border rounded-xl"
                />
                <button
                  type="button"
                  onClick={handlePinShopGps}
                  className="px-3 py-2 rounded-xl bg-slate-900 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  Pin GPS
                </button>
              </div>
              {gpsStatus && <p className="text-[10px] font-bold text-emerald-700">{gpsStatus}</p>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
              >
                Save Shop Location &amp; Profile
              </button>
            </form>

            {/* 2. Add Real Product with Smart Stock Thresholds & Natural Delivery Policy */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!prodText.trim() || effectivePrice <= 0) return;
                onAddProduct({
                  name: prodText.trim(),
                  price: effectivePrice,
                  tiers: parsedProduct.tiers,
                  stock: effectiveStock,
                  lowStockThreshold: Math.max(1, Number(prodLowThreshold || 5)),
                  deliveryPolicyText: prodDeliveryText.trim(),
                  parsedDelivery,
                  image: prodImage
                });
                setProdText('');
                setProdPriceOverride('');
                setProdStockOverride('');
                setProdImage('');
              }}
              className="bg-white rounded-2xl border p-5 space-y-3"
            >
              <h3 className="text-sm font-extrabold">2. List Product &amp; Stock Quantity</h3>
              <textarea
                required
                rows={2}
                value={prodText}
                onChange={(e) => setProdText(e.target.value)}
                placeholder="Type product & prices e.g. Rice 1Kg 200, 1 BAG 2000, 30 in stock"
                className="w-full px-3 py-2 text-xs border rounded-xl font-medium"
              />
              {prodText.trim() && parsedProduct.tiers.length > 0 && (
                <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap gap-1.5 text-[10px]">
                  {parsedProduct.tiers.map((t, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded bg-white border border-emerald-300 font-bold text-emerald-950"
                    >
                      {t.label}: {formatKES(t.price)}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Price (KES)
                  </label>
                  <input
                    type="number"
                    value={prodPriceOverride}
                    onChange={(e) => setProdPriceOverride(e.target.value)}
                    placeholder={String(parsedProduct.suggestedPrice || 200)}
                    className="w-full px-2.5 py-2 text-xs border rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Initial Stock *
                  </label>
                  <input
                    type="number"
                    required={parsedProduct.detectedStock === null}
                    value={prodStockOverride}
                    onChange={(e) => setProdStockOverride(e.target.value)}
                    placeholder={String(parsedProduct.detectedStock ?? 20)}
                    className="w-full px-2.5 py-2 text-xs border rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    &quot;Limited&quot; Below
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={prodLowThreshold}
                    onChange={(e) => setProdLowThreshold(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border rounded-xl font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Delivery Policy Text *
                </label>
                <input
                  type="text"
                  required
                  value={prodDeliveryText}
                  onChange={(e) => setProdDeliveryText(e.target.value)}
                  placeholder="e.g. Free delivery Nairobi, paid outside Nairobi"
                  className="w-full px-3 py-2 text-xs border rounded-xl"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Product Photo
                </label>
                <input type="file" accept="image/*" onChange={handleImage} className="text-xs" />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
              >
                + Publish Product to Catalog
              </button>
            </form>
          </div>

          {/* Right: Live Stock Control (Add, Remove Excess / Physical Sale, or Set Exact Count) */}
          <div className="lg:col-span-7 bg-white rounded-2xl border p-5 space-y-4">
            <div>
              <h3 className="text-sm font-extrabold">
                Live Stock Control ({shop?.products?.length || 0} Products)
              </h3>
              <p className="text-[11px] text-slate-500">
                Remove excess/sold stock or add new stock anytime. Marketplace tags automatically
                switch between <strong>In Stock</strong>, <strong>Limited Stock</strong>, and{' '}
                <strong>Out of Stock</strong>.
              </p>
            </div>
            {!shop || shop.products.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 border border-dashed rounded-xl">
                No products added yet. Publish your first product on the left!
              </div>
            ) : (
              shop.products.map((p) => {
                const delta = Number(stockDeltas[p.id] || 1);
                const threshold = Number(p.lowStockThreshold || 5);
                const statusBadge =
                  p.stock <= 0
                    ? { label: 'Out of Stock (0)', cls: 'bg-rose-100 text-rose-800' }
                    : p.stock <= threshold
                    ? { label: `Limited Stock (${p.stock} left)`, cls: 'bg-amber-100 text-amber-900' }
                    : { label: `In Stock (${p.stock} units)`, cls: 'bg-emerald-100 text-emerald-800' };

                return (
                  <div key={p.id} className="p-3.5 rounded-xl border space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {p.image && (
                          <img
                            src={p.image}
                            alt={p.name}
                            className="w-12 h-12 rounded-lg object-cover border"
                          />
                        )}
                        <div>
                          <div className="text-xs font-extrabold">{p.name}</div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs font-bold">{formatKES(p.price)}</span>
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${statusBadge.cls}`}
                            >
                              {statusBadge.label}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="text-slate-500 font-bold">Exact Stock:</span>
                        <input
                          type="number"
                          min={0}
                          value={p.stock}
                          onChange={(e) => onSetExactStock(p.id, Number(e.target.value))}
                          className="w-16 px-2 py-1 border rounded-lg text-center font-extrabold bg-slate-50"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 bg-slate-50 p-2 rounded-lg">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="font-bold">Qty:</span>
                        <input
                          type="number"
                          min={1}
                          value={delta}
                          onChange={(e) =>
                            setStockDeltas({ ...stockDeltas, [p.id]: Number(e.target.value) })
                          }
                          className="w-16 px-2 py-1 text-xs bg-white border rounded-lg text-center font-bold"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onAdjustStock(p.id, -delta, 'Removed excess / damaged stock')
                          }
                          className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 text-[11px] font-extrabold cursor-pointer"
                        >
                          - Remove Excess ({delta})
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(p.id, -delta, 'Physical shop sale')}
                          className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 text-[11px] font-extrabold cursor-pointer"
                        >
                          - Physical Sale ({delta})
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(p.id, delta, 'Added new stock')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          + Add Stock ({delta})
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'inbox' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Multi-Buyer Chat Thread List & Messages */}
          <div className="lg:col-span-7 bg-white rounded-2xl border flex flex-col h-[580px]">
            <div className="p-3.5 bg-sky-950 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold">
                {activeThreadObj
                  ? `Chat with ${activeThreadObj.buyerName} (${activeThreadObj.buyerEmail})`
                  : 'Customer Chat Threads'}
              </div>
              {shopThreads.length > 0 && (
                <select
                  value={activeThreadObj?.threadId || ''}
                  onChange={(e) => setActiveThreadId(e.target.value)}
                  className="text-[11px] bg-sky-900 text-white border border-sky-700 rounded-lg px-2 py-1"
                >
                  {shopThreads.map((th) => (
                    <option key={th.threadId} value={th.threadId}>
                      {th.buyerName} ({th.messages.length} msgs)
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50">
              {!activeThreadObj || threadMessages.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-10">
                  No customer chats yet. When a buyer messages your shop or sends a Cart Slip, it
                  appears here.
                </p>
              ) : (
                threadMessages.map((m) => {
                  const bargainAnalysis =
                    m.sender === 'buyer'
                      ? analyzeChatBargainText(m.text, shop?.products || [])
                      : null;
                  return (
                    <div
                      key={m.id}
                      className={`max-w-[88%] p-3 rounded-2xl text-xs whitespace-pre-line ${
                        m.sender === 'seller'
                          ? 'ml-auto bg-sky-700 text-white'
                          : 'bg-white border border-slate-200'
                      }`}
                    >
                      {/* Customer Cart Slip Card inside Chat */}
                      {m.cartSlip && (
                        <div className="mb-2 p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-slate-900 space-y-1.5">
                          <div className="font-extrabold text-amber-950 flex justify-between">
                            <span>Customer Cart Slip ({m.cartSlip.items.length} items)</span>
                            <span>Listed: {formatKES(m.cartSlip.listedTotal)}</span>
                          </div>
                          <div className="divide-y divide-amber-200/70 text-[11px]">
                            {m.cartSlip.items.map((it) => (
                              <div key={it.id} className="py-1 flex justify-between">
                                <span>
                                  {it.qty}x {it.name}
                                </span>
                                <strong>{formatKES(it.lineTotal)}</strong>
                              </div>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleLoadCartSlipIntoOffer(m.cartSlip.items)}
                            className="w-full py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-extrabold cursor-pointer"
                          >
                            Open Slip in Offer Builder to Adjust Prices →
                          </button>
                        </div>
                      )}

                      <div>{m.text}</div>

                      {bargainAnalysis && !m.cartSlip && (
                        <div className="mt-2 pt-1.5 border-t border-slate-200 flex items-center justify-between gap-2 text-[10px] text-emerald-900 bg-emerald-50 px-2 py-1 rounded-lg">
                          <span className="font-bold">Analyzed: {bargainAnalysis.summary}</span>
                          <button
                            type="button"
                            onClick={() => applyAnalyzedBargain(bargainAnalysis)}
                            className="px-2 py-0.5 rounded bg-emerald-700 text-white font-extrabold cursor-pointer"
                          >
                            Use in Offer →
                          </button>
                        </div>
                      )}
                      <div className="text-[9px] opacity-75 mt-1">{m.time}</div>
                    </div>
                  );
                })
              )}
            </div>

            {activeThreadObj && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!replyText.trim()) return;
                  onSendChat(activeThreadObj.threadId, 'seller', replyText.trim());
                  setReplyText('');
                }}
                className="p-3 border-t flex gap-2"
              >
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply to buyer..."
                  className="flex-1 px-3 py-2 text-xs border rounded-xl"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold cursor-pointer"
                >
                  Send
                </button>
              </form>
            )}
          </div>

          {/* Right: Agreed Products & Prices Prompt Builder Bound to Active Chat */}
          <div className="lg:col-span-5 bg-white rounded-2xl border p-4 space-y-3 h-fit">
            <h4 className="text-xs font-extrabold">
              Agreed Products &amp; Prices Prompt (Bound to This Chat)
            </h4>
            <p className="text-[11px] text-slate-500">
              Open a buyer&apos;s Cart Slip or tick items below, adjust each agreed unit price &amp;
              quantity, add delivery fee if outside free zone, and push the combined total.
            </p>

            <div className="max-h-56 overflow-y-auto space-y-2 border rounded-xl p-2.5 bg-slate-50">
              {!shop || shop.products.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">Add products first.</p>
              ) : (
                shop.products.map((p) => {
                  const cfg = selectedReqItems[p.id];
                  const isChecked = !!cfg?.checked;
                  return (
                    <div
                      key={p.id}
                      className={`p-2 rounded-lg border text-xs ${
                        isChecked ? 'bg-white border-emerald-500' : 'bg-white/60 border-slate-200'
                      }`}
                    >
                      <label className="flex items-center justify-between gap-2 cursor-pointer font-bold">
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleProductInOffer(p)}
                          />
                          <span className="line-clamp-1">{p.name}</span>
                        </span>
                        <span className="text-slate-500 shrink-0">Listed: {formatKES(p.price)}</span>
                      </label>
                      {isChecked && (
                        <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-100">
                          <div>
                            <label className="block text-[10px] text-slate-500">Qty</label>
                            <input
                              type="number"
                              min={1}
                              value={cfg.qty}
                              onChange={(e) => updateOfferItemField(p.id, 'qty', e.target.value)}
                              className="w-full px-2 py-1 text-xs border rounded font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500">
                              Agreed Unit Price (KES)
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={cfg.agreedUnitPrice}
                              onChange={(e) =>
                                updateOfferItemField(p.id, 'agreedUnitPrice', e.target.value)
                              }
                              className="w-full px-2 py-1 text-xs border rounded font-extrabold text-emerald-800"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Delivery Fee (KES)
                </label>
                <input
                  type="number"
                  min={0}
                  value={customDeliveryFee}
                  onChange={(e) => setCustomDeliveryFee(e.target.value)}
                  className="w-full px-3 py-2 text-xs border rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Your 4-Digit PIN
                </label>
                <input
                  type="password"
                  maxLength={4}
                  value={reqPin}
                  onChange={(e) => setReqPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-900 text-white text-xs flex justify-between items-center">
              <span>Agreed Prompt Total ({offerLineItems.length} items):</span>
              <strong className="text-sm text-emerald-300">{formatKES(offerGrandTotal)}</strong>
            </div>

            <button
              type="button"
              disabled={!activeThreadObj}
              onClick={() => {
                if (!activeThreadObj) return;
                onPushPaymentRequest(
                  activeThreadObj.threadId,
                  offerLineItems,
                  offerDeliveryNum,
                  reqPin
                );
                setReqPin('');
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-extrabold cursor-pointer"
            >
              Push Payment Prompt to {activeThreadObj?.buyerName || 'Customer'}
            </button>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              No paid escrow orders for this shop yet.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs">
                  <div className="font-extrabold">
                    {ord.id} • {ord.buyerName} • Seller Net: {formatKES(ord.sellerNetPayout)}
                  </div>
                  <div className="text-slate-600">{ord.paymentMethod}</div>
                  <div>
                    <strong>Location:</strong> {ord.deliveryLocation} • <strong>Phone:</strong>{' '}
                    {ord.arrivalPhone}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(ord.status === 'NEW_PAID_ORDER' || ord.status === 'SCHEDULED_FOR_OPENING') && (
                    <button
                      type="button"
                      onClick={() => onAdvanceOrder(ord.id, 'IN_TRANSIT')}
                      className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Start Delivery Process
                    </button>
                  )}
                  {ord.status === 'IN_TRANSIT' && (
                    <button
                      type="button"
                      onClick={() => onAdvanceOrder(ord.id, 'ARRIVED_AWAITING_RECEIPT')}
                      className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Notify Buyer Arrived ({ord.arrivalPhone})
                    </button>
                  )}
                  <span className="px-3 py-2 rounded-xl bg-slate-100 text-xs font-extrabold">
                    {ord.status.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border p-5 space-y-2 text-xs">
          <h4 className="font-extrabold">Stock &amp; Sales Audit Ledger</h4>
          {auditLogs.length === 0 ? (
            <p className="text-slate-500">No sales or stock adjustments yet.</p>
          ) : (
            auditLogs.map((l) => (
              <div key={l.id} className="py-2 border-b flex justify-between">
                <div>
                  <strong>{l.productName}</strong> •{' '}
                  <span className="text-slate-500">
                    {l.time} • {l.note}
                  </span>
                </div>
                <div className="font-extrabold">
                  {l.qtyDelta > 0 ? `+${l.qtyDelta}` : l.qtyDelta} units
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wallet' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border p-5 space-y-3">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
              <div className="text-xs font-extrabold text-amber-900">
                Paid — Not Yet Cleared (Escrow Locked)
              </div>
              <div className="text-xl font-extrabold text-amber-950">
                {formatKES(lockedBalance)}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs font-extrabold text-emerald-900">
                Cleared &amp; Ready for Withdrawal
              </div>
              <div className="text-xl font-extrabold text-emerald-950">
                {formatKES(clearedBalance)}
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border p-5 space-y-3 h-fit">
            <h4 className="text-sm font-extrabold">Withdraw Cleared Funds</h4>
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
                onWithdrawCleared(Number(wdAmt), wdPin);
                setWdAmt('');
                setWdPin('');
              }}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
            >
              Authorize Withdrawal
            </button>
          </div>
        </div>
      )}
    </main>
  );
}