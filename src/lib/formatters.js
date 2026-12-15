export function formatKES(amount) {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return 'KES 0';
  return `KES ${Math.round(num).toLocaleString('en-KE')}`;
}

export function formatCountdown(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number(totalSeconds || 0)));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function calculatePaymentBreakdown(itemsSubtotal, shop, platformFeePercent = 2) {
  const subtotal = Math.max(0, Number(itemsSubtotal || 0));
  const buyerDeliveryCharge =
    shop?.deliveryCostBearer === 'buyer' ? Math.max(0, Number(shop?.deliveryFeeKes || 0)) : 0;

  const buyerGrossTotal = subtotal + buyerDeliveryCharge;
  const feeRate = Math.max(0, Math.min(20, Number(platformFeePercent || 2))) / 100;
  const platformFeeKes = Math.round(subtotal * feeRate);
  const sellerNetTarget = Math.max(0, buyerGrossTotal - platformFeeKes);

  return {
    itemsSubtotal: subtotal,
    buyerDeliveryCharge,
    buyerGrossTotal,
    platformFeeKes,
    sellerNetTarget
  };
}