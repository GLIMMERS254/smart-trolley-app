import React, { useState, useRef } from 'react';
import { MoreVertical, Camera, Image as ImageIcon, FileCheck2, ShieldAlert, Trash2 } from 'lucide-react';
import { formatKES } from '../lib/formatters.js';

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function SellerWorkspace({
  shop,
  sellerAccount,
  onSaveShop,
  onAddProduct,
  onDeleteProduct,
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
  sellerLoginPin,
  walletPin,
  onWithdrawCleared,
  onTriggerSuccessRedirect
}) {
  const [tab, setTab] = useState('studio');

  // Shop Profile, Photo, Description & Flexible Operating Schedule State
  const [name, setName] = useState(shop?.name || sellerAccount?.displayName || '');
  const [area, setArea] = useState(shop?.area || sellerAccount?.location || '');
  const [address, setAddress] = useState(shop?.pinnedAddress || sellerAccount?.location || '');
  const [description, setDescription] = useState(
    shop?.description || sellerAccount?.description || ''
  );
  const [avatar, setAvatar] = useState(shop?.avatar || sellerAccount?.avatar || '');
  const [scheduleMode, setScheduleMode] = useState(shop?.scheduleMode || 'open_forever');
  const [openDays, setOpenDays] = useState(shop?.openDays || ALL_DAYS);
  const [opensAt, setOpensAt] = useState(shop?.opensAt || '08:00 AM');
  const [closesAt, setClosesAt] = useState(shop?.closesAt || '08:00 PM');
  const [tempClosedActive, setTempClosedActive] = useState(!!shop?.tempClosedActive);
  const [closedNote, setClosedNote] = useState(
    shop?.closedNote || 'Closed now until 4:00 PM'
  );
  const [bearer, setBearer] = useState(shop?.deliveryCostBearer || 'buyer');
  const [fee, setFee] = useState(shop?.deliveryFeeKes ?? 150);

  // Single Free-Text Product Description State (e.g. "rice 1kg@400,20kg @2000 ,70bag 300000")
  const [prodRawDescription, setProdRawDescription] = useState('');
  const [prodDeliveryText, setProdDeliveryText] = useState(
    'Free delivery within town, Buyer caters outside'
  );
  const [prodStockTier, setProdStockTier] = useState('large');
  const [prodStock, setProdStock] = useState('40');
  const [prodImage, setProdImage] = useState('');
  const [stockDeltas, setStockDeltas] = useState({});

  const shopLogoCamRef = useRef(null);
  const shopLogoGalRef = useRef(null);
  const prodCamRef = useRef(null);
  const prodGalRef = useRef(null);

  // Chat & 3-Dot Menu Payment Link Modal State
  const [replyText, setReplyText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedProdIds, setSelectedProdIds] = useState([]);
  const [agreedTotalInput, setAgreedTotalInput] = useState('');
  const [reqPinInput, setReqPinInput] = useState('');

  // Wallet Withdrawal State
  const [wdAmt, setWdAmt] = useState('');
  const [wdPin, setWdPin] = useState('');

  const handleFileToDataUrl = (file, setter) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setter(reader.result);
    reader.readAsDataURL(file);
  };

  const toggleDay = (day) => {
    setOpenDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const shopMessages = chats[shop?.id] || [];

  // Orderly Analyzer: Turns "rice 1kg@400,20kg @2000 ,70bag 300000" into Title + Sorted Size/Price List
  const analyzeSingleDescription = (rawStr, deliveryStr) => {
    const cleanInput = String(rawStr || '').trim();
    const tiers = [];

    // Matches patterns like: 1kg@400 | 20kg @2000 | 70bag 300000 | 50kg sack @ 6500 | 500ml = 70
    const pairRegex =
      /(\d+(?:\.\d+)?\s*(?:kg|kgs|g|gm|grams|l|ltr|litres|ml|pcs|pieces|crate|box|pack|bale|tray|dozen|bag|sack)s?|\b(?:small|medium|large|single|whole|half|quarter)\b)\s*(?:@|at|for|=|-|:|is|\s)\s*(?:kes|ksh)?\s*(\d[\d,]*)/gi;

    let firstMatchIndex = cleanInput.length;
    let match;
    while ((match = pairRegex.exec(cleanInput)) !== null) {
      if (match.index < firstMatchIndex) firstMatchIndex = match.index;
      const rawSize = match[1].replace(/\s+/g, '').trim();
      const numericPrice = Number(match[2].replace(/,/g, ''));
      const weightNumMatch = rawSize.match(/^(\d+(?:\.\d+)?)/);
      const sortWeight = weightNumMatch ? Number(weightNumMatch[1]) : numericPrice;
      const isBagOrSack = /bag|sack|bale|crate/i.test(rawSize);
      const normalizedSortKey = isBagOrSack ? sortWeight * 100 : sortWeight;

      if (
        numericPrice > 0 &&
        !tiers.some((t) => t.size.toLowerCase() === rawSize.toLowerCase())
      ) {
        tiers.push({
          size: rawSize,
          price: numericPrice,
          sortKey: normalizedSortKey
        });
      }
    }

    // Sort tiers in ascending order (e.g. 1kg -> 20kg -> 70bag)
    tiers.sort((a, b) => a.sortKey - b.sortKey);

    // Extract clean Product Title from the leading words before the first size/price pair
    let extractedTitle = cleanInput.slice(0, firstMatchIndex).replace(/[,:\-@]+$/, '').trim();
    if (!extractedTitle) {
      extractedTitle = cleanInput.split(/[,@\d]/)[0].trim() || 'Product Item';
    }
    extractedTitle = extractedTitle.charAt(0).toUpperCase() + extractedTitle.slice(1);

    if (tiers.length === 0) {
      const fallbackNum = cleanInput.match(/(?:@|kes|ksh|price|\s)\s*(\d[\d,]{1,7})/i);
      const basePrice = fallbackNum ? Number(fallbackNum[1].replace(/,/g, '')) : 0;
      if (basePrice > 0) {
        tiers.push({ size: 'Standard', price: basePrice, sortKey: 1 });
      }
    }

    const delLower = String(deliveryStr || '').toLowerCase();
    const isFree = delLower.includes('free') && !delLower.includes('not free');
    const feeMatch = delLower.match(/(?:kes|ksh)?\s*(\d[\d,]*)/i);
    const parsedFee = feeMatch ? Number(feeMatch[1].replace(/,/g, '')) : 0;

    return {
      productTitle: extractedTitle,
      basePrice: tiers[0]?.price || 0,
      sizeTiers: tiers,
      sizeSummary: tiers.map((t) => `${t.size} @ ${formatKES(t.price)}`).join('  |  '),
      deliverySummary:
        String(deliveryStr || '').trim() || (isFree ? 'Free Delivery' : 'Buyer Caters Delivery'),
      deliveryFee: parsedFee
    };
  };

  const liveAnalysis = analyzeSingleDescription(prodRawDescription, prodDeliveryText);

  const getStockLabel = (product) => {
    const tier = product.stockTier;
    const n = Number(product.stock ?? 0);
    if (tier === 'out' || n <= 0) {
      return { tier: 'out', label: 'Out of Stock', cls: 'text-rose-600 font-extrabold' };
    }
    if (tier === 'low' || (n > 0 && n <= 5)) {
      return { tier: 'low', label: 'Low Stock', cls: 'text-orange-700 font-extrabold' };
    }
    if (tier === 'medium' || (n > 5 && n < 25)) {
      return { tier: 'medium', label: 'Medium Stock', cls: 'text-amber-700 font-extrabold' };
    }
    return { tier: 'large', label: 'Large Stock', cls: 'text-emerald-700 font-extrabold' };
  };

  const handleSetTier = (prodId, tier) => {
    const defaultUnits = tier === 'large' ? 40 : tier === 'medium' ? 15 : tier === 'low' ? 4 : 0;
    onSetExactStock(prodId, defaultUnits, tier);
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['studio', 'Shop Studio & Schedule'],
            ['inbox', 'Customer Chat'],
            ['orders', `Paid Orders (${orders.length})`],
            ['audit', 'Sales & Stock Audit'],
            ['wallet', `Seller Wallet (${formatKES(clearedBalance)})`]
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

      {/* TAB 1: SHOP STUDIO, PROFILE PHOTO/DESCRIPTION, FLEXIBLE SCHEDULE & REAL PRODUCTS */}
      {tab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-5">
            {/* 1. Shop Profile, Photo, Description, KYC Status & Operating Schedule */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveShop({
                  name,
                  area,
                  pinnedAddress: address,
                  description,
                  avatar,
                  scheduleMode,
                  openDays,
                  opensAt,
                  closesAt,
                  tempClosedActive,
                  closedNote,
                  isOpen: !tempClosedActive,
                  deliveryCostBearer: bearer,
                  deliveryFeeKes: Number(fee)
                });
              }}
              className="bg-white rounded-2xl border p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold">1. Business Profile, Photo &amp; Hours</h3>
                {sellerAccount?.kycVerified ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    <FileCheck2 className="w-3 h-3" /> Docs Verified Real
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                    <ShieldAlert className="w-3 h-3" /> KYC Pending
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border">
                {avatar ? (
                  <img
                    src={avatar}
                    alt="Shop Logo"
                    className="w-14 h-14 rounded-xl object-cover border shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-500 text-center px-1 shrink-0">
                    Shop Logo
                  </div>
                )}
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold">Business Profile Photo / Logo</div>
                  <div className="flex flex-wrap gap-1.5">
                    <input
                      ref={shopLogoCamRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleFileToDataUrl(e.target.files?.[0], setAvatar)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => shopLogoCamRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3 h-3" /> Camera
                    </button>
                    <input
                      ref={shopLogoGalRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileToDataUrl(e.target.files?.[0], setAvatar)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => shopLogoGalRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg border bg-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <ImageIcon className="w-3 h-3" /> Media
                    </button>
                  </div>
                </div>
              </div>

              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Business / Shop Name *"
                className="w-full px-3 py-2 text-xs border rounded-xl font-bold"
              />
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Shop Description (What you sell, wholesale discounts, delivery areas...)"
                className="w-full px-3 py-2 text-xs border rounded-xl"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Area / Town *"
                  className="px-3 py-2 text-xs border rounded-xl"
                />
                <input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street / Landmark *"
                  className="px-3 py-2 text-xs border rounded-xl"
                />
              </div>

              {/* Flexible Shop Schedule */}
              <div className="p-3.5 rounded-xl bg-slate-50 border space-y-3">
                <label className="block text-xs font-extrabold text-slate-900">
                  1. Regular Operating Hours
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setScheduleMode('open_forever')}
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                      scheduleMode === 'open_forever'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700'
                    }`}
                  >
                    Open Forever (24/7)
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleMode('scheduled_hours')}
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                      scheduleMode === 'scheduled_hours'
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-white text-slate-700'
                    }`}
                  >
                    Set Specific Days &amp; Times
                  </button>
                </div>

                {scheduleMode === 'scheduled_hours' && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap gap-1">
                      {ALL_DAYS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDay(d)}
                          className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer ${
                            openDays.includes(d)
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="block text-[10px] font-bold text-slate-600">Opens At</span>
                        <input
                          value={opensAt}
                          onChange={(e) => setOpensAt(e.target.value)}
                          placeholder="08:00 AM"
                          className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold text-slate-600">Closes At</span>
                        <input
                          value={closesAt}
                          onChange={(e) => setClosesAt(e.target.value)}
                          placeholder="08:00 PM"
                          className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-2.5 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-slate-900">
                      2. Temporary Closure / Commitment Override
                    </span>
                    <button
                      type="button"
                      onClick={() => setTempClosedActive((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                        tempClosedActive
                          ? 'bg-rose-700 text-white'
                          : 'bg-slate-200 text-slate-800 hover:bg-rose-100'
                      }`}
                    >
                      {tempClosedActive ? 'CLOSED OVERRIDE ON' : 'Shop Open (Click to Close)'}
                    </button>
                  </div>

                  {tempClosedActive && (
                    <div className="space-y-1.5">
                      <input
                        value={closedNote}
                        onChange={(e) => setClosedNote(e.target.value)}
                        placeholder="Type closure time e.g. Closed tomorrow from 9:00 AM to 2:00 PM..."
                        className="w-full px-2.5 py-1.5 text-xs border border-rose-300 rounded-lg bg-white font-semibold"
                      />
                      <div className="flex flex-wrap gap-1">
                        {[
                          'Closed now until 4:00 PM',
                          'Closed tomorrow from 9:00 AM to 2:00 PM',
                          'Closed the whole day tomorrow',
                          'Closed until further notice'
                        ].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setClosedNote(preset)}
                            className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 text-[10px] font-bold cursor-pointer"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={bearer}
                  onChange={(e) => setBearer(e.target.value)}
                  className="px-3 py-2 text-xs border rounded-xl bg-white font-bold"
                >
                  <option value="buyer">Buyer Pays Delivery</option>
                  <option value="seller">Free Delivery (Seller)</option>
                </select>
                <input
                  type="number"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  placeholder="Delivery Fee"
                  className="px-3 py-2 text-xs border rounded-xl font-bold"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
              >
                Save Shop Profile &amp; Schedule
              </button>
            </form>

            {/* 2. Single-Box Natural Product Description (e.g. "rice 1kg@400,20kg @2000 ,70bag 300000") */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!prodRawDescription.trim() || liveAnalysis.basePrice <= 0) return;
                const units =
                  prodStockTier === 'out'
                    ? 0
                    : Math.max(
                        1,
                        Number(
                          prodStock ||
                            (prodStockTier === 'large'
                              ? 40
                              : prodStockTier === 'medium'
                              ? 15
                              : 4)
                        )
                      );
                onAddProduct({
                  name: liveAnalysis.productTitle,
                  price: liveAnalysis.basePrice,
                  sizeTiers: liveAnalysis.sizeTiers,
                  conversionNote: liveAnalysis.sizeSummary,
                  deliveryPolicyText: liveAnalysis.deliverySummary,
                  stockTier: prodStockTier,
                  stock: units,
                  image: prodImage
                });
                setProdRawDescription('');
                setProdDeliveryText('Free delivery within town, Buyer caters outside');
                setProdStockTier('large');
                setProdStock('40');
                setProdImage('');
                if (onTriggerSuccessRedirect) {
                  onTriggerSuccessRedirect('Product Analyzed & Published Successfully!', () =>
                    setTab('studio')
                  );
                }
              }}
              className="bg-white rounded-2xl border p-5 space-y-3"
            >
              <h3 className="text-sm font-extrabold">
                2. Describe Your Product, Sizes &amp; Prices
              </h3>
              <textarea
                rows={3}
                required
                value={prodRawDescription}
                onChange={(e) => setProdRawDescription(e.target.value)}
                placeholder="Type naturally e.g. rice 1kg@400, 20kg @2000, 70bag 300000 *"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold"
              />
              <input
                required
                value={prodDeliveryText}
                onChange={(e) => setProdDeliveryText(e.target.value)}
                placeholder="Delivery rule e.g. Free within Kisumu CBD, Buyer pays KES 150 outside *"
                className="w-full px-3 py-2 text-xs border rounded-xl"
              />

              {/* Live Orderly Breakdown Preview */}
              {liveAnalysis.basePrice > 0 && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1.5 text-emerald-950">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                    Orderly Buyer View Preview:
                  </div>
                  <div className="font-extrabold text-sm text-slate-950">
                    {liveAnalysis.productTitle}
                  </div>
                  <div className="divide-y divide-emerald-200/70 bg-white rounded-lg border border-emerald-200 px-2.5 py-1">
                    {liveAnalysis.sizeTiers.map((t, idx) => (
                      <div key={idx} className="py-1 flex justify-between text-[11px] font-bold">
                        <span>{t.size}</span>
                        <span className="text-emerald-800">@ {formatKES(t.price)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="text-[10px] text-slate-700">
                    🚚 Delivery: <strong>{liveAnalysis.deliverySummary}</strong>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-600">
                  Initial Stock Availability Level:
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {[
                    ['large', 'Large Stock'],
                    ['medium', 'Medium Stock'],
                    ['low', 'Low Stock'],
                    ['out', 'Out of Stock']
                  ].map(([tId, tLabel]) => (
                    <button
                      key={tId}
                      type="button"
                      onClick={() => {
                        setProdStockTier(tId);
                        setProdStock(
                          tId === 'large'
                            ? '40'
                            : tId === 'medium'
                            ? '15'
                            : tId === 'low'
                            ? '4'
                            : '0'
                        );
                      }}
                      className={`py-1.5 px-1 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                        prodStockTier === tId
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700'
                      }`}
                    >
                      {tLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={prodCamRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => handleFileToDataUrl(e.target.files?.[0], setProdImage)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => prodCamRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> Take Product Photo
                </button>
                <input
                  ref={prodGalRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileToDataUrl(e.target.files?.[0], setProdImage)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => prodGalRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" /> Choose Media
                </button>
                {prodImage && (
                  <img
                    src={prodImage}
                    alt="Preview"
                    className="w-10 h-10 rounded-lg object-cover border"
                  />
                )}
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
              >
                + Organize &amp; Publish Product
              </button>
            </form>
          </div>

          {/* Right Column: Live Inventory, Orderly Size/Price Rows, 4 Stock Levels & Remove Product */}
          <div className="lg:col-span-7 bg-white rounded-2xl border p-5 space-y-4">
            <h3 className="text-sm font-extrabold">
              Your Real Products &amp; Stock Levels ({shop?.products?.length || 0})
            </h3>
            {!shop || shop.products.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 border border-dashed rounded-xl">
                No products added yet. Type your product description (e.g.{' '}
                <em>rice 1kg@400, 20kg @2000, 70bag 300000</em>) on the left!
              </div>
            ) : (
              shop.products.map((p) => {
                const delta = Number(stockDeltas[p.id] || 1);
                const st = getStockLabel(p);
                return (
                  <div key={p.id} className="p-3.5 rounded-xl border space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {p.image && (
                          <img
                            src={p.image}
                            alt={p.name}
                            className="w-12 h-12 rounded-lg object-cover border shrink-0"
                          />
                        )}
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold">{p.name}</span>
                            <span className={`text-[10px] ${st.cls}`}>({st.label})</span>
                          </div>
                          {Array.isArray(p.sizeTiers) && p.sizeTiers.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {p.sizeTiers.map((t, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-800"
                                >
                                  {t.size} @ {formatKES(t.price)}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <div className="text-[11px] text-emerald-800 font-bold">
                              {p.conversionNote || formatKES(p.price)}
                            </div>
                          )}
                          {p.deliveryPolicyText && (
                            <div className="text-[10px] text-slate-600 font-semibold">
                              🚚 Delivery: {p.deliveryPolicyText}
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteProduct && onDeleteProduct(p.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-[10px] font-extrabold flex items-center gap-1 cursor-pointer transition"
                        title="Remove Product Completely"
                      >
                        <Trash2 className="w-3 h-3" /> Remove
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => handleSetTier(p.id, 'large')}
                        className={`px-2 py-1 rounded text-[10px] font-extrabold border cursor-pointer ${
                          st.tier === 'large'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        }`}
                      >
                        Large Stock
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetTier(p.id, 'medium')}
                        className={`px-2 py-1 rounded text-[10px] font-extrabold border cursor-pointer ${
                          st.tier === 'medium'
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'border-amber-300 bg-amber-50 text-amber-900'
                        }`}
                      >
                        Medium Stock
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetTier(p.id, 'low')}
                        className={`px-2 py-1 rounded text-[10px] font-extrabold border cursor-pointer ${
                          st.tier === 'low'
                            ? 'bg-orange-600 text-white border-orange-600'
                            : 'border-orange-300 bg-orange-50 text-orange-900'
                        }`}
                      >
                        Low Stock
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetTier(p.id, 'out')}
                        className={`px-2 py-1 rounded text-[10px] font-extrabold border cursor-pointer ${
                          st.tier === 'out'
                            ? 'bg-rose-700 text-white border-rose-700'
                            : 'border-rose-300 bg-rose-50 text-rose-900'
                        }`}
                      >
                        Out of Stock
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs">
                      <div className="flex items-center gap-1.5">
                        <span>Qty:</span>
                        <input
                          type="number"
                          min={1}
                          value={delta}
                          onChange={(e) =>
                            setStockDeltas({ ...stockDeltas, [p.id]: Number(e.target.value) })
                          }
                          className="w-16 px-2 py-1 text-xs border rounded-lg text-center font-bold"
                        />
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onAdjustStock(p.id, -delta)}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-950 text-[11px] font-extrabold cursor-pointer"
                        >
                          - Physical Sale
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(p.id, delta)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          + Restock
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

      {/* TAB 2: CUSTOMER CHAT WITH TOP-RIGHT 3-DOT MENU TO PROCESS PAYMENT LINK */}
      {tab === 'inbox' && (
        <div className="bg-white rounded-2xl border flex flex-col h-[540px] relative">
          <div className="p-3.5 bg-sky-950 text-white flex items-center justify-between">
            <div>
              <div className="text-xs font-extrabold">
                Customer Negotiation Chat — {shop?.name || 'Your Shop'}
              </div>
              <div className="text-[10px] text-sky-300">
                Discuss prices in messages, then click the 3 dots (⋮) at top-right to send a
                payment link.
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="p-2 rounded-xl bg-sky-900 hover:bg-sky-800 text-white cursor-pointer"
                title="Process Payment of Product or Cart Catalogue"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white text-slate-900 shadow-xl border py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      if (selectedProdIds.length === 0 && shop?.products?.length > 0) {
                        setSelectedProdIds([shop.products[0].id]);
                        setAgreedTotalInput(String(shop.products[0].price));
                      }
                      setPaymentModalOpen(true);
                    }}
                    className="w-full px-4 py-2.5 text-left text-xs font-extrabold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                  >
                    Process Payment of Product / Cart Catalogue →
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50">
            {shopMessages.length === 0 ? (
              <div className="text-center text-xs text-slate-500 py-12">
                No messages yet. When a buyer sends their Cart Catalogue or texts you, it appears
                here.
              </div>
            ) : (
              shopMessages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[82%] p-3 rounded-2xl text-xs ${
                    m.sender === 'seller'
                      ? 'ml-auto bg-sky-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="text-[10px] font-extrabold opacity-80 mb-0.5">
                    {m.senderName || (m.sender === 'seller' ? shop?.name : 'Buyer')}
                  </div>

                  {m.type === 'cart_catalogue' ? (
                    <div className="space-y-1.5 min-w-[230px]">
                      <div className="flex items-center justify-between border-b pb-1">
                        <span className="font-extrabold text-emerald-800">
                          🛒 {m.buyerName}&apos;s Cart Catalogue
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProdIds((m.items || []).map((i) => i.id));
                            setAgreedTotalInput(String(m.subtotal || ''));
                            setPaymentModalOpen(true);
                          }}
                          className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer"
                        >
                          Process Payment
                        </button>
                      </div>
                      {(m.items || []).map((it) => (
                        <div key={it.id} className="flex justify-between gap-3 text-[11px]">
                          <span>
                            {it.qty}x {it.name}
                          </span>
                          <span className="font-bold">{formatKES(it.lineTotal)}</span>
                        </div>
                      ))}
                      <div className="pt-1 border-t flex justify-between font-extrabold">
                        <span>Catalogue Subtotal:</span>
                        <span>{formatKES(m.subtotal)}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                  )}

                  <div className="text-[9px] opacity-75 mt-1">{m.time}</div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!replyText.trim() || !shop) return;
              onSendChat(shop.id, replyText.trim());
              setReplyText('');
            }}
            className="p-3 border-t flex gap-2 bg-white"
          >
            <input
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write your reply & discuss prices with the buyer..."
              className="flex-1 px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
            >
              Send
            </button>
          </form>

          {paymentModalOpen && (
            <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
                <div className="flex justify-between items-center">
                  <h3 className="text-base font-extrabold">
                    Process Payment of Product / Cart Catalogue
                  </h3>
                  <button
                    type="button"
                    onClick={() => setPaymentModalOpen(false)}
                    className="text-xs font-bold text-slate-500 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Select the products from the buyer&apos;s cart/catalogue, enter the agreed
                  price, and send the payment link so the buyer can pay via M-Pesa or Wallet.
                </p>

                <div className="max-h-36 overflow-y-auto border rounded-xl divide-y">
                  {(shop?.products || []).map((p) => {
                    const checked = selectedProdIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="p-2.5 flex items-center justify-between text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2 font-bold">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedProdIds((prev) =>
                                e.target.checked
                                  ? [...prev, p.id]
                                  : prev.filter((id) => id !== p.id)
                              )
                            }
                          />
                          <span>{p.name}</span>
                        </span>
                        <span className="font-extrabold">{formatKES(p.price)}</span>
                      </label>
                    );
                  })}
                </div>

                <input
                  type="number"
                  value={agreedTotalInput}
                  onChange={(e) => setAgreedTotalInput(e.target.value)}
                  placeholder="Agreed Total Price (KES) *"
                  className="w-full px-3 py-2 text-xs border rounded-lg font-extrabold"
                />
                <input
                  type="password"
                  maxLength={4}
                  value={reqPinInput}
                  onChange={(e) => setReqPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={`Seller 4-Digit Login PIN (${sellerLoginPin})`}
                  className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    const picked = (shop?.products || [])
                      .filter((p) => selectedProdIds.includes(p.id))
                      .map((p) => ({
                        id: p.id,
                        name: p.name,
                        qty: 1,
                        lineTotal: p.price
                      }));
                    onPushPaymentRequest(
                      shop?.id,
                      picked,
                      Number(agreedTotalInput),
                      reqPinInput
                    );
                    setReqPinInput('');
                    setPaymentModalOpen(false);
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  Send Payment Link to Buyer
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PAID ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              No paid escrow orders yet.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs">
                  <div className="font-extrabold">
                    {ord.id} • Seller Net: {formatKES(ord.sellerNetPayout)} ({ord.buyerName})
                  </div>
                  <div className="text-slate-600">{ord.paymentMethod}</div>
                  <div>
                    <strong>Location:</strong> {ord.deliveryLocation} • <strong>Phone:</strong>{' '}
                    {ord.arrivalPhone}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(ord.status === 'NEW_PAID_ORDER' ||
                    ord.status === 'SCHEDULED_FOR_OPENING') && (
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
                      Arrived — Notify Buyer ({ord.arrivalPhone})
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

      {/* TAB 4: AUDIT */}
      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border p-5 space-y-2 text-xs">
          <h4 className="font-extrabold">Unified Online &amp; Physical Stock Audit Ledger</h4>
          {auditLogs.length === 0 ? (
            <p className="text-slate-500">No sales or stock changes yet.</p>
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

      {/* TAB 5: SELLER WALLET */}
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
            <h4 className="text-sm font-extrabold">
              Withdraw Cleared Funds (4-Digit Wallet PIN Required)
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