import React, { useState, useRef } from 'react';
import { MoreVertical, Camera, Image as ImageIcon, FileCheck2, ShieldAlert } from 'lucide-react';
import { formatKES } from '../lib/formatters.js';

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function SellerWorkspace({
  shop,
  sellerAccount,
  onSaveShop,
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
  sellerLoginPin,
  walletPin,
  onWithdrawCleared
}) {
  const [tab, setTab] = useState('studio');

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
  const [closedNote, setClosedNote] = useState(
    shop?.closedNote || 'Closed now until 4:00 PM'
  );
  const [bearer, setBearer] = useState(shop?.deliveryCostBearer || 'buyer');
  const [fee, setFee] = useState(shop?.deliveryFeeKes ?? 150);

  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('20');
  const [prodImage, setProdImage] = useState('');
  const [stockDeltas, setStockDeltas] = useState({});

  const shopLogoCamRef = useRef(null);
  const shopLogoGalRef = useRef(null);
  const prodCamRef = useRef(null);
  const prodGalRef = useRef(null);

  const [replyText, setReplyText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedProdIds, setSelectedProdIds] = useState([]);
  const [agreedTotalInput, setAgreedTotalInput] = useState('');
  const [reqPinInput, setReqPinInput] = useState('');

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

  const getStockLabel = (qty) => {
    const n = Number(qty || 0);
    if (n <= 0) return { label: 'Out of Stock', cls: 'text-rose-600 font-extrabold' };
    if (n >= 20) return { label: 'Large Stock Available', cls: 'text-emerald-700 font-extrabold' };
    return { label: 'Medium Stock Available', cls: 'text-amber-700 font-extrabold' };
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

      {tab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-5">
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
                  closedNote,
                  isOpen: scheduleMode !== 'closed_temp',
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

              <div className="p-3.5 rounded-xl bg-slate-50 border space-y-2.5">
                <label className="block text-xs font-extrabold text-slate-900">
                  Shop Open / Closed Schedule
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setScheduleMode('open_forever')}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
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
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                      scheduleMode === 'scheduled_hours'
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-white text-slate-700'
                    }`}
                  >
                    Set Days &amp; Times
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleMode('closed_temp')}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                      scheduleMode === 'closed_temp'
                        ? 'bg-rose-700 text-white border-rose-700'
                        : 'bg-white text-slate-700'
                    }`}
                  >
                    Closed Now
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

                {scheduleMode === 'closed_temp' && (
                  <div className="space-y-1.5 pt-1">
                    <label className="block text-[10px] font-bold text-rose-900">
                      Closure Notice Shown to Customers:
                    </label>
                    <input
                      value={closedNote}
                      onChange={(e) => setClosedNote(e.target.value)}
                      placeholder="e.g. Closed now until 4:00 PM or Closed until further notice"
                      className="w-full px-2.5 py-1.5 text-xs border border-rose-300 rounded-lg bg-white font-semibold"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setClosedNote('Closed now until 4:00 PM')}
                        className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 text-[10px] font-bold cursor-pointer"
                      >
                        Closed now until 4:00 PM
                      </button>
                      <button
                        type="button"
                        onClick={() => setClosedNote('Closed until further notice')}
                        className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 text-[10px] font-bold cursor-pointer"
                      >
                        Closed until further notice
                      </button>
                    </div>
                  </div>
                )}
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

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!prodName.trim() || Number(prodPrice) <= 0) return;
                onAddProduct({
                  name: prodName.trim(),
                  price: Number(prodPrice),
                  stock: Math.max(0, Number(prodStock || 0)),
                  image: prodImage
                });
                setProdName('');
                setProdPrice('');
                setProdStock('20');
                setProdImage('');
              }}
              className="bg-white rounded-2xl border p-5 space-y-3"
            >
              <h3 className="text-sm font-extrabold">2. Add Your Real Product</h3>
              <input
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Product Name & Size *"
                className="w-full px-3 py-2 text-xs border rounded-xl"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  placeholder="Price (KES) *"
                  className="px-3 py-2 text-xs border rounded-xl font-bold"
                />
                <input
                  type="number"
                  required
                  value={prodStock}
                  onChange={(e) => setProdStock(e.target.value)}
                  placeholder="Stock Qty *"
                  className="px-3 py-2 text-xs border rounded-xl font-bold"
                />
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
                + Publish Real Product
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border p-5 space-y-4">
            <h3 className="text-sm font-extrabold">
              Your Real Products &amp; Stock Tiers ({shop?.products?.length || 0})
            </h3>
            {!shop || shop.products.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 border border-dashed rounded-xl">
                No products added yet. Add your first real product on the left!
              </div>
            ) : (
              shop.products.map((p) => {
                const delta = Number(stockDeltas[p.id] || 1);
                const st = getStockLabel(p.stock);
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
                          <div className="text-[11px] text-slate-600">
                            {formatKES(p.price)} •{' '}
                            <span className={st.cls}>
                              {p.stock} units ({st.label})
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSetExactStock(p.id, 30)}
                          className="px-2 py-1 rounded text-[10px] font-extrabold border border-emerald-300 bg-emerald-50 text-emerald-900 cursor-pointer"
                        >
                          Large Stock
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetExactStock(p.id, 10)}
                          className="px-2 py-1 rounded text-[10px] font-extrabold border border-amber-300 bg-amber-50 text-amber-900 cursor-pointer"
                        >
                          Medium Stock
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetExactStock(p.id, 0)}
                          className="px-2 py-1 rounded text-[10px] font-extrabold border border-rose-300 bg-rose-50 text-rose-900 cursor-pointer"
                        >
                          Out of Stock
                        </button>
                      </div>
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