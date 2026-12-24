export function normalizeIdentityKey(emailOrPhone = '') {
  return String(emailOrPhone || '').trim().toLowerCase();
}

export function createIsolatedWorkspaceState(identity = '') {
  const key = normalizeIdentityKey(identity) || 'default-account';
  return {
    identityKey: key,
    activeRole: 'seller', // 'seller' | 'provider' | 'buyer'
    profiles: {
      seller: {
        role: 'seller',
        shopName: 'My Seller Shop',
        products: [],
        orders: [],
        walletBalance: 0,
        lockedBalance: 0
      },
      provider: {
        role: 'provider',
        businessName: 'My Service & Hotel Hub',
        services: [],
        bookings: [],
        walletBalance: 0,
        lockedBalance: 0
      },
      buyer: {
        role: 'buyer',
        cart: {},
        orders: [],
        bookings: [],
        receipts: [],
        walletBalance: 0
      }
    },
    notifications: []
  };
}

export function pushNotification(notifications = [], event) {
  const entry = {
    id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: event.type || 'order', // 'order' | 'delivery' | 'payment' | 'refund' | 'booking'
    title: event.title || 'Update',
    body: event.body || '',
    audience: event.audience || 'all', // 'seller' | 'provider' | 'buyer' | 'all'
    read: false,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
  return [entry, ...notifications];
}

export function buildReceiptMessage({
  receiptId,
  fromRole,
  toRole,
  shopName,
  items = [],
  total = 0,
  paymentRef = '',
  note = ''
}) {
  const lines = items.map((i) => `${i.qty || 1}x ${i.name} — KES ${Number(i.price || 0).toLocaleString()}`);
  return {
    type: 'receipt',
    receiptId: receiptId || `RCP-${Date.now().toString().slice(-6)}`,
    fromRole,
    toRole,
    shopName,
    paymentRef: paymentRef || `MPESA-${Date.now().toString().slice(-5)}`,
    total: Number(total || 0),
    items,
    text: [
      `🧾 OFFICIAL RECEIPT (${receiptId || 'SMART-TROLLEY'})`,
      `From: ${shopName} (${fromRole})`,
      ...lines,
      `Paid Total: KES ${Number(total || 0).toLocaleString()}`,
      paymentRef ? `Ref: ${paymentRef}` : '',
      note ? `Note: ${note}` : ''
    ]
      .filter(Boolean)
      .join('\n')
  };
}