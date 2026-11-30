import React, { useState, useEffect } from 'react';
import { calculateEscrowBreakdown } from '../lib/escrowCalculator.js';
import { formatKES } from '../lib/formatters.js';

export default function CheckoutModal({
  modal,
  shop,
  itemsSubtotal,
  walletBalance,
  securityPin,
  defaultLocation,
  defaultPhone,
  onClose,
  onConfirmOrder,
  notify
}) {
  const [location, setLocation] = useState(defaultLocation || '');
  const [phone, setPhone] = useState(defaultPhone || '');
  const [payMethod, setPayMethod] = useState('mpesa_stk');
  const [mpesaPhone, setMpesaPhone] = useState(defaultPhone || '');
  const [pin, setPin] = useState('');
  const [pinningGps, setPinningGps] = useState(false);

  useEffect(() => {
    setLocation(defaultLocation || '');
    setPhone(defaultPhone || '');
    setMpesaPhone(defaultPhone || '');
    setPin('');
  }, [modal, defaultLocation, defaultPhone]);

  if (!modal || !shop) return null;

  const deliveryFee =
    shop.deliveryCostBearer === 'buyer' ? Number(shop.deliveryFeeKes || 0) : 0;
  const breakdown = calculateEscrowBreakdown({
    itemsSubtotal,
    deliveryFee,
    deliveryCostBearer: shop.deliveryCostBearer
  });

  // Reverse-geocode GPS into a human-readable street/area/town name (no raw coordinates)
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

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl">
        <div className="p-4 bg-slate-950 text-white flex justify-between items-center">
          <div>
            <h3 className="text-sm font-extrabold">Confirm Delivery &amp; Pay in Escrow</h3>
            <p className="text-[11px] text-slate-400">
              {shop.name} • 6-Hour Buyer Inspection Window
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-slate-300 font-bold cursor-pointer"
          >
            Close
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!location.trim() || !phone.trim()) {
              notify('Enter your exact delivery location and arrival phone number.');
              return;
            }
            if (payMethod === 'wallet') {
              if (walletBalance < breakdown.buyerGrossTotal) {
                notify('Insufficient Buyer Wallet balance.');
                return;
              }
              if (pin !== securityPin) {
                notify('Incorrect 4-Digit Wallet PIN.');
                return;
              }
            }
            onConfirmOrder({
              orderCode: `ORD-${Math.floor(10000 + Math.random() * 90000)}`,
              location: location.trim(),
              phone: phone.trim(),
              paymentLabel:
                payMethod === 'wallet'
                  ? 'Buyer Wallet (4-Digit PIN)'
                  : `M-Pesa STK (${mpesaPhone || phone})`,
              usedWallet: payMethod === 'wallet',
              breakdown
            });
          }}
          className="p-5 space-y-3 text-xs"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-700">
                Delivery Location (Street / Estate / Town) *
              </label>
              <button
                type="button"
                onClick={handlePinRealDeliveryLocation}
                disabled={pinningGps}
                className="text-[10px] font-extrabold text-emerald-700 hover:underline cursor-pointer"
              >
                {pinningGps ? 'Detecting Street...' : 'Pin My Real Location'}
              </button>
            </div>
            <input
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Milimani, Kisumu or Westlands, Nairobi *"
              className="w-full px-3 py-2 border rounded-xl font-medium"
            />
          </div>

          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone Number to Call Upon Arrival (+254...) *"
            className="w-full px-3 py-2 border rounded-xl font-bold"
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPayMethod('mpesa_stk')}
              className={`p-2 rounded-xl border font-bold cursor-pointer ${
                payMethod === 'mpesa_stk'
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                  : ''
              }`}
            >
              M-Pesa Express
            </button>
            <button
              type="button"
              onClick={() => setPayMethod('wallet')}
              className={`p-2 rounded-xl border font-bold cursor-pointer ${
                payMethod === 'wallet' ? 'border-sky-700 bg-sky-50 text-sky-900' : ''
              }`}
            >
              Wallet ({formatKES(walletBalance)})
            </button>
          </div>

          {payMethod === 'mpesa_stk' ? (
            <input
              required
              value={mpesaPhone}
              onChange={(e) => setMpesaPhone(e.target.value)}
              placeholder="M-Pesa Number (+254...)"
              className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
            />
          ) : (
            <input
              type="password"
              maxLength={4}
              required
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 4-Digit Wallet PIN"
              className="w-full px-3 py-2 border rounded-xl font-mono font-bold tracking-[0.4em]"
            />
          )}

          <div className="p-3 rounded-xl bg-slate-50 border space-y-1">
            <div className="flex justify-between">
              <span>Items Subtotal:</span>
              <strong>{formatKES(breakdown.itemsSubtotal)}</strong>
            </div>
            <div className="flex justify-between">
              <span>Delivery Fee:</span>
              <strong>
                {shop.deliveryCostBearer === 'seller'
                  ? 'FREE (Seller Pays)'
                  : formatKES(breakdown.deliveryFee)}
              </strong>
            </div>
            <div className="flex justify-between text-sm font-extrabold pt-1 border-t">
              <span>Total Paid into Escrow:</span>
              <span>{formatKES(breakdown.buyerGrossTotal)}</span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-emerald-700 text-white font-extrabold cursor-pointer"
          >
            Pay {formatKES(breakdown.buyerGrossTotal)} into Escrow
          </button>
        </form>
      </div>
    </div>
  );
}