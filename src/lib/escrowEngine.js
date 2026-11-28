export const ESCROW_MODE = import.meta.env.VITE_ESCROW_MODE || 'SANDBOX_SIMULATION';

export function calculateEscrowBreakdown(itemsSubtotal, deliveryFee, ownRiderSelected) {
  const effectiveDelivery = ownRiderSelected ? 0 : Number(deliveryFee || 0);
  const sellerNetTarget = Number(itemsSubtotal || 0) + effectiveDelivery;
  const buyerGrossTotal = Math.ceil(sellerNetTarget / 0.97);
  const escrowProtectionFee = Math.max(0, buyerGrossTotal - sellerNetTarget);
  return {
    itemsSubtotal: Number(itemsSubtotal || 0),
    deliveryFee: effectiveDelivery,
    sellerNetTarget,
    escrowProtectionFee,
    buyerGrossTotal
  };
}

export async function triggerSandboxMpesaStk({ phone, amountKes, orderCode }) {
  await new Promise((r) => setTimeout(r, 800));
  return {
    success: true,
    mode: ESCROW_MODE,
    mpesaReceipt: `SBX${Math.random().toString(36).substring(2, 9).toUpperCase()}`,
    phone,
    amountKes,
    orderCode
  };
}