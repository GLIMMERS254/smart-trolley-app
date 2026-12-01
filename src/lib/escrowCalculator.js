export function calculateEscrowBreakdown({
  itemsSubtotal = 0,
  deliveryCostBearer = 'buyer',
  deliveryFeeKes = 0
} = {}) {
  const cleanSubtotal = Math.max(0, Number(itemsSubtotal || 0));
  const deliveryFee =
    deliveryCostBearer === 'buyer' ? Math.max(0, Number(deliveryFeeKes || 0)) : 0;
  const serviceFee = Math.round(cleanSubtotal * 0.02);
  const buyerGrossTotal = cleanSubtotal + deliveryFee + serviceFee;
  const sellerNetTarget = cleanSubtotal + (deliveryCostBearer === 'buyer' ? deliveryFee : 0);

  return {
    itemsSubtotal: cleanSubtotal,
    deliveryFee,
    serviceFee,
    buyerGrossTotal,
    sellerNetTarget
  };
}

export default calculateEscrowBreakdown;