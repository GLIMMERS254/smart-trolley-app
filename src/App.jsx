import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import Navbar from './components/Navbar.jsx';
import InstallAppBanner from './components/InstallAppBanner.jsx';
import AuthPortal, { getPortalMode } from './auth/AuthPortal.jsx';
import BuyerWorkspace from './buyer/BuyerWorkspace.jsx';
import SellerWorkspace from './seller/SellerWorkspace.jsx';
import AdminPanel from './admin/AdminPanel.jsx';
import CheckoutModal from './components/CheckoutModal.jsx';
import TermsModal from './components/TermsModal.jsx';
import { formatKES } from './lib/formatters.js';
import {
  verifyPin,
  generateTransactionCode,
  createTransactionRecord
} from './lib/securityStorage.js';
import {
  WALLET_ACTIONS_ENABLED,
  WALLET_SIMULATION_MODE
} from './lib/financialMode.js';
import {
  supabase,
  isSupabaseConfigured,
  fetchAllCloudState,
  upsertCloudAccount,
  upsertCloudShop,
  updateCloudShopProducts,
  upsertCloudServiceProvider,
  upsertCloudServiceBooking,
  insertCloudChat,
  upsertCloudChat,
  upsertCloudOrder,
  insertCloudTransaction
} from './lib/supabaseClient.js';
import {
  primeNotificationAudio,
  playNotificationTone,
  requestSystemNotificationPermission,
  triggerSystemNotification
} from './lib/soundNotifier.js';

const STORAGE_KEY = 'smart_trolley_production_clean_v1';
const ACCOUNTS_BACKUP_KEY = 'smart_trolley_accounts_registry_v1';
const TONE_PREF_KEY = 'smart_trolley_notification_tone_v1';
const CHAT_RESET_PREF_KEY = 'smart_trolley_chat_reset_at_v1';
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function readSavedAccountsRegistry() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_BACKUP_KEY);
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSavedAccountsRegistry(list) {
  try {
    const slim = (list || []).map((a) => ({
      ...a,
      docFront: a.docFront ? 'uploaded' : '',
      docBack: a.docBack ? 'uploaded' : '',
      avatar: a.avatar && a.avatar.length > 40000 ? '' : a.avatar
    }));
    localStorage.setItem(ACCOUNTS_BACKUP_KEY, JSON.stringify(slim));
  } catch {
    // Ignore storage errors
  }
}

export default function App() {
  const portalMode = getPortalMode();
  const isProviderWeb = portalMode === 'provider';
  const isShopWeb = portalMode === 'seller' || isProviderWeb;
  const expectedMerchantType = isProviderWeb ? 'service_provider' : 'shop';
  const isAdminWeb =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('portal') === 'admin';

  const [accounts, setAccounts] = useState([]);
  const [currentAccountId, setCurrentAccountId] = useState(null);
  const [activeEmail, setActiveEmail] = useState('');
  const [showBuyerAuthModal, setShowBuyerAuthModal] = useState(false);
  const [pendingBuyerActionHint, setPendingBuyerActionHint] = useState('');
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [completionBanner, setCompletionBanner] = useState('');
  const completionReturnRef = useRef(null);

  const [shops, setShops] = useState([]);
  const [services, setServices] = useState([]);
  const shopsRef = useRef(shops);
  const servicesRef = useRef(services);
  shopsRef.current = shops;
  servicesRef.current = services;
  const [serviceBookings, setServiceBookings] = useState([]);
  const [cart, setCart] = useState({});
  const [chats, setChats] = useState({});
  const [paymentRequests, setPaymentRequests] = useState({});
  const [orders, setOrders] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [buyerWallet, setBuyerWallet] = useState(0);
  const [sellerLocked, setSellerLocked] = useState(0);
  const [sellerCleared, setSellerCleared] = useState(0);
  const [checkoutModal, setCheckoutModal] = useState(null);
  const [sellerSessionPinInput, setSellerSessionPinInput] = useState('');
  const checkoutProcessingRef = useRef(false);
  const [platformSettings, setPlatformSettings] = useState({
    feePercent: 2,
    broadcastBanner: ''
  });

  const [notificationTone] = useState(() => {
    try {
      return localStorage.getItem(TONE_PREF_KEY) || 'voice_chime';
    } catch {
      return 'voice_chime';
    }
  });
  const [liveAlertPopup, setLiveAlertPopup] = useState(null);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [typingByShop, setTypingByShop] = useState({});
  const [chatNavigationTarget, setChatNavigationTarget] = useState(null);
  const seenMessageIdsRef = useRef(new Set());
  const initialChatSyncDoneRef = useRef(false);
  const seenOrderIdsRef = useRef(new Set());
  const initialOrderSyncDoneRef = useRef(false);
  const seenReceiptIdsRef = useRef(new Set());
  const initialReceiptSyncDoneRef = useRef(false);
  const orderSyncAccountRef = useRef('');
  const realtimeChannelRef = useRef(null);
  const processedRefundsRef = useRef(new Set());

  const buildPrivateThreadKey = (shopId, buyerId) => {
    const cleanShop = String(shopId || '').trim();
    const cleanBuyer = String(buyerId || currentAccountId || 'guest').trim();
    if (!cleanShop) return 'default';
    return cleanShop.includes('::') ? cleanShop : `${cleanShop}::${cleanBuyer}`;
  };

  useEffect(() => {
    const unlock = () => {
      primeNotificationAudio();
      requestSystemNotificationPermission();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  useEffect(() => {
    if (!liveAlertPopup) return undefined;
    const t = setTimeout(() => setLiveAlertPopup(null), 8500);
    return () => clearTimeout(t);
  }, [liveAlertPopup]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setTypingByShop((prev) => {
        let changed = false;
        const next = { ...prev };
        Object.keys(next).forEach((sid) => {
          if (now - (next[sid]?.at || 0) > 3500) {
            delete next[sid];
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      const backupAccs = readSavedAccountsRegistry();
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        if (backupAccs.length > 0) setAccounts(backupAccs);
        return;
      }
      const d = JSON.parse(raw);
      const mergedMap = new Map();
      backupAccs.forEach((a) => a?.id && mergedMap.set(a.id, a));
      (Array.isArray(d.accounts) ? d.accounts : []).forEach((a) => {
        if (a?.id) mergedMap.set(a.id, a);
      });
      setAccounts(Array.from(mergedMap.values()));

      if (d.currentAccountId) setCurrentAccountId(d.currentAccountId);
      if (d.activeEmail) setActiveEmail(d.activeEmail);
      if (Array.isArray(d.shops)) setShops(d.shops);
      if (Array.isArray(d.services)) setServices(d.services);
      if (Array.isArray(d.serviceBookings)) setServiceBookings(d.serviceBookings);
      if (d.cart) setCart(d.cart);
      if (d.chats) {
        setChats(d.chats);
        Object.values(d.chats).forEach((list) => {
          (list || []).forEach((m) => m?.id && seenMessageIdsRef.current.add(m.id));
        });
      }
      if (d.paymentRequests) setPaymentRequests(d.paymentRequests);
      if (Array.isArray(d.orders)) setOrders(d.orders);
      if (Array.isArray(d.transactions)) setTransactions(d.transactions);
      if (Array.isArray(d.auditLogs)) setAuditLogs(d.auditLogs);
      if (typeof d.buyerWallet === 'number') setBuyerWallet(d.buyerWallet);
      if (typeof d.sellerLocked === 'number') setSellerLocked(d.sellerLocked);
      if (typeof d.sellerCleared === 'number') setSellerCleared(d.sellerCleared);
      if (d.platformSettings) setPlatformSettings(d.platformSettings);
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const handleOpenAlertDestination = (alertObj) => {
    if (!alertObj) return;
    const destTab = alertObj.targetTab || 'inbox';
    const destShopId = alertObj.shopId || '';

    setLiveAlertPopup(null);
    setUnreadChatCount(0);

    if (!isShopWeb && !currentAccountId) {
      setPendingBuyerActionHint('Sign in to view and reply to your message.');
      setShowBuyerAuthModal(true);
      return;
    }

    setChatNavigationTarget({
      tab: destTab,
      shopId: destShopId,
      nonce: Date.now()
    });
  };

  const triggerIncomingAlert = (latest, targetShopName, fallbackShopId = '') => {
    const myRole = isShopWeb ? 'seller' : 'buyer';
    const resolvedShopId = latest.shopId || fallbackShopId || '';
    const senderLabel = isShopWeb
      ? latest.senderName || 'Customer'
      : targetShopName || latest.senderName || 'Shop';

    const isOrderNotice =
      latest.type === 'order_paid_notice' ||
      latest.type === 'order_cancelled_notice' ||
      latest.type === 'rider_dispatch_notice';
    const targetTab = isOrderNotice || latest.type === 'receipt_notice' ? 'orders' : 'inbox';

    const alertTitle = isShopWeb
      ? latest.type === 'order_paid_notice'
        ? `Order Paid — ${senderLabel}`
        : latest.type === 'order_cancelled_notice'
        ? `Order Cancelled — ${senderLabel}`
        : latest.type === 'receipt_notice'
        ? `Receipt Ready — ${senderLabel}`
        : latest.type === 'media_attachment'
        ? `Photo from ${senderLabel}`
        : `Message from ${senderLabel}`
      : latest.type === 'order_cancelled_notice'
      ? `Order Cancelled — ${senderLabel}`
      : latest.type === 'receipt_notice'
      ? `Receipt Ready — ${senderLabel}`
      : latest.type === 'payment_link'
      ? `Discount / Payment Link from ${senderLabel}`
      : latest.type === 'rider_dispatch_notice'
      ? `Rider Dispatched — ${senderLabel}`
      : latest.type === 'media_attachment'
      ? `Photo from ${senderLabel}`
      : `Reply from ${senderLabel}`;

    const cleanBody =
      latest.text ||
      (latest.type === 'media_attachment'
        ? 'Photo attachment'
        : 'Tap to open in Smart Trolley');

    setUnreadChatCount((c) => c + 1);
    setLiveAlertPopup({
      id: latest.id,
      type: latest.type || '',
      shopId: resolvedShopId,
      targetTab,
      senderLabel,
      title: alertTitle,
      body: cleanBody,
      time: latest.time || 'now',
      orderId: latest.orderId || ''
    });
    playNotificationTone(notificationTone, myRole, `${alertTitle}. ${cleanBody}`);
    triggerSystemNotification(
      alertTitle,
      cleanBody,
      isShopWeb
        ? `/?portal=seller&openTab=${targetTab}&shopId=${encodeURIComponent(resolvedShopId)}`
        : `/?portal=buyer&openTab=${targetTab}&shopId=${encodeURIComponent(resolvedShopId)}`
    );
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const openTab = params.get('openTab');
    const shopId = params.get('shopId') || '';
    if (openTab) {
      setChatNavigationTarget({ tab: openTab, shopId, nonce: Date.now() });
    }
  }, []);

  useEffect(() => {
    if (orderSyncAccountRef.current === currentAccountId) return;
    orderSyncAccountRef.current = currentAccountId;
    seenOrderIdsRef.current.clear();
    initialOrderSyncDoneRef.current = false;
    seenReceiptIdsRef.current.clear();
    initialReceiptSyncDoneRef.current = false;
  }, [currentAccountId]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const syncFromCloud = async () => {
      try {
        const cloud = await fetchAllCloudState();
        if (!cloud) return;

        if (cloud.accounts.length > 0) {
          setAccounts((prev) => {
            const mergedMap = new Map(prev.map((a) => [a.id, a]));
            cloud.accounts.forEach((ca) => {
              const localAccount = mergedMap.get(ca.id);
              mergedMap.set(
                ca.id,
                WALLET_SIMULATION_MODE && localAccount
                  ? { ...ca, walletBalance: localAccount.walletBalance }
                  : ca
              );
            });
            return Array.from(mergedMap.values());
          });
        }

        if (cloud.shops.length > 0) {
          setShops((prev) => {
            const mergedMap = new Map(prev.map((s) => [s.id, s]));
            cloud.shops.forEach((cs) => {
              mergedMap.set(cs.id, cs);
            });
            return Array.from(mergedMap.values());
          });
        }
        let chatHistoryReset = false;
        if (cloud.chatResetAt) {
          let previousResetAt = '';
          try {
            previousResetAt = localStorage.getItem(CHAT_RESET_PREF_KEY) || '';
          } catch {
            chatHistoryReset = true;
          }
          if (previousResetAt !== cloud.chatResetAt) {
            chatHistoryReset = true;
            try {
              localStorage.setItem(CHAT_RESET_PREF_KEY, cloud.chatResetAt);
            } catch {
              console.error('Could not save the chat reset marker in this browser.');
            }
          }
        }
        if (chatHistoryReset) {
          setChats(cloud.chats || {});
          initialChatSyncDoneRef.current = true;
        }
        if (cloud.services?.length > 0) {
          setServices((prev) => {
            const merged = new Map((prev || []).map((provider) => [provider.id, provider]));
            cloud.services.forEach((provider) => merged.set(provider.id, provider));
            return Array.from(merged.values());
          });
        }
        if (cloud.serviceBookings?.length > 0) {
          setServiceBookings((prev) => {
            const merged = new Map((prev || []).map((booking) => [booking.bookingCode, booking]));
            cloud.serviceBookings.forEach((booking) => merged.set(booking.bookingCode, booking));
            return Array.from(merged.values());
          });
        }

        if (!chatHistoryReset && Object.keys(cloud.chats).length > 0) {
          setChats((prev) => {
            const merged = { ...prev };
            Object.entries(cloud.chats).forEach(([sid, cloudList]) => {
              const localMap = new Map((prev[sid] || []).map((m) => [m.id, m]));
              merged[sid] = (cloudList || []).map((cm) => {
                const localItem = localMap.get(cm.id);
                return {
                  ...localItem,
                  ...cm,
                  shopId: sid,
                  delivered: true,
                  read: Boolean(localItem?.read || cm.read),
                  readAt: localItem?.readAt || cm.readAt || ''
                };
              });
            });
            return merged;
          });

          const allCloudMsgs = Object.entries(cloud.chats).flatMap(([shopId, list]) =>
            (list || []).map((m) => ({ ...m, shopId }))
          );

          if (!initialChatSyncDoneRef.current) {
            allCloudMsgs.forEach((m) => m?.id && seenMessageIdsRef.current.add(m.id));
            initialChatSyncDoneRef.current = true;
          } else {
            const unseen = allCloudMsgs.filter((m) => m?.id && !seenMessageIdsRef.current.has(m.id));
            unseen.forEach((m) => seenMessageIdsRef.current.add(m.id));

            const myRole = isShopWeb ? 'seller' : 'buyer';
            const relevantIncoming = unseen.filter((m) => {
              if (m.sender === myRole) return false;
              const rawKey = String(m.shopId || '');
              const realShopId = rawKey.includes('::') ? rawKey.split('::')[0] : rawKey;
              const threadBuyerId = rawKey.includes('::') ? rawKey.split('::')[1] : '';
              if (isShopWeb) {
                const myShop = cloud.shops.find((s) => s.ownerAccountId === currentAccountId);
                return !myShop || realShopId === myShop.id;
              }
              return Boolean(currentAccountId && (!threadBuyerId || threadBuyerId === currentAccountId));
            });

            if (relevantIncoming.length > 0) {
              const latest = relevantIncoming[relevantIncoming.length - 1];
              const realShopId = String(latest.shopId || '').split('::')[0];
              const targetShop = cloud.shops.find((s) => s.id === realShopId);
              triggerIncomingAlert(latest, targetShop?.name, latest.shopId);
            }
          }
        }
        if (Object.keys(cloud.paymentRequests).length > 0) {
          setPaymentRequests(cloud.paymentRequests);
        }
        if (cloud.orders.length > 0) {
          setOrders((prev) => {
            const merged = new Map(prev.map((order) => [order.id, order]));
            cloud.orders.forEach((order) => merged.set(order.id, order));
            return Array.from(merged.values());
          });
        }
        const myShop = cloud.shops.find((shop) => shop.ownerAccountId === currentAccountId);
        const sellerOrders = isShopWeb && myShop
          ? cloud.orders.filter((order) => order.shopId === myShop.id)
          : [];
        if (!initialOrderSyncDoneRef.current) {
          sellerOrders.forEach((order) => seenOrderIdsRef.current.add(order.id));
          initialOrderSyncDoneRef.current = true;
        } else {
          const newOrders = sellerOrders.filter((order) => !seenOrderIdsRef.current.has(order.id));
          newOrders.forEach((order) => seenOrderIdsRef.current.add(order.id));
          const latestOrder = newOrders[newOrders.length - 1];
          if (latestOrder) {
            triggerIncomingAlert(
              {
                id: `order-${latestOrder.id}`,
                type: 'order_paid_notice',
                orderId: latestOrder.id,
                shopId: latestOrder.shopId,
                senderName: latestOrder.buyerName,
                text: `${latestOrder.isTestSimulation ? 'TEST ONLY — no real payment. ' : ''}New order ${latestOrder.id}. Open Orders to view delivery details and issue a receipt.`,
                time: latestOrder.createdAt || 'now'
              },
              latestOrder.shopName,
              latestOrder.shopId
            );
          }
        }
        const buyerOrders = !isShopWeb && currentAccountId
          ? cloud.orders.filter((order) => order.buyerId === currentAccountId)
          : [];
        const issuedReceipts = buyerOrders.filter((order) => order.receiptIssuedAt && order.receiptId);
        if (!initialReceiptSyncDoneRef.current) {
          issuedReceipts.forEach((order) => seenReceiptIdsRef.current.add(order.id));
          initialReceiptSyncDoneRef.current = true;
        } else {
          const newlyIssuedReceipts = issuedReceipts.filter(
            (order) => !seenReceiptIdsRef.current.has(order.id)
          );
          newlyIssuedReceipts.forEach((order) => seenReceiptIdsRef.current.add(order.id));
          const latestReceipt = newlyIssuedReceipts[newlyIssuedReceipts.length - 1];
          if (latestReceipt) {
            triggerIncomingAlert(
              {
                id: `receipt-${latestReceipt.id}`,
                type: 'receipt_notice',
                orderId: latestReceipt.id,
                shopId: latestReceipt.shopId,
                senderName: latestReceipt.shopName,
                text: `Your electronic receipt ${latestReceipt.receiptId} is ready. Open Orders to view the order and receipt details.`,
                time: latestReceipt.receiptIssuedAt
              },
              latestReceipt.shopName,
              latestReceipt.shopId
            );
          }
        }
        if (cloud.transactions?.length > 0) {
          setTransactions((prev) => {
            const merged = new Map(
              cloud.transactions.map((transaction) => [transaction.id, transaction])
            );
            if (WALLET_SIMULATION_MODE) {
              prev.forEach((transaction) => merged.set(transaction.id, transaction));
            }
            return Array.from(merged.values());
          });
        }
      } catch {
        // Ignore transient sync errors
      }
    };

    syncFromCloud();
    const cloudPollInterval = setInterval(syncFromCloud, 10000);

    const channel = supabase
      .channel('smart-trolley-buyer-shop-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'st_accounts' }, syncFromCloud)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'st_shops' }, syncFromCloud)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'st_chats' }, syncFromCloud)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'st_services' }, syncFromCloud)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'st_service_bookings' }, syncFromCloud)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'st_orders' }, syncFromCloud)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'st_transactions' },
        syncFromCloud
      )
      .on('broadcast', { event: 'instant_chat' }, ({ payload }) => {
        if (!payload?.shopId || !payload?.msg) return;
        const { shopId, msg } = payload;
        const myRole = isShopWeb ? 'seller' : 'buyer';
        const threadBuyerId = String(shopId).includes('::') ? String(shopId).split('::')[1] : '';

        if (!isShopWeb && threadBuyerId && currentAccountId && threadBuyerId !== currentAccountId) {
          return;
        }

        setTypingByShop((prev) => {
          const copy = { ...prev };
          delete copy[shopId];
          return copy;
        });

        setChats((prev) => {
          const list = prev[shopId] || [];
          if (list.some((x) => x.id === msg.id)) return prev;
          return {
            ...prev,
            [shopId]: [...list, { ...msg, shopId, delivered: true, read: false }]
          };
        });

        if (msg.sender !== myRole && !seenMessageIdsRef.current.has(msg.id)) {
          seenMessageIdsRef.current.add(msg.id);
          triggerIncomingAlert({ ...msg, shopId }, msg.shopName, shopId);
        }
      })
      .on('broadcast', { event: 'typing_status' }, ({ payload }) => {
        if (!payload?.shopId || !payload?.role) return;
        const myRole = isShopWeb ? 'seller' : 'buyer';
        if (payload.role === myRole) return;
        setTypingByShop((prev) => ({
          ...prev,
          [payload.shopId]: {
            role: payload.role,
            senderName: payload.senderName || (payload.role === 'buyer' ? 'Buyer' : 'Shop'),
            at: Date.now()
          }
        }));
      })
      .on('broadcast', { event: 'messages_read' }, ({ payload }) => {
        if (!payload?.shopId || !payload?.readerRole) return;
        const { shopId, readerRole } = payload;
        const readAt = payload.readAt || new Date().toISOString();
        setChats((prev) => {
          const list = prev[shopId] || [];
          if (list.length === 0) return prev;
          let changed = false;
          const updated = list.map((m) => {
            if (m.sender !== readerRole && !m.read) {
              changed = true;
              const readMessage = { ...m, delivered: true, read: true, readAt };
              void upsertCloudChat(shopId, readMessage);
              return readMessage;
            }
            return m;
          });
          return changed ? { ...prev, [shopId]: updated } : prev;
        });
      })
      .on('broadcast', { event: 'message_deleted' }, ({ payload }) => {
        if (!payload?.shopId || !payload?.messageId) return;
        const [businessId, buyerId = ''] = String(payload.shopId).split('::');
        if (isShopWeb) {
          const ownsShop = shopsRef.current.some(
            (shop) => shop.id === businessId && shop.ownerAccountId === currentAccountId
          );
          const ownsProvider = servicesRef.current.some(
            (provider) => provider.id === businessId && provider.ownerAccountId === currentAccountId
          );
          if (!ownsShop && !ownsProvider) return;
        } else if (buyerId !== currentAccountId) {
          return;
        }
        setChats((previous) => ({
          ...previous,
          [payload.shopId]: (previous[payload.shopId] || []).map((message) =>
            message.id === payload.messageId
              ? {
                  ...message,
                  type: 'deleted',
                  isDeletedForEveryone: true,
                  text: 'This message was deleted',
                  attachment: null,
                  items: null,
                  request: null,
                  subtotal: null
                }
              : message
          )
        }));
      })
      .subscribe();

    realtimeChannelRef.current = channel;

    return () => {
      clearInterval(cloudPollInterval);
      supabase.removeChannel(channel);
      realtimeChannelRef.current = null;
    };
  }, [isShopWeb, currentAccountId, notificationTone]);

  useEffect(() => {
    writeSavedAccountsRegistry(accounts);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          accounts,
          currentAccountId,
          activeEmail,
          shops,
          services,
          serviceBookings,
          cart,
          chats,
          paymentRequests,
          orders,
          transactions,
          auditLogs,
          buyerWallet,
          sellerLocked,
          sellerCleared,
          platformSettings
        })
      );
    } catch {
      // Ignore storage write errors
    }
  }, [
    accounts,
    currentAccountId,
    activeEmail,
    shops,
    services,
    serviceBookings,
    cart,
    chats,
    paymentRequests,
    orders,
    transactions,
    auditLogs,
    buyerWallet,
    sellerLocked,
    sellerCleared,
    platformSettings
  ]);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? '' : p)), 5000);
  };

  const recordTransaction = (txnPayload) => {
    const record = createTransactionRecord(txnPayload);
    setTransactions((prev) => [record, ...prev]);
    if (!WALLET_SIMULATION_MODE) insertCloudTransaction(record);
    return record;
  };

  const triggerSuccessRedirect = (label, returnHomeFn) => {
    completionReturnRef.current = returnHomeFn;
    setCompletionBanner(label || 'Completed Successfully');
  };

  const dismissSuccess = (goBack = false) => {
    setCompletionBanner('');
    const returnAction = completionReturnRef.current;
    completionReturnRef.current = null;
    if (!goBack) return;
    if (typeof returnAction === 'function') {
      returnAction();
      return;
    }
    setChatNavigationTarget({
      tab: isShopWeb ? 'studio' : 'market',
      nonce: Date.now()
    });
  };

  useEffect(() => {
    if (!WALLET_ACTIONS_ENABLED) return undefined;
    const t = setInterval(() => {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.status !== 'INSPECTION_WINDOW') return o;
          if (o.remainingSeconds <= 1) {
            setSellerLocked((b) => Math.max(0, b - o.sellerNetPayout));
            setSellerCleared((b) => b + o.sellerNetPayout);
            recordTransaction({
              type: WALLET_SIMULATION_MODE ? 'TEST_ESCROW_RELEASE' : 'ESCROW_RELEASE',
              orderId: o.id,
              shopId: o.shopId,
              shopName: o.shopName,
              amountKes: o.sellerNetPayout,
              paymentMethod: 'Auto-Release'
            });
            return { ...o, remainingSeconds: 0, status: 'RELEASED' };
          }
          return { ...o, remainingSeconds: o.remainingSeconds - 1 };
        })
      );
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const rawAccount =
    accounts.find((a) => a.id === currentAccountId) ||
    (activeEmail
      ? accounts.find(
          (a) =>
            (isShopWeb ? a.role === 'merchant' : a.role === 'customer') &&
            String(a.email || '').toLowerCase() === String(activeEmail).toLowerCase()
        )
      : null) ||
    null;

  const currentAccount =
    rawAccount &&
    ((isShopWeb &&
      rawAccount.role === 'merchant' &&
      (rawAccount.businessType || 'shop') === expectedMerchantType) ||
      (!isShopWeb && rawAccount.role === 'customer'))
      ? rawAccount
      : null;

  const requireBuyerAccount = (actionDescription = 'continue') => {
    if (currentAccount && currentAccount.role === 'customer') return true;
    setPendingBuyerActionHint(`Sign in or register to ${actionDescription}.`);
    setShowBuyerAuthModal(true);
    return false;
  };

  const handleRegisterAccount = (newAcc) => {
    const stampedAcc = { ...newAcc, lastAuthenticatedAt: Date.now() };
    setAccounts((prev) => {
      const next = [...prev.filter((a) => a.id !== stampedAcc.id), stampedAcc];
      writeSavedAccountsRegistry(next);
      return next;
    });
    setActiveEmail(stampedAcc.email);
    setCurrentAccountId(stampedAcc.id);
    upsertCloudAccount(stampedAcc);

    if (stampedAcc.role === 'merchant') {
      const shopId = `shop-${stampedAcc.id}`;
      const createdShop = {
        id: shopId,
        ownerAccountId: stampedAcc.id,
        name: stampedAcc.displayName,
        area: stampedAcc.location,
        pinnedAddress: stampedAcc.location,
        ownerPhone: stampedAcc.phone || '',
        category: stampedAcc.category || 'General Retail & Wholesale',
        description: stampedAcc.description || '',
        businessType: stampedAcc.businessType || 'shop',
        directPaybillInfo: '',
        avatar: stampedAcc.avatar || '',
        kycVerified: !!stampedAcc.kycVerified,
        kycDocType: stampedAcc.docType || '',
        kycSummary: stampedAcc.kycVerified
          ? stampedAcc.kycScanResult?.summary || 'Verified Business Document'
          : 'Unverified Seller',
        scheduleMode: 'open_forever',
        openDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        opensAt: '08:00 AM',
        closesAt: '08:00 PM',
        tempClosedActive: false,
        closedNote: 'Closed temporarily until further notice',
        isOpen: true,
        deliveryCostBearer: 'buyer',
        deliveryFeeKes: 150,
        rating: 5.0,
        reviewCount: 0,
        products: []
      };
      setShops((prev) => [createdShop, ...prev.filter((s) => s.id !== shopId)]);
      upsertCloudShop(createdShop);
    }
  };

  const handleResetPinForEmail = async (email, { sellerPin, walletPin }) => {
    const updatedList = accounts.map((acc) => {
      if (acc.email.toLowerCase() !== email.toLowerCase()) return acc;
      const updated = {
        ...acc,
        pin: acc.role === 'merchant' ? sellerPin : acc.pin,
        walletPin
      };
      upsertCloudAccount(updated);
      return updated;
    });
    setAccounts(updatedList);
  };

  const handleLoginSuccess = (acc) => {
    if (acc?.isBanned) {
      notify('This account has been suspended.');
      return;
    }
    const stamped = { ...acc, lastAuthenticatedAt: Date.now() };
    setAccounts((prev) => [...prev.filter((item) => item.id !== acc.id), stamped]);
    upsertCloudAccount(stamped);
    setActiveEmail(acc.email);
    setCurrentAccountId(acc.id);
    setShowBuyerAuthModal(false);
    setPendingBuyerActionHint('');
    requestSystemNotificationPermission();
    notify(`Signed in as ${acc.displayName}.`);
  };

  const handleLogOut = () => {
    setCurrentAccountId(null);
    setActiveEmail('');
    setCheckoutModal(null);
    notify('Logged out cleanly.');
  };

  const updateBuyerPreferences = (update) => {
    if (!currentAccount || currentAccount.role !== 'customer') return;
    const updatedAccount = { ...currentAccount, ...update };
    setAccounts((previous) =>
      previous.map((account) =>
        account.id === currentAccount.id ? updatedAccount : account
      )
    );
    void upsertCloudAccount(updatedAccount);
  };

  const handleSendChat = (shopOrThreadId, senderRole, payload) => {
    if (senderRole === 'buyer' && !requireBuyerAccount('message shops')) {
      return false;
    }
    const rawKey = String(shopOrThreadId || ownedSellerShop?.id || shops[0]?.id || 'default');
    const isComposite = rawKey.includes('::');
    const targetShopId = isComposite ? rawKey.split('::')[0] : rawKey;
    const threadKey = isComposite
      ? rawKey
      : senderRole === 'buyer'
      ? buildPrivateThreadKey(targetShopId, currentAccount?.id)
      : rawKey;
    const threadBuyerId = threadKey.includes('::') ? threadKey.split('::')[1] : '';
    const targetShopObj = shops.find((shop) => shop.id === targetShopId);
    const targetProvider = services.find((provider) => provider.id === targetShopId);

    if (senderRole === 'seller') {
      const isProviderAccount =
        isProviderWeb || currentAccount?.businessType === 'service_provider';
      const ownsShop =
        !isProviderAccount && targetShopObj?.ownerAccountId === currentAccount?.id;
      const ownsProvider =
        isProviderAccount && targetProvider?.ownerAccountId === currentAccount?.id;
      if (!isAdminWeb && !ownsShop && !ownsProvider) {
        notify('You can only reply from your own seller or service-provider portal.');
        return false;
      }

      const threadMessages = chats[threadKey] || [];
      const buyerStartedConversation = threadMessages.some(
        (message) =>
          message.sender === 'buyer' && message.buyerId === threadBuyerId
      );
      const buyerHasPurchased = orders.some(
        (order) => order.shopId === targetShopId && order.buyerId === threadBuyerId
      );
      const buyerHasBookedService =
        isProviderAccount &&
        serviceBookings.some(
          (booking) =>
            booking.providerId === targetShopId && booking.buyerId === threadBuyerId
        );
      if (
        !threadBuyerId ||
        (!buyerStartedConversation && !buyerHasPurchased && !buyerHasBookedService)
      ) {
        notify('Wait for the buyer to message, buy from your shop, or book your service before replying.');
        return false;
      }
    }

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const sentAt = new Date().toISOString();
    const msgId = `m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const senderPhone = currentAccount?.phone || '';

    const baseMsg = {
      id: msgId,
      shopId: threadKey,
      realShopId: targetShopId,
      buyerId: isComposite ? rawKey.split('::')[1] : currentAccount?.id || '',
      sender: senderRole,
      senderName:
        senderRole === 'seller'
          ? targetProvider?.name ||
            ownedSellerShop?.name ||
            currentAccount?.displayName ||
            'Shop'
          : currentAccount?.displayName || 'Buyer',
      senderPhone,
      shopName: targetShopObj?.name || targetProvider?.name || '',
      delivered: true,
      read: false,
      time,
      sentAt
    };

    const msgObj =
      typeof payload === 'string'
        ? { ...baseMsg, type: 'text', text: payload }
        : { ...baseMsg, ...payload };

    seenMessageIdsRef.current.add(msgObj.id);
    setChats((prev) => ({
      ...prev,
      [threadKey]: [...(prev[threadKey] || []), msgObj]
    }));

    if (realtimeChannelRef.current) {
      if (
        !WALLET_SIMULATION_MODE ||
        !['payment_link', 'order_confirmation', 'order_cancelled_notice'].includes(msgObj.type)
      ) {
        realtimeChannelRef.current.send({
          type: 'broadcast',
          event: 'instant_chat',
          payload: { shopId: threadKey, msg: msgObj }
        });
      }
    }
    if (
      !WALLET_SIMULATION_MODE ||
      !['payment_link', 'order_confirmation', 'order_cancelled_notice'].includes(msgObj.type)
    ) {
      insertCloudChat(threadKey, msgObj);
    }
    return true;
  };

  const handleIssueOrderReceipt = async (orderId) => {
    const order = orders.find((item) => item.id === orderId);
    if (
      !order?.buyerId ||
      !ownedSellerShop ||
      order.shopId !== ownedSellerShop.id
    ) {
      notify('Receipt unavailable: this order is not linked to your shop and a buyer account.');
      return false;
    }
    if (order.receiptIssuedAt && order.receiptId) {
      notify(`Receipt ${order.receiptId} has already been issued.`);
      return false;
    }
    const updatedOrder = {
      ...order,
      receiptId: order.txCode || order.id,
      receiptIssuedAt: new Date().toISOString()
    };
    const synced = await upsertCloudOrder(updatedOrder);
    if (isSupabaseConfigured && !synced) {
      notify('Receipt was not issued because the order could not be updated in Supabase.');
      return false;
    }
    setOrders((previous) =>
      previous.map((item) => item.id === orderId ? updatedOrder : item)
    );
    setLiveAlertPopup(null);
    notify(
      isSupabaseConfigured
        ? `Receipt ${updatedOrder.receiptId} issued. The buyer will see it in Orders and receive a notification.`
        : `Receipt ${updatedOrder.receiptId} saved locally; the buyer cannot receive it on another device without Supabase.`
    );
    return true;
  };

  const handleAdvanceOrder = (orderId, nextStatus, details = null) => {
    if (
      !WALLET_ACTIONS_ENABLED &&
      ['RELEASED', 'REFUNDED_TO_WALLET'].includes(nextStatus)
    ) {
      notify('Order payment release and wallet refunds are disabled.');
      return;
    }
    if (nextStatus === 'REFUNDED_TO_WALLET') {
      const order = orders.find((item) => item.id === orderId);
      if (!order) {
        notify('Refund failed: order could not be found.');
        return;
      }
      if (!isAdminWeb && (!isShopWeb || order.shopId !== ownedSellerShop?.id)) {
        notify('Only this order’s seller or a Smart Trolley admin can issue a refund.');
        return;
      }
      if (order.isDirectOffEscrow) {
        notify('Direct-to-seller payments are outside escrow and cannot be refunded to the app wallet.');
        return;
      }
      const sellerCanRefund = ['NEW_PAID_ORDER', 'SCHEDULED_FOR_OPENING'].includes(order.status);
      const adminCanRefund = !['RELEASED', 'REFUNDED_TO_WALLET'].includes(order.status);
      if (order.status === 'REFUNDED_TO_WALLET' || (isShopWeb && !sellerCanRefund) || (isAdminWeb && !adminCanRefund)) {
        notify('This order is not eligible for another refund.');
        return;
      }
      if (processedRefundsRef.current.has(orderId)) {
        notify('A refund has already been processed for this order.');
        return;
      }
      const buyerAccount =
        accounts.find((account) => account.id === order.buyerId) ||
        accounts.find(
          (account) =>
            account.role === 'customer' &&
            String(account.displayName || '').toLowerCase() ===
              String(order.buyerName || '').toLowerCase()
        );
      if (!buyerAccount) {
        notify('Refund failed: the buyer wallet account could not be found.');
        return;
      }

      processedRefundsRef.current.add(orderId);
      const refundAmount = Number(order.buyerPaidTotal || 0);
      const updatedBuyer = {
        ...buyerAccount,
        walletBalance: Number(buyerAccount.walletBalance || 0) + refundAmount
      };
      setAccounts((prev) =>
        prev.map((account) => (account.id === updatedBuyer.id ? updatedBuyer : account))
      );
      if (!WALLET_SIMULATION_MODE) void upsertCloudAccount(updatedBuyer);
      setSellerLocked((balance) => Math.max(0, balance - Number(order.sellerNetPayout || 0)));
      const refundTxn = recordTransaction({
        type: WALLET_SIMULATION_MODE ? 'TEST_REFUND_TO_WALLET' : 'REFUND_TO_WALLET',
        orderId: order.id,
        accountId: updatedBuyer.id,
        accountName: updatedBuyer.displayName || order.buyerName,
        shopId: order.shopId,
        shopName: order.shopName,
        amountKes: refundAmount,
        paymentMethod: 'Escrow refund to Smart Trolley wallet'
      });
      const updatedOrder = {
        ...order,
        status: 'REFUNDED_TO_WALLET',
        refundTransactionCode: refundTxn.txCode,
        refundReason: String(details?.reason || 'Seller could not fulfil the order').trim(),
        remainingSeconds: 0
      };
      setOrders((prev) => prev.map((item) => (item.id === orderId ? updatedOrder : item)));
      void upsertCloudOrder(updatedOrder);
      const privateThread = buildPrivateThreadKey(order.shopId, updatedBuyer.id);
      handleSendChat(privateThread, isShopWeb || isAdminWeb ? 'seller' : 'buyer', {
        type: 'order_cancelled_notice',
        text: `${WALLET_SIMULATION_MODE ? 'TEST SIMULATION — no money moved. ' : ''}Order ${order.id} refund ${WALLET_SIMULATION_MODE ? 'simulated' : 'processed'} for ${formatKES(refundAmount)}. Ref: ${refundTxn.txCode}. Reason: ${updatedOrder.refundReason}`
      });
      notify(
        WALLET_SIMULATION_MODE
          ? `TEST ONLY: simulated refund ${formatKES(refundAmount)} to ${updatedBuyer.displayName}. No money moved. Ref: ${refundTxn.txCode}`
          : `Refunded ${formatKES(refundAmount)} to ${updatedBuyer.displayName}’s wallet. Ref: ${refundTxn.txCode}`
      );
      triggerSuccessRedirect(
        WALLET_SIMULATION_MODE
          ? `TEST ONLY: refund simulation successful for ${formatKES(refundAmount)}. No money moved.`
          : `Refund successful for ${formatKES(refundAmount)}.`
      );
      return;
    }

    const updatedOrderTarget = orders.find((order) => order.id === orderId);
    if (!updatedOrderTarget) {
      notify('Order update failed: order could not be found.');
      return;
    }

    if (nextStatus === 'IN_TRANSIT' && details && updatedOrderTarget.buyerId) {
      const dispatchMessage = [
        `Delivery dispatched for order ${updatedOrderTarget.id}.`,
        `Rider: ${details.riderName || 'Not provided'}`,
        `Rider phone: ${details.riderPhone || 'Not provided'}`,
        `Vehicle / plate: ${details.riderPlate || 'Not provided'}`
      ].join('\n');
      handleSendChat(
        buildPrivateThreadKey(updatedOrderTarget.shopId, updatedOrderTarget.buyerId),
        'seller',
        { type: 'rider_dispatch_notice', orderId, text: dispatchMessage }
      );
      triggerSuccessRedirect(
        `Dispatch successful. The buyer has been notified in chat for order ${orderId}.`
      );
    } else {
      triggerSuccessRedirect(`Order update successful: ${nextStatus.replace(/_/g, ' ')}.`);
    }

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        if (nextStatus === 'RELEASED' && !o.isDirectOffEscrow) {
          setSellerLocked((b) => Math.max(0, b - o.sellerNetPayout));
          setSellerCleared((b) => b + o.sellerNetPayout);
          const relTxn = recordTransaction({
            type: WALLET_SIMULATION_MODE ? 'TEST_ESCROW_RELEASE' : 'ESCROW_RELEASE',
            orderId: o.id,
            shopId: o.shopId,
            shopName: o.shopName,
            amountKes: o.sellerNetPayout,
            paymentMethod: 'Buyer Confirmed Receipt'
          });
          notify(
            WALLET_SIMULATION_MODE
              ? `TEST ONLY: simulated release of ${formatKES(o.sellerNetPayout)} to ${o.shopName}. No money moved. Ref: ${relTxn.txCode}`
              : `Funds Released to ${o.shopName}! Ref: ${relTxn.txCode}`
          );
        } else if (nextStatus !== 'IN_TRANSIT') {
          notify(`Order updated to ${nextStatus.replace(/_/g, ' ')}.`);
        }
        const updatedOrd = {
          ...o,
          status: nextStatus,
          riderDispatchInfo:
            nextStatus === 'IN_TRANSIT' ? details || o.riderDispatchInfo || null : o.riderDispatchInfo || null,
          remainingSeconds: nextStatus === 'INSPECTION_WINDOW' ? 6 * 3600 : 0
        };
        void upsertCloudOrder(updatedOrd);
        return updatedOrd;
      })
    );
  };

  const ownedSellerShop =
    currentAccount?.role === 'merchant' &&
    !isProviderWeb &&
    currentAccount.businessType !== 'service_provider'
      ? shops.find((s) => s.ownerAccountId === currentAccount.id) || null
      : null;

  const enrichedShopsForBuyer = shops.map((s) => {
    if (s.ownerPhone) return s;
    const ownerAcc = accounts.find((a) => a.id === s.ownerAccountId);
    return ownerAcc?.phone ? { ...s, ownerPhone: ownerAcc.phone } : s;
  });

  const handleSaveShop = (patch) => {
    if (!currentAccount) return;
    if (isProviderWeb || currentAccount.businessType === 'service_provider') {
      notify('Use the Service Provider portal to manage your business profile.');
      return;
    }
    setShops((prev) => {
      if (ownedSellerShop) {
        const updated = { ...ownedSellerShop, ownerPhone: currentAccount.phone || '', ...patch };
        upsertCloudShop(updated);
        return prev.map((s) => (s.id === ownedSellerShop.id ? updated : s));
      }
      const created = {
        id: `shop-${currentAccount.id}`,
        ownerAccountId: currentAccount.id,
        ownerPhone: currentAccount.phone || '',
        rating: 5.0,
        reviewCount: 0,
        isOpen: true,
        scheduleMode: 'open_forever',
        openDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        opensAt: '08:00 AM',
        closesAt: '08:00 PM',
        tempClosedActive: false,
        closedNote: 'Closed temporarily until further notice',
        products: [],
        ...patch
      };
      upsertCloudShop(created);
      return [created, ...prev];
    });
    notify('Shop profile saved!');
  };

  const handleAddProduct = (prod) => {
    if (!ownedSellerShop) return;
    const updatedShop = {
      ...ownedSellerShop,
      products: [{ id: `prod-${Date.now()}`, ...prod }, ...ownedSellerShop.products]
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    upsertCloudShop(updatedShop);
    triggerSuccessRedirect(`"${prod.name}" published live!`);
  };

  const handleUpdateProduct = (prodId, patch) => {
    if (!ownedSellerShop) return;
    const updatedShop = {
      ...ownedSellerShop,
      products: ownedSellerShop.products.map((p) =>
        p.id === prodId ? { ...p, ...patch } : p
      )
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    upsertCloudShop(updatedShop);
    triggerSuccessRedirect('Product updated!');
  };

  const handleBulkUpdateProducts = (prodIds, transformFn) => {
    if (!ownedSellerShop || !Array.isArray(prodIds) || prodIds.length === 0) return;
    const idSet = new Set(prodIds);
    const updatedShop = {
      ...ownedSellerShop,
      products: ownedSellerShop.products.map((p) => (idSet.has(p.id) ? transformFn(p) : p))
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    upsertCloudShop(updatedShop);
    triggerSuccessRedirect(`Discounts applied to ${prodIds.length} products!`);
  };

  const handleDeleteProduct = (prodId) => {
    if (!ownedSellerShop) return;
    const updatedShop = {
      ...ownedSellerShop,
      products: ownedSellerShop.products.filter((p) => p.id !== prodId)
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    upsertCloudShop(updatedShop);
    notify('Product removed.');
  };

  const handleAdjustStock = async (prodId, delta) => {
    if (!ownedSellerShop) return;
    const prod = ownedSellerShop.products.find((p) => p.id === prodId);
    if (!prod) return;
    const nextStock = Math.max(0, Number(prod.stock || 0) + delta);
    const nextTier =
      nextStock <= 0 ? 'out' : nextStock <= 5 ? 'low' : nextStock < 25 ? 'medium' : 'large';
    const updatedShop = {
      ...ownedSellerShop,
      products: ownedSellerShop.products.map((p) =>
        p.id === prodId ? { ...p, stock: nextStock, stockTier: nextTier } : p
      )
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    const synced = await updateCloudShopProducts(updatedShop.id, updatedShop.products);
    if (isSupabaseConfigured && !synced) {
      notify('Stock changed on this device, but cloud sync failed. Buyers on other devices may still see the old stock.');
      return;
    }
    notify('Stock updated!');
  };

  const handleSetExactStock = async (prodId, exactQty) => {
    if (!ownedSellerShop) return;
    const target = Math.max(0, Math.floor(Number(exactQty)));
    const tier =
      target <= 0 ? 'out' : target <= 5 ? 'low' : target < 25 ? 'medium' : 'large';
    const updatedShop = {
      ...ownedSellerShop,
      products: ownedSellerShop.products.map((p) =>
        p.id === prodId ? { ...p, stock: target, stockTier: tier } : p
      )
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    const synced = await updateCloudShopProducts(updatedShop.id, updatedShop.products);
    if (isSupabaseConfigured && !synced) {
      notify('Stock changed on this device, but cloud sync failed. Buyers on other devices may still see the old stock.');
      return;
    }
    notify('Stock updated!');
  };

  const handleNotifyTyping = (shopOrThreadId, senderRole) => {
    const rawKey = String(shopOrThreadId || ownedSellerShop?.id || shops[0]?.id || '');
    const threadKey =
      rawKey.includes('::') || senderRole === 'seller'
        ? rawKey
        : buildPrivateThreadKey(rawKey, currentAccount?.id);
    if (!threadKey || !realtimeChannelRef.current) return;
    realtimeChannelRef.current.send({
      type: 'broadcast',
      event: 'typing_status',
      payload: {
        shopId: threadKey,
        role: senderRole,
        senderName:
          senderRole === 'seller'
            ? ownedSellerShop?.name || currentAccount?.displayName || 'Shop'
            : currentAccount?.displayName || 'Buyer'
      }
    });
  };

  const handleMarkChatRead = (shopOrThreadId, readerRole) => {
    const targetKey = String(shopOrThreadId || ownedSellerShop?.id || shops[0]?.id || '');
    if (!targetKey) return;

    setUnreadChatCount(0);
    setLiveAlertPopup(null);
    const readAt = new Date().toISOString();

    setChats((prev) => {
      const list = prev[targetKey] || [];
      let changed = false;
      const updated = list.map((m) => {
        if (m.sender !== readerRole && !m.read) {
          changed = true;
          const readMessage = { ...m, delivered: true, read: true, readAt };
          void upsertCloudChat(targetKey, readMessage);
          return readMessage;
        }
        return m;
      });
      return changed ? { ...prev, [targetKey]: updated } : prev;
    });

    if (realtimeChannelRef.current) {
      realtimeChannelRef.current.send({
        type: 'broadcast',
        event: 'messages_read',
        payload: { shopId: targetKey, readerRole, readAt }
      });
    }
  };

  const handleDeleteChatMessage = async (threadId, messageId, senderRole) => {
    if (!currentAccount || senderRole !== (isShopWeb ? 'seller' : 'buyer')) {
      notify('Only the message author can delete it for everyone.');
      return false;
    }
    const businessId = String(threadId).split('::')[0];
    const buyerId = String(threadId).split('::')[1] || '';
    const ownedProvider = services.find(
      (provider) => provider.ownerAccountId === currentAccount.id
    );
    const ownsConversation = isShopWeb
      ? businessId === ownedSellerShop?.id || businessId === ownedProvider?.id
      : buyerId === currentAccount.id;
    if (!ownsConversation) {
      notify('This conversation does not belong to your account.');
      return false;
    }
    const message = (chats[threadId] || []).find((item) => item.id === messageId);
    if (!message || message.sender !== senderRole || message.isDeletedForEveryone) {
      notify('This message is no longer available to delete.');
      return false;
    }
    const readAtMs = message.readAt ? new Date(message.readAt).getTime() : NaN;
    if (message.read && (!Number.isFinite(readAtMs) || Date.now() - readAtMs >= 10 * 60 * 1000)) {
      notify('Messages can only be deleted for everyone within 10 minutes of being read.');
      return false;
    }
    const updatedMessage = {
      id: message.id,
      shopId: threadId,
      sender: message.sender,
      senderName: message.senderName || '',
      senderPhone: message.senderPhone || '',
      time: message.time || '',
      sentAt: message.sentAt || '',
      read: Boolean(message.read),
      readAt: message.readAt || '',
      type: 'deleted',
      isDeletedForEveryone: true,
      text: 'This message was deleted',
      deletedAt: new Date().toISOString()
    };
    if (isSupabaseConfigured && !(await upsertCloudChat(threadId, updatedMessage))) {
      notify('Could not delete the message for everyone. Check Supabase chat-write access.');
      return false;
    }
    setChats((previous) => ({
      ...previous,
      [threadId]: (previous[threadId] || []).map((item) =>
        item.id === messageId ? updatedMessage : item
      )
    }));
    realtimeChannelRef.current?.send({
      type: 'broadcast',
      event: 'message_deleted',
      payload: { shopId: threadId, messageId }
    });
    return true;
  };

  const handlePushRequest = async (threadOrShopId, selectedItems, agreedTotal, sellerPinInput) => {
    if (!WALLET_ACTIONS_ENABLED) {
      notify('Purchases and payment links are disabled while wallet payments are unavailable.');
      return false;
    }
    if (!currentAccount) return false;
    const cleanTotal = Number(agreedTotal);
    if (
      !Number.isFinite(cleanTotal) ||
      cleanTotal <= 0 ||
      !Array.isArray(selectedItems) ||
      selectedItems.length === 0 ||
      selectedItems.some((item) => {
        const quantity = Number(item?.qty ?? 1);
        const lineTotal = Number(item?.lineTotal ?? 0);
        return (
          !Number.isFinite(quantity) ||
          quantity <= 0 ||
          !Number.isFinite(lineTotal) ||
          lineTotal < 0
        );
      })
    ) {
      notify('Payment link needs at least one product and a valid agreed total.');
      return false;
    }
    const realShopId = String(threadOrShopId || '').split('::')[0];
    const targetShop = shops.find((s) => s.id === realShopId) || ownedSellerShop;
    if (!targetShop) {
      notify('Could not find the shop for this payment link.');
      return false;
    }
    const isValidSellerPin = await verifyPin(sellerPinInput, currentAccount.pin, currentAccount.email);
    if (!isValidSellerPin) {
      notify('Invalid Seller 4-Digit Login PIN.');
      return false;
    }
    const cleanItems = selectedItems.map((item) => ({
      ...item,
      qty: Number(item.qty ?? 1),
      lineTotal: Number(item.lineTotal ?? 0)
    }));
    const fee =
      targetShop.deliveryCostBearer === 'buyer' ? Number(targetShop.deliveryFeeKes || 0) : 0;
    const txCode = generateTransactionCode('STL');
    const buyerId = String(threadOrShopId || '').split('::')[1] || '';
    const buyerAccount = accounts.find((account) => account.id === buyerId);
    const reqObj = {
      id: `REQ-${Math.floor(1000 + Math.random() * 9000)}`,
      txCode,
      shopId: targetShop.id,
      shopName: targetShop.name,
      buyerId,
      buyerName: buyerAccount?.displayName || 'Buyer',
      items: cleanItems,
      itemsSubtotal: cleanTotal,
      agreedTotal: cleanTotal + fee,
      status: 'PENDING_CUSTOMER_PAYMENT'
    };
    const sent = handleSendChat(threadOrShopId, 'seller', {
      type: 'payment_link',
      request: reqObj,
      text: `Discount / Payment Link [${txCode}] Ready (${formatKES(
        cleanTotal + fee
      )}): ${cleanItems.map((i) => `${i.qty}x ${i.name}`).join(', ')}`
    });
    if (!sent) return false;
    setPaymentRequests((prev) => ({
      ...prev,
      [targetShop.id]: reqObj
    }));
    notify(`Payment link [${txCode}] pushed to Buyer!`);
    return true;
  };

  const appFooter = (
    <footer className="fixed bottom-0 left-0 right-0 z-40 py-2 px-4 text-center text-[11px] font-semibold text-[#254a1c] border-t border-[#4d8c32]/20 bg-white/95 backdrop-blur-sm flex flex-wrap items-center justify-center gap-3">
      <span>@right reserved Raymond Mutua</span>
      <span>•</span>
      <button
        type="button"
        onClick={() => setTermsModalOpen(true)}
        className="text-[#4d8c32] hover:underline font-extrabold cursor-pointer"
      >
        Terms &amp; Conditions
      </button>
    </footer>
  );

  if (isAdminWeb) {
    return (
      <div className="min-h-screen flex flex-col pb-10">
        <AdminPanel
          accounts={accounts}
          shops={shops}
          orders={orders}
          transactions={transactions}
          chats={chats}
          platformSettings={platformSettings}
          onUpdatePlatformSettings={(nextSettings) => setPlatformSettings(nextSettings)}
          onVerifyShop={(shopId, verified) => {
            setShops((prev) =>
              prev.map((s) => {
                if (s.id !== shopId) return s;
                const updated = { ...s, kycVerified: verified };
                upsertCloudShop(updated);
                return updated;
              })
            );
            notify('Shop KYC status updated.');
          }}
          onToggleShopOpen={(shopId, openState) => {
            setShops((prev) =>
              prev.map((s) => {
                if (s.id !== shopId) return s;
                const updated = { ...s, isOpen: openState, tempClosedActive: !openState };
                upsertCloudShop(updated);
                return updated;
              })
            );
            notify('Shop availability updated.');
          }}
          onDeleteShopProduct={(shopId, prodId) => {
            setShops((prev) =>
              prev.map((s) => {
                if (s.id !== shopId) return s;
                const updated = {
                  ...s,
                  products: (s.products || []).filter((p) => p.id !== prodId)
                };
                upsertCloudShop(updated);
                return updated;
              })
            );
            notify('Listing removed.');
          }}
          onToggleAccountBan={(accId, banned) => {
            setAccounts((prev) =>
              prev.map((a) => {
                if (a.id !== accId) return a;
                const updated = { ...a, isBanned: banned };
                upsertCloudAccount(updated);
                return updated;
              })
            );
            notify(banned ? 'Account suspended.' : 'Account restored.');
          }}
          onReleaseOrder={(ordId) => handleAdvanceOrder(ordId, 'RELEASED')}
          onRefundOrder={(ordId) => handleAdvanceOrder(ordId, 'REFUNDED_TO_WALLET')}
          notify={notify}
        />
        <TermsModal open={termsModalOpen} onClose={() => setTermsModalOpen(false)} />
        {appFooter}
      </div>
    );
  }

  if (isShopWeb && !currentAccount) {
    return (
      <div className="min-h-screen flex flex-col pb-10">
        <InstallAppBanner />
        <AuthPortal
          accounts={accounts}
          activeEmail={activeEmail}
          onRegisterAccount={handleRegisterAccount}
          onResetPinForEmail={handleResetPinForEmail}
          onLoginSuccess={handleLoginSuccess}
        />
        <TermsModal open={termsModalOpen} onClose={() => setTermsModalOpen(false)} />
        {appFooter}
      </div>
    );
  }

  const isSellerSessionExpired =
    currentAccount?.role === 'merchant' &&
    Boolean(currentAccount.lastAuthenticatedAt) &&
    Date.now() - Number(currentAccount.lastAuthenticatedAt) >= TWENTY_FOUR_HOURS_MS;

  if (isSellerSessionExpired) {
    return (
      <div className="min-h-screen bg-[#f5f8f1] flex flex-col pb-10">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#4d8c32]/30 shadow-sm max-w-md w-full p-6 space-y-4 text-center">
            <h2 className="text-lg font-extrabold text-[#254a1c]">Seller 24-Hour PIN Check</h2>
            <input
              type="password"
              maxLength={4}
              value={sellerSessionPinInput}
              onChange={(e) => setSellerSessionPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-full px-4 py-3 text-center text-lg border border-[#4d8c32]/30 rounded-xl font-mono font-extrabold tracking-[0.5em]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleLogOut}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Log Out
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await verifyPin(sellerSessionPinInput, currentAccount.pin, currentAccount.email);
                  if (!ok) {
                    notify('Incorrect PIN.');
                    setSellerSessionPinInput('');
                    return;
                  }
                  setAccounts((prev) =>
                    prev.map((a) =>
                      a.id === currentAccount.id ? { ...a, lastAuthenticatedAt: Date.now() } : a
                    )
                  );
                  setSellerSessionPinInput('');
                  notify('Session unlocked!');
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#4d8c32] text-white text-xs font-extrabold cursor-pointer"
              >
                Unlock
              </button>
            </div>
          </div>
        </div>
        {appFooter}
      </div>
    );
  }

  const buyerVisibleOrders = currentAccount
    ? orders.filter(
        (o) =>
          o.buyerId === currentAccount.id ||
          String(o.buyerName || '').toLowerCase() ===
            String(currentAccount.displayName || '').toLowerCase()
      )
    : [];
  const activeBuyerWallet = Number(currentAccount?.walletBalance ?? buyerWallet);

  const handleWalletTopUp = async (amount) => {
    if (!WALLET_ACTIONS_ENABLED) {
      notify('Wallet top-ups are disabled. No M-Pesa or wallet transactions are available.');
      return false;
    }
    if (!currentAccount || currentAccount.role !== 'customer') {
      notify('Sign in to a buyer account before topping up your wallet.');
      return false;
    }
    const simulatedAmount = Number(amount);
    if (
      !Number.isInteger(simulatedAmount) ||
      simulatedAmount < 10 ||
      simulatedAmount > 100000
    ) {
      notify('Enter a whole test amount between KES 10 and KES 100,000.');
      return false;
    }
    const updatedAccount = {
      ...currentAccount,
      walletBalance: Number(currentAccount.walletBalance || 0) + simulatedAmount
    };
    setAccounts((previous) =>
      previous.map((account) =>
        account.id === currentAccount.id ? updatedAccount : account
      )
    );
    if (!WALLET_SIMULATION_MODE) void upsertCloudAccount(updatedAccount);
    const testTopUp = recordTransaction({
      type: 'TEST_WALLET_CREDIT',
      accountId: currentAccount.id,
      accountName: currentAccount.displayName,
      amountKes: simulatedAmount,
      paymentMethod: 'TEST SIMULATION — no M-Pesa payment'
    });
    triggerSuccessRedirect(
      `TEST ONLY: adding ${formatKES(simulatedAmount)} to your test wallet was successful. Ref: ${testTopUp.txCode}. No real money moved.`
    );
    return true;
  };

  const handleCheckoutConfirmation = async (checkoutDetails) => {
    if (!WALLET_ACTIONS_ENABLED) {
      notify('Checkout is disabled while wallet payments are unavailable.');
      return false;
    }
    if (checkoutProcessingRef.current) return false;
    checkoutProcessingRef.current = true;
    try {
      if (!currentAccount || currentAccount.role !== 'customer') {
        notify('Sign in to a buyer account before placing an order.');
        return false;
      }

      const activeCheckout = checkoutModal;
      const shop = shops.find((item) => item.id === activeCheckout?.shopId);
      if (!activeCheckout || !shop) {
        notify('This shop is no longer available for checkout.');
        return false;
      }

      const customRequest = activeCheckout.customRequest;
      if (
        customRequest &&
        (customRequest.shopId !== shop.id ||
          customRequest.buyerId !== currentAccount.id ||
          customRequest.status !== 'PENDING_CUSTOMER_PAYMENT')
      ) {
        notify('This payment link is no longer valid for your account.');
        return false;
      }

      let rawItems = customRequest?.items || activeCheckout.items;
      if (!Array.isArray(rawItems) || rawItems.length === 0) {
        const product = shop.products?.find(
          (item) => item.id === activeCheckout.productId
        );
        if (product) {
          const tier =
            Number.isInteger(Number(activeCheckout.variantIndex)) &&
            product.sizeTiers?.[Number(activeCheckout.variantIndex)]
              ? product.sizeTiers[Number(activeCheckout.variantIndex)]
              : null;
          const qty = Math.max(1, Number(activeCheckout.qty || 1));
          const unitPrice = Number(
            activeCheckout.overridePrice ?? tier?.price ?? product.price ?? 0
          );
          rawItems = [
            {
              id: product.id,
              name: tier?.size
                ? `${product.name} (${tier.size})`
                : product.name,
              cartKey: tier
                ? `${product.id}::${Number(activeCheckout.variantIndex)}`
                : product.id,
              qty,
              price: unitPrice,
              lineTotal: unitPrice * qty,
              shopId: shop.id
            }
          ];
        }
      }

      if (!Array.isArray(rawItems) || rawItems.length === 0) {
        notify('No products were found for this checkout.');
        return false;
      }

      const items = rawItems.map((item) => {
        const qty = Number(item?.qty ?? 1);
        const lineTotal = Number(item?.lineTotal ?? 0);
        return {
          ...item,
          qty,
          lineTotal,
          shopId: item.shopId || shop.id
        };
      });
      if (
        items.some(
          (item) =>
            !item.id ||
            item.shopId !== shop.id ||
            !Number.isFinite(item.qty) ||
            item.qty <= 0 ||
            !Number.isFinite(item.lineTotal) ||
            item.lineTotal < 0
        )
      ) {
        notify('One or more checkout items are invalid. Please review the cart.');
        return false;
      }

      const requiredStock = new Map();
      items.forEach((item) => {
        requiredStock.set(item.id, (requiredStock.get(item.id) || 0) + item.qty);
      });
      for (const [productId, qty] of requiredStock) {
        const product = shop.products?.find((item) => item.id === productId);
        if (
          !product ||
          Number(product.stock || 0) < qty
        ) {
          notify(`Not enough stock is available for ${items.find((item) => item.id === productId)?.name || 'a cart item'}.`);
          return false;
        }
      }

      const buyerPaidTotal = Number(checkoutDetails?.breakdown?.buyerGrossTotal);
      const sellerNetPayout = Number(checkoutDetails?.breakdown?.sellerNetTarget);
      if (
        !Number.isFinite(buyerPaidTotal) ||
        buyerPaidTotal <= 0 ||
        !Number.isFinite(sellerNetPayout) ||
        sellerNetPayout < 0
      ) {
        notify('The checkout total is invalid. Please close checkout and try again.');
        return false;
      }
      if (activeBuyerWallet < buyerPaidTotal) {
        notify(`Insufficient wallet balance (${formatKES(activeBuyerWallet)}).`);
        return false;
      }
      const validWalletPin = await verifyPin(
        checkoutDetails.walletPin,
        currentAccount.walletPin,
        currentAccount.email
      );
      if (!validWalletPin) {
        notify('Invalid 4-digit Wallet PIN.');
        return false;
      }

      const updatedBuyer = {
        ...currentAccount,
        walletBalance: activeBuyerWallet - buyerPaidTotal,
        ...(checkoutDetails.saveAsDefaultLocation
          ? {
              defaultDeliveryLocation: {
                address: checkoutDetails.location,
                ...(checkoutDetails.deliveryCoordinates || {})
              }
            }
          : {})
      };
      setAccounts((previous) =>
        previous.map((account) =>
          account.id === currentAccount.id ? updatedBuyer : account
        )
      );
      if (!WALLET_SIMULATION_MODE) void upsertCloudAccount(updatedBuyer);

      const orderId = checkoutDetails.orderCode;
      const paymentTransaction = recordTransaction({
        type: WALLET_SIMULATION_MODE ? 'TEST_ESCROW_PAYMENT' : 'ESCROW_PAYMENT',
        orderId,
        accountId: currentAccount.id,
        accountName: currentAccount.displayName,
        shopId: shop.id,
        shopName: shop.name,
        amountKes: buyerPaidTotal,
        paymentMethod: 'Smart Trolley Wallet Balance'
      });
      const order = {
        id: orderId,
        txCode: paymentTransaction.txCode,
        shopId: shop.id,
        shopName: shop.name,
        buyerId: currentAccount.id,
        buyerName: currentAccount.displayName,
        deliveryLocation: checkoutDetails.location,
        arrivalPhone: checkoutDetails.phone,
        paymentMethod: WALLET_SIMULATION_MODE
          ? 'TEST WALLET SIMULATION — NO REAL PAYMENT'
          : checkoutDetails.paymentLabel,
        isTestSimulation: WALLET_SIMULATION_MODE,
        buyerPaidTotal,
        sellerNetPayout,
        status: 'NEW_PAID_ORDER',
        remainingSeconds: 0,
        rating: 0,
        items,
        deliveryMode: checkoutDetails.deliveryMode,
        deliveryModeLabel: checkoutDetails.deliveryModeLabel,
        deliveryNote: checkoutDetails.deliveryNote,
        deliveryCoordinates: checkoutDetails.deliveryCoordinates,
        isGiftFromAbroad: checkoutDetails.isGiftFromAbroad,
        recipientName: checkoutDetails.recipientName,
        recipientPhone: checkoutDetails.recipientPhone,
        hidePriceOnReceipt: checkoutDetails.hidePriceOnReceipt,
        giftMessage: checkoutDetails.giftMessage,
        createdAt: new Date().toISOString()
      };
      setOrders((previous) => [order, ...previous]);
      const orderSynced = await upsertCloudOrder(order);
      if (isSupabaseConfigured && !orderSynced) {
        notify(
          'TEST purchase was simulated locally, but seller sync failed. Check Supabase order-write access; no real payment was made.'
        );
      }
      setSellerLocked((previous) => previous + sellerNetPayout);

      const updatedShop = {
        ...shop,
        products: shop.products.map((product) => {
          const soldQty = requiredStock.get(product.id) || 0;
          if (!soldQty) return product;
          const stock = Math.max(0, Number(product.stock || 0) - soldQty);
          return {
            ...product,
            stock,
            stockTier:
              stock === 0 ? 'out' : stock <= 5 ? 'low' : stock < 25 ? 'medium' : 'large'
          };
        })
      };
      setShops((previous) =>
        previous.map((item) => (item.id === shop.id ? updatedShop : item))
      );
      const inventorySynced = await updateCloudShopProducts(updatedShop.id, updatedShop.products);
      if (isSupabaseConfigured && !inventorySynced) {
        notify(
          'TEST purchase was simulated locally, but online stock sync failed. No real payment was made.'
        );
      }

      const cartKeys = items.map((item) => [item.cartKey || item.id, item.qty]);
      setCart((previous) => {
        const next = { ...previous };
        cartKeys.forEach(([key, qty]) => {
          const remaining = Math.max(0, Number(next[key] || 0) - Number(qty));
          if (remaining === 0) delete next[key];
          else next[key] = remaining;
        });
        return next;
      });

      if (customRequest) {
        const paidRequest = {
          ...customRequest,
          status: 'PAID',
          orderId,
          paidAt: new Date().toISOString()
        };
        setPaymentRequests((previous) => ({ ...previous, [shop.id]: paidRequest }));
        const threadKey = buildPrivateThreadKey(shop.id, currentAccount.id);
        const updatedMessages = (chats[threadKey] || []).map((message) =>
          message.type === 'payment_link' && message.request?.id === customRequest.id
            ? { ...message, request: paidRequest }
            : message
        );
        const changedPaymentMessage = updatedMessages.find(
          (message) =>
            message.type === 'payment_link' && message.request?.id === customRequest.id
        );
        setChats((previous) => ({ ...previous, [threadKey]: updatedMessages }));
        if (changedPaymentMessage && !WALLET_SIMULATION_MODE) {
          insertCloudChat(threadKey, changedPaymentMessage);
        }
      }

      handleSendChat(buildPrivateThreadKey(shop.id, currentAccount.id), 'buyer', {
        type: 'order_confirmation',
        orderId,
        txCode: paymentTransaction.txCode,
        text: `${WALLET_SIMULATION_MODE ? 'TEST SIMULATION — no money moved. ' : ''}Order ${orderId} ${WALLET_SIMULATION_MODE ? 'recorded locally' : 'confirmed'}. ${items.length} item line(s), ${WALLET_SIMULATION_MODE ? 'simulated total' : 'paid'} ${formatKES(
          buyerPaidTotal
        )} from your Smart Trolley Wallet.`
      });
      setCheckoutModal(null);
      triggerSuccessRedirect(
        WALLET_SIMULATION_MODE
          ? `TEST ONLY: purchase simulation successful. Order ${orderId} for ${formatKES(buyerPaidTotal)}. No real money moved.`
          : `Purchase successful. Order ${orderId}; ${formatKES(buyerPaidTotal)} paid from your wallet.`
      );
      return true;
    } finally {
      checkoutProcessingRef.current = false;
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f8f1] text-slate-900 flex flex-col pb-10">
      <InstallAppBanner />

      <Navbar
        currentAccount={currentAccount}
        shopName={ownedSellerShop?.name}
        portalMode={portalMode}
        isGuestBuyer={!isShopWeb && !currentAccount}
        unreadCount={unreadChatCount}
        onOpenNotifications={() => {
          setUnreadChatCount(0);
          if (liveAlertPopup) {
            handleOpenAlertDestination(liveAlertPopup);
          } else {
            setChatNavigationTarget({ tab: 'inbox', shopId: '', nonce: Date.now() });
          }
        }}
        onOpenBuyerAuth={() => {
          setPendingBuyerActionHint('');
          setShowBuyerAuthModal(true);
        }}
        onLogOut={handleLogOut}
      />

      {liveAlertPopup && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => handleOpenAlertDestination(liveAlertPopup)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleOpenAlertDestination(liveAlertPopup);
          }}
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-1rem)] max-w-md bg-[#254a1c] text-white border-2 border-white/70 rounded-2xl shadow-2xl px-4 py-3 cursor-pointer"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-white text-[#4d8c32] font-extrabold text-xs flex items-center justify-center shrink-0">
              {(liveAlertPopup.senderLabel || 'ST').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-[#edf5e6] truncate">
                  {liveAlertPopup.title}
                </span>
                <span className="text-[10px] text-[#edf5e6]">{liveAlertPopup.time}</span>
              </div>
              <p className="text-white line-clamp-2 mt-0.5">{liveAlertPopup.body}</p>
              {isShopWeb &&
                liveAlertPopup.type === 'order_paid_notice' &&
                liveAlertPopup.orderId && (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      void handleIssueOrderReceipt(liveAlertPopup.orderId);
                    }}
                    className="mt-2 rounded-lg bg-white px-3 py-1.5 text-[10px] font-extrabold text-[#254a1c]"
                  >
                    Issue electronic receipt
                  </button>
                )}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLiveAlertPopup(null);
              }}
              className="p-1 text-[#edf5e6] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {completionBanner && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl border border-[#4d8c32]/30 space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#edf5e6] text-[#4d8c32] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div className="text-xl font-extrabold text-[#254a1c]">Successful</div>
            <div className="text-sm font-bold text-slate-700 whitespace-pre-line">{completionBanner}</div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => dismissSuccess(true)}
                className="px-4 py-2 rounded-xl bg-[#4d8c32] text-white text-xs font-extrabold"
              >
                Go back
              </button>
              <button
                type="button"
                onClick={() => dismissSuccess(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold"
              >
                Stay here
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-12 right-4 z-50 bg-[#254a1c] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg">
          {toast}
        </div>
      )}

      {currentAccount?.role === 'merchant' ? (
        <SellerWorkspace
          shop={ownedSellerShop}
          sellerAccount={currentAccount}
          services={services}
          serviceBookings={serviceBookings}
          onSaveServiceProvider={(provider) => {
            setServices((prev) => {
              const exists = (prev || []).some((item) => item.id === provider.id);
              return exists
                ? prev.map((item) => (item.id === provider.id ? provider : item))
                : [...(prev || []), provider];
            });
            void upsertCloudServiceProvider(provider);
          }}
          onUpdateServiceBooking={(bookingCode, status) => {
            const booking = serviceBookings.find((item) => item.bookingCode === bookingCode);
            if (!booking) {
              notify('Booking update failed: booking could not be found.');
              return;
            }
            const bookingProvider = services.find(
              (provider) => provider.id === booking.providerId
            );
            if (
              !isAdminWeb &&
              bookingProvider?.ownerAccountId !== currentAccount?.id
            ) {
              notify('You can only manage bookings for your own service provider profile.');
              return;
            }
            const updatedBooking = { ...booking, status, updatedAt: new Date().toISOString() };
            setServiceBookings((prev) =>
              (prev || []).map((item) =>
                item.bookingCode === bookingCode ? updatedBooking : item
              )
            );
            void upsertCloudServiceBooking(updatedBooking);
          }}
          onSaveShop={handleSaveShop}
          onAddProduct={handleAddProduct}
          onUpdateProduct={handleUpdateProduct}
          onBulkUpdateProducts={handleBulkUpdateProducts}
          onDeleteProduct={handleDeleteProduct}
          onAdjustStock={handleAdjustStock}
          onSetExactStock={handleSetExactStock}
          chats={chats}
          typingByShop={typingByShop}
          navigationTarget={chatNavigationTarget}
          onNotifyTyping={(sid) => handleNotifyTyping(sid, 'seller')}
          onMarkChatRead={(sid) => handleMarkChatRead(sid, 'seller')}
          onSendChat={(sid, msg) => handleSendChat(sid, 'seller', msg)}
          onDeleteChatMessage={(sid, messageId) =>
            handleDeleteChatMessage(sid, messageId, 'seller')
          }
          onIssueOrderReceipt={handleIssueOrderReceipt}
          onPushPaymentRequest={handlePushRequest}
          orders={orders.filter((order) => order.shopId === ownedSellerShop?.id)}
          onAdvanceOrder={handleAdvanceOrder}
          auditLogs={auditLogs}
          lockedBalance={sellerLocked}
          clearedBalance={sellerCleared}
          onWithdrawCleared={async (amount, pin) => {
            if (!WALLET_ACTIONS_ENABLED) {
              notify('Seller payouts are disabled.');
              return;
            }
            const ok = await verifyPin(pin, currentAccount.walletPin, currentAccount.email);
            if (!ok) {
              notify('Invalid 4-Digit Wallet PIN.');
              return;
            }
            if (amount <= 0 || amount > sellerCleared) {
              notify('Insufficient cleared balance.');
              return;
            }
            setSellerCleared((b) => b - amount);
            const wdTxn = recordTransaction({
              type: 'TEST_SELLER_WITHDRAWAL',
              accountId: currentAccount.id,
              accountName: currentAccount.displayName,
              shopId: ownedSellerShop?.id || '',
              shopName: ownedSellerShop?.name || '',
              amountKes: amount,
              paymentMethod: 'TEST SIMULATION — no M-Pesa payout'
            });
            triggerSuccessRedirect(
              `TEST ONLY: simulated payout of ${formatKES(amount)} was successful. No M-Pesa transfer was sent. Ref: ${wdTxn.txCode}`
            );
          }}
          onTriggerSuccessRedirect={triggerSuccessRedirect}
        />
      ) : (
        <BuyerWorkspace
          isGuest={!currentAccount}
          buyerId={currentAccount?.id || ''}
          buyerName={currentAccount?.displayName || 'Guest Buyer'}
          buyerPhone={currentAccount?.phone || ''}
          defaultDeliveryLocation={currentAccount?.defaultDeliveryLocation || null}
          onSaveDefaultDeliveryLocation={(location) =>
            updateBuyerPreferences({ defaultDeliveryLocation: location })
          }
          favoriteShopIds={currentAccount?.favoriteShopIds || []}
          viewedShopIds={currentAccount?.viewedShopIds || []}
          transactions={transactions.filter(
            (transaction) => transaction.accountId === currentAccount?.id
          )}
          onViewShop={(shopId) => {
            if (!currentAccount || !shopId) return;
            const viewedShopIds = [
              shopId,
              ...(currentAccount.viewedShopIds || []).filter((id) => id !== shopId)
            ].slice(0, 100);
            updateBuyerPreferences({ viewedShopIds });
          }}
          onToggleFavoriteShop={(shopId) => {
            if (!currentAccount || !shopId) return;
            const currentFavorites = currentAccount.favoriteShopIds || [];
            const favoriteShopIds = currentFavorites.includes(shopId)
              ? currentFavorites.filter((id) => id !== shopId)
              : [shopId, ...currentFavorites];
            updateBuyerPreferences({ favoriteShopIds });
          }}
          onRequireAuth={requireBuyerAccount}
          shops={enrichedShopsForBuyer}
          services={services}
          cart={cart}
          onUpdateCart={(cartKey, delta) => {
            setCart((prev) => {
              const nextQty = Math.max(0, Number(prev[cartKey] || 0) + delta);
              const copy = { ...prev };
              if (nextQty === 0) delete copy[cartKey];
              else copy[cartKey] = nextQty;
              return copy;
            });
          }}
          orders={buyerVisibleOrders}
          chats={chats}
          typingByShop={typingByShop}
          navigationTarget={chatNavigationTarget}
          onNotifyTyping={(sid) => handleNotifyTyping(sid, 'buyer')}
          onMarkChatRead={(sid) => handleMarkChatRead(sid, 'buyer')}
          onSendChat={(sid, msg) => handleSendChat(sid, 'buyer', msg)}
          onDeleteChatMessage={(sid, messageId) =>
            handleDeleteChatMessage(sid, messageId, 'buyer')
          }
          paymentRequests={paymentRequests}
          walletBalance={activeBuyerWallet}
          onTopUpWallet={handleWalletTopUp}
          onWithdrawWallet={async (amount, pin) => {
            if (!WALLET_ACTIONS_ENABLED) {
              notify('Wallet withdrawals are disabled.');
              return;
            }
            if (!currentAccount) return;
            const ok = await verifyPin(pin, currentAccount.walletPin, currentAccount.email);
            if (!ok) {
              notify('Invalid 4-Digit Wallet PIN.');
              return;
            }
            if (amount <= 0 || amount > activeBuyerWallet) {
              notify('Insufficient wallet balance.');
              return;
            }
            const updatedAccount = {
              ...currentAccount,
              walletBalance: activeBuyerWallet - amount
            };
            setAccounts((prev) =>
              prev.map((account) => (account.id === currentAccount.id ? updatedAccount : account))
            );
            if (!WALLET_SIMULATION_MODE) void upsertCloudAccount(updatedAccount);
            const wdTxn = recordTransaction({
              type: 'TEST_BUYER_WITHDRAWAL',
              accountId: currentAccount.id,
              accountName: currentAccount.displayName,
              amountKes: amount,
              paymentMethod: 'TEST SIMULATION — no M-Pesa payout'
            });
            triggerSuccessRedirect(
              `TEST ONLY: simulated withdrawal of ${formatKES(amount)} was successful. No payout was sent. Ref: ${wdTxn.txCode}`
            );
          }}
          onOpenCheckout={(payload) => {
            if (!WALLET_ACTIONS_ENABLED) {
              notify('Purchases are disabled while wallet payments are unavailable.');
              return;
            }
            setCheckoutModal(payload);
          }}
          onConfirmServiceBooking={(booking) => {
            const savedBooking = { ...booking, createdAt: new Date().toISOString() };
            setServiceBookings((prev) => [
              ...(prev || []).filter((item) => item.bookingCode !== savedBooking.bookingCode),
              savedBooking
            ]);
            void upsertCloudServiceBooking(savedBooking);
            triggerSuccessRedirect(
              `Booking successful. ${booking.bookingCode} was sent to ${booking.providerName}.`
            );
          }}
          onAdvanceOrder={handleAdvanceOrder}
          onRateShop={(ordId, rating) => {
            setOrders((prev) =>
              prev.map((o) => {
                if (o.id !== ordId) return o;
                const updated = { ...o, rating };
                void upsertCloudOrder(updated);
                return updated;
              })
            );
            triggerSuccessRedirect('Your shop rating was submitted successfully. Thank you!');
          }}
          notify={notify}
        />
      )}

      {showBuyerAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/75 overflow-y-auto">
          <div className="relative min-h-screen">
            <AuthPortal
              accounts={accounts}
              activeEmail={activeEmail}
              onRegisterAccount={handleRegisterAccount}
              onResetPinForEmail={handleResetPinForEmail}
              onLoginSuccess={handleLoginSuccess}
              onBack={() => setShowBuyerAuthModal(false)}
            />
          </div>
        </div>
      )}

      <CheckoutModal
        open={Boolean(checkoutModal)}
        shop={
          (checkoutModal?.shopId && shops.find((s) => s.id === checkoutModal.shopId)) ||
          shops[0] ||
          null
        }
        items={checkoutModal?.items || checkoutModal?.customRequest?.items || []}
        itemsSubtotal={Number(
          checkoutModal?.overrideSubtotal ??
            checkoutModal?.customRequest?.itemsSubtotal ??
            checkoutModal?.customRequest?.agreedTotal ??
            checkoutModal?.overridePrice ??
            0
        )}
        buyerName={currentAccount?.displayName || ''}
        buyerPhone={currentAccount?.phone || ''}
        buyerEmail={currentAccount?.email || ''}
        walletBalance={activeBuyerWallet}
        platformFeePercent={platformSettings.feePercent}
        defaultDeliveryLocation={currentAccount?.defaultDeliveryLocation || null}
        onClose={() => setCheckoutModal(null)}
        onConfirmOrder={handleCheckoutConfirmation}
      />

      <TermsModal open={termsModalOpen} onClose={() => setTermsModalOpen(false)} />
      {appFooter}
    </div>
  );
}