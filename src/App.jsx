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
  supabase,
  isSupabaseConfigured,
  fetchAllCloudState,
  upsertCloudAccount,
  upsertCloudShop,
  insertCloudChat,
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
  const isShopWeb = portalMode === 'seller';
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

  const [shops, setShops] = useState([]);
  const [services, setServices] = useState([]);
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
  const realtimeChannelRef = useRef(null);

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
    const targetTab = isOrderNotice ? 'orders' : 'inbox';

    const alertTitle = isShopWeb
      ? latest.type === 'order_paid_notice'
        ? `💰 Order Paid — ${senderLabel}`
        : latest.type === 'order_cancelled_notice'
        ? `❌ Order Cancelled — ${senderLabel}`
        : latest.type === 'media_attachment'
        ? `📷 Photo from ${senderLabel}`
        : `💬 Message from ${senderLabel}`
      : latest.type === 'order_cancelled_notice'
      ? `❌ Order Cancelled — ${senderLabel}`
      : latest.type === 'payment_link'
      ? `🏷️ Discount / Payment Link from ${senderLabel}`
      : latest.type === 'rider_dispatch_notice'
      ? `🚚 Rider Dispatched — ${senderLabel}`
      : latest.type === 'media_attachment'
      ? `📷 Photo from ${senderLabel}`
      : `💬 Reply from ${senderLabel}`;

    const cleanBody =
      latest.text ||
      (latest.type === 'media_attachment'
        ? '📷 Photo attachment'
        : 'Tap to open in Smart Trolley');

    setUnreadChatCount((c) => c + 1);
    setLiveAlertPopup({
      id: latest.id,
      shopId: resolvedShopId,
      targetTab,
      senderLabel,
      title: alertTitle,
      body: cleanBody,
      time: latest.time || 'now'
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
    if (!isSupabaseConfigured || !supabase) return;

    const syncFromCloud = async () => {
      try {
        const cloud = await fetchAllCloudState();
        if (!cloud) return;

        if (cloud.accounts.length > 0) {
          setAccounts((prev) => {
            const mergedMap = new Map(prev.map((a) => [a.id, a]));
            cloud.accounts.forEach((ca) => {
              mergedMap.set(ca.id, ca);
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

        if (Object.keys(cloud.chats).length > 0) {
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
                  read: Boolean(localItem?.read || cm.read)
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
              if (isShopWeb) {
                const myShop = cloud.shops.find((s) => s.ownerAccountId === currentAccountId);
                return !myShop || m.shopId === myShop.id;
              }
              return Boolean(currentAccountId);
            });

            if (relevantIncoming.length > 0) {
              const latest = relevantIncoming[relevantIncoming.length - 1];
              const targetShop = cloud.shops.find((s) => s.id === latest.shopId);
              triggerIncomingAlert(latest, targetShop?.name, latest.shopId);
            }
          }
        }
        if (Object.keys(cloud.paymentRequests).length > 0) {
          setPaymentRequests(cloud.paymentRequests);
        }
        if (cloud.orders.length > 0) setOrders(cloud.orders);
        if (cloud.transactions?.length > 0) setTransactions(cloud.transactions);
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
        setChats((prev) => {
          const list = prev[shopId] || [];
          if (list.length === 0) return prev;
          let changed = false;
          const updated = list.map((m) => {
            if (m.sender !== readerRole && !m.read) {
              changed = true;
              return { ...m, delivered: true, read: true };
            }
            return m;
          });
          return changed ? { ...prev, [shopId]: updated } : prev;
        });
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
      try {
        const slimAccounts = accounts.map((a) => ({
          ...a,
          docFront: a.docFront ? 'uploaded' : '',
          docBack: a.docBack ? 'uploaded' : '',
          avatar: a.avatar && a.avatar.length > 60000 ? '' : a.avatar
        }));
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            accounts: slimAccounts,
            currentAccountId,
            activeEmail,
            shops,
            services,
            orders,
            transactions,
            buyerWallet,
            sellerLocked,
            sellerCleared,
            platformSettings
          })
        );
      } catch {
        // Ignore storage write errors
      }
    }
  }, [
    accounts,
    currentAccountId,
    activeEmail,
    shops,
    services,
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
    insertCloudTransaction(record);
    return record;
  };

  const triggerSuccessRedirect = (label, returnHomeFn) => {
    setCompletionBanner(label || 'Completed Successfully');
    setTimeout(() => {
      setCompletionBanner('');
      if (typeof returnHomeFn === 'function') returnHomeFn();
    }, 3000);
  };

  useEffect(() => {
    const t = setInterval(() => {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.status !== 'INSPECTION_WINDOW') return o;
          if (o.remainingSeconds <= 1) {
            setSellerLocked((b) => Math.max(0, b - o.sellerNetPayout));
            setSellerCleared((b) => b + o.sellerNetPayout);
            recordTransaction({
              type: 'ESCROW_RELEASE',
              orderId: o.id,
              shopId: o.shopId,
              shopName: o.shopName,
              amountKes: o.sellerNetPayout,
              paymentMethod: 'Auto-Release After 6h Inspection'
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
    ((isShopWeb && rawAccount.role === 'merchant') || (!isShopWeb && rawAccount.role === 'customer'))
      ? rawAccount
      : null;

  const requireBuyerAccount = (actionDescription = 'continue') => {
    if (currentAccount && currentAccount.role === 'customer') return true;
    setPendingBuyerActionHint(
      `Sign in or create a free Buyer account to ${actionDescription}.`
    );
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
          : 'Unverified Seller (Documents not yet uploaded)',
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
      notify('This account has been suspended by Smart Trolley Compliance.');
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

  const handleSendChat = (shopId, senderRole, payload) => {
    if (senderRole === 'buyer' && !requireBuyerAccount('message shops and bargain prices')) {
      return;
    }
    const targetShopId = shopId || shops[0]?.id || 'default';
    const targetShopObj = shops.find((s) => s.id === targetShopId);
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const msgId = `m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const senderPhone = currentAccount?.phone || '';
    const msgObj =
      typeof payload === 'string'
        ? {
            id: msgId,
            shopId: targetShopId,
            sender: senderRole,
            senderName:
              senderRole === 'seller'
                ? targetShopObj?.name || currentAccount?.displayName || 'Shop'
                : currentAccount?.displayName || 'Buyer',
            senderPhone,
            shopName: targetShopObj?.name || '',
            type: 'text',
            text: payload,
            delivered: true,
            read: false,
            time
          }
        : {
            id: msgId,
            shopId: targetShopId,
            sender: senderRole,
            senderName:
              senderRole === 'seller'
                ? targetShopObj?.name || currentAccount?.displayName || 'Shop'
                : currentAccount?.displayName || 'Buyer',
            senderPhone,
            shopName: targetShopObj?.name || '',
            delivered: true,
            read: false,
            time,
            ...payload
          };

    seenMessageIdsRef.current.add(msgObj.id);
    setChats((prev) => ({
      ...prev,
      [targetShopId]: [...(prev[targetShopId] || []), msgObj]
    }));

    if (realtimeChannelRef.current) {
      realtimeChannelRef.current.send({
        type: 'broadcast',
        event: 'instant_chat',
        payload: { shopId: targetShopId, msg: msgObj }
      });
    }
    insertCloudChat(targetShopId, msgObj);
  };

  const handleAdvanceOrder = (orderId, nextStatus, riderDispatchInfo = null) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        if (nextStatus === 'RELEASED' && !o.isDirectOffEscrow) {
          setSellerLocked((b) => Math.max(0, b - o.sellerNetPayout));
          setSellerCleared((b) => b + o.sellerNetPayout);
          const relTxn = recordTransaction({
            type: 'ESCROW_RELEASE',
            orderId: o.id,
            shopId: o.shopId,
            shopName: o.shopName,
            amountKes: o.sellerNetPayout,
            paymentMethod: 'Buyer Confirmed Receipt'
          });
          notify(`Escrow Released to ${o.shopName}! Ref: ${relTxn.txCode}`);
        } else if (nextStatus === 'REFUNDED_TO_WALLET' && !o.isDirectOffEscrow) {
          setSellerLocked((b) => Math.max(0, b - o.sellerNetPayout));
          setBuyerWallet((b) => b + o.buyerPaidTotal);
          const refTxn = recordTransaction({
            type: 'REFUND_TO_WALLET',
            orderId: o.id,
            accountId: o.buyerId,
            accountName: o.buyerName,
            shopId: o.shopId,
            shopName: o.shopName,
            amountKes: o.buyerPaidTotal,
            paymentMethod: 'Escrow Refund to Wallet'
          });
          handleSendChat(o.shopId, isShopWeb ? 'seller' : 'buyer', {
            type: 'order_cancelled_notice',
            text: `❌ Order ${o.id} Cancelled & Refunded (${formatKES(o.buyerPaidTotal)}) • Ref: ${refTxn.txCode}`
          });
          notify(`Order Cancelled & Refunded! Ref: ${refTxn.txCode}`);
        } else {
          notify(`Order updated to ${nextStatus.replace(/_/g, ' ')}.`);
        }
        const updatedOrd = {
          ...o,
          status: nextStatus,
          riderDispatchInfo: riderDispatchInfo || o.riderDispatchInfo || null,
          remainingSeconds: nextStatus === 'INSPECTION_WINDOW' ? 6 * 3600 : 0
        };
        upsertCloudOrder(updatedOrd);
        return updatedOrd;
      })
    );
  };

  const appFooter = (
    <footer className="fixed bottom-0 left-0 right-0 z-40 py-2 px-4 text-center text-[11px] font-semibold text-emerald-900 border-t border-emerald-200 bg-white/95 backdrop-blur-sm flex flex-wrap items-center justify-center gap-3">
      <span>@right reserved Raymond Mutua</span>
      <span>•</span>
      <button
        type="button"
        onClick={() => setTermsModalOpen(true)}
        className="text-[#1b4d3e] hover:underline font-extrabold cursor-pointer"
      >
        Terms &amp; Conditions
      </button>
      <span>•</span>
      <a href="?install=1" className="text-emerald-700 hover:underline font-extrabold">
        Download Smart Trolley App
      </a>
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
            notify('Prohibited listing removed by Admin.');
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
            notify(banned ? 'User account suspended.' : 'User account restored.');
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
        <div className="flex-1 flex flex-col">
          <AuthPortal
            accounts={accounts}
            activeEmail={activeEmail}
            onRegisterAccount={handleRegisterAccount}
            onResetPinForEmail={handleResetPinForEmail}
            onLoginSuccess={handleLoginSuccess}
          />
        </div>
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
      <div className="min-h-screen bg-emerald-50 flex flex-col pb-10">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm max-w-md w-full p-6 space-y-4 text-center">
            <h2 className="text-lg font-extrabold text-[#1b4d3e]">Seller 24-Hour PIN Check</h2>
            <p className="text-xs text-slate-600">
              Enter your 4-digit Seller Login PIN for <strong>{currentAccount.displayName}</strong>.
            </p>
            <input
              type="password"
              maxLength={4}
              value={sellerSessionPinInput}
              onChange={(e) => setSellerSessionPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-full px-4 py-3 text-center text-lg border border-emerald-300 rounded-xl font-mono font-extrabold tracking-[0.5em]"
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
                  const ok = await verifyPin(
                    sellerSessionPinInput,
                    currentAccount.pin,
                    currentAccount.email
                  );
                  if (!ok) {
                    notify('Incorrect Seller 4-Digit Login PIN.');
                    setSellerSessionPinInput('');
                    return;
                  }
                  setAccounts((prev) =>
                    prev.map((a) =>
                      a.id === currentAccount.id ? { ...a, lastAuthenticatedAt: Date.now() } : a
                    )
                  );
                  setSellerSessionPinInput('');
                  notify('Seller session unlocked for 24 hours!');
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#1b4d3e] text-white text-xs font-extrabold cursor-pointer"
              >
                Unlock Shop
              </button>
            </div>
          </div>
        </div>
        <TermsModal open={termsModalOpen} onClose={() => setTermsModalOpen(false)} />
        {appFooter}
      </div>
    );
  }

  const ownedSellerShop =
    currentAccount?.role === 'merchant'
      ? shops.find((s) => s.ownerAccountId === currentAccount.id) || shops[0] || null
      : null;

  const enrichedShopsForBuyer = shops.map((s) => {
    if (s.ownerPhone) return s;
    const ownerAcc = accounts.find((a) => a.id === s.ownerAccountId);
    return ownerAcc?.phone ? { ...s, ownerPhone: ownerAcc.phone } : s;
  });

  const handleSaveShop = (patch) => {
    if (!currentAccount) return;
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
    if (!ownedSellerShop) {
      notify('Save your Shop Profile first.');
      return;
    }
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
    triggerSuccessRedirect('Product updated live!');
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
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[prodId];
      Object.keys(copy).forEach((k) => {
        if (k.startsWith(`${prodId}::`)) delete copy[k];
      });
      return copy;
    });
    notify('Product removed.');
  };

  const handleAdjustStock = (prodId, delta) => {
    if (!ownedSellerShop) return;
    const prod = ownedSellerShop.products.find((p) => p.id === prodId);
    if (!prod) return;
    const nextStock = Math.max(0, Number(prod.stock || 0) + delta);
    const actual = nextStock - Number(prod.stock || 0);
    const nextTier =
      nextStock <= 0 ? 'out' : nextStock <= 5 ? 'low' : nextStock < 25 ? 'medium' : 'large';
    const updatedShop = {
      ...ownedSellerShop,
      products: ownedSellerShop.products.map((p) =>
        p.id === prodId ? { ...p, stock: nextStock, stockTier: nextTier } : p
      )
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    upsertCloudShop(updatedShop);
    setAuditLogs((prev) => [
      {
        id: `AUD-${Date.now()}`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        productName: prod.name,
        qtyDelta: actual,
        note: actual < 0 ? 'Physical shop sale / stock reduced' : 'Stock added / restocked'
      },
      ...prev
    ]);
    notify('Stock updated!');
  };

  const handleSetExactStock = (prodId, exactQty, stockTier) => {
    if (!ownedSellerShop) return;
    const prod = ownedSellerShop.products.find((p) => p.id === prodId);
    if (!prod) return;
    const target = Math.max(0, Math.floor(Number(exactQty)));
    if (Number.isNaN(target)) return;
    const diff = target - Number(prod.stock || 0);
    const updatedShop = {
      ...ownedSellerShop,
      products: ownedSellerShop.products.map((p) =>
        p.id === prodId
          ? { ...p, stock: target, stockTier: stockTier || p.stockTier }
          : p
      )
    };
    setShops((prev) => prev.map((s) => (s.id === ownedSellerShop.id ? updatedShop : s)));
    upsertCloudShop(updatedShop);
    if (diff !== 0) {
      setAuditLogs((prev) => [
        {
          id: `AUD-${Date.now()}`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          productName: prod.name,
          qtyDelta: diff,
          note: `Stock availability updated to ${(stockTier || 'updated').toUpperCase()}`
        },
        ...prev
      ]);
    }
    notify(`Stock level updated to ${stockTier ? stockTier.toUpperCase() : `${target} units`}!`);
  };

  const handleNotifyTyping = (shopId, senderRole) => {
    const targetShopId = shopId || ownedSellerShop?.id || shops[0]?.id;
    if (!targetShopId || !realtimeChannelRef.current) return;
    realtimeChannelRef.current.send({
      type: 'broadcast',
      event: 'typing_status',
      payload: {
        shopId: targetShopId,
        role: senderRole,
        senderName:
          senderRole === 'seller'
            ? ownedSellerShop?.name || currentAccount?.displayName || 'Shop'
            : currentAccount?.displayName || 'Buyer'
      }
    });
  };

  const handleMarkChatRead = (shopId, readerRole) => {
    const targetShopId = shopId || ownedSellerShop?.id || shops[0]?.id;
    if (!targetShopId) return;

    setUnreadChatCount(0);
    setLiveAlertPopup(null);

    setChats((prev) => {
      const list = prev[targetShopId] || [];
      let changed = false;
      const updated = list.map((m) => {
        if (m.sender !== readerRole && !m.read) {
          changed = true;
          return { ...m, delivered: true, read: true };
        }
        return m;
      });
      return changed ? { ...prev, [targetShopId]: updated } : prev;
    });

    if (realtimeChannelRef.current) {
      realtimeChannelRef.current.send({
        type: 'broadcast',
        event: 'messages_read',
        payload: { shopId: targetShopId, readerRole }
      });
    }
  };

  const handlePushRequest = async (shopId, selectedItems, agreedTotal, sellerPinInput) => {
    if (!currentAccount) return;
    const targetShop = shops.find((s) => s.id === shopId) || ownedSellerShop;
    if (!targetShop) return;
    const isValidSellerPin = await verifyPin(
      sellerPinInput,
      currentAccount.pin,
      currentAccount.email
    );
    if (!isValidSellerPin) {
      notify('Invalid Seller 4-Digit Login PIN.');
      return;
    }
    const fee =
      targetShop.deliveryCostBearer === 'buyer' ? Number(targetShop.deliveryFeeKes || 0) : 0;
    const txCode = generateTransactionCode('STL');
    const reqObj = {
      id: `REQ-${Math.floor(1000 + Math.random() * 9000)}`,
      txCode,
      shopId: targetShop.id,
      shopName: targetShop.name,
      buyerName: 'Buyer',
      items: selectedItems,
      itemsSubtotal: agreedTotal,
      agreedTotal: agreedTotal + fee,
      status: 'PENDING_CUSTOMER_PAYMENT'
    };
    setPaymentRequests((prev) => ({
      ...prev,
      [targetShop.id]: reqObj
    }));
    handleSendChat(targetShop.id, 'seller', {
      type: 'payment_link',
      request: reqObj,
      text: `🏷️ Discount / Payment Link [${txCode}] Ready (${formatKES(
        agreedTotal + fee
      )}): ${selectedItems.map((i) => `${i.qty}x ${i.name}`).join(', ')}`
    });
    notify(`Discount / Payment link [${txCode}] pushed to Buyer!`);
  };

  const modalShop =
    (checkoutModal?.shopId && shops.find((s) => s.id === checkoutModal.shopId)) ||
    shops[0] ||
    null;

  const modalSubtotal = (() => {
    if (!checkoutModal || !modalShop) return 0;
    if (checkoutModal.type === 'direct') {
      if (typeof checkoutModal.overridePrice === 'number' && checkoutModal.overridePrice > 0) {
        return checkoutModal.overridePrice * (checkoutModal.qty || 1);
      }
      const p = modalShop.products.find((x) => x.id === checkoutModal.productId);
      return (p?.price || 0) * (checkoutModal.qty || 1);
    }
    if (checkoutModal.type === 'cart') {
      if (typeof checkoutModal.overrideSubtotal === 'number' && checkoutModal.overrideSubtotal > 0) {
        return checkoutModal.overrideSubtotal;
      }
      return modalShop.products.reduce((s, p) => {
        let sum = s + p.price * (cart[p.id] || 0);
        (p.sizeTiers || []).forEach((tier, idx) => {
          const vQty = Number(cart[`${p.id}::${idx}`] || 0);
          if (vQty > 0) sum += Number(tier.price || p.price || 0) * vQty;
        });
        return sum;
      }, 0);
    }
    if (checkoutModal.type === 'request') {
      return (
        checkoutModal.customRequest?.itemsSubtotal ||
        paymentRequests[modalShop.id]?.itemsSubtotal ||
        0
      );
    }
    return 0;
  })();

  const handleConfirmOrder = ({
    orderCode,
    location,
    deliveryNote,
    phone,
    deliveryMode = 'SELLER_DISPATCH',
    deliveryModeLabel = 'Seller-Chosen Rider',
    isDirectOffEscrow = false,
    isGiftFromAbroad = false,
    recipientName = '',
    recipientPhone = '',
    hidePriceOnReceipt = false,
    giftMessage = '',
    paymentLabel,
    usedWallet,
    breakdown
  }) => {
    if (!modalShop || !currentAccount) return;
    if (usedWallet) setBuyerWallet((b) => Math.max(0, b - breakdown.buyerGrossTotal));

    const txn = recordTransaction({
      type: isDirectOffEscrow ? 'DIRECT_SELLER_OFF_ESCROW' : 'ESCROW_PAYMENT',
      orderId: orderCode,
      accountId: currentAccount.id,
      accountName: currentAccount.displayName,
      shopId: modalShop.id,
      shopName: modalShop.name,
      amountKes: breakdown.buyerGrossTotal,
      paymentMethod: paymentLabel
    });

    const newOrd = {
      id: orderCode,
      txCode: txn.txCode,
      shopId: modalShop.id,
      shopName: modalShop.name,
      buyerId: currentAccount.id,
      buyerName: currentAccount.displayName,
      deliveryLocation: location,
      deliveryNote: deliveryNote || '',
      arrivalPhone: phone,
      deliveryMode,
      deliveryModeLabel,
      isDirectOffEscrow,
      isGiftFromAbroad,
      recipientName: isGiftFromAbroad ? recipientName : currentAccount.displayName,
      recipientPhone: isGiftFromAbroad ? recipientPhone : phone,
      hidePriceOnReceipt: isGiftFromAbroad ? hidePriceOnReceipt : false,
      giftMessage: isGiftFromAbroad ? giftMessage : '',
      paymentMethod: `${paymentLabel} • Ref: ${txn.txCode}`,
      buyerPaidTotal: breakdown.buyerGrossTotal,
      sellerNetPayout: isDirectOffEscrow ? 0 : breakdown.sellerNetTarget,
      status: isDirectOffEscrow
        ? 'DIRECT_SELLER_ORDER'
        : modalShop.isOpen
        ? 'NEW_PAID_ORDER'
        : 'SCHEDULED_FOR_OPENING',
      remainingSeconds: 6 * 3600,
      rating: 0
    };
    setOrders((prev) => [newOrd, ...prev]);
    upsertCloudOrder(newOrd);

    if (!isDirectOffEscrow) {
      setSellerLocked((b) => b + breakdown.sellerNetTarget);
    }

    const variantInfo = checkoutModal.variantLabel ? ` (${checkoutModal.variantLabel})` : '';
    const giftPrefix = isGiftFromAbroad ? '🎁 SURPRISE GIFT ORDER ' : '';
    handleSendChat(modalShop.id, 'buyer', {
      type: 'order_paid_notice',
      arrivalPhone: phone,
      text: isDirectOffEscrow
        ? `💳 ${giftPrefix}Direct Off-Escrow Order (${orderCode} • ${txn.txCode})${variantInfo}: ${formatKES(
            breakdown.buyerGrossTotal
          )} (${paymentLabel}) • Delivery: ${deliveryModeLabel} (${location}) • 📞 Call: ${phone}`
        : `✅ ${giftPrefix}Paid in 6h Escrow (${orderCode} • ${txn.txCode})${variantInfo}: ${formatKES(
            breakdown.buyerGrossTotal
          )} • Delivery: ${deliveryModeLabel} (${location}) • 📞 Call: ${phone}${
            deliveryNote ? ` • Note: ${deliveryNote}` : ''
          }`
    });

    if (checkoutModal.type === 'direct') {
      const prod = modalShop.products.find((p) => p.id === checkoutModal.productId);
      if (prod) {
        const updatedModalShop = {
          ...modalShop,
          products: modalShop.products.map((p) =>
            p.id === prod.id
              ? { ...p, stock: Math.max(0, p.stock - (checkoutModal.qty || 1)) }
              : p
          )
        };
        setShops((prev) => prev.map((s) => (s.id === modalShop.id ? updatedModalShop : s)));
        upsertCloudShop(updatedModalShop);
      }
    } else if (checkoutModal.type === 'cart') {
      setCart({});
    } else if (checkoutModal.type === 'request') {
      setPaymentRequests((p) => ({
        ...p,
        [modalShop.id]: { ...p[modalShop.id], status: 'PAID_IN_ESCROW' }
      }));
    }

    setCheckoutModal(null);
    triggerSuccessRedirect(
      isGiftFromAbroad
        ? `🎁 Surprise Gift Order ${orderCode} Confirmed • Ref: ${txn.txCode}`
        : `Order ${orderCode} Confirmed • Ref: ${txn.txCode}`
    );
  };

  const buyerVisibleOrders = currentAccount
    ? orders.filter(
        (o) =>
          o.buyerId === currentAccount.id ||
          String(o.buyerName || '').toLowerCase() ===
            String(currentAccount.displayName || '').toLowerCase()
      )
    : [];

  return (
    <div className="min-h-screen bg-[#f4f9f6] text-emerald-950 flex flex-col pb-10">
      <InstallAppBanner />

      {platformSettings?.broadcastBanner && (
        <div className="bg-amber-500 text-slate-950 text-xs font-extrabold px-4 py-2 text-center border-b border-amber-600">
          📢 {platformSettings.broadcastBanner}
        </div>
      )}

      <Navbar
        currentAccount={currentAccount}
        shopName={ownedSellerShop?.name}
        isGuestBuyer={!isShopWeb && !currentAccount}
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
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-1rem)] max-w-md bg-[#1b4d3e] hover:bg-emerald-900 backdrop-blur-md text-white border-2 border-white/60 rounded-2xl shadow-2xl px-4 py-3 cursor-pointer transition-all"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-white text-[#1b4d3e] font-extrabold text-xs flex items-center justify-center shrink-0">
              {(liveAlertPopup.senderLabel || 'ST').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-emerald-100 truncate">
                  {liveAlertPopup.title}
                </span>
                <span className="text-[10px] text-emerald-200">{liveAlertPopup.time}</span>
              </div>
              <p className="text-white line-clamp-2 mt-0.5">{liveAlertPopup.body}</p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLiveAlertPopup(null);
              }}
              className="p-1 text-emerald-200 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {completionBanner && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl border border-emerald-200 space-y-3">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#1b4d3e] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div className="text-base font-extrabold text-emerald-950">{completionBanner}</div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-12 right-4 z-50 bg-[#1b4d3e] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg border border-white/20">
          {toast}
        </div>
      )}

      {currentAccount?.role === 'merchant' ? (
        <SellerWorkspace
          shop={ownedSellerShop}
          sellerAccount={currentAccount}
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
          onPushPaymentRequest={handlePushRequest}
          orders={orders}
          onAdvanceOrder={handleAdvanceOrder}
          auditLogs={auditLogs}
          lockedBalance={sellerLocked}
          clearedBalance={sellerCleared}
          onWithdrawCleared={async (amount, pin) => {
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
              type: 'SELLER_WITHDRAWAL',
              accountId: currentAccount.id,
              accountName: currentAccount.displayName,
              shopId: ownedSellerShop?.id || '',
              shopName: ownedSellerShop?.name || '',
              amountKes: amount,
              paymentMethod: 'M-Pesa B2C Withdrawal'
            });
            notify(`Withdrawal of ${formatKES(amount)} sent! Ref: ${wdTxn.txCode}`);
          }}
          onTriggerSuccessRedirect={triggerSuccessRedirect}
        />
      ) : (
        <BuyerWorkspace
          isGuest={!currentAccount}
          buyerName={currentAccount?.displayName || 'Guest Buyer'}
          buyerPhone={currentAccount?.phone || ''}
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
          paymentRequests={paymentRequests}
          walletBalance={buyerWallet}
          onWithdrawWallet={async (amount, pin) => {
            if (!currentAccount) return;
            const ok = await verifyPin(pin, currentAccount.walletPin, currentAccount.email);
            if (!ok) {
              notify('Invalid 4-Digit Wallet PIN.');
              return;
            }
            if (amount <= 0 || amount > buyerWallet) {
              notify('Insufficient wallet balance.');
              return;
            }
            setBuyerWallet((b) => b - amount);
            const wdTxn = recordTransaction({
              type: 'BUYER_WITHDRAWAL',
              accountId: currentAccount.id,
              accountName: currentAccount.displayName,
              amountKes: amount,
              paymentMethod: 'M-Pesa Withdrawal'
            });
            notify(`Withdrew ${formatKES(amount)}! Ref: ${wdTxn.txCode}`);
          }}
          onOpenCheckout={(payload) => setCheckoutModal(payload)}
          onAdvanceOrder={handleAdvanceOrder}
          onRateShop={(ordId, rating) => {
            setOrders((prev) =>
              prev.map((o) => {
                if (o.id !== ordId) return o;
                const updated = { ...o, rating };
                upsertCloudOrder(updated);
                return updated;
              })
            );
            notify('Thanks for rating this shop!');
          }}
          notify={notify}
        />
      )}

      {showBuyerAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/80 overflow-y-auto">
          <div className="relative min-h-screen">
            <button
              type="button"
              onClick={() => setShowBuyerAuthModal(false)}
              className="fixed top-4 right-4 z-50 px-3 py-1.5 rounded-xl bg-white text-[#1b4d3e] text-xs font-extrabold cursor-pointer shadow-lg"
            >
              ✕ Close
            </button>
            {pendingBuyerActionHint && (
              <div className="bg-[#1b4d3e] text-white text-center text-xs font-bold py-2 px-4">
                {pendingBuyerActionHint}
              </div>
            )}
            <AuthPortal
              accounts={accounts}
              activeEmail={activeEmail}
              onRegisterAccount={handleRegisterAccount}
              onResetPinForEmail={handleResetPinForEmail}
              onLoginSuccess={handleLoginSuccess}
            />
          </div>
        </div>
      )}

      <CheckoutModal
        open={Boolean(checkoutModal)}
        shop={modalShop}
        itemsSubtotal={modalSubtotal}
        buyerName={currentAccount?.displayName || ''}
        buyerPhone={currentAccount?.phone || ''}
        buyerEmail={currentAccount?.email || ''}
        walletBalance={buyerWallet}
        platformFeePercent={platformSettings.feePercent}
        onClose={() => setCheckoutModal(null)}
        onConfirmOrder={handleConfirmOrder}
      />

      <TermsModal open={termsModalOpen} onClose={() => setTermsModalOpen(false)} />
      {appFooter}
    </div>
  );
}