import React, { useState, useRef } from 'react';
import { Mic, Square } from 'lucide-react';
import { formatKES } from '../lib/formatters.js';
import { calculateEscrowBreakdown } from '../lib/escrowCalculator.js';
import { verifyPin } from '../lib/securityStorage.js';

export default function CheckoutModal({
  modal,
  shop,
  itemsSubtotal,
  customDeliveryFee = null,
  walletBalance,
  securityPin,
  securityScope = '',
  defaultLocation,
  defaultPhone,
  onClose,
  onConfirmOrder,
  notify
}) {
  const [location, setLocation] = useState(defaultLocation || '');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [phone, setPhone] = useState(defaultPhone || '');
  const [method, setMethod] = useState('mpesa_stk');
  const [pinInput, setPinInput] = useState('');
  const [pinningGps, setPinningGps] = useState(false);
  const [isRecordingDeliveryNote, setIsRecordingDeliveryNote] = useState(false);
  const [stkLoading, setStkLoading] = useState(false);
  const [stkStatusText, setStkStatusText] = useState('');
  const deliveryRecRef = useRef(null);

  if (!modal || !shop) return null;

  const effectiveDeliveryFee =
    customDeliveryFee !== null ? Number(customDeliveryFee) : Number(shop.deliveryFeeKes || 0);
  const effectiveBearer =
    customDeliveryFee !== null
      ? Number(customDeliveryFee) > 0
        ? 'buyer'
        : 'seller'
      : shop.deliveryCostBearer;

  const breakdown = calculateEscrowBreakdown({
    itemsSubtotal,
    deliveryCostBearer: effectiveBearer,
    deliveryFeeKes: effectiveDeliveryFee
  });

  const handleToggleVoiceDeliveryNote = () => {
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
      if (notify) notify('Voice input not supported in this browser. Type your delivery note below.');
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = 'en-KE';
      rec.interimResults = true;
      rec.continuous = false;

      rec.onstart = () => {
        setIsRecordingDeliveryNote(true);
        if (notify) notify('Listening... Speak your delivery directions or gate instructions.');
      };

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
      rec.onend = () => {
        setIsRecordingDeliveryNote(false);
        if (notify) notify('Delivery voice note added!');
      };

      deliveryRecRef.current = rec;
      rec.start();
    } catch {
      setIsRecordingDeliveryNote(false);
    }
  };

  const handlePinRealDeliveryLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      if (notify) notify('GPS is not supported on this device. Type your delivery area.');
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
          const readable =
            [street, town].filter(Boolean).join(', ') ||
            data?.display_name?.split(',').slice(0, 3).join(', ') ||
            'Current Pinned Location';
          setLocation(readable);
          if (notify) notify(`Delivery location pinned: ${readable}`);
        } catch {
          setLocation('Pinned Delivery Location');
        } finally {
          setPinningGps(false);
        }
      },
      () => {
        setPinningGps(false);
        if (notify) notify('Could not access GPS. Please type your delivery estate/road.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!location.trim() || !phone.trim()) {
      notify('Enter delivery location and arrival phone number.');
      return;
    }

    const orderCode = `ORD-${Math.floor(10000 + Math.random() * 90000)}`;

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
        location: location.trim(),
        deliveryNote: deliveryNote.trim(),
        phone: phone.trim(),
        paymentLabel: 'Smart Trolley Wallet (Encrypted PIN Verified)',
        usedWallet: true,
        breakdown
      });
      setPinInput('');
      setDeliveryNote('');
      return;
    }

    setStkLoading(true);
    setStkStatusText(`Sending M-Pesa STK Push prompt to ${phone.trim()}...`);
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
        location: location.trim(),
        deliveryNote: deliveryNote.trim(),
        phone: phone.trim(),
        paymentLabel: `Safaricom M-Pesa STK (${darajaRef})`,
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
    <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-center border-b pb-3">
          <h3 className="text-sm font-extrabold">One-Click Escrow Checkout — {shop.name}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-slate-500 cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 border text-xs space-y-1">
          <div className="flex justify-between">
            <span>Agreed Products Total:</span>
            <strong>{formatKES(breakdown.itemsSubtotal)}</strong>
          </div>
          <div className="flex justify-between">
            <span>Delivery ({effectiveBearer === 'buyer' ? 'Buyer Pays' : 'Seller Pays'}):</span>
            <strong>
              {breakdown.deliveryFee > 0 ? formatKES(breakdown.deliveryFee) : 'FREE'}
            </strong>
          </div>
          <div className="flex justify-between">
            <span>2% Escrow Service Fee:</span>
            <strong>{formatKES(breakdown.serviceFee)}</strong>
          </div>
          <div className="flex justify-between pt-1.5 border-t font-extrabold text-sm">
            <span>Pay Once in Escrow:</span>
            <span>{formatKES(breakdown.buyerGrossTotal)}</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-700">Exact Delivery Location *</span>
              <button
                type="button"
                onClick={handlePinRealDeliveryLocation}
                disabled={pinningGps}
                className="text-[11px] font-extrabold text-emerald-700 hover:underline cursor-pointer"
              >
                {pinningGps ? 'Pinning GPS...' : 'Pin My Real Location'}
              </button>
            </div>
            <input
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Estate / Road / Apartment / Landmark *"
              className="w-full px-3 py-2 border rounded-xl"
            />
          </div>

          <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-sky-950">
                Delivery Directions / Voice Note (For Seller &amp; Rider)
              </span>
              <button
                type="button"
                onClick={handleToggleVoiceDeliveryNote}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${
                  isRecordingDeliveryNote
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-sky-700 text-white'
                }`}
              >
                {isRecordingDeliveryNote ? (
                  <>
                    <Square className="w-3 h-3" /> Stop Voice
                  </>
                ) : (
                  <>
                    <Mic className="w-3 h-3" /> Voice Note
                  </>
                )}
              </button>
            </div>
            <textarea
              rows={2}
              value={deliveryNote}
              onChange={(e) => setDeliveryNote(e.target.value)}
              placeholder="Type or tap Voice Note e.g. 'Leave at Gate B with security or call when at stage'"
              className="w-full px-3 py-2 border rounded-xl bg-white"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              M-Pesa &amp; Arrival Phone Number *
            </label>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0712345678 or +2547..."
              className="w-full px-3 py-2 border rounded-xl font-bold"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {[
              ['mpesa_stk', 'M-Pesa STK'],
              ['mpesa_till', 'Till/Paybill'],
              ['wallet', `Wallet (${formatKES(walletBalance)})`]
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMethod(id)}
                className={`py-2 px-1 rounded-xl border text-[11px] font-extrabold cursor-pointer ${
                  method === id ? 'bg-slate-900 text-white' : 'bg-white'
                }`}
              >
                {label}
              </button>
            ))}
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

          {stkStatusText && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-center">
              {stkStatusText}
            </div>
          )}

          <button
            type="submit"
            disabled={stkLoading}
            className="w-full py-3 rounded-xl bg-emerald-700 text-white font-extrabold cursor-pointer disabled:opacity-60"
          >
            {stkLoading
              ? 'Sending M-Pesa Prompt to Phone...'
              : `Pay Once & Lock ${formatKES(breakdown.buyerGrossTotal)} in Escrow`}
          </button>
        </form>
      </div>
    </div>
  );
}