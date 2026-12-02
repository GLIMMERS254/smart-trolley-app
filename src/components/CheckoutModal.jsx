import React, { useState } from 'react';
import { formatKES } from '../lib/formatters.js';
import { calculateEscrowBreakdown } from '../lib/escrowCalculator.js';
import { verifyPin } from '../lib/securityStorage.js';

export default function CheckoutModal({
  modal,
  shop,
  itemsSubtotal,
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
  const [phone, setPhone] = useState(defaultPhone || '');
  const [method, setMethod] = useState('mpesa_stk');
  const [pinInput, setPinInput] = useState('');
  const [pinningGps, setPinningGps] = useState(false);

  if (!modal || !shop) return null;

  const breakdown = calculateEscrowBreakdown({
    itemsSubtotal,
    deliveryCostBearer: shop.deliveryCostBearer,
    deliveryFeeKes: shop.deliveryFeeKes
  });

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
    }
    onConfirmOrder({
      orderCode: `ORD-${Math.floor(10000 + Math.random() * 90000)}`,
      location: location.trim(),
      phone: phone.trim(),
      paymentLabel:
        method === 'wallet'
          ? 'Smart Trolley Wallet (Encrypted PIN Verified)'
          : method === 'mpesa_till'
          ? 'M-Pesa Paybill / Till Escrow'
          : 'M-Pesa STK Push Escrow',
      usedWallet: method === 'wallet',
      breakdown
    });
    setPinInput('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4">
        <div className="flex justify-between items-center border-b pb-3">
          <h3 className="text-sm font-extrabold">Escrow Checkout — {shop.name}</h3>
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
            <span>Products Subtotal:</span>
            <strong>{formatKES(breakdown.itemsSubtotal)}</strong>
          </div>
          <div className="flex justify-between">
            <span>Delivery ({shop.deliveryCostBearer === 'buyer' ? 'Buyer' : 'Seller'}):</span>
            <strong>
              {breakdown.deliveryFee > 0 ? formatKES(breakdown.deliveryFee) : 'FREE'}
            </strong>
          </div>
          <div className="flex justify-between">
            <span>2% Escrow Service Fee:</span>
            <strong>{formatKES(breakdown.serviceFee)}</strong>
          </div>
          <div className="flex justify-between pt-1.5 border-t font-extrabold text-sm">
            <span>Total Escrow Payment:</span>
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

          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone Number to Call on Arrival *"
            className="w-full px-3 py-2 border rounded-xl"
          />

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

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-emerald-700 text-white font-extrabold cursor-pointer"
          >
            Lock {formatKES(breakdown.buyerGrossTotal)} in Escrow
          </button>
        </form>
      </div>
    </div>
  );
}