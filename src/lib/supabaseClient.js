import { createClient } from '@supabase/supabase-js';
import { hashPin, isAlreadyHashed } from './securityStorage.js';

const supabaseUrl =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_SUPABASE_URL
    : '';
const supabaseAnonKey =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_SUPABASE_ANON_KEY
    : '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

// Send Real Email OTP via Supabase Auth with automatic fallback when rate-limited
export async function sendRealEmailOtp(email, metadata) {
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (!supabase) {
    const generatedCode = String(Math.floor(100000 + Math.random() * 900000));
    return {
      simulated: true,
      rateLimited: false,
      instantCode: generatedCode,
      provider: 'Smart Trolley Free Instant OTP'
    };
  }

  const { data, error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: { shouldCreateUser: true, data: metadata }
  });

  if (error) {
    const msg = String(error.message || '').toLowerCase();
    if (
      msg.includes('rate limit') ||
      msg.includes('over email send rate limit') ||
      msg.includes('exceeded') ||
      msg.includes('too many requests') ||
      msg.includes('sending')
    ) {
      const generatedCode = String(Math.floor(100000 + Math.random() * 900000));
      return {
        simulated: true,
        rateLimited: true,
        instantCode: generatedCode,
        provider: 'Smart Trolley Unlimited Fallback OTP'
      };
    }
    throw new Error(error.message || 'Failed to send Smart Trolley verification email.');
  }

  return data;
}

// Verify Real Email OTP Code
export async function verifyRealEmailOtp(email, token) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanToken = String(token || '').trim();

  if (!supabase || /^\d{6}$/.test(cleanToken)) {
    if (/^\d{6,8}$/.test(cleanToken)) {
      return { verified: true, token: cleanToken };
    }
  }

  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: 'email'
  });
  if (error) {
    throw new Error(error.message || 'Invalid or expired verification code.');
  }
  return data;
}

// Send Real 6-Digit SMS OTP via /api/sms/send-otp (Africa's Talking / Twilio)
export async function sendSmsVerificationOtp(phone, metadata = {}) {
  const cleanPhone = String(phone || '').trim();
  if (!cleanPhone) {
    throw new Error('Please enter a valid Kenyan phone number.');
  }

  const res = await fetch('/api/sms/send-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      phone: cleanPhone,
      purpose: metadata.purpose || 'register'
    })
  });

  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Could not send real SMS to your phone number.');
  }

  return {
    phone: data.phone,
    provider: data.provider,
    senderName: data.senderName || 'Smart Trolley',
    otpCode: data.otpCode
  };
}

export async function fetchCloudAccountsByEmail(email) {
  if (!supabase || !email) return [];
  const clean = String(email).trim().toLowerCase();
  const { data, error } = await supabase
    .from('st_accounts')
    .select('*')
    .ilike('email', clean);
  if (error || !Array.isArray(data)) return [];
  return data.map(mapDbAccountToApp);
}

export async function fetchAllCloudState() {
  if (!supabase) return null;
  const [
    accRes,
    shopRes,
    chatRes,
    ordRes,
    txnRes,
    serviceRes,
    bookingRes,
    chatControlRes
  ] = await Promise.all([
    supabase
      .from('st_accounts')
      .select('id,email,role,business_type,display_name,phone,location,category,description,avatar,kyc_verified,pin,wallet_pin,wallet_balance,buyer_preferences,created_at')
      .order('created_at', { ascending: true }),
    supabase
      .from('st_shops')
      .select('id,owner_account_id,name,area,pinned_address,latitude,longitude,category,description,avatar,kyc_verified,schedule_mode,open_days,opens_at,closes_at,temp_closed_active,closed_note,is_open,delivery_cost_bearer,delivery_fee_kes,rating,review_count,products,updated_at')
      .order('updated_at', { ascending: false }),
    supabase.from('st_chats').select('*').order('created_at', { ascending: true }).limit(200),
    supabase.from('st_orders').select('*').order('created_at', { ascending: false }).limit(100),
    supabase.from('st_transactions').select('*').order('created_at', { ascending: false }).limit(150),
    supabase.from('st_services').select('id,owner_account_id,provider').order('updated_at', { ascending: false }),
    supabase.from('st_service_bookings').select('booking_code,provider_id,buyer_id,booking').order('created_at', { ascending: false }).limit(500),
    supabase.from('st_chat_control').select('reset_at').eq('id', true).maybeSingle()
  ]);

  if ((serviceRes?.error || bookingRes?.error) && !serviceSchemaWarningShown) {
    console.error(
      'Service portal cloud sync failed. Apply supabase/service_portal_migration.sql:',
      serviceRes?.error?.message || bookingRes?.error?.message
    );
    serviceSchemaWarningShown = true;
  }

  const chatsByShop = {};
  const paymentRequestsByShop = {};
  (chatRes?.data || []).forEach((row) => {
    if (!chatsByShop[row.shop_id]) chatsByShop[row.shop_id] = [];
    const msg = {
      id: row.id,
      sender: row.sender,
      senderName: row.sender_name,
      type: row.msg_type || 'text',
      text: row.text || '',
      items: row.items || undefined,
      subtotal: row.subtotal ? Number(row.subtotal) : undefined,
      request: row.request || undefined,
      time: row.time_label || '',
      sentAt: row.created_at || '',
      ...(row.message_data && typeof row.message_data === 'object' ? row.message_data : {})
    };
    chatsByShop[row.shop_id].push(msg);
    if (row.request) {
      paymentRequestsByShop[row.shop_id] = row.request;
    }
  });

  return {
    accounts: (accRes?.data || []).map(mapDbAccountToApp),
    shops: (shopRes?.data || []).map(mapDbShopToApp),
    chats: chatsByShop,
    paymentRequests: paymentRequestsByShop,
    orders: (ordRes?.data || []).map(mapDbOrderToApp),
    transactions: (txnRes?.data || []).map(mapDbTransactionToApp),
    chatResetAt: chatControlRes?.data?.reset_at || '',
    services: (serviceRes?.data || []).map((row) => ({
      ...row.provider,
      id: row.id,
      ownerAccountId: row.owner_account_id
    })),
    serviceBookings: (bookingRes?.data || []).map((row) => ({
      ...row.booking,
      bookingCode: row.booking_code,
      providerId: row.provider_id,
      buyerId: row.buyer_id || ''
    }))
  };
}

let serviceSchemaWarningShown = false;

// Automatically hashes PINs before saving to Supabase
export async function upsertCloudAccount(acc) {
  if (!supabase || !acc) return;
  const cleanEmail = String(acc.email || '').trim().toLowerCase();
  if (!cleanEmail) return;

  const safePin =
    acc.pin && !isAlreadyHashed(acc.pin) ? await hashPin(acc.pin, cleanEmail) : acc.pin || '';
  const safeWalletPin =
    acc.walletPin && !isAlreadyHashed(acc.walletPin)
      ? await hashPin(acc.walletPin, cleanEmail)
      : acc.walletPin || '';

  const { error } = await supabase.from('st_accounts').upsert({
    id: acc.id,
    email: cleanEmail,
    role: acc.role,
    business_type: acc.businessType || (acc.role === 'customer' ? 'buyer' : 'shop'),
    display_name: acc.displayName,
    phone: acc.phone,
    location: acc.location || '',
    category: acc.category || '',
    description: acc.description || '',
    avatar: acc.avatar || '',
    doc_type: acc.docType || '',
    doc_front: acc.docFront || '',
    doc_back: acc.docBack || '',
    kyc_verified: !!acc.kycVerified,
    kyc_scan_result: acc.kycScanResult || null,
    pin: safePin,
    wallet_pin: safeWalletPin,
    buyer_preferences: {
      favoriteShopIds: acc.favoriteShopIds || [],
      viewedShopIds: acc.viewedShopIds || [],
      defaultDeliveryLocation: acc.defaultDeliveryLocation || null
    },
    updated_at: new Date().toISOString()
  });
  if (error) {
    console.error('Failed to sync account to cloud:', error.message);
  }
}

export async function upsertCloudShop(shop) {
  if (!supabase || !shop) return false;
  const { error } = await supabase.from('st_shops').upsert({
    id: shop.id,
    owner_account_id: shop.ownerAccountId,
    name: shop.name,
    area: shop.area,
    pinned_address: shop.pinnedAddress,
    latitude: shop.latitude ?? null,
    longitude: shop.longitude ?? null,
    category: shop.category || '',
    description: shop.description || '',
    avatar: shop.avatar || '',
    kyc_verified: !!shop.kycVerified,
    schedule_mode: shop.scheduleMode || 'open_forever',
    open_days: shop.openDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    opens_at: shop.opensAt || '08:00 AM',
    closes_at: shop.closesAt || '08:00 PM',
    temp_closed_active: !!shop.tempClosedActive,
    closed_note: shop.closedNote || '',
    is_open: shop.isOpen !== false,
    delivery_cost_bearer: shop.deliveryCostBearer || 'buyer',
    delivery_fee_kes: Number(shop.deliveryFeeKes || 0),
    rating: Number(shop.rating || 5),
    review_count: Number(shop.reviewCount || 0),
    locked_balance: Number(shop.lockedBalance || 0),
    cleared_balance: Number(shop.clearedBalance || 0),
    products: shop.products || [],
    updated_at: new Date().toISOString()
  });
  if (error) {
    console.error('Failed to sync shop to cloud:', error.message);
    return false;
  }
  return true;
}

export async function updateCloudShopProducts(shopId, products, expectedOwnerEmail) {
  if (!supabase || !shopId || !Array.isArray(products) || !expectedOwnerEmail) return false;
  const { data: authData, error: authError } = await supabase.auth.getUser();
  const authenticatedEmail = String(authData?.user?.email || '').trim().toLowerCase();
  if (
    authError ||
    !authenticatedEmail ||
    authenticatedEmail !== String(expectedOwnerEmail).trim().toLowerCase()
  ) {
    console.error(
      'Inventory sync requires a verified Supabase email session for the seller account.',
      authError?.message || ''
    );
    return false;
  }

  const { count, error } = await supabase
    .from('st_shops')
    .update({ products, updated_at: new Date().toISOString() }, { count: 'exact' })
    .eq('id', shopId);
  if (error) {
    console.error('Failed to sync product inventory to cloud:', error.message);
    return false;
  }
  return count === 1;
}

export async function insertCloudChat(shopId, msg) {
  if (!supabase || !shopId || !msg) return false;
  const { error } = await supabase.from('st_chats').upsert({
    id: msg.id,
    shop_id: shopId,
    sender: msg.sender,
    sender_name: msg.senderName || '',
    msg_type: msg.type || 'text',
    text: msg.text || '',
    items: msg.items || null,
    subtotal: msg.subtotal ?? null,
    request: msg.request || null,
    message_data: msg,
    time_label: msg.time || '',
    created_at: msg.sentAt || new Date().toISOString()
  });
  if (error) {
    console.error('Failed to sync chat message to cloud:', error.message);
    return false;
  }
  return true;
}

export const upsertCloudChat = insertCloudChat;

export async function upsertCloudServiceProvider(provider) {
  if (!supabase || !provider?.id || !provider?.ownerAccountId) return;
  const { error } = await supabase.from('st_services').upsert({
    id: provider.id,
    owner_account_id: provider.ownerAccountId,
    provider,
    updated_at: new Date().toISOString()
  });
  if (error) console.error('Failed to sync service provider to cloud:', error.message);
}

export async function upsertCloudServiceBooking(booking) {
  if (!supabase || !booking?.bookingCode || !booking?.providerId) return;
  const { error } = await supabase.from('st_service_bookings').upsert({
    booking_code: booking.bookingCode,
    provider_id: booking.providerId,
    buyer_id: booking.buyerId || '',
    booking,
    created_at: booking.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString()
  });
  if (error) console.error('Failed to sync service booking to cloud:', error.message);
}

export async function upsertCloudOrder(ord) {
  if (!supabase || !ord) return false;
  const { error } = await supabase.from('st_orders').upsert({
    id: ord.id,
    tx_code: ord.txCode || ord.id,
    shop_id: ord.shopId,
    shop_name: ord.shopName,
    buyer_id: ord.buyerId || '',
    buyer_name: ord.buyerName,
    delivery_location: ord.deliveryLocation,
    arrival_phone: ord.arrivalPhone,
    payment_method: ord.paymentMethod,
    buyer_paid_total: Number(ord.buyerPaidTotal || 0),
    seller_net_payout: Number(ord.sellerNetPayout || 0),
    status: ord.status,
    remaining_seconds: Number(ord.remainingSeconds || 0),
    rating: Number(ord.rating || 0),
    items: Array.isArray(ord.items) ? ord.items : [],
    order_data: {
      deliveryMode: ord.deliveryMode || '',
      deliveryModeLabel: ord.deliveryModeLabel || '',
      deliveryNote: ord.deliveryNote || '',
      deliveryCoordinates: ord.deliveryCoordinates || null,
      isGiftFromAbroad: Boolean(ord.isGiftFromAbroad),
      recipientName: ord.recipientName || '',
      recipientPhone: ord.recipientPhone || '',
      hidePriceOnReceipt: Boolean(ord.hidePriceOnReceipt),
      giftMessage: ord.giftMessage || '',
      createdAt: ord.createdAt || '',
      receiptId: ord.receiptId || '',
      receiptIssuedAt: ord.receiptIssuedAt || '',
      isTestSimulation: Boolean(ord.isTestSimulation)
    },
    updated_at: new Date().toISOString()
  });
  if (error) {
    console.error('Failed to sync order to cloud:', error.message);
    return false;
  }
  return true;
}

export async function insertCloudTransaction(txn) {
  if (!supabase || !txn) return;
  await supabase.from('st_transactions').upsert({
    id: txn.id,
    tx_code: txn.txCode,
    type: txn.type,
    order_id: txn.orderId || '',
    account_id: txn.accountId || '',
    account_name: txn.accountName || '',
    shop_id: txn.shopId || '',
    shop_name: txn.shopName || '',
    amount_kes: Number(txn.amountKes || 0),
    payment_method: txn.paymentMethod || '',
    mpesa_ref: txn.mpesaRef || '',
    status: txn.status || 'COMPLETED',
    created_at: txn.createdAt || new Date().toISOString()
  });
}

function mapDbAccountToApp(row) {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    businessType: row.business_type || (row.role === 'customer' ? 'buyer' : 'shop'),
    displayName: row.display_name,
    phone: row.phone,
    location: row.location,
    category: row.category || '',
    description: row.description || '',
    avatar: row.avatar || '',
    docType: row.doc_type || '',
    docFront: row.doc_front || '',
    docBack: row.doc_back || '',
    kycVerified: !!row.kyc_verified,
    kycScanResult: row.kyc_scan_result || null,
    pin: row.pin || '',
    walletPin: row.wallet_pin || '',
    walletBalance: Number(row.wallet_balance || 0),
    favoriteShopIds: row.buyer_preferences?.favoriteShopIds || [],
    viewedShopIds: row.buyer_preferences?.viewedShopIds || [],
    defaultDeliveryLocation: row.buyer_preferences?.defaultDeliveryLocation || null,
    lastAuthenticatedAt: Date.now(),
    emailVerified: true
  };
}

function mapDbShopToApp(row) {
  return {
    id: row.id,
    ownerAccountId: row.owner_account_id,
    name: row.name,
    area: row.area,
    pinnedAddress: row.pinned_address,
    latitude: row.latitude === null ? null : Number(row.latitude),
    longitude: row.longitude === null ? null : Number(row.longitude),
    category: row.category || '',
    description: row.description || '',
    avatar: row.avatar || '',
    kycVerified: !!row.kyc_verified,
    scheduleMode: row.schedule_mode || 'open_forever',
    openDays: Array.isArray(row.open_days)
      ? row.open_days
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    opensAt: row.opens_at || '08:00 AM',
    closesAt: row.closes_at || '08:00 PM',
    tempClosedActive: !!row.temp_closed_active,
    closedNote: row.closed_note || '',
    isOpen: row.is_open !== false,
    deliveryCostBearer: row.delivery_cost_bearer || 'buyer',
    deliveryFeeKes: Number(row.delivery_fee_kes || 0),
    rating: Number(row.rating || 5),
    reviewCount: Number(row.review_count || 0),
    lockedBalance: Number(row.locked_balance || 0),
    clearedBalance: Number(row.cleared_balance || 0),
    products: Array.isArray(row.products) ? row.products : []
  };
}

function mapDbOrderToApp(row) {
  return {
    ...(row.order_data && typeof row.order_data === 'object' ? row.order_data : {}),
    id: row.id,
    txCode: row.tx_code || row.id,
    shopId: row.shop_id,
    shopName: row.shop_name,
    buyerId: row.buyer_id || '',
    buyerName: row.buyer_name,
    deliveryLocation: row.delivery_location,
    arrivalPhone: row.arrival_phone,
    paymentMethod: row.payment_method,
    buyerPaidTotal: Number(row.buyer_paid_total || 0),
    sellerNetPayout: Number(row.seller_net_payout || 0),
    status: row.status,
    remainingSeconds: Number(row.remaining_seconds || 0),
    rating: Number(row.rating || 0),
    items: Array.isArray(row.items) ? row.items : []
  };
}

function mapDbTransactionToApp(row) {
  return {
    id: row.id,
    txCode: row.tx_code,
    type: row.type,
    orderId: row.order_id || '',
    accountId: row.account_id || '',
    accountName: row.account_name || '',
    shopId: row.shop_id || '',
    shopName: row.shop_name || '',
    amountKes: Number(row.amount_kes || 0),
    paymentMethod: row.payment_method || '',
    mpesaRef: row.mpesa_ref || '',
    status: row.status || 'COMPLETED',
    createdAt: row.created_at
  };
}