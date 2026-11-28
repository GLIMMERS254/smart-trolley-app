import React, { useState, useEffect } from 'react';
import { formatKES } from '../lib/formatters.js';
import { calculateEscrowBreakdown, triggerSandboxMpesaStk } from '../lib/escrowEngine.js';
import { evaluateBuyerLocationDelivery } from '../lib/smartParser.js';

export default function CheckoutModal({
  modal,
  shop,
  targetProduct,
  itemsSubtotal,
  presetDeliveryFee,
  walletBalance,
  securityPin,
  defaultLocation,
  defaultPhone,
  onClose,
  onConfirmOrder,
  notify
}) {
  const [ownRider, setOwnRider] = useState(false);
  const [location, setLocation] = useState(defaultLocation || '');
  const [phone, setPhone] = useState(defaultPhone || '');
  const [customOutsideFee, setCustomOutsideFee] = useState('');
  const [method, setMethod] = useState('sandbox_mpesa');
  const [pin, setPin] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    setLocation(defaultLocation || '');
    setPhone(defaultPhone || '');
  }, [defaultLocation, defaultPhone, modal]);

  if (!modal || !shop) return null;

  const policyText =
    targetProduct?.deliveryPolicyText || shop.products?.[0]?.deliveryPolicyText || '';
  const locationEval = evaluateBuyerLocationDelivery(location, policyText);

  const effectiveDeliveryFee =
    modal.type === 'request'
      ? Number(presetDeliveryFee || 0)
      : locationEval.isFree
      ? 0
      : customOutsideFee !== ''
      ? Math.max(0, Number(customOutsideFee))
      : Number(locationEval.feeKes || 0);

  const showOutsideDeliveryControls =
    modal.type !== 'request' && !locationEval.isFree && policyText;

  const breakdown = calculateEscrowBreakdown(itemsSubtotal, effectiveDeliveryFee, ownRider);
  const canUseWallet = walletBalance > 0 && walletBalance >= breakdown.buyerGrossTotal;

  const handlePinBuyerGps = () => {
    if (!navigator.geolocation) {
      notify('GPS unavailable. Type your delivery location manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `GPS (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)})`;
        setLocation((prev) => (prev ? `${prev} • ${coords}` : coords));
        notify('Delivery GPS location pinned!');
      },
      () => notify('Location permission blocked. Type your estate/street manually.')
    );
  };

  const handlePay = async () => {
    if ((!ownRider && !location.trim()) || !phone.trim()) {
      notify('Enter or pin your delivery location and phone number.');
      return;
    }
    if (canUseWallet && method === 'wallet' && pin !== securityPin) {
      notify('Invalid 4-Digit Wallet PIN.');
      return;
    }
    setProcessing(true);
    try {
      const orderCode = `ORD-${Math.floor(10000 + Math.random() * 90000)}`;
      let paymentLabel = 'Buyer Wallet';
      if (!canUseWallet || method === 'sandbox_mpesa') {
        const res = await triggerSandboxMpesaStk({
          phone: phone.trim(),
          amountKes: breakdown.buyerGrossTotal,
          orderCode
        });
        paymentLabel = `Sandbox M-Pesa STK (${res.mpesaReceipt})`;
      }
      onConfirmOrder({
        orderCode,
        location: ownRider
          ? `Buyer Sending Own Rider (${location.trim() || 'Shop Gate'})`
          : location.trim(),
        phone: phone.trim(),
        ownRider,
        paymentLabel,
        usedWallet: canUseWallet && method === 'wallet',
        breakdown
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
        <h3 className="text-base font-extrabold">Sandbox Escrow Checkout — {shop.name}</h3>

        {policyText && (
          <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-sky-950">
            <strong>Seller Delivery Policy:</strong> {policyText}
          </div>
        )}

        <div>
          <div className="flex gap-1.5">
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={
                ownRider
                  ? 'Pickup note (optional)'
                  : 'Write delivery location or click Pin GPS *'
              }
              className="flex-1 px-3 py-2 text-xs border rounded-lg"
            />
            <button
              type="button"
              onClick={handlePinBuyerGps}
              className="px-3 py-2 rounded-lg bg-slate-900 text-white text-[11px] font-bold shrink-0 cursor-pointer"
            >
              Pin GPS
            </button>
          </div>
          {location.trim() && policyText && (
            <div
              className={`mt-1 text-[10px] font-extrabold ${
                locationEval.isFree ? 'text-emerald-700' : 'text-amber-800'
              }`}
            >
              ✓ Location Analysis: {locationEval.reason}
            </div>
          )}
        </div>

        {showOutsideDeliveryControls && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setOwnRider(false)}
                className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                  !ownRider ? 'bg-slate-900 text-white' : 'bg-white'
                }`}
              >
                Paid Delivery Outside Free Zone
              </button>
              <button
                type="button"
                onClick={() => setOwnRider(true)}
                className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                  ownRider ? 'bg-emerald-700 text-white' : 'bg-white'
                }`}
              >
                Send Own Rider (KES 0)
              </button>
            </div>
            {!ownRider && locationEval.feeKes === 0 && (
              <input
                type="number"
                min={0}
                value={customOutsideFee}
                onChange={(e) => setCustomOutsideFee(e.target.value)}
                placeholder="Enter agreed outside-zone delivery fee (KES)"
                className="w-full px-2.5 py-1.5 text-xs bg-white border rounded-lg font-bold"
              />
            )}
          </div>
        )}

        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone number for arrival call *"
          className="w-full px-3 py-2 text-xs border rounded-lg font-bold"
        />

        <div className="p-3 rounded-xl bg-slate-50 border text-xs space-y-1">
          <div className="flex justify-between">
            <span>Items Subtotal:</span>
            <strong>{formatKES(breakdown.itemsSubtotal)}</strong>
          </div>
          <div className="flex justify-between">
            <span>Delivery:</span>
            <strong>{formatKES(breakdown.deliveryFee)}</strong>
          </div>
          <div className="flex justify-between text-emerald-800">
            <span>Escrow Protection Fee (3% Gross-Up):</span>
            <strong>{formatKES(breakdown.escrowProtectionFee)}</strong>
          </div>
          <div className="flex justify-between text-sm font-extrabold pt-1 border-t">
            <span>Total Sandbox Charge:</span>
            <span>{formatKES(breakdown.buyerGrossTotal)}</span>
          </div>
        </div>

        {canUseWallet && (
          <>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded-lg font-bold"
            >
              <option value="sandbox_mpesa">Simulate M-Pesa STK Push</option>
              <option value="wallet">Pay from Buyer Wallet ({formatKES(walletBalance)})</option>
            </select>
            {method === 'wallet' && (
              <input
                type="password"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter Your 4-Digit PIN"
                className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
              />
            )}
          </>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={handlePay}
            className="flex-1 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
          >
            {processing ? 'Simulating STK...' : `Pay ${formatKES(breakdown.buyerGrossTotal)}`}
          </button>
        </div>
      </div>
    </div>
  );
}