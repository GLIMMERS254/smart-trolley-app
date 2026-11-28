import { formatKES } from './formatters.js';

/**
 * Analyzes free-text product descriptions like:
 * "Rice 1Kg 200, 1 BAG 2000" or "Brookside Milk 500ml 65, 1 Box 780"
 */
export function analyzeProductText(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return { tiers: [], suggestedPrice: 0, detectedStock: null };

  // Extract price tiers like "1Kg 200", "1 BAG 2000", "500ml @ 65"
  const tierRegex = /([a-zA-Z0-9.\s]+?)\s*(?:@|kes|ksh|=|:|-)?\s*(\d{2,7})\b/gi;
  const tiers = [];
  let match;
  while ((match = tierRegex.exec(text)) !== null) {
    const label = match[1].replace(/^[,;\s]+|[,;\s]+$/g, '').trim();
    const price = Number(match[2]);
    if (label && price > 0 && !/stock|qty|units/i.test(label)) {
      tiers.push({ label, price });
    }
  }

  // Detect stock count if typed e.g. "50 in stock" or "stock 30"
  const stockMatch =
    text.match(/(\d+)\s*(?:in\s*stock|units|pcs|pieces|bags)/i) ||
    text.match(/stock\s*[:=-]?\s*(\d+)/i);
  const detectedStock = stockMatch ? Number(stockMatch[1]) : null;

  return {
    tiers,
    suggestedPrice: tiers.length > 0 ? tiers[0].price : 0,
    detectedStock
  };
}

/**
 * Analyzes natural delivery policy text like:
 * "Free delivery Nairobi, paid outside Nairobi"
 * "Free delivery Kisumu CBD, 300 outside"
 */
export function analyzeDeliveryPolicyText(rawPolicy) {
  const text = String(rawPolicy || '').trim();
  if (!text) {
    return {
      rawText: 'Paid delivery (varies by location)',
      freeZones: [],
      outsideIsPaid: true,
      outsideFeeKes: 0,
      alwaysFree: false
    };
  }

  const lower = text.toLowerCase();
  const alwaysFree =
    /free\s+delivery\s+(everywhere|countrywide|all\s+areas|nationwide)/i.test(lower) &&
    !/paid|outside|charge/i.test(lower);

  // Extract free zone(s) right after "free delivery [in/within] <ZONE>"
  const freeZones = [];
  const freeZoneMatch = text.match(
    /free\s+delivery(?:\s+(?:in|within|around|for))?\s+([a-zA-Z0-9\s&-]+?)(?:,|\.|;|\bpaid\b|\boutside\b|$)/i
  );
  if (freeZoneMatch && freeZoneMatch[1]) {
    const zone = freeZoneMatch[1].trim();
    if (zone && !/everywhere|all|paid|outside/i.test(zone)) {
      freeZones.push(zone.toLowerCase());
    }
  }

  // Extract any explicit outside fee e.g. "300 outside" or "KES 250 outside Nairobi"
  const outsideFeeMatch =
    text.match(/(?:kes|ksh)?\s*(\d{2,5})\s*(?:kes|ksh)?\s*(?:outside|elsewhere|other)/i) ||
    text.match(/(?:outside|elsewhere)[^0-9]*(\d{2,5})/i);
  const outsideFeeKes = outsideFeeMatch ? Number(outsideFeeMatch[1]) : 0;
  const outsideIsPaid = !alwaysFree && (/paid|outside|charge|varies|fee/i.test(lower) || freeZones.length > 0);

  return {
    rawText: text,
    freeZones,
    outsideIsPaid,
    outsideFeeKes,
    alwaysFree
  };
}

/**
 * Evaluates whether a buyer's typed delivery location qualifies for Free Delivery
 * based on the seller's analyzed delivery policy text.
 */
export function evaluateBuyerLocationDelivery(buyerLocation, deliveryPolicyText) {
  const parsed = analyzeDeliveryPolicyText(deliveryPolicyText);
  const loc = String(buyerLocation || '').trim().toLowerCase();

  if (parsed.alwaysFree) {
    return {
      isFree: true,
      feeKes: 0,
      reason: 'Free delivery included everywhere'
    };
  }

  if (parsed.freeZones.length > 0) {
    if (!loc) {
      return {
        isFree: false,
        feeKes: parsed.outsideFeeKes,
        reason: `Free within ${parsed.freeZones.join(', ').toUpperCase()}; paid outside`
      };
    }
    const matchedZone = parsed.freeZones.find((z) => loc.includes(z));
    if (matchedZone) {
      return {
        isFree: true,
        feeKes: 0,
        reason: `Free delivery matched (${matchedZone.toUpperCase()})`
      };
    }
    return {
      isFree: false,
      feeKes: parsed.outsideFeeKes,
      reason: `Outside ${parsed.freeZones.join(', ').toUpperCase()} — Paid delivery applies`
    };
  }

  return {
    isFree: false,
    feeKes: parsed.outsideFeeKes,
    reason: parsed.rawText
  };
}

/**
 * Analyzes typed chat messages for quantities, product mentions, and KES prices
 * so the system highlights bargain terms and lets the seller 1-click populate the offer.
 */
export function analyzeChatBargainText(messageText, shopProducts = []) {
  const text = String(messageText || '').trim();
  if (!text) return null;

  // Match any KES / price numbers >= 20
  const moneyMatches = [...text.matchAll(/(?:kes|ksh|@|for|at|=)?\s*(\d{2,7})\b/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => n >= 20);

  // Match quantity + product name e.g. "2 bags of Rice" or "3x Milk"
  const qtyMatch = text.match(/\b(\d{1,4})\s*(?:x|pcs|pieces|bags?|kg|kgs|boxes?|litres?|l)?\b/i);
  const detectedQty = qtyMatch ? Number(qtyMatch[1]) : 1;

  const matchedProduct = shopProducts.find((p) => {
    const words = p.name.toLowerCase().split(/[\s,()-]+/).filter((w) => w.length >= 3);
    return words.some((w) => text.toLowerCase().includes(w));
  });

  if (moneyMatches.length === 0 && !matchedProduct) return null;

  const detectedPrice = moneyMatches.length > 0 ? moneyMatches[moneyMatches.length - 1] : null;

  return {
    detectedQty,
    matchedProduct,
    detectedPrice,
    summary: [
      matchedProduct ? `Product: ${matchedProduct.name}` : null,
      detectedQty > 1 ? `Qty: ${detectedQty}` : null,
      detectedPrice ? `Detected Price: ${formatKES(detectedPrice)}` : null
    ]
      .filter(Boolean)
      .join(' • ')
  };
}