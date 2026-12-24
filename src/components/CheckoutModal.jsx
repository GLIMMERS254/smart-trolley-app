import React, { useEffect, useState } from 'react';
import {
  X,
  ShieldCheck,
  Gift,
  Globe2,
  MapPin,
  PhoneCall,
  CreditCard,
  Smartphone,
  Wallet,
  Truck,
  Store,
  AlertTriangle
} from 'lucide-react';
import { formatKES, calculatePaymentBreakdown } from '../lib/formatters.js';
import { generateTransactionCode } from '../lib/securityStorage.js';

export default function CheckoutModal({
  open = false,
  shop = null,
  itemsSubtotal = 0,
  buyerName = '',
  buyerPhone = '',
  buyerEmail = '',
  defaultDeliveryLocation = null,
  onSaveDefaultDeliveryLocation,
  walletBalance = 0,
  platformFeePercent = 2,
  onClose,
  onConfirmOrder
}) {
  const [isGiftFromAbroad, setIsGiftFromAbroad] = useState(false);
  const [senderContact, setSenderContact] = useState(buyerEmail || buyerPhone || '');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [hidePriceOnReceipt, setHidePriceOnReceipt] = useState(true);
  const [giftMessage, setGiftMessage] = useState('');

  const [location, setLocation] = useState(
    defaultDeliveryLocation?.address || defaultDeliveryLocation || shop?.area || ''
  );
  const [deliveryCoordinates, setDeliveryCoordinates] = useState(
    defaultDeliveryLocation?.latitude && defaultDeliveryLocation?.longitude
      ? {
          latitude: Number(defaultDeliveryLocation.latitude),
          longitude: Number(defaultDeliveryLocation.longitude)
        }
      : null
  );
  const [saveAsDefaultLocation, setSaveAsDefaultLocation] = useState(false);
  const [phone, setPhone] = useState(buyerPhone || '');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [deliveryMode, setDeliveryMode] = useState('SELLER_DISPATCH');
  const [paymentMethod, setPaymentMethod] = useState('mpesa_escrow');
  const [mpesaNumber, setMpesaNumber] = useState(buyerPhone || '');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setLocation(defaultDeliveryLocation?.address || defaultDeliveryLocation || shop?.area || '');
    setDeliveryCoordinates(
      defaultDeliveryLocation?.latitude && defaultDeliveryLocation?.longitude
        ? {
            latitude: Number(defaultDeliveryLocation.latitude),
            longitude: Number(defaultDeliveryLocation.longitude)
          }
        : null
    );
    setSaveAsDefaultLocation(false);
  }, [open, defaultDeliveryLocation, shop?.id, shop?.area]);

  if (!open || !shop) return null;

  const baseBreakdown = calculatePaymentBreakdown(itemsSubtotal, shop, platformFeePercent);
  const giftServiceFee = isGiftFromAbroad ? 300 : 0;
  const breakdown = {
    ...baseBreakdown,
    giftServiceFee,
    buyerGrossTotal: baseBreakdown.buyerGrossTotal + giftServiceFee
  };

  const deliveryModes = [
    {
      id: 'SELLER_DISPATCH',
      label: 'Seller-Chosen Rider',
      sub: 'Seller arranges boda/courier & carries transit risk.',
      icon: Truck
    },
    {
      id: 'BUYER_DISPATCH',
      label: 'My Own Rider / App Courier',
      sub: 'You send Bolt/Uber/friend to pick up from shop.',
      icon: MapPin
    },
    {
      id: 'STORE_PICKUP',
      label: 'In-Store Pickup',
      sub: 'Collect in person & release escrow on the spot.',
      icon: Store
    }
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    const finalPhone = isGiftFromAbroad ? recipientPhone.trim() : phone.trim();
    if (!location.trim()) {
      setErrorMsg('Please enter the delivery location in Kenya.');
      return;
    }
    if (!finalPhone) {
      setErrorMsg(
        isGiftFromAbroad
          ? 'Please enter the Recipient phone number in Kenya (+254...).'
          : 'Please enter the phone number to call on arrival.'
      );
      return;
    }
    if (isGiftFromAbroad && !recipientName.trim()) {
      setErrorMsg('Please enter the name of the person receiving the surprise gift.');
      return;
    }
    if (paymentMethod === 'wallet' && walletBalance < breakdown.buyerGrossTotal) {
      setErrorMsg(
        `Insufficient wallet balance (${formatKES(walletBalance)}). Pick M-Pesa or Card.`
      );
      return;
    }

    const chosenMode = deliveryModes.find((m) => m.id === deliveryMode) || deliveryModes[0];
    const orderCode = generateTransactionCode('ORD');
    const isDirectOffEscrow = paymentMethod === 'direct_seller';

    const paymentLabelMap = {
      mpesa_escrow: `M-Pesa Escrow (${mpesaNumber || buyerPhone || 'STK Push'})`,
      card_diaspora: 'Visa / Mastercard / Apple Pay (6h Escrow)',
      wallet: 'Smart Trolley Wallet Balance (6h Escrow)',
      direct_seller: `Direct to Seller Till/Paybill (${shop.directPaybillInfo || 'No Escrow'})`
    };

    const giftNoteSummary = isGiftFromAbroad
      ? `🎁 SURPRISE GIFT FOR ${recipientName.trim().toUpperCase()} (${recipientPhone.trim()}) • Sender Abroad: ${
          senderContact || buyerName
        }${hidePriceOnReceipt ? ' • HIDE PRICE ON RECEIPT' : ''}${
          giftMessage.trim() ? ` • Card Note: "${giftMessage.trim()}"` : ''
        }`
      : '';

    const combinedDeliveryNote = [giftNoteSummary, deliveryNote.trim()]
      .filter(Boolean)
      .join(' | ');

    if (saveAsDefaultLocation && location.trim()) {
      onSaveDefaultDeliveryLocation?.({
        address: location.trim(),
        ...(deliveryCoordinates || {})
      });
    }

    onConfirmOrder({
      orderCode,
      location: location.trim(),
      deliveryCoordinates,
      deliveryNote: combinedDeliveryNote,
      phone: finalPhone,
      deliveryMode,
      deliveryModeLabel: chosenMode.label,
      isDirectOffEscrow,
      isGiftFromAbroad,
      recipientName: isGiftFromAbroad ? recipientName.trim() : buyerName,
      recipientPhone: finalPhone,
      hidePriceOnReceipt: isGiftFromAbroad ? hidePriceOnReceipt : false,
      giftMessage: isGiftFromAbroad ? giftMessage.trim() : '',
      paymentLabel: paymentLabelMap[paymentMethod] || 'M-Pesa Escrow',
      usedWallet: paymentMethod === 'wallet',
      breakdown
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs overflow-y-auto flex items-center justify-center p-3 sm:p-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-slate-950 text-white flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h2 className="text-base font-extrabold">Secure Checkout • {shop.name}</h2>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              6-Hour Escrow holds your money safely until delivery is confirmed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
              {errorMsg}
            </div>
          )}

          {/* Diaspora / Surprise Gift Toggle */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-sky-50 border border-emerald-200 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                  <Gift className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-extrabold text-slate-950 flex items-center gap-1.5">
                    Send as a Surprise / Gift (From Abroad or Local)
                    <Globe2 className="w-3.5 h-3.5 text-sky-700" />
                  </div>
                  <div className="text-[10px] text-slate-600">
                    Buy for family/friends in Kenya — we hide the price &amp; attach your gift note.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isGiftFromAbroad}
                onChange={(e) => {
                  const next = e.target.checked;
                  setIsGiftFromAbroad(next);
                  if (next) setPaymentMethod('card_diaspora');
                }}
                className="w-5 h-5 accent-emerald-700 cursor-pointer shrink-0"
              />
            </div>

            {isGiftFromAbroad && (
              <div className="space-y-2.5 pt-2 border-t border-emerald-200/80">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">
                      Recipient Full Name (in Kenya) *
                    </label>
                    <input
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="e.g. Grace Mwangi"
                      className="w-full px-3 py-2 border border-emerald-300 rounded-xl bg-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">
                      Recipient Kenyan Phone (+254...) *
                    </label>
                    <input
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder="+2547..."
                      className="w-full px-3 py-2 border border-emerald-300 rounded-xl bg-white font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">
                    Your Email / WhatsApp (Sender Abroad — for Proof-of-Delivery Photo)
                  </label>
                  <input
                    value={senderContact}
                    onChange={(e) => setSenderContact(e.target.value)}
                    placeholder="you@gmail.com or +44 / +1..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">
                    Custom Gift Card Message (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={giftMessage}
                    onChange={(e) => setGiftMessage(e.target.value)}
                    placeholder='e.g. "Happy Birthday Mum! Enjoy this surprise from London ❤️"'
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
                  />
                </div>

                <label className="flex items-center gap-2 text-[11px] font-bold text-emerald-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hidePriceOnReceipt}
                    onChange={(e) => setHidePriceOnReceipt(e.target.checked)}
                    className="accent-emerald-700"
                  />
                  Hide price on delivery receipt &amp; include Gift Wrapping / Handling (+KES 300)
                </label>
              </div>
            )}
          </div>

          {/* Delivery Location & Phone */}
          <div className="space-y-2.5">
            <div className="font-extrabold text-slate-900">1. Delivery Details (Kenya)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Delivery Location / Estate / Town *
                </label>
                <input
                  required
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    setDeliveryCoordinates(null);
                  }}
                  placeholder="e.g. Kasarani Seasons, Nairobi"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!navigator.geolocation) {
                      setErrorMsg('Location pinning is not supported by this browser.');
                      return;
                    }
                    navigator.geolocation.getCurrentPosition(
                      ({ coords }) => {
                        const pinned = {
                          latitude: coords.latitude,
                          longitude: coords.longitude
                        };
                        setDeliveryCoordinates(pinned);
                        setLocation(
                          `Pinned location (${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)})`
                        );
                        setErrorMsg('');
                      },
                      (error) => {
                        setErrorMsg(
                          error.code === error.PERMISSION_DENIED
                            ? 'Allow location access in your browser to pin this delivery address.'
                            : 'Could not get your location. Enter the estate or town manually.'
                        );
                      },
                      { enableHighAccuracy: true, timeout: 10000 }
                    );
                  }}
                  className="mt-1 px-2.5 py-1.5 rounded-lg bg-[#edf5e6] text-[#254a1c] border border-[#4d8c32]/30 text-[10px] font-extrabold"
                >
                  <MapPin className="inline w-3 h-3 mr-1" />
                  Pin current location
                </button>
                {deliveryCoordinates && (
                  <a
                    href={`https://www.google.com/maps?q=${deliveryCoordinates.latitude},${deliveryCoordinates.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-2 text-[10px] font-bold text-[#4d8c32] underline"
                  >
                    View pinned map
                  </a>
                )}
              </div>
              {!isGiftFromAbroad && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                    <PhoneCall className="w-3 h-3 text-emerald-700" /> Phone to Call on Arrival *
                  </label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+2547..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
              )}
            </div>
            <input
              value={deliveryNote}
              onChange={(e) => setDeliveryNote(e.target.value)}
              placeholder="Delivery note (e.g. Gate B, call before entering)"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium"
            />
            <label className="flex items-center gap-2 text-[10px] font-bold text-slate-700">
              <input
                type="checkbox"
                checked={saveAsDefaultLocation}
                onChange={(event) => setSaveAsDefaultLocation(event.target.checked)}
                className="accent-emerald-700"
              />
              Save this address as my default delivery location
            </label>
          </div>

          {/* Delivery Mode Accountability */}
          <div className="space-y-2">
            <div className="font-extrabold text-slate-900">2. Who Chooses the Rider?</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {deliveryModes.map((m) => {
                const Icon = m.icon;
                const active = deliveryMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDeliveryMode(m.id)}
                    className={`p-2.5 rounded-xl border text-left space-y-1 cursor-pointer transition ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-extrabold text-[11px]">
                      <Icon className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{m.label}</span>
                    </div>
                    <p className={`text-[10px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                      {m.sub}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Options */}
          <div className="space-y-2">
            <div className="font-extrabold text-slate-900">3. Payment Method</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('mpesa_escrow')}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                  paymentMethod === 'mpesa_escrow'
                    ? 'bg-emerald-50 border-emerald-600'
                    : 'bg-white border-slate-200'
                }`}
              >
                <Smartphone className="w-4 h-4 text-emerald-700 shrink-0" />
                <div>
                  <div className="font-extrabold text-slate-900">M-Pesa Escrow (STK Push)</div>
                  <div className="text-[10px] text-emerald-700 font-bold">6-Hour Protection</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('card_diaspora')}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                  paymentMethod === 'card_diaspora'
                    ? 'bg-sky-50 border-sky-600'
                    : 'bg-white border-slate-200'
                }`}
              >
                <CreditCard className="w-4 h-4 text-sky-700 shrink-0" />
                <div>
                  <div className="font-extrabold text-slate-900">Visa / Mastercard / Apple Pay</div>
                  <div className="text-[10px] text-sky-700 font-bold">Best for Diaspora / Abroad</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('wallet')}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                  paymentMethod === 'wallet'
                    ? 'bg-emerald-50 border-emerald-600'
                    : 'bg-white border-slate-200'
                }`}
              >
                <Wallet className="w-4 h-4 text-slate-800 shrink-0" />
                <div>
                  <div className="font-extrabold text-slate-900">Smart Trolley Wallet</div>
                  <div className="text-[10px] text-slate-500 font-bold">
                    Balance: {formatKES(walletBalance)}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('direct_seller')}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                  paymentMethod === 'direct_seller'
                    ? 'bg-amber-50 border-amber-500'
                    : 'bg-white border-slate-200'
                }`}
              >
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <div>
                  <div className="font-extrabold text-slate-900">Direct Seller Till/Paybill</div>
                  <div className="text-[10px] text-amber-700 font-bold">No Escrow Protection</div>
                </div>
              </button>
            </div>

            {paymentMethod === 'mpesa_escrow' && (
              <input
                value={mpesaNumber}
                onChange={(e) => setMpesaNumber(e.target.value)}
                placeholder="M-Pesa Phone Number (07... or +2547...)"
                className="w-full px-3 py-2 border border-emerald-300 rounded-xl font-bold bg-emerald-50/40"
              />
            )}
          </div>

          {/* Summary Breakdown */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-600">Items Subtotal:</span>
              <span className="font-bold">{formatKES(breakdown.itemsSubtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Delivery Fee:</span>
              <span className="font-bold">
                {breakdown.buyerDeliveryCharge === 0
                  ? 'FREE'
                  : formatKES(breakdown.buyerDeliveryCharge)}
              </span>
            </div>
            {isGiftFromAbroad && (
              <div className="flex justify-between text-emerald-800">
                <span className="font-bold">🎁 Gift Wrap &amp; Diaspora Handling:</span>
                <span className="font-extrabold">{formatKES(breakdown.giftServiceFee)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-extrabold text-slate-950 pt-2 border-t border-slate-200">
              <span>Total to Pay:</span>
              <span>{formatKES(breakdown.buyerGrossTotal)}</span>
            </div>
          </div>
        </div>

        {/* Footer Button */}
        <div className="p-4 border-t border-slate-200 bg-white shrink-0">
          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer transition"
          >
            {isGiftFromAbroad
              ? `Send Surprise Gift Now (${formatKES(breakdown.buyerGrossTotal)})`
              : `Confirm & Pay (${formatKES(breakdown.buyerGrossTotal)})`}
          </button>
        </div>
      </form>
    </div>
  );
}