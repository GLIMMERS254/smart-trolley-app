import React, { useState, useEffect, useRef } from 'react';
import { Mic, Square, ShieldCheck, AlertTriangle, Truck, Store, UserCheck } from 'lucide-react';
import { formatKES, calculatePaymentBreakdown } from '../lib/formatters.js';
import { verifyPin } from '../lib/securityStorage.js';

export default function CheckoutModal({
  modal,
  shop,
  itemsSubtotal,
  walletBalance,
  securityPin,
  securityScope = '',
  defaultLocation = '',
  defaultPhone = '',
  onClose,
  onConfirmOrder,
  onOpenTerms,
  notify
}) {
  const [location, setLocation] = useState(defaultLocation);
  const [deliveryNote, setDeliveryNote] = useState('');
  const [phone, setPhone] = useState(defaultPhone);
  const [deliveryMode, setDeliveryMode] = useState('SELLER_DISPATCH'); // 'SELLER_DISPATCH' | 'BUYER_DISPATCH' | 'STORE_PICKUP'
  const [method, setMethod] = useState('mpesa'); // 'mpesa' | 'wallet' | 'direct_seller'
  const [directMpesaRef, setDirectMpesaRef] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [pinInput, setPinInput] = useState('');
  const [pinningGps, setPinningGps] = useState(false);
  const [isRecordingDeliveryNote, setIsRecordingDeliveryNote] = useState(false);
  const [stkLoading, setStkLoading] = useState(false);
  const [stkStatusText, setStkStatusText] = useState('');
  const deliveryRecRef = useRef(null);

  useEffect(() => {
    if (defaultLocation && !location) setLocation(defaultLocation);
    if (defaultPhone && !phone) setPhone(defaultPhone);
  }, [defaultLocation, defaultPhone]);

  if (!modal || !shop) return null;

  // Delivery fee only applies if Seller is dispatching the rider
  const rawDeliveryFee =
    deliveryMode === 'SELLER_DISPATCH' && shop.deliveryCostBearer === 'buyer'
      ? Number(shop.deliveryFeeKes || 0)
      : 0;

  const effectiveShopForBreakdown = {
    ...shop,
    deliveryCostBearer: rawDeliveryFee > 0 ? 'buyer' : 'seller',
    deliveryFeeKes: rawDeliveryFee
  };

  const breakdown = calculatePaymentBreakdown(itemsSubtotal, effectiveShopForBreakdown);
  const isDirectSellerPayment = method === 'direct_seller';

  const handlePinCustomerLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      notify('Location services not available on this device.');
      return;
    }
    setPinningGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
          );
          const data = await res.json();
          const addr = data?.address || {};
          const street = addr.road || addr.neighbourhood || addr.suburb || addr.village || '';
          const town = addr.city || addr.town || addr.county || addr.state || '';
          const readablePlace =
            [street, town].filter(Boolean).join(', ') ||
            data?.display_name?.split(',').slice(0, 3).join(', ') ||
            'Pinned Delivery Location';
          setLocation(readablePlace);
          notify(`Location pinned: ${readablePlace}`);
        } catch {
          setLocation('Pinned Current Delivery Area');
        } finally {
          setPinningGps(false);
        }
      },
      () => {
        setPinningGps(false);
        notify('Allow location permission in your browser or type your street/building name.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleToggleDeliveryVoice = () => {
    if (isRecordingDeliveryNote) {
      try {
        deliveryRecRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setIsRecordingDeliveryNote(false);
      return;
    }
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRecognition) {
      notify('Voice note not supported in this browser. Type your delivery instructions below.');
      return;
    }
    try {
      const rec = new SpeechRecognition();
      rec.lang = 'en-KE';
      rec.interimResults = true;
      rec.continuous = false;

      rec.onstart = () => setIsRecordingDeliveryNote(true);
      rec.onresult = (event) => {
        let spoken = '';
        for (let i = 0; i < event.results.length; i += 1) {
          spoken += ` ${event.results[i][0].transcript}`;
        }
        const cleaned = spoken.replace(/\s+/g, ' ').trim();
        if (cleaned) {
          setDeliveryNote(cleaned.charAt(0).toUpperCase() + cleaned.slice(1));
        }
      };
      rec.onerror = () => setIsRecordingDeliveryNote(false);
      rec.onend = () => setIsRecordingDeliveryNote(false);

      deliveryRecRef.current = rec;
      rec.start();
    } catch {
      setIsRecordingDeliveryNote(false);
    }
  };

  const deliveryModeLabel =
    deliveryMode === 'SELLER_DISPATCH'
      ? 'Seller-Chosen Rider / Courier'
      : deliveryMode === 'BUYER_DISPATCH'
      ? 'Buyer-Chosen Rider / App Courier'
      : 'In-Store Counter Pickup';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!acceptedTerms) {
      notify('Please agree to the Smart Trolley Terms & Conditions before proceeding.');
      return;
    }
    if (deliveryMode !== 'STORE_PICKUP' && !location.trim()) {
      notify('Enter delivery drop-off location.');
      return;
    }
    if (!phone.trim()) {
      notify('Enter phone number to call on arrival.');
      return;
    }

    const orderCode = `ORD-${Math.floor(10000 + Math.random() * 90000)}`;
    const resolvedLocation =
      deliveryMode === 'STORE_PICKUP'
        ? `In-Store Pickup at ${shop.name} (${shop.pinnedAddress || shop.area})`
        : location.trim();

    // Option 1: Smart Trolley Wallet (Escrow Protected)
    if (method === 'wallet') {
      if (walletBalance < breakdown.buyerGrossTotal) {
        notify('Insufficient Buyer Wallet balance.');
        return;
      }
      const validPin = await verifyPin(pinInput, securityPin, securityScope);
      if (!validPin) {
        notify('Invalid 4-Digit Wallet Security PIN.');
        return;
      }
      onConfirmOrder({
        orderCode,
        location: resolvedLocation,
        deliveryNote: deliveryNote.trim(),
        phone: phone.trim(),
        deliveryMode,
        deliveryModeLabel,
        isDirectOffEscrow: false,
        paymentLabel: 'Smart Trolley Wallet (6h Escrow Protected)',
        usedWallet: true,
        breakdown
      });
      setPinInput('');
      setDeliveryNote('');
      return;
    }

    // Option 2: Direct Payment to Seller's Own Paybill / Till / Phone (Off-Escrow)
    if (method === 'direct_seller') {
      const refClean = directMpesaRef.trim().toUpperCase();
      if (refClean.length < 6) {
        notify('Enter the M-Pesa confirmation code (e.g. SL68K92P1X) sent to the Seller.');
        return;
      }
      onConfirmOrder({
        orderCode,
        location: resolvedLocation,
        deliveryNote: deliveryNote.trim(),
        phone: phone.trim(),
        deliveryMode,
        deliveryModeLabel,
        isDirectOffEscrow: true,
        paymentLabel: `Direct to Seller Paybill/Till (M-Pesa Ref: ${refClean} • Off-Escrow)`,
        usedWallet: false,
        breakdown
      });
      setDirectMpesaRef('');
      setDeliveryNote('');
      return;
    }

    // Option 3: Smart Trolley 6-Hour M-Pesa Escrow STK Push
    setStkLoading(true);
    setStkStatusText(`Sending M-Pesa Escrow STK Push prompt to ${phone.trim()}...`);
    try {
      const response = await fetch('/api/mpesa/stkpush', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phone.trim(),
          amount: breakdown.buyerGrossTotal,
          orderCode,
          shopName: shop.name,
          callbackBaseUrl: typeof window !== 'undefined' ? window.location.origin : ''
        })
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(data.error || 'M-Pesa STK Push failed.');
      }

      const darajaRef = data.CheckoutRequestID || `DAR-${Date.now()}`;
      if (notify) {
        notify(
          data.mode === 'sandbox_demo'
            ? `M-Pesa Sandbox STK Sent (${darajaRef})! Locking ${formatKES(breakdown.buyerGrossTotal)} in escrow.`
            : `Check your phone (${phone.trim()}) and enter your M-Pesa PIN! Ref: ${darajaRef}`
        );
      }

      onConfirmOrder({
        orderCode,
        location: resolvedLocation,
        deliveryNote: deliveryNote.trim(),
        phone: phone.trim(),
        deliveryMode,
        deliveryModeLabel,
        isDirectOffEscrow: false,
        paymentLabel: `Safaricom M-Pesa 6h Escrow (${darajaRef})`,
        usedWallet: false,
        breakdown
      });
      setPinInput('');
      setDeliveryNote('');
    } catch (err) {
      if (notify) notify(err.message || 'Could not send M-Pesa STK Push.');
    } finally {
      setStkLoading(false);
      setStkStatusText('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 overflow-y-auto flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-3.5 text-xs my-auto">
        <div className="flex justify-between items-center border-b pb-3">
          <h3 className="text-sm font-extrabold">
            Checkout &amp; Delivery Mode — {shop.name}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="font-bold text-slate-500 cursor-pointer"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* STEP 1: WHO CHOOSES THE MODE OF DELIVERY */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold text-slate-900">
              1. Who Chooses the Mode of Delivery? *
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setDeliveryMode('SELLER_DISPATCH')}
                className={`p-2 rounded-xl border text-left space-y-0.5 cursor-pointer ${
                  deliveryMode === 'SELLER_DISPATCH'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-800 border-slate-200'
                }`}
              >
                <div className="font-extrabold flex items-center gap-1 text-[10px]">
                  <Truck className="w-3 h-3 text-emerald-400" /> Seller Rider
                </div>
                <div className="text-[9px] opacity-80 leading-tight">
                  Shop sends rider (Seller carries transit risk)
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDeliveryMode('BUYER_DISPATCH')}
                className={`p-2 rounded-xl border text-left space-y-0.5 cursor-pointer ${
                  deliveryMode === 'BUYER_DISPATCH'
                    ? 'bg-sky-900 text-white border-sky-900'
                    : 'bg-slate-50 text-slate-800 border-slate-200'
                }`}
              >
                <div className="font-extrabold flex items-center gap-1 text-[10px]">
                  <UserCheck className="w-3 h-3 text-sky-300" /> My Own Rider
                </div>
                <div className="text-[9px] opacity-80 leading-tight">
                  You send rider/Bolt (Your risk after pickup)
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDeliveryMode('STORE_PICKUP')}
                className={`p-2 rounded-xl border text-left space-y-0.5 cursor-pointer ${
                  deliveryMode === 'STORE_PICKUP'
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'bg-slate-50 text-slate-800 border-slate-200'
                }`}
              >
                <div className="font-extrabold flex items-center gap-1 text-[10px]">
                  <Store className="w-3 h-3 text-emerald-300" /> Shop Pickup
                </div>
                <div className="text-[9px] opacity-80 leading-tight">
                  Collect &amp; inspect directly at shop
                </div>
              </button>
            </div>
          </div>

          {deliveryMode !== 'STORE_PICKUP' && (
            <>
              <input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={
                  deliveryMode === 'BUYER_DISPATCH'
                    ? 'Where your rider is taking the parcel (e.g. Westlands) *'
                    : 'Delivery Street / Building / Estate *'
                }
                className="w-full px-3 py-2 border rounded-xl font-bold"
              />
              <button
                type="button"
                onClick={handlePinCustomerLocation}
                disabled={pinningGps}
                className="w-full py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-[11px] font-extrabold border border-slate-300 cursor-pointer"
              >
                {pinningGps
                  ? 'Detecting Street & Area...'
                  : 'Pin My Delivery Location (Auto-Fills Street & Area)'}
              </button>
            </>
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-600">
                Delivery / Rider Pickup Instructions (Optional):
              </span>
              <button
                type="button"
                onClick={handleToggleDeliveryVoice}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${
                  isRecordingDeliveryNote
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-sky-100 text-sky-900'
                }`}
              >
                {isRecordingDeliveryNote ? (
                  <>
                    <Square className="w-2.5 h-2.5" /> Stop
                  </>
                ) : (
                  <>
                    <Mic className="w-2.5 h-2.5" /> Voice Note
                  </>
                )}
              </button>
            </div>
            <input
              value={deliveryNote}
              onChange={(e) => setDeliveryNote(e.target.value)}
              placeholder={
                deliveryMode === 'BUYER_DISPATCH'
                  ? 'e.g. Sending my rider John (KMFZ 123A) at 3:00 PM'
                  : 'e.g. Leave at main gate with security / call when outside'
              }
              className="w-full px-3 py-2 border rounded-xl"
            />
          </div>

          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone Number to Call on Arrival / M-Pesa (+2547...) *"
            className="w-full px-3 py-2 border rounded-xl font-bold"
          />

          <div className="p-3 rounded-xl bg-slate-50 border space-y-1">
            <div className="flex justify-between">
              <span>Items Subtotal:</span>
              <strong>{formatKES(breakdown.itemsSubtotal)}</strong>
            </div>
            <div className="flex justify-between">
              <span>Delivery ({deliveryModeLabel}):</span>
              <strong>
                {breakdown.buyerDeliveryCharge > 0
                  ? `+${formatKES(breakdown.buyerDeliveryCharge)}`
                  : 'KES 0 (Free / Own Rider / Pickup)'}
              </strong>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-emerald-800 pt-1 border-t">
              <span>Total Amount:</span>
              <span>{formatKES(breakdown.buyerGrossTotal)}</span>
            </div>
          </div>

          {/* STEP 2: PAYMENT METHOD (6-HOUR ESCROW vs WALLET vs DIRECT SELLER PAYBILL/TILL) */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold text-slate-900">
              2. Choose Payment Method *
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setMethod('mpesa')}
                className={`py-2 px-2 rounded-xl font-extrabold border text-[10px] cursor-pointer ${
                  method === 'mpesa'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-700'
                }`}
              >
                M-Pesa 6h Escrow
              </button>
              <button
                type="button"
                onClick={() => setMethod('wallet')}
                className={`py-2 px-2 rounded-xl font-extrabold border text-[10px] cursor-pointer ${
                  method === 'wallet'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700'
                }`}
              >
                Wallet ({formatKES(walletBalance)})
              </button>
              <button
                type="button"
                onClick={() => setMethod('direct_seller')}
                className={`py-2 px-2 rounded-xl font-extrabold border text-[10px] cursor-pointer ${
                  method === 'direct_seller'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white text-slate-700'
                }`}
              >
                Direct Seller Till/Paybill
              </button>
            </div>
          </div>

          {method === 'wallet' && (
            <input
              type="password"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 4-Digit Wallet PIN *"
              className="w-full px-3 py-2 border border-emerald-400 rounded-xl font-mono text-center tracking-[0.4em]"
            />
          )}

          {isDirectSellerPayment && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2 text-[11px]">
              <div className="font-extrabold text-amber-950 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                Direct Off-Escrow Payment Notice
              </div>
              <p className="text-amber-900">
                Seller Payment Details:{' '}
                <strong>
                  {shop.directPaybillInfo || `${shop.name} — Confirm Paybill/Till in Chat`}
                </strong>
                . Direct payments go straight to the Seller outside Smart Trolley Escrow (no
                platform escrow refund guarantee).
              </p>
              <input
                required
                value={directMpesaRef}
                onChange={(e) => setDirectMpesaRef(e.target.value.toUpperCase())}
                placeholder="Enter M-Pesa Receipt Code Sent to Seller (e.g. SL68K92P1X) *"
                className="w-full px-3 py-2 bg-white border border-amber-400 rounded-xl font-mono font-extrabold text-slate-950"
              />
            </div>
          )}

          {/* Terms & Conditions Agreement Checkbox */}
          <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I agree to the{' '}
              <button
                type="button"
                onClick={() => onOpenTerms && onOpenTerms()}
                className="text-emerald-700 font-extrabold underline cursor-pointer"
              >
                Smart Trolley Terms &amp; Conditions
              </button>{' '}
              (including delivery mode liability &amp; escrow vs. direct Paybill rules).
            </span>
          </label>

          {stkStatusText && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-center">
              {stkStatusText}
            </div>
          )}

          <button
            type="submit"
            disabled={stkLoading}
            className={`w-full py-3 rounded-xl text-white font-extrabold cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5 ${
              isDirectSellerPayment
                ? 'bg-amber-700 hover:bg-amber-600'
                : 'bg-emerald-700 hover:bg-emerald-600'
            }`}
          >
            {stkLoading ? (
              'Sending M-Pesa Prompt to Phone...'
            ) : isDirectSellerPayment ? (
              `Confirm Direct Order (${formatKES(breakdown.buyerGrossTotal)} Paid to Seller)`
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                Pay Once &amp; Lock {formatKES(breakdown.buyerGrossTotal)} in 6h Escrow
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}