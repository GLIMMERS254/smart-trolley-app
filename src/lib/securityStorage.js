// Cryptographic PIN hashing (SHA-256 via Web Crypto API) & Transaction Code Engine
// Ensures 4-digit Seller Login PINs and Wallet PINs are NEVER stored in plain text.

const PEPPER = 'SMART_TROLLEY_KE_V1_SALT';

function fallbackHash(str) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `sha256_fb_${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16)}`;
}

export function isAlreadyHashed(value) {
  const s = String(value || '');
  return s.startsWith('sha256_');
}

export async function hashPin(rawPin, accountScope = '') {
  const cleanPin = String(rawPin || '').trim();
  if (!cleanPin) return '';
  if (isAlreadyHashed(cleanPin)) return cleanPin;

  const payload = `${PEPPER}:${String(accountScope).toLowerCase().trim()}:${cleanPin}`;

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const encoded = new TextEncoder().encode(payload);
      const digest = await window.crypto.subtle.digest('SHA-256', encoded);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return `sha256_${hex}`;
    } catch {
      return fallbackHash(payload);
    }
  }
  return fallbackHash(payload);
}

export async function verifyPin(rawInputPin, storedPinOrHash, accountScope = '') {
  const cleanInput = String(rawInputPin || '').trim();
  const stored = String(storedPinOrHash || '').trim();
  if (!cleanInput || !stored) return false;

  // Backward compatibility if an older local account still has a plain 4-digit PIN
  if (!isAlreadyHashed(stored)) {
    return cleanInput === stored;
  }

  const candidateScoped = await hashPin(cleanInput, accountScope);
  if (candidateScoped === stored) return true;

  // Also check unscoped hash in case account email changed
  const candidateUnscoped = await hashPin(cleanInput, '');
  return candidateUnscoped === stored;
}

// Generates a unique, audit-ready Kenyan M-Pesa / Escrow Transaction Code
// Format: ST-YYYYMMDD-XXXXXX (e.g., ST-20261202-8492A7)
export function generateTransactionCode(prefix = 'ST') {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');

  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let randPart = '';
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint8Array(6);
    window.crypto.getRandomValues(arr);
    for (let i = 0; i < arr.length; i += 1) {
      randPart += chars[arr[i] % chars.length];
    }
  } else {
    for (let i = 0; i < 6; i += 1) {
      randPart += chars[Math.floor(Math.random() * chars.length)];
    }
  }

  return `${prefix}-${y}${m}${d}-${randPart}`;
}

export function createTransactionRecord({
  type, // 'ESCROW_PAYMENT' | 'ESCROW_RELEASE' | 'REFUND_TO_WALLET' | 'WALLET_WITHDRAWAL'
  orderId = '',
  accountId = '',
  accountName = '',
  shopId = '',
  shopName = '',
  amountKes = 0,
  paymentMethod = 'M-Pesa Escrow',
  mpesaRef = '',
  status = 'COMPLETED'
}) {
  return {
    id: `txn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    txCode: generateTransactionCode(
      type === 'WALLET_WITHDRAWAL'
        ? 'STW'
        : type === 'REFUND_TO_WALLET'
        ? 'STR'
        : 'STE'
    ),
    type,
    orderId,
    accountId,
    accountName,
    shopId,
    shopName,
    amountKes: Math.max(0, Number(amountKes || 0)),
    paymentMethod,
    mpesaRef: mpesaRef || generateTransactionCode('MP'),
    status,
    createdAt: new Date().toISOString()
  };
}