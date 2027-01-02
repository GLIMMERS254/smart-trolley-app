import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  PhoneCall,
  CheckCircle2,
  AlertTriangle,
  ShoppingBag,
  UserPlus,
  MessageSquare,
  SlidersHorizontal,
  ShieldCheck,
  Sparkles,
  Tag,
  CheckCheck,
  MapPin,
  Clock,
  Shuffle,
  Play,
  X,
  Gift,
  Send,
  Search,
  UserCheck,
  Paperclip,
  Smile,
  Star,
  Navigation
} from 'lucide-react';
import { formatKES, formatCountdown } from '../lib/formatters.js';
import { WALLET_ACTIONS_ENABLED } from '../lib/financialMode.js';
import { getChatActivityTime, sortChatThreadsByRecent } from '../lib/chatOrdering.js';
import ServicesDirectory from '../services/ServicesDirectory.jsx';
import { readChatAttachment } from '../lib/chatAttachments.js';
import {
  getProductCategory,
  getProductSearchText,
  PRODUCT_CATEGORIES
} from '../lib/productTaxonomy.js';
import EmojiPicker from 'emoji-picker-react';
import VoiceCallControl from '../components/VoiceCallControl.jsx';
import VoiceNoteRecorder from '../components/VoiceNoteRecorder.jsx';

function parseLocationSearchQuery(rawQuery, shops = []) {
  const clean = String(rawQuery || '').trim().toLowerCase();
  if (!clean) return { itemTerm: '', locationTerm: '' };

  const match = clean.match(
    /^(.*?)\s+\b(?:around|near|in|at|within|from)\b\s+([a-z0-9\s,.-]+)$/i
  );
  if (match) {
    return {
      itemTerm: match[1].trim(),
      locationTerm: match[2].trim()
    };
  }
  const knownLocations = [
    ...new Set(
      (shops || [])
        .flatMap((shop) => [shop.area, shop.pinnedAddress, shop.name])
        .filter(Boolean)
        .flatMap((value) =>
          String(value)
            .split(',')
            .map((part) => part.trim().toLowerCase())
            .filter(Boolean)
        )
    )
  ].sort((a, b) => b.length - a.length);
  const knownLocation = knownLocations.find((value) => {
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`, 'i').test(clean);
  });
  if (knownLocation) {
    return {
      itemTerm: clean
        .replace(
          new RegExp(`\\b${knownLocation.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'),
          ''
        )
        .replace(/^[,\s]+|[,\s]+$/g, ''),
      locationTerm: knownLocation
    };
  }
  return { itemTerm: clean, locationTerm: '' };
}

function seededShuffle(items, seed) {
  const arr = [...items];
  let s = Math.max(1, Number(seed || 1));
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function interleaveProductsAcrossShops(shopBuckets, seed) {
  const shuffledShopBuckets = seededShuffle(shopBuckets, seed).map((bucket) => ({
    ...bucket,
    items: seededShuffle(bucket.items, seed + bucket.shop.id.length * 17)
  }));

  const mixed = [];
  let round = 0;
  let addedInRound = true;
  while (addedInRound) {
    addedInRound = false;
    for (let i = 0; i < shuffledShopBuckets.length; i += 1) {
      const bucket = shuffledShopBuckets[i];
      if (round < bucket.items.length) {
        mixed.push(bucket.items[round]);
        addedInRound = true;
      }
    }
    round += 1;
  }
  return mixed;
}

function distanceBetweenKm(a, b) {
  if (!a || !b) return Number.POSITIVE_INFINITY;
  const radians = (value) => (value * Math.PI) / 180;
  const latDelta = radians(b.latitude - a.latitude);
  const lonDelta = radians(b.longitude - a.longitude);
  const value =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(radians(a.latitude)) *
      Math.cos(radians(b.latitude)) *
      Math.sin(lonDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export default function BuyerWorkspace({
  isGuest = false,
  buyerId = '',
  buyerName,
  buyerPhone = '',
  onRequireAuth,
  shops,
  services = [],
  cart,
  onUpdateCart,
  orders,
  chats,
  typingByShop = {},
  navigationTarget = null,
  onNotifyTyping,
  onMarkChatRead,
  onSendChat,
  onDeleteChatMessage,
  paymentRequests,
  walletBalance,
  onTopUpWallet,
  onWithdrawWallet,
  onOpenCheckout,
  onAdvanceOrder,
  onRateShop,
  transactions = [],
  favoriteShopIds = [],
  viewedShopIds = [],
  onToggleFavoriteShop,
  onViewShop,
  defaultDeliveryLocation = '',
  onSaveDefaultDeliveryLocation,
  onConfirmServiceBooking,
  notify
}) {
  const [tab, setTab] = useState('market');
  const [search, setSearch] = useState('');
  const [selectedCommodity, setSelectedCommodity] = useState('ALL');
  const [sortBy, setSortBy] = useState('random_mix');
  const [feedSeed, setFeedSeed] = useState(() =>
    Math.floor(100000 + Math.random() * 899999)
  );
  const [selectedTierByProd, setSelectedTierByProd] = useState({});
  const [activeShopId, setActiveShopId] = useState(shops[0]?.id || '');
  const [viewingShopProfileId, setViewingShopProfileId] = useState(null);
  const [sharedCategory, setSharedCategory] = useState('');
  const [sharedProductId, setSharedProductId] = useState('');
  const handledShareTargetRef = useRef('');
  const [enquiringProduct, setEnquiringProduct] = useState(null);
  const [reelsSearch, setReelsSearch] = useState('');
  const [reelsSeed, setReelsSeed] = useState(() =>
    Math.floor(100000 + Math.random() * 899999)
  );
  const [focusedReelProdId, setFocusedReelProdId] = useState(null);
  const [chatText, setChatText] = useState('');
  const [cartItemOfferPrices, setCartItemOfferPrices] = useState({});
  const [chatSearch, setChatSearch] = useState('');
  const [chatOfferPrice, setChatOfferPrice] = useState('');
  const [chatAttachment, setChatAttachment] = useState(null);
  const [showChatEmojis, setShowChatEmojis] = useState(false);
  const [showOfferInput, setShowOfferInput] = useState(false);
  const [offerPriceInput, setOfferPriceInput] = useState('');
  const [arrivalCallPhone, setArrivalCallPhone] = useState(buyerPhone || '');
  const [buyerCoordinates, setBuyerCoordinates] = useState(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [recapYear, setRecapYear] = useState(new Date().getFullYear());

  // Shop for Other People (Gift / Proxy Shopping) state
  const [shopForOther, setShopForOther] = useState(false);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientLocation, setRecipientLocation] = useState('');
  const [recipientNote, setRecipientNote] = useState('');

  const [wdAmt, setWdAmt] = useState('');
  const [wdPin, setWdPin] = useState('');
  const [topupAmt, setTopupAmt] = useState('');
  const [topupLoading, setTopupLoading] = useState(false);

  useEffect(() => {
    if (!navigationTarget) return;
    if (navigationTarget.shopId) {
      setActiveShopId(String(navigationTarget.shopId).split('::')[0]);
    }
    if (navigationTarget.tab) {
      setTab(navigationTarget.tab);
    }
  }, [navigationTarget]);

  const shareTarget = useMemo(() => {
    if (typeof window === 'undefined') {
      return { shopId: '', category: '', productId: '' };
    }
    const params = new URLSearchParams(window.location.search);
    return {
      shopId: params.get('shareShop') || '',
      category: params.get('shareCategory') || '',
      productId: params.get('shareProduct') || ''
    };
  }, []);

  useEffect(() => {
    if (!shareTarget.shopId || !shops.length) return;
    const targetKey = `${shareTarget.shopId}:${shareTarget.category}:${shareTarget.productId}`;
    if (handledShareTargetRef.current === targetKey) return;
    const targetShop = shops.find((item) => item.id === shareTarget.shopId);
    if (!targetShop) return;
    if (
      shareTarget.productId &&
      !(targetShop.products || []).some((product) => product.id === shareTarget.productId)
    ) {
      return;
    }
    setActiveShopId(targetShop.id);
    setViewingShopProfileId(targetShop.id);
    setSharedCategory(shareTarget.category);
    setSharedProductId(shareTarget.productId);
    setTab('market');
    handledShareTargetRef.current = targetKey;
  }, [shops, shareTarget]);

  const currentShop = shops.find((s) => s.id === activeShopId) || shops[0] || null;
  const activeThreadId = currentShop
    ? `${currentShop.id}::${buyerId || 'guest'}`
    : '';
  const legacyShopMessages = (chats[currentShop?.id] || []).filter(
    (message) => message.buyerId && message.buyerId === buyerId
  );
  const activeShopMessages =
    chats[activeThreadId] || legacyShopMessages;
  const sellerTypingInfo =
    currentShop && typingByShop[activeThreadId]?.role === 'seller'
      ? typingByShop[activeThreadId]
      : null;

  useEffect(() => {
    if (tab !== 'inbox' || !activeThreadId || !onMarkChatRead) return;
    const hasUnreadFromSeller = activeShopMessages.some(
      (m) => m.sender !== 'buyer' && !m.read
    );
    if (hasUnreadFromSeller) {
      onMarkChatRead(activeThreadId);
    }
  }, [tab, activeThreadId, activeShopMessages, onMarkChatRead]);

  const handleSelectTab = (nextTab) => {
    if (nextTab === 'market' || nextTab === 'reels') {
      setTab(nextTab);
      return;
    }
    if (isGuest && onRequireAuth) {
      const actionMap = {
        cart: 'view your cart and bargain prices',
        inbox: 'message shops and make enquiries',
        orders: 'track your escrow orders',
        wallet: 'access your Buyer wallet'
      };
      if (!onRequireAuth(actionMap[nextTab] || 'continue')) return;
    }
    setTab(nextTab);
  };

  const buyerChatThreads = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    const threads = shops
      .map((s) => {
        const threadId = `${s.id}::${buyerId || 'guest'}`;
        const msgs =
          chats[threadId] ||
          (chats[s.id] || []).filter(
            (message) => message.buyerId && message.buyerId === buyerId
          );
        const last = msgs[msgs.length - 1];
        const unreadCount = msgs.filter((m) => m.sender !== 'buyer' && !m.read).length;
        const hasPendingLink =
          paymentRequests[s.id]?.status === 'PENDING_CUSTOMER_PAYMENT';
        const isTyping = typingByShop[threadId]?.role === 'seller';
        return {
          shopId: s.id,
          threadId,
          shopName: s.name,
          area: s.area,
          avatar: s.avatar,
          kycVerified: s.kycVerified,
          hasPendingLink,
          unreadCount,
          isTyping,
          lastActivityAt: getChatActivityTime(last),
          lastText: isTyping
            ? 'typing...'
            : last?.text || 'Tap to enquire & bargain with this shop',
          lastTime: last?.time || ''
        };
      })
      .filter(
        (t) =>
          !q ||
          t.shopName.toLowerCase().includes(q) ||
          (t.area || '').toLowerCase().includes(q) ||
          t.lastText.toLowerCase().includes(q)
      );
    return sortChatThreadsByRecent(threads);
  }, [shops, chats, paymentRequests, typingByShop, chatSearch, buyerId]);

  const cartItems = [];
  shops.forEach((s) => {
    (s.products || []).forEach((p) => {
      const baseQty = Number(cart[p.id] || 0);
      if (baseQty > 0) {
        cartItems.push({
          cartKey: p.id,
          id: p.id,
          name: p.name,
          price: Number(p.price || 0),
          qty: baseQty,
          lineTotal: Number(p.price || 0) * baseQty,
          shopId: s.id,
          shopName: s.name
        });
      }
      (p.sizeTiers || []).forEach((tier, idx) => {
        const vKey = `${p.id}::${idx}`;
        const vQty = Number(cart[vKey] || 0);
        if (vQty > 0) {
          cartItems.push({
            cartKey: vKey,
            id: p.id,
            name: `${p.name} (${tier.size})`,
            price: Number(tier.price || p.price || 0),
            qty: vQty,
            lineTotal: Number(tier.price || p.price || 0) * vQty,
            shopId: s.id,
            shopName: s.name
          });
        }
      });
    });
  });

  const cartSubtotal = cartItems.reduce((s, i) => s + i.lineTotal, 0);
  const totalCartCount = cartItems.reduce((s, i) => s + i.qty, 0);
  const recapTransactions = transactions.filter(
    (transaction) =>
      new Date(transaction.createdAt || 0).getFullYear() === Number(recapYear)
  );
  const recapTotal = recapTransactions.reduce(
    (total, transaction) => total + Number(transaction.amountKes || 0),
    0
  );

  const getCustomerStockLabel = (product) => {
    const hasQuantity =
      product.stock !== null &&
      product.stock !== undefined &&
      Number.isFinite(Number(product.stock));
    const qty = hasQuantity ? Number(product.stock) : null;
    const tier = hasQuantity
      ? qty <= 0
        ? 'out'
        : qty <= 5
        ? 'low'
        : qty < 25
        ? 'medium'
        : 'large'
      : product.stockTier;
    if (tier === 'out' || (hasQuantity && qty <= 0)) {
      return { text: 'Out of Stock', cls: 'text-rose-600 font-extrabold', out: true };
    }
    if (tier === 'low') {
      return { text: 'Low Stock — Few Left', cls: 'text-orange-700 font-extrabold', out: false };
    }
    if (tier === 'medium') {
      return { text: 'Medium Stock', cls: 'text-amber-700 font-extrabold', out: false };
    }
    return { text: 'In Stock', cls: 'text-[#4d8c32] font-extrabold', out: false };
  };

  const resolveBuyerProductGroup = getProductCategory;

  const getShopScheduleBadge = (shop) => {
    if (shop.tempClosedActive || shop.isOpen === false) {
      return {
        label: shop.closedNote || 'Closed temporarily',
        cls: 'bg-rose-100 text-rose-800 border border-rose-200'
      };
    }
    if (shop.scheduleMode === 'open_forever') {
      return {
        label: 'OPEN 24/7',
        cls: 'bg-[#edf5e6] text-[#254a1c] border border-[#4d8c32]/35'
      };
    }
    const days = (shop.openDays || []).join(', ');
    return {
      label: `OPEN (${days || 'Daily'} • ${shop.opensAt} - ${shop.closesAt})`,
      cls: 'bg-[#edf5e6] text-[#254a1c] border border-[#4d8c32]/35'
    };
  };

  const commodityCategories = useMemo(() => {
    return ['ALL', ...PRODUCT_CATEGORIES];
  }, [shops]);

  const parsedSearch = parseLocationSearchQuery(search, shops);

  const { feedEntries, isFallbackNearbyResult } = useMemo(() => {
    const { itemTerm, locationTerm } = parsedSearch;

    const buildShopBuckets = (shopList, locationTagBuilder = null) => {
      const buckets = [];
      shopList.forEach((s) => {
        if (sortBy === 'verified' && !s.kycVerified) return;
        const prods = s.products || [];
        const matchedItems = prods
          .filter((p) => {
            const grp = resolveBuyerProductGroup(p);
            if (selectedCommodity !== 'ALL' && grp !== selectedCommodity) return false;
            if (!itemTerm || itemTerm === 'shops') return true;
            const searchText = getProductSearchText(p);
            return (
              searchText.includes(itemTerm) ||
              grp.toLowerCase().includes(itemTerm) ||
              (s.area || '').toLowerCase().includes(itemTerm) ||
              (s.name || '').toLowerCase().includes(itemTerm)
            );
          })
          .map((p) => ({
            shop: s,
            product: p,
            commodityGroup: resolveBuyerProductGroup(p),
            locationTag: locationTagBuilder ? locationTagBuilder(s) : ''
          }));

        if (matchedItems.length > 0) {
          buckets.push({ shop: s, items: matchedItems });
        }
      });
      return buckets;
    };

    let buckets = [];
    let fallbackUsed = false;

    if (locationTerm) {
      const inAreaShops =
        ['me', 'my location', 'near me'].includes(locationTerm) && buyerCoordinates
          ? [...(shops || [])]
              .filter(
                (shop) =>
                  Number.isFinite(Number(shop.latitude)) &&
                  Number.isFinite(Number(shop.longitude))
              )
              .sort(
                (a, b) =>
                  distanceBetweenKm(buyerCoordinates, {
                    latitude: Number(a.latitude),
                    longitude: Number(a.longitude)
                  }) -
                  distanceBetweenKm(buyerCoordinates, {
                    latitude: Number(b.latitude),
                    longitude: Number(b.longitude)
                  })
              )
          : (shops || []).filter((s) => {
              const locBlob = `${s.area || ''} ${s.pinnedAddress || ''} ${s.name || ''}`.toLowerCase();
              return locBlob.includes(locationTerm);
            });
      buckets = buildShopBuckets(inAreaShops, (s) => `In ${s.area || locationTerm}`);

      if (buckets.length === 0) {
        buckets = buildShopBuckets(
          shops || [],
          (s) => `Nearby / Delivers (${s.area || 'Nairobi'})`
        );
        if (buckets.length > 0) fallbackUsed = true;
      }
    } else {
      const rankedShops = [...(shops || [])].sort((a, b) => {
        const favoriteDiff = Number(favoriteShopIds.includes(b.id)) - Number(favoriteShopIds.includes(a.id));
        if (favoriteDiff) return favoriteDiff;
        if (!buyerCoordinates) return 0;
        return (
          distanceBetweenKm(buyerCoordinates, {
            latitude: Number(a.latitude),
            longitude: Number(a.longitude)
          }) -
          distanceBetweenKm(buyerCoordinates, {
            latitude: Number(b.latitude),
            longitude: Number(b.longitude)
          })
        );
      });
      buckets = buildShopBuckets(rankedShops);
    }

    let mixedEntries = interleaveProductsAcrossShops(buckets, feedSeed);

    if (sortBy === 'price_asc') {
      mixedEntries = [...mixedEntries].sort(
        (a, b) => Number(a.product.price || 0) - Number(b.product.price || 0)
      );
    } else if (sortBy === 'price_desc') {
      mixedEntries = [...mixedEntries].sort(
        (a, b) => Number(b.product.price || 0) - Number(a.product.price || 0)
      );
    } else if (sortBy === 'discounts') {
      mixedEntries = [...mixedEntries].sort((a, b) => {
        const discA =
          Number(a.product.originalPrice || 0) > Number(a.product.price || 0) ? 1 : 0;
        const discB =
          Number(b.product.originalPrice || 0) > Number(b.product.price || 0) ? 1 : 0;
        return discB - discA;
      });
    }
    mixedEntries.sort((a, b) => {
      const favoriteDiff =
        Number(favoriteShopIds.includes(b.shop.id)) -
        Number(favoriteShopIds.includes(a.shop.id));
      if (favoriteDiff) return favoriteDiff;
      if (
        buyerCoordinates &&
        ['me', 'my location', 'near me'].includes(locationTerm)
      ) {
        return (
          distanceBetweenKm(buyerCoordinates, {
            latitude: Number(a.shop.latitude),
            longitude: Number(a.shop.longitude)
          }) -
          distanceBetweenKm(buyerCoordinates, {
            latitude: Number(b.shop.latitude),
            longitude: Number(b.shop.longitude)
          })
        );
      }
      return 0;
    });

    return { feedEntries: mixedEntries, isFallbackNearbyResult: fallbackUsed };
  }, [
    shops,
    search,
    parsedSearch.itemTerm,
    parsedSearch.locationTerm,
    selectedCommodity,
    sortBy,
    feedSeed,
    favoriteShopIds,
    buyerCoordinates
  ]);

  const reelEntries = useMemo(() => {
    const q = reelsSearch.trim().toLowerCase();
    const list = [];
    (shops || []).forEach((s) => {
      (s.products || []).forEach((p) => {
        if (!p.videoUrl) return;
        const match =
          !q ||
          (p.name || '').toLowerCase().includes(q) ||
          (p.videoCaption || '').toLowerCase().includes(q) ||
          (p.productCategory || '').toLowerCase().includes(q) ||
          (s.name || '').toLowerCase().includes(q);
        if (match) {
          list.push({ shop: s, product: p });
        }
      });
    });

    const shuffled = seededShuffle(list, reelsSeed);
    if (focusedReelProdId) {
      const idx = shuffled.findIndex((r) => r.product.id === focusedReelProdId);
      if (idx > 0) {
        const [picked] = shuffled.splice(idx, 1);
        shuffled.unshift(picked);
      }
    }
    return shuffled;
  }, [shops, reelsSearch, reelsSeed, focusedReelProdId]);

  const handleEnquireSingleProduct = (shop, product, chosenVariant = null) => {
    const labelName = chosenVariant ? `${product.name} (${chosenVariant.size})` : product.name;
    const labelPrice = chosenVariant ? chosenVariant.price : product.price;

    if (
      isGuest &&
      onRequireAuth &&
      !onRequireAuth(`enquire about ${labelName} from ${shop.name}`)
    ) {
      return;
    }
    setViewingShopProfileId(null);
    onViewShop?.(shop.id);
    setActiveShopId(shop.id);
    setEnquiringProduct({
      shopId: shop.id,
      shopName: shop.name,
      product: { ...product, name: labelName, price: labelPrice }
    });
    setChatText(
      `Hi ${shop.name}! Is "${labelName}" (Listed at ${formatKES(
        labelPrice
      )}) still available? What is your best final price & delivery time?`
    );
    setTab('inbox');
  };

  const openShopProfile = (shopId) => {
    setSharedCategory('');
    setSharedProductId('');
    setViewingShopProfileId(shopId);
    onViewShop?.(shopId);
  };

  const handleFindNearbyShops = () => {
    if (!navigator.geolocation) {
      notify('Location search is not supported by this browser.');
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBuyerCoordinates({
          latitude: coords.latitude,
          longitude: coords.longitude
        });
        setSearch('shops around me');
        setLocationLoading(false);
      },
      (error) => {
        setLocationLoading(false);
        notify(
          error.code === error.PERMISSION_DENIED
            ? 'Allow location access in your browser to find nearby shops.'
            : 'Could not get your location. Try again or search by town/estate.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSendCartCatalogue = () => {
    if (isGuest && onRequireAuth && !onRequireAuth('send your cart and bargain prices')) {
      return;
    }
    if (cartItems.length === 0) {
      notify('Your cart is empty! Add products to your cart first.');
      return;
    }
    if (shopForOther && (!recipientName.trim() || !recipientPhone.trim() || !recipientLocation.trim())) {
      notify('Please enter the recipient name, phone number, and delivery location.');
      return;
    }
    const distinctShopIds = [...new Set(cartItems.map((item) => item.shopId))];
    if (distinctShopIds.length !== 1) {
      notify('Send a bargain cart for one shop at a time so each shop gets only its own items.');
      return;
    }
    const targetShopId = distinctShopIds[0] || currentShop?.id;
    if (!targetShopId) return;

    const proposedOffer = Number(offerPriceInput || 0);
    const proposedItems = cartItems.map((item) => {
      const offeredUnitPrice = Number(cartItemOfferPrices[item.cartKey] || 0);
      return {
        cartKey: item.cartKey,
        id: item.id,
        name: item.name,
        qty: item.qty,
        price: item.price,
        listedUnitPrice: item.price,
        proposedUnitPrice: offeredUnitPrice > 0 ? offeredUnitPrice : undefined,
        lineTotal: item.lineTotal
      };
    });
    const itemsListText = proposedItems
      .map(
        (item) =>
          `${item.qty}x ${item.name}${
            item.proposedUnitPrice
              ? ` (offer ${formatKES(item.proposedUnitPrice)} each)`
              : ''
          }`
      )
      .join(', ');
    const contactPhone = shopForOther ? recipientPhone.trim() : arrivalCallPhone || buyerPhone;

    const recipientText = shopForOther
      ? ` • 🎁 SHOPPING FOR: ${recipientName.trim()} (${recipientPhone.trim()}) • Location: ${recipientLocation.trim()}${
          recipientNote.trim() ? ` • Note: ${recipientNote.trim()}` : ''
        }`
      : '';

    const offerText =
      proposedOffer > 0
        ? `Hi! I'd like to order: ${itemsListText} (Listed: ${formatKES(
            cartSubtotal
          )}). My proposed offer price is ${formatKES(proposedOffer)}. Call: ${contactPhone}${recipientText}`
        : `Hi! Here is my Cart Catalogue (${itemsListText}) — Listed Subtotal: ${formatKES(
            cartSubtotal
          )}. Let's discuss the best price! Call: ${contactPhone}${recipientText}`;

    onSendChat(targetShopId, {
      type: 'cart_catalogue',
      buyerName,
      arrivalPhone: contactPhone,
      proposedOffer: proposedOffer > 0 ? proposedOffer : undefined,
      isGiftFromAbroad: shopForOther,
      recipientName: shopForOther ? recipientName.trim() : buyerName,
      recipientPhone: contactPhone,
      recipientLocation: shopForOther ? recipientLocation.trim() : '',
      items: proposedItems,
      subtotal: cartSubtotal,
      proposedItemsSubtotal: proposedItems.reduce(
        (total, item) =>
          total +
          Number(item.proposedUnitPrice ?? item.listedUnitPrice) * Number(item.qty || 1),
        0
      ),
      text: offerText
    });

    setActiveShopId(targetShopId);
    setOfferPriceInput('');
    setTab('inbox');
    notify(
      shopForOther
        ? `Cart sent for ${recipientName.trim()}! Seller can now share a payment link.`
        : 'Cart Catalogue & price offer sent to Shop Chat!'
    );
  };

  const profiledShop = shops.find((s) => s.id === viewingShopProfileId) || null;
  const profiledProducts = (profiledShop?.products || []).filter((product) => {
    if (sharedProductId) return product.id === sharedProductId;
    if (sharedCategory) {
      return resolveBuyerProductGroup(product).toLowerCase() === sharedCategory.toLowerCase();
    }
    return true;
  });

  const renderProductCard = (
    shop,
    p,
    sectionName,
    { showShopHeader = true, locationTag = '' } = {}
  ) => {
    const st = getCustomerStockLabel(p);
    const tiers = Array.isArray(p.sizeTiers) ? p.sizeTiers : [];
    const activeTierIdx = Number(selectedTierByProd[p.id] || 0);
    const activeTier = tiers[activeTierIdx] || null;
    const displayImage = activeTier?.image || p.image;
    const displayPrice = activeTier?.price ?? p.price;
    const displayOriginalPrice = activeTier?.originalPrice ?? p.originalPrice;
    const hasDiscount = Number(displayOriginalPrice || 0) > Number(displayPrice || 0);
    const cartTargetKey = tiers.length > 1 && activeTier ? `${p.id}::${activeTierIdx}` : p.id;

    return (
      <div
        key={`${shop.id}-${p.id}`}
        className="border border-[#254a1c]/15 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#4d8c32] hover:shadow-md transition bg-white"
      >
        <div>
          {showShopHeader && (
            <button
              type="button"
              onClick={() => openShopProfile(shop.id)}
              className="w-full px-3 py-2 bg-[#edf5e6]/70 hover:bg-[#dcebcf]/70 border-b border-[#4d8c32]/15 flex items-center justify-between gap-2 text-left group cursor-pointer transition"
              title={`Tap to view more about ${shop.name}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {shop.avatar ? (
                  <img
                    src={shop.avatar}
                    alt={shop.name}
                    className="w-7 h-7 rounded-lg object-cover border border-[#4d8c32]/25 shrink-0"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-[#4d8c32] text-white flex items-center justify-center text-[10px] font-extrabold shrink-0">
                    {shop.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-extrabold text-[#254a1c] truncate group-hover:underline">
                      {shop.name}
                    </span>
                    {shop.kycVerified && (
                      <Sparkles
                        className="w-3 h-3 text-[#4d8c32] shrink-0"
                        title="Pro Verified Shop"
                      />
                    )}
                  </div>
                  <div className="text-[9px] text-[#4d8c32]/70 truncate">
                    {shop.area || shop.pinnedAddress} • ★ {Number(shop.rating || 5).toFixed(1)}
                  </div>
                </div>
              </div>

              <span className="text-[10px] font-extrabold text-[#4d8c32] group-hover:translate-x-0.5 transition shrink-0">
                View Shop →
              </span>
            </button>
          )}

          {displayImage && (
            <div className="w-full h-52 bg-white border-b border-[#edf5e6] flex items-center justify-center p-2 relative">
              {hasDiscount && (
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#4d8c32] text-white text-[10px] font-extrabold shadow-xs">
                  {p.discountLabel ||
                    `SAVE ${Math.round(
                      ((Number(displayOriginalPrice) - Number(displayPrice)) /
                        Number(displayOriginalPrice)) *
                        100
                    )}%`}
                </span>
              )}
              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#edf5e6] border border-[#4d8c32]/25 text-[#254a1c] text-[9px] font-extrabold">
                {sectionName}
              </span>
              <img
                src={displayImage}
                alt={activeTier ? `${p.name} - ${activeTier.size}` : p.name}
                className={`max-h-full max-w-full w-auto h-auto object-contain rounded-lg transition-all ${
                  st.out ? 'opacity-50 grayscale' : ''
                }`}
              />
            </div>
          )}

          <div className="p-3.5 space-y-1.5">
            <div className="flex justify-between items-center text-[10px] gap-1">
              <span className={st.cls}>{st.text}</span>
              {locationTag ? (
                <span className="px-1.5 py-0.5 rounded bg-[#edf5e6] text-[#254a1c] font-bold truncate">
                  {locationTag}
                </span>
              ) : (
                !displayImage && (
                  <span className="text-[#4d8c32]/70 font-bold">{sectionName}</span>
                )
              )}
            </div>

            <h4 className="text-xs font-extrabold text-[#254a1c]">{p.name}</h4>

            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-base font-extrabold text-[#4d8c32]">
                {formatKES(displayPrice)}
              </span>
              {hasDiscount && (
                <span className="text-xs font-bold line-through text-slate-400">
                  {formatKES(displayOriginalPrice)}
                </span>
              )}
              {activeTier && tiers.length > 1 && (
                <span className="text-[11px] font-bold text-[#4d8c32]">({activeTier.size})</span>
              )}
            </div>

            {hasDiscount && (p.discountReason || p.discountEndsAt) && (
              <div className="px-2 py-1 rounded-lg bg-[#edf5e6] border border-[#4d8c32]/25 text-[10px] font-extrabold text-[#254a1c]">
                {p.discountReason || 'Special Discount'}
                {p.discountEndsAt ? ` • ${p.discountEndsAt}` : ''}
              </div>
            )}

            {tiers.length > 1 && (
              <div className="pt-1 space-y-1">
                <div className="text-[10px] font-bold text-[#254a1c]/70">Select Pack / Size:</div>
                <div className="flex flex-wrap gap-1.5">
                  {tiers.map((t, idx) => {
                    const isSelected = activeTierIdx === idx;
                    return (
                      <button
                        key={`${p.id}-opt-${idx}`}
                        type="button"
                        onClick={() =>
                          setSelectedTierByProd((prev) => ({
                            ...prev,
                            [p.id]: idx
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border flex items-center gap-1.5 cursor-pointer transition ${
                          isSelected
                            ? 'bg-[#4d8c32] text-white border-[#4d8c32]'
                            : 'bg-white text-[#254a1c] border-[#4d8c32]/35 hover:bg-[#edf5e6]'
                        }`}
                      >
                        {t.image && (
                          <img
                            src={t.image}
                            alt={t.size}
                            className="w-4 h-4 rounded-xs object-contain bg-white"
                          />
                        )}
                        <span>
                          {t.size} • {formatKES(t.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {p.deliveryPolicyText && (
              <div className="text-[10px] text-[#4d8c32]/70 pt-0.5">{p.deliveryPolicyText}</div>
            )}
          </div>
        </div>

        <div className="p-3 pt-0 space-y-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={st.out}
              onClick={() => {
                if (isGuest && onRequireAuth && !onRequireAuth(`add ${p.name} to your cart`)) {
                  return;
                }
                onUpdateCart(cartTargetKey, 1);
                const addedLabel = activeTier ? `${p.name} (${activeTier.size})` : p.name;
                notify(`Added ${addedLabel} to Cart (${totalCartCount + 1} items).`);
              }}
              className="py-2 rounded-lg border border-[#4d8c32]/40 text-[#4d8c32] hover:bg-[#edf5e6] text-[11px] font-bold disabled:opacity-40 cursor-pointer"
            >
              {st.out ? 'Out of Stock' : '+ Add Cart'}
            </button>
            <button
              type="button"
              onClick={() =>
                handleEnquireSingleProduct(shop, p, tiers.length > 1 ? activeTier : null)
              }
              className="py-2 rounded-lg bg-[#edf5e6] hover:bg-[#dcebcf] text-[#254a1c] border border-[#4d8c32]/35 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Tag className="w-3 h-3" /> Enquire / Offer
            </button>
          </div>
          {p.videoUrl && (
            <button
              type="button"
              onClick={() => {
                setFocusedReelProdId(p.id);
                setReelsSearch('');
                setTab('reels');
              }}
              className="w-full py-2 rounded-lg bg-[#254a1c] hover:bg-[#356e24] text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              ▶ See How-to-Use Video
            </button>
          )}
          <button
            type="button"
            disabled={st.out}
            onClick={() => {
              if (isGuest && onRequireAuth && !onRequireAuth(`purchase ${p.name}`)) {
                return;
              }
              setViewingShopProfileId(null);
              onOpenCheckout({
                type: 'direct',
                shopId: shop.id,
                productId: p.id,
                variantIndex: activeTierIdx,
                overridePrice: displayPrice,
                variantLabel: activeTier?.size || '',
                qty: 1
              });
            }}
            className="w-full py-2.5 rounded-lg bg-[#4d8c32] hover:bg-[#356e24] text-white text-[11px] font-extrabold disabled:bg-slate-300 cursor-pointer"
          >
            Buy {activeTier && tiers.length > 1 ? activeTier.size : 'Direct'} (
            {formatKES(displayPrice)})
          </button>
        </div>
      </div>
    );
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 space-y-4">
      {isGuest && (
        <div className="bg-[#4d8c32] text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
          <div>
            <span className="font-extrabold">
              Welcome to Smart Trolley Marketplace!
            </span>{' '}
            <span className="text-[#edf5e6]">
              Shop for yourself or send to family &amp; friends. Wallet orders currently update an internal ledger only.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onRequireAuth && onRequireAuth('enquire, bargain, and buy')}
            className="px-4 py-2 rounded-xl bg-white hover:bg-[#edf5e6] text-[#4d8c32] font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Create Free Buyer Account / Sign In
          </button>
        </div>
      )}

      {/* Top Buyer Navigation Bar — Logo Green & White */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-[#254a1c]/15 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['market', 'Discover Products'],
            ['services', 'Services & Bookings'],
            ['reels', 'Reels'],
            ['cart', `Cart & Bargain (${totalCartCount})`],
            ['inbox', 'Enquiries & Chat'],
            ['orders', `My Orders (${orders.length})`],
            ['wallet', 'Wallet (test only)'],
            ['activity', 'Yearly Recap']
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                tab === id && id !== 'reels'
                  ? 'bg-[#4d8c32] text-white shadow-xs'
                  : tab === id
                  ? 'bg-[#edf5e6] text-[#254a1c] shadow-xs'
                  : 'text-[#254a1c] hover:bg-[#edf5e6]'
              }`}
            >
              {id === 'reels' ? (
                <span className="flex items-center gap-1.5">
                  <Play className="w-3.5 h-3.5 text-[#4d8c32]" />
                  {label}
                </span>
              ) : label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-bold text-amber-700 px-2 flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5" /> Test wallet only • no real funds
        </span>
      </div>

      {currentShop && buyerId && (
        <div className="flex justify-end rounded-xl bg-[#4d8c32] px-3 py-2">
          <VoiceCallControl
            threadId={activeThreadId}
            selfId={buyerId}
            peerId={currentShop.ownerAccountId}
            peerName={currentShop.name}
            selfName={buyerName || 'Buyer'}
          />
        </div>
      )}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
        {(shops || [])
          .filter((shop) => shop.id !== currentShop?.id && shop.ownerAccountId)
          .map((shop) => (
            <VoiceCallControl
              key={shop.id}
              threadId={`${shop.id}::${buyerId}`}
              selfId={buyerId}
              peerId={shop.ownerAccountId}
              peerName={shop.name}
              selfName={buyerName || 'Buyer'}
              listenOnly
            />
          ))}
      </div>

      {/* TIKTOK-STYLE PRODUCT VIDEO REELS FEED */}
      {tab === 'services' && (
        <ServicesDirectory
          providers={services}
          buyerName={buyerName}
          buyerPhone={buyerPhone}
          notify={notify}
          onConfirmBooking={(booking) => {
            if (onRequireAuth && isGuest) {
              onRequireAuth('Sign in to confirm a service booking.');
              return;
            }
            if (onConfirmServiceBooking) {
              onConfirmServiceBooking({
                ...booking,
                buyerId: buyerId || '',
                buyerName: buyerName || 'Guest Buyer',
                status: 'PENDING_CONFIRMATION'
              });
            }
          }}
        />
      )}

      {tab === 'reels' && (
        <div className="space-y-3">
          <div className="bg-white p-3 rounded-2xl border border-[#254a1c]/15 flex flex-wrap items-center gap-2">
            <input
              value={reelsSearch}
              onChange={(e) => {
                setFocusedReelProdId(null);
                setReelsSearch(e.target.value);
              }}
              placeholder='Search reels e.g. "how to connect a tv", "rice"...'
              className="flex-1 min-w-[200px] px-3.5 py-2 text-xs border border-[#4d8c32]/25 rounded-xl font-medium"
            />
            <button
              type="button"
              onClick={() => {
                setFocusedReelProdId(null);
                setReelsSeed(Math.floor(100000 + Math.random() * 899999));
              }}
              className="px-3.5 py-2 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" /> Shuffle Reels
            </button>
          </div>

          {reelEntries.length === 0 ? (
            <div className="bg-[#4d8c32] text-white rounded-2xl p-12 text-center text-xs space-y-2">
              <div className="font-extrabold text-sm">No product videos found yet.</div>
              <p className="text-[#edf5e6]">
                Try clearing your search or check back as shops upload how-to-use reels.
              </p>
            </div>
          ) : (
            <div className="max-w-md mx-auto h-[72vh] overflow-y-auto snap-y snap-mandatory rounded-3xl bg-black border border-[#254a1c] shadow-2xl">
              {reelEntries.map(({ shop, product }) => (
                <div
                  key={`reel-${shop.id}-${product.id}`}
                  className="relative w-full h-[72vh] snap-start flex items-center justify-center bg-black overflow-hidden"
                >
                  <video
                    src={product.videoUrl}
                    controls
                    loop
                    playsInline
                    className="w-full h-full object-contain bg-black"
                  />

                  <div className="absolute bottom-14 left-3 right-3 p-3.5 rounded-2xl bg-[#4d8c32]/90 backdrop-blur-md border border-white/20 text-white space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openShopProfile(shop.id)}
                        className="text-[11px] font-extrabold text-[#edf5e6] hover:underline truncate cursor-pointer"
                      >
                        {shop.name} • {shop.area}
                      </button>
                      <span className="text-xs font-extrabold text-white shrink-0">
                        {formatKES(product.price)}
                      </span>
                    </div>

                    <div className="text-xs font-extrabold">{product.name}</div>
                    {product.videoCaption && (
                      <p className="text-[11px] text-[#edf5e6] line-clamp-2">
                        {product.videoCaption}
                      </p>
                    )}

                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSearch(product.name);
                          setTab('market');
                        }}
                        className="py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[10px] font-extrabold cursor-pointer"
                      >
                        View Product
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            isGuest &&
                            onRequireAuth &&
                            !onRequireAuth(`add ${product.name} to cart`)
                          ) {
                            return;
                          }
                          onUpdateCart(product.id, 1);
                          notify(`Added ${product.name} to Cart.`);
                        }}
                        className="py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[10px] font-extrabold cursor-pointer"
                      >
                        + Cart
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            isGuest &&
                            onRequireAuth &&
                            !onRequireAuth(`buy ${product.name}`)
                          ) {
                            return;
                          }
                          onOpenCheckout({
                            type: 'direct',
                            shopId: shop.id,
                            productId: product.id,
                            qty: 1
                          });
                        }}
                        className="py-2 rounded-xl bg-white hover:bg-[#edf5e6] text-[#4d8c32] text-[10px] font-extrabold cursor-pointer"
                      >
                        Buy Now
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: DISCOVERY FEED */}
      {tab === 'market' && (
        <div className="space-y-4">
          <div className="bg-white p-3.5 rounded-2xl border border-[#254a1c]/15 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder='Search e.g. "rice around kasarani", "beans", "tissue papers", or shop name...'
                className="flex-1 min-w-[220px] px-3.5 py-2 text-xs border border-[#4d8c32]/25 rounded-xl font-medium"
              />
              <button
                type="button"
                onClick={handleFindNearbyShops}
                disabled={locationLoading}
                className="px-3 py-2 rounded-xl bg-[#edf5e6] text-[#254a1c] border border-[#4d8c32]/30 text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-60"
              >
                <Navigation className="w-3.5 h-3.5" />
                {locationLoading ? 'Finding location…' : 'Shops near me'}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#4d8c32]" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-2 text-xs border border-[#4d8c32]/25 rounded-xl font-bold bg-[#edf5e6]/50 text-[#254a1c]"
                >
                  <option value="random_mix">Feed: Dynamic Multi-Shop Mix</option>
                  <option value="discounts">Discounts First</option>
                  <option value="price_asc">Price: Lowest to Highest</option>
                  <option value="price_desc">Price: Highest to Lowest</option>
                  <option value="verified">Pro Verified Shops Only</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setSortBy('random_mix');
                    setFeedSeed(Math.floor(100000 + Math.random() * 899999));
                  }}
                  className="px-3 py-2 rounded-xl bg-[#edf5e6] hover:bg-[#dcebcf] text-[#4d8c32] border border-[#4d8c32]/35 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Shuffle Feed
                </button>
              </div>

              {totalCartCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('cart')}
                  className="px-4 py-2 rounded-xl bg-[#4d8c32] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Cart &amp; Bargain ({totalCartCount} • {formatKES(cartSubtotal)})
                </button>
              )}
            </div>

            {commodityCategories.length > 1 && (
              <div className="flex items-center gap-1.5 pt-2 border-t border-[#edf5e6] overflow-x-auto whitespace-nowrap">
                <span className="text-[10px] font-extrabold uppercase text-[#4d8c32]/70 mr-1">
                  Categories:
                </span>
                {commodityCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCommodity(cat)}
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer shrink-0 ${
                      selectedCommodity === cat
                        ? 'bg-[#4d8c32] text-white'
                        : 'bg-[#edf5e6] text-[#254a1c] hover:bg-[#dcebcf]'
                    }`}
                  >
                    {cat === 'ALL' ? 'All Products' : cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isFallbackNearbyResult && parsedSearch.locationTerm && (
            <div className="p-3.5 rounded-2xl bg-[#edf5e6] border border-[#4d8c32]/35 text-xs text-[#254a1c] flex flex-wrap items-center justify-between gap-2">
              <div>
                No shop directly inside{' '}
                <strong className="capitalize">{parsedSearch.locationTerm}</strong> has{' '}
                <strong>&ldquo;{parsedSearch.itemTerm}&rdquo;</strong> listed yet — showing{' '}
                <strong>{feedEntries.length} products from nearby shops</strong> that deliver there!
              </div>
              <button
                type="button"
                onClick={() => setSearch(parsedSearch.itemTerm)}
                className="px-3 py-1 rounded-lg bg-[#4d8c32] text-white font-extrabold cursor-pointer"
              >
                Show All Locations
              </button>
            </div>
          )}

          {feedEntries.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-[#254a1c]/60">
              No matching products found yet. Try clearing your search or category filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {feedEntries.map(({ shop, product, commodityGroup, locationTag }) =>
                renderProductCard(shop, product, commodityGroup, {
                  showShopHeader: true,
                  locationTag
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* FULL SHOP PROFILE MODAL */}
      {profiledShop && (
        <div className="fixed inset-0 z-50 bg-black/75 overflow-y-auto flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-[#254a1c]/20">
            <div className="p-4 sm:p-5 bg-[#4d8c32] text-white flex items-start justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3.5">
                {profiledShop.avatar ? (
                  <img
                    src={profiledShop.avatar}
                    alt={profiledShop.name}
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-white shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-white text-[#4d8c32] flex items-center justify-center text-lg font-extrabold shrink-0">
                    {profiledShop.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold">{profiledShop.name}</h2>
                    {profiledShop.kycVerified && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-white text-[#4d8c32]">
                        PRO VERIFIED
                      </span>
                    )}
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-[#254a1c] text-white">
                      ★ {Number(profiledShop.rating || 5).toFixed(1)} (
                      {profiledShop.reviewCount || 0} reviews)
                    </span>
                  </div>
                  <p className="text-xs text-[#edf5e6] mt-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {profiledShop.pinnedAddress} ({profiledShop.area})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setViewingShopProfileId(null)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onToggleFavoriteShop?.(profiledShop.id)}
                aria-label={
                  favoriteShopIds.includes(profiledShop.id)
                    ? 'Remove shop from favorites'
                    : 'Add shop to favorites'
                }
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white"
              >
                <Star
                  className={`w-4 h-4 ${
                    favoriteShopIds.includes(profiledShop.id) ? 'fill-amber-300 text-amber-300' : ''
                  }`}
                />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#edf5e6] border border-[#4d8c32]/25 space-y-1">
                  <div className="text-[10px] font-extrabold uppercase text-[#4d8c32] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Operating Hours
                  </div>
                  <div className="font-extrabold text-[#254a1c]">
                    {getShopScheduleBadge(profiledShop).label}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#edf5e6] border border-[#4d8c32]/25 space-y-1">
                  <div className="text-[10px] font-extrabold uppercase text-[#4d8c32]">
                    Delivery Policy
                  </div>
                  <div className="font-extrabold text-[#254a1c]">
                    {profiledShop.deliveryCostBearer === 'seller'
                      ? 'Free Delivery (Covered by Seller)'
                      : `Buyer Pays Delivery (+${formatKES(profiledShop.deliveryFeeKes)})`}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#edf5e6] border border-[#4d8c32]/25 space-y-1">
                  <div className="text-[10px] font-extrabold uppercase text-[#4d8c32]">
                    Wallet Ledger Status
                  </div>
                  <div className="font-extrabold text-[#4d8c32]">
                    Internal records only — no M-Pesa movement
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t">
                <h3 className="text-sm font-extrabold text-[#254a1c]">
                  {sharedProductId
                    ? `Shared Product (${profiledProducts.length})`
                    : sharedCategory
                    ? `${sharedCategory} Category (${profiledProducts.length} Items)`
                    : `Full Shop Catalogue (${profiledProducts.length} Items)`}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    const targetId = profiledShop.id;
                    if (
                      isGuest &&
                      onRequireAuth &&
                      !onRequireAuth(`enquire and bargain with ${profiledShop.name}`)
                    ) {
                      return;
                    }
                    setViewingShopProfileId(null);
                    setActiveShopId(targetId);
                    setEnquiringProduct(null);
                    setTab('inbox');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Chat With {profiledShop.name}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {profiledProducts.map((p) =>
                  renderProductCard(profiledShop, p, resolveBuyerProductGroup(p), {
                    showShopHeader: false
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CART & SHOP FOR OTHER PEOPLE */}
      {tab === 'cart' && (
        <div className="bg-white rounded-2xl border border-[#254a1c]/15 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf5e6] pb-3">
            <div>
              <h2 className="text-base font-extrabold text-[#254a1c]">
                Your Cart ({totalCartCount} items • Listed Subtotal: {formatKES(cartSubtotal)})
              </h2>
              <p className="text-[11px] text-[#4d8c32]/70">
                Shop for yourself or send to someone else by adding their name, phone number, and location below.
              </p>
            </div>
          </div>

          {cartItems.length === 0 ? (
            <p className="text-xs text-[#254a1c]/60 py-6 text-center">Your cart is empty.</p>
          ) : (
            <>
              <div className="divide-y divide-[#edf5e6]">
                {cartItems.map((it) => (
                  <div key={it.cartKey} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-extrabold text-[#254a1c]">{it.name}</div>
                      <div className="text-[#4d8c32]/70">
                        {it.shopName} • {formatKES(it.price)} each
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateCart(it.cartKey, -1)}
                        className="w-7 h-7 rounded-lg border border-[#4d8c32]/35 text-[#4d8c32] font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="font-extrabold w-5 text-center text-[#254a1c]">{it.qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateCart(it.cartKey, 1)}
                        className="w-7 h-7 rounded-lg border border-[#4d8c32]/35 text-[#4d8c32] font-bold cursor-pointer"
                      >
                        +
                      </button>
                      <span className="font-extrabold w-24 text-right text-[#4d8c32]">
                        {formatKES(it.lineTotal)}
                      </span>
                      <label className="flex items-center gap-1 text-[10px] font-bold text-[#254a1c]">
                        Offer each
                        <input
                          type="number"
                          min="1"
                          value={cartItemOfferPrices[it.cartKey] || ''}
                          onChange={(event) =>
                            setCartItemOfferPrices((previous) => ({
                              ...previous,
                              [it.cartKey]: event.target.value
                            }))
                          }
                          placeholder={String(it.price)}
                          className="w-24 rounded-lg border border-[#4d8c32]/30 px-2 py-1.5"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              {/* Shop For Someone Else Card */}
              <div className="p-4 rounded-2xl bg-[#edf5e6] border border-[#4d8c32]/35 space-y-3 text-xs">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#4d8c32] text-white flex items-center justify-center shrink-0">
                      <Gift className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-extrabold text-[#254a1c]">
                        Shopping for Someone Else? (Send to Their Location)
                      </div>
                      <div className="text-[10px] text-[#4d8c32]">
                        Enter the recipient&apos;s name, phone number &amp; location link/address.
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={shopForOther}
                    onChange={(e) => setShopForOther(e.target.checked)}
                    className="w-5 h-5 accent-[#4d8c32] cursor-pointer"
                  />
                </label>

                {shopForOther && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#4d8c32]/25">
                    <div>
                      <label className="block text-[10px] font-bold text-[#254a1c] mb-1">
                        Recipient Full Name *
                      </label>
                      <input
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder="e.g. Mary Wanjiku"
                        className="w-full px-3 py-2 border border-[#4d8c32]/35 rounded-xl bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[#254a1c] mb-1">
                        Recipient Phone Number (+254...) *
                      </label>
                      <input
                        value={recipientPhone}
                        onChange={(e) => setRecipientPhone(e.target.value)}
                        placeholder="+2547..."
                        className="w-full px-3 py-2 border border-[#4d8c32]/35 rounded-xl bg-white font-bold"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-[#254a1c] mb-1">
                        Recipient Location / Estate / Google Maps Link *
                      </label>
                      <input
                        value={recipientLocation}
                        onChange={(e) => setRecipientLocation(e.target.value)}
                        placeholder="e.g. Kasarani Seasons, Gate B or https://maps.google.com/..."
                        className="w-full px-3 py-2 border border-[#4d8c32]/35 rounded-xl bg-white font-medium"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-[#254a1c] mb-1">
                        Optional Gift / Delivery Note
                      </label>
                      <input
                        value={recipientNote}
                        onChange={(e) => setRecipientNote(e.target.value)}
                        placeholder='e.g. "Call on arrival — surprise from Nairobi/abroad!"'
                        className="w-full px-3 py-2 border border-[#4d8c32]/35 rounded-xl bg-white font-medium"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#4d8c32]/25 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-[#254a1c] mb-1">
                      Proposed Offer Price to Bargain (Optional KES)
                    </label>
                    <input
                      type="number"
                      value={offerPriceInput}
                      onChange={(e) => setOfferPriceInput(e.target.value)}
                      placeholder={`Listed: ${cartSubtotal}`}
                      className="w-full px-3 py-2 border border-[#4d8c32]/35 rounded-xl bg-white font-extrabold"
                    />
                  </div>
                  {!shopForOther && (
                    <div>
                      <label className="block text-[10px] font-bold text-[#254a1c] mb-1">
                        Phone to Call on Arrival
                      </label>
                      <input
                        value={arrivalCallPhone}
                        onChange={(e) => setArrivalCallPhone(e.target.value)}
                        placeholder="+2547..."
                        className="w-full px-3 py-2 border border-[#4d8c32]/35 rounded-xl bg-white font-bold"
                      />
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleSendCartCatalogue}
                    className="flex-1 py-2.5 rounded-xl bg-[#254a1c] hover:bg-[#356e24] text-white font-extrabold cursor-pointer"
                  >
                    {shopForOther
                      ? `Send Cart for ${recipientName.trim() || 'Recipient'} in Chat`
                      : 'Send Cart Catalogue & Bargain in Chat'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const shopIds = [...new Set(cartItems.map((item) => item.shopId))];
                      if (shopIds.length !== 1) {
                        notify('Check out one shop at a time. Send separate orders for each shop.');
                        return;
                      }
                      onOpenCheckout({
                        type: 'cart',
                        shopId: shopIds[0],
                        overrideSubtotal: cartSubtotal,
                        items: cartItems
                      });
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white font-extrabold cursor-pointer"
                  >
                    Proceed to Checkout ({formatKES(cartSubtotal)})
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: CLEAN WHATSAPP-STYLE ENQUIRIES & LIVE CHAT (LOGO GREEN & WHITE) */}
      {tab === 'inbox' && (
        <div className="bg-white rounded-2xl border border-[#254a1c]/20 shadow-sm overflow-hidden grid grid-cols-1 grid-rows-[minmax(120px,34%)_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12 h-[min(70dvh,680px)] min-h-[420px]">
          {/* Left Panel: WhatsApp-style Conversation List */}
          <div className="lg:col-span-4 border-r border-[#edf5e6] flex flex-col bg-white min-h-0">
            <div className="p-3 bg-[#4d8c32] text-white flex items-center justify-between shrink-0">
              <div className="font-extrabold text-sm flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                Chats
              </div>
              <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full">
                {buyerChatThreads.length} shops
              </span>
            </div>

            <div className="p-2 border-b border-[#edf5e6] bg-white">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#4d8c32] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={chatSearch}
                  onChange={(e) => setChatSearch(e.target.value)}
                  placeholder="Search shops or messages..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#edf5e6]/60 border border-[#4d8c32]/25 rounded-full focus:outline-none focus:border-[#4d8c32]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#edf5e6]">
              {buyerChatThreads.map((t) => {
                const isActive = currentShop?.id === t.shopId;
                return (
                  <button
                    key={t.threadId}
                    type="button"
                    onClick={() => setActiveShopId(t.shopId)}
                    className={`w-full px-3 py-3 text-left flex items-center gap-3 cursor-pointer transition ${
                      isActive ? 'bg-[#edf5e6]' : 'hover:bg-[#edf5e6]/40'
                    }`}
                  >
                    {t.avatar ? (
                      <img
                        src={t.avatar}
                        alt={t.shopName}
                        className="w-11 h-11 rounded-full object-cover border border-[#4d8c32]/25 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-[#4d8c32] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                        {t.shopName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#254a1c] truncate flex items-center gap-1">
                          {t.shopName}
                          {t.kycVerified && <UserCheck className="w-3 h-3 text-[#4d8c32] shrink-0" />}
                        </span>
                        <span className="text-[10px] font-semibold text-[#4d8c32]/70 shrink-0">
                          {t.lastTime}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p
                          className={`text-[11px] truncate ${
                            t.isTyping
                              ? 'text-[#4d8c32] font-bold italic'
                              : 'text-[#254a1c]/70'
                          }`}
                        >
                          {t.lastText}
                        </p>
                        {t.unreadCount > 0 ? (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#4d8c32] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                            {t.unreadCount}
                          </span>
                        ) : (
                          t.hasPendingLink && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#edf5e6] text-[#4d8c32] text-[9px] font-extrabold shrink-0">
                              PAY
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Panel: Active WhatsApp-style Chat Window */}
          <div className="lg:col-span-8 flex flex-col bg-[#f5f8f1] min-h-0">
            {/* Chat Header */}
            <div className="px-4 py-2.5 bg-[#4d8c32] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-white text-[#4d8c32] text-xs font-extrabold flex items-center justify-center shrink-0">
                  {(currentShop?.name || 'SH').slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">
                    {currentShop?.name || 'Select a Shop'}
                  </div>
                  <div className="text-[10px] text-[#edf5e6] truncate">
                    {sellerTypingInfo
                      ? 'typing...'
                      : currentShop?.area || 'Online • Smart Trolley Escrow'}
                  </div>
                </div>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5">
              {activeShopMessages.length === 0 ? (
                <div className="h-full flex items-center justify-center">
                  <div className="bg-white border border-[#4d8c32]/25 rounded-2xl px-4 py-3 text-center text-xs text-[#254a1c] shadow-2xs max-w-xs">
                    Messages are protected by <strong>Smart Trolley</strong>. Say hello or bargain a price!
                  </div>
                </div>
              ) : (
                activeShopMessages.map((m) => {
                  const isMine = m.sender === 'buyer';
                  return (
                    <div
                      key={m.id}
                      className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-xs shadow-2xs space-y-1 ${
                          isMine
                            ? 'bg-[#4d8c32] text-white rounded-br-xs'
                            : 'bg-white text-[#254a1c] border border-[#4d8c32]/25 rounded-bl-xs'
                        }`}
                      >
                        {m.type === 'receipt' && (
                          <div className="text-[10px] font-extrabold uppercase tracking-wide text-[#4d8c32]">
                            Electronic order receipt • {m.receiptId || 'Order'}
                          </div>
                        )}
                        <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
                        {m.attachment?.dataUrl &&
                          (m.attachment.mimeType?.startsWith('audio/') ? (
                            <audio
                              controls
                              preload="metadata"
                              src={m.attachment.dataUrl}
                              className="max-w-full"
                            />
                          ) : m.attachment.mimeType === 'application/pdf' ? (
                            <a
                              href={m.attachment.dataUrl}
                              download={m.attachment.name || 'receipt.pdf'}
                              target="_blank"
                              rel="noreferrer"
                              className={`block underline font-bold ${isMine ? 'text-white' : 'text-[#4d8c32]'}`}
                            >
                              Open uploaded receipt: {m.attachment.name || 'receipt.pdf'}
                            </a>
                          ) : (
                            <a href={m.attachment.dataUrl} target="_blank" rel="noreferrer">
                              <img
                                src={m.attachment.dataUrl}
                                alt={m.attachment.name || 'Chat attachment'}
                                className="max-h-64 max-w-full rounded-xl object-contain"
                              />
                            </a>
                          ))}
                        {m.type === 'payment_link' && m.request && (
                          m.request.status === 'PENDING_CUSTOMER_PAYMENT' ? (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenCheckout({
                                  type: 'request',
                                  shopId: m.request.shopId,
                                  customRequest: m.request
                                })
                              }
                              className="mt-1.5 w-full py-2 px-3 rounded-xl bg-white text-[#4d8c32] hover:bg-[#edf5e6] font-extrabold cursor-pointer border border-[#4d8c32]/25"
                            >
                              Pay Agreed Link ({formatKES(m.request.agreedTotal)})
                            </button>
                          ) : (
                            <div className="mt-1.5 w-full py-2 px-3 rounded-xl bg-white/80 text-[#4d8c32] font-extrabold border border-[#4d8c32]/25">
                              Paid • Order {m.request.orderId || ''}
                            </div>
                          )
                        )}
                        <div
                          className={`text-[9px] flex items-center justify-end gap-1 ${
                            isMine ? 'text-[#edf5e6]' : 'text-[#4d8c32]/60'
                          }`}
                        >
                          <span>{m.time}</span>
                          {isMine && <CheckCheck className="w-3 h-3" />}
                          {isMine &&
                            m.type !== 'deleted' &&
                            (!m.read ||
                              (m.readAt &&
                                Date.now() - new Date(m.readAt).getTime() < 10 * 60 * 1000)) && (
                              <button
                                type="button"
                                onClick={() => void onDeleteChatMessage?.(activeThreadId, m.id)}
                                className="ml-1 underline font-bold"
                                title="Delete for everyone"
                              >
                                Delete
                              </button>
                            )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {showOfferInput && (
              <div className="px-3 py-2 bg-[#edf5e6] border-t border-[#4d8c32]/20 flex gap-2">
                <input
                  type="number"
                  min="1"
                  value={chatOfferPrice}
                  onChange={(e) => setChatOfferPrice(e.target.value)}
                  placeholder="Your offer in KES"
                  className="flex-1 px-3 py-2 text-xs border border-[#4d8c32]/25 rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!currentShop || Number(chatOfferPrice) <= 0) return;
                    onSendChat(activeThreadId, {
                      type: 'bargain_offer',
                      offerPrice: Number(chatOfferPrice),
                      items: enquiringProduct
                        ? [
                            {
                              id: enquiringProduct.product.id,
                              name: enquiringProduct.product.name,
                              qty: 1,
                              listedUnitPrice: Number(enquiringProduct.product.price || 0),
                              proposedUnitPrice: Number(chatOfferPrice),
                              lineTotal: Number(chatOfferPrice)
                            }
                          ]
                        : undefined,
                      text: `🤝 Buyer offer${
                        enquiringProduct ? ` for ${enquiringProduct.product.name}` : ''
                      }: ${formatKES(Number(chatOfferPrice))}`
                    });
                    setChatOfferPrice('');
                    setShowOfferInput(false);
                  }}
                  className="px-3 py-2 rounded-xl bg-[#4d8c32] text-white text-xs font-extrabold"
                >
                  Send offer
                </button>
              </div>
            )}
            {showChatEmojis && (
              <div className="border-t border-[#edf5e6] max-h-[360px] overflow-hidden">
                <EmojiPicker
                  width="100%"
                  height={350}
                  previewConfig={{ showPreview: false }}
                  onEmojiClick={(emojiData) =>
                    setChatText((text) => `${text}${emojiData.emoji}`)
                  }
                />
              </div>
            )}

            {/* Bottom Typing Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if ((!chatText.trim() && !chatAttachment) || !currentShop) return;
                onSendChat(activeThreadId, {
                  type: chatAttachment
                    ? 'attachment'
                    : enquiringProduct
                    ? 'cart_catalogue'
                    : 'text',
                  text: chatText.trim() || `Shared ${chatAttachment?.name || 'a receipt'}`,
                  attachment: chatAttachment || undefined,
                  items: enquiringProduct
                    ? [
                        {
                          id: enquiringProduct.product.id,
                          name: enquiringProduct.product.name,
                          qty: 1,
                          price: Number(enquiringProduct.product.price || 0),
                          listedUnitPrice: Number(enquiringProduct.product.price || 0),
                          lineTotal: Number(enquiringProduct.product.price || 0)
                        }
                      ]
                    : undefined,
                  subtotal: enquiringProduct
                    ? Number(enquiringProduct.product.price || 0)
                    : undefined
                });
                setChatText('');
                setChatAttachment(null);
                setEnquiringProduct(null);
              }}
              className="p-2.5 bg-white border-t border-[#4d8c32]/25 flex flex-wrap items-center gap-2 shrink-0"
            >
              <button
                type="button"
                onClick={() => setShowChatEmojis((visible) => !visible)}
                className="w-9 h-9 rounded-full bg-[#edf5e6] text-[#254a1c] flex items-center justify-center"
                title="Insert emoji"
              >
                <Smile className="w-4 h-4" />
              </button>
              <label
                className="w-9 h-9 rounded-full bg-[#edf5e6] text-[#254a1c] flex items-center justify-center cursor-pointer"
                title="Attach receipt or image (4 MB max; PDF 512 KB max)"
              >
                <Paperclip className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    void readChatAttachment(file)
                      .then(setChatAttachment)
                      .catch((error) => notify?.(error.message));
                    e.target.value = '';
                  }}
                />
              </label>
              <VoiceNoteRecorder
                onRecorded={(attachment) =>
                  onSendChat(activeThreadId, {
                    type: 'voice_note',
                    text: 'Voice message',
                    attachment
                  })
                }
                onError={notify}
              />
              <button
                type="button"
                onClick={() => setShowOfferInput((visible) => !visible)}
                className="px-3 py-2 rounded-full bg-[#edf5e6] text-[#254a1c] text-[10px] font-extrabold"
              >
                Bargain
              </button>
              <input
                value={chatText}
                onChange={(e) => {
                  setChatText(e.target.value);
                  if (onNotifyTyping && currentShop) onNotifyTyping(activeThreadId);
                }}
                placeholder={chatAttachment?.name || 'Message, emoji, or attach a receipt...'}
                className="flex-1 px-4 py-2.5 text-xs bg-[#edf5e6]/50 border border-[#4d8c32]/25 rounded-full focus:outline-none focus:border-[#4d8c32]"
              />
              <button
                type="submit"
                className="w-10 h-10 rounded-full bg-[#4d8c32] hover:bg-[#356e24] text-white flex items-center justify-center cursor-pointer shrink-0"
                title="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: MY ESCROW ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-[#254a1c]/60">
              You have no orders yet.
            </div>
          ) : (
            orders.map((ord) => {
              const canConfirmReceipt =
                WALLET_ACTIONS_ENABLED &&
                !ord.isDirectOffEscrow &&
                ['NEW_PAID_ORDER', 'SCHEDULED_FOR_OPENING', 'IN_TRANSIT', 'INSPECTION_WINDOW'].includes(
                  ord.status
                );
              return (
                <div
                  key={ord.id}
                  className="bg-white rounded-2xl border border-[#254a1c]/15 p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-sm text-[#254a1c] flex flex-wrap items-center gap-2">
                        <span>
                          {ord.id} • {ord.shopName} • {formatKES(ord.buyerPaidTotal)}
                        </span>
                        {ord.isGiftFromAbroad && (
                          <span className="px-2 py-0.5 rounded-full bg-[#4d8c32] text-white text-[10px] font-extrabold">
                            🎁 Shopping for Other / Gift
                          </span>
                        )}
                        {ord.isTestSimulation && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                            TEST ONLY — NO PAYMENT
                          </span>
                        )}
                      </div>
                      <div className="text-[#4d8c32]/80 mt-0.5">{ord.paymentMethod}</div>
                      {Array.isArray(ord.items) && ord.items.length > 0 && (
                        <div className="text-[#254a1c] mt-1">
                          <strong>Items:</strong>{' '}
                          {ord.items
                            .map(
                              (item) =>
                                `${item.qty}x ${item.name} (${formatKES(item.lineTotal)})`
                            )
                            .join(', ')}
                        </div>
                      )}
                      {ord.isGiftFromAbroad && (
                        <div className="mt-1 p-2 rounded-xl bg-[#edf5e6] border border-[#4d8c32]/25 text-[#254a1c] text-[11px] space-y-0.5">
                          <div>
                            <strong>Recipient:</strong> {ord.recipientName || 'Recipient'} (
                            {ord.recipientPhone || ord.arrivalPhone})
                            {ord.hidePriceOnReceipt && (
                              <span className="ml-1.5 font-extrabold text-[#4d8c32]">
                                • Price Hidden on Receipt
                              </span>
                            )}
                          </div>
                          {ord.giftMessage && (
                            <div className="italic">
                              <strong>Card Note:</strong> &ldquo;{ord.giftMessage}&rdquo;
                            </div>
                          )}
                        </div>
                      )}
                      <div className="text-[#254a1c] mt-0.5">
                        <strong>Delivery Location:</strong> {ord.deliveryLocation} •{' '}
                        <strong>Call Phone:</strong> {ord.arrivalPhone}
                      </div>
                      {ord.deliveryNote && (
                        <div className="text-[#4d8c32] font-semibold mt-0.5">
                          <strong>Instructions:</strong> {ord.deliveryNote}
                        </div>
                      )}
                      {ord.receiptIssuedAt && (
                        <details className="mt-2 rounded-xl border border-[#4d8c32]/30 bg-[#edf5e6] p-3">
                          <summary className="cursor-pointer font-extrabold text-[#254a1c]">
                            Electronic receipt ready • {ord.receiptId || ord.id}
                          </summary>
                          <div className="mt-2 space-y-1 text-[11px] text-[#254a1c]">
                            <div><strong>Seller:</strong> {ord.shopName}</div>
                            <div><strong>Order:</strong> {ord.id}</div>
                            <div><strong>Total:</strong> {formatKES(ord.buyerPaidTotal)}</div>
                            <div><strong>Payment record:</strong> {ord.paymentMethod || 'Not specified'}</div>
                            {ord.isTestSimulation && (
                              <div className="font-extrabold text-amber-900">
                                TEST ONLY — no real payment was made.
                              </div>
                            )}
                            <div>
                              <strong>Issued:</strong>{' '}
                              {new Date(ord.receiptIssuedAt).toLocaleString()}
                            </div>
                            <div className="italic">
                              Order record only; not a tax invoice or independent payment-provider confirmation.
                            </div>
                          </div>
                        </details>
                      )}
                    </div>

                    <span className="px-3 py-1.5 rounded-xl bg-[#edf5e6] text-[#4d8c32] border border-[#4d8c32]/25 font-extrabold">
                      {ord.status.replace(/_/g, ' ')}
                      {ord.status === 'INSPECTION_WINDOW' &&
                        ` (${formatCountdown(ord.remainingSeconds)})`}
                    </span>
                  </div>

                  {canConfirmReceipt && (
                    <div className="pt-2 border-t border-[#edf5e6] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#4d8c32]/80">
                        Received your package? Release escrow payment to{' '}
                        <strong>{ord.shopName}</strong>:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onAdvanceOrder(ord.id, 'RELEASED')}
                          className="px-4 py-2 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Tick Product Received &amp; Release Funds
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onAdvanceOrder(ord.id, 'DISPUTE_FLAGGED_FOR_ADMIN');
                            notify(
                              'Problem reported! Order flagged for Smart Trolley Admin Review.'
                            );
                          }}
                          className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Report Problem to Admin
                        </button>
                      </div>
                    </div>
                  )}

                  {ord.status === 'RELEASED' && (
                    <div className="pt-2 border-t border-[#edf5e6] flex items-center justify-between">
                      <span className="text-[#4d8c32] font-extrabold">
                        ✓ Completed &amp; Funds Released to Seller
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => onRateShop && onRateShop(ord.id, star)}
                            className={`text-sm cursor-pointer ${
                              (ord.rating || 0) >= star ? 'text-amber-500' : 'text-slate-300'
                            }`}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 5: BUYER WALLET */}
      {tab === 'wallet' && (
        !WALLET_ACTIONS_ENABLED ? (
        <div className="max-w-md bg-amber-50 rounded-2xl border border-amber-200 p-5 space-y-2 text-xs text-amber-950">
          <h2 className="font-extrabold text-sm">Wallet actions are disabled</h2>
          <p>Top-ups, purchases, refunds and withdrawals are unavailable. No M-Pesa transactions will be sent.</p>
        </div>
        ) : (
        <div className="max-w-md bg-white rounded-2xl border border-[#254a1c]/15 p-5 space-y-3 text-xs">
          <div className="p-4 rounded-xl bg-[#4d8c32] text-white">
            <div className="font-bold text-[#edf5e6]">Buyer Test Wallet</div>
            <div className="text-2xl font-extrabold mt-1">
              {formatKES(walletBalance)}
            </div>
            <div className="mt-1 text-[10px] font-bold uppercase">
              Simulation only — not real money
            </div>
          </div>
          <div className="border border-[#4d8c32]/20 rounded-xl p-3 space-y-2.5">
            <h3 className="font-extrabold text-sm text-[#254a1c]">Add test balance</h3>
            <input
              type="number"
              min="10"
              max="100000"
              step="1"
              value={topupAmt}
              onChange={(event) => setTopupAmt(event.target.value)}
              placeholder="Amount (KES 10–100,000)"
              className="w-full px-3 py-2 border border-[#4d8c32]/35 rounded-xl font-extrabold"
            />
            <button
              type="button"
              disabled={topupLoading || !onTopUpWallet}
              onClick={async () => {
                setTopupLoading(true);
                try {
                  const started = await onTopUpWallet(Number(topupAmt));
                  if (started) setTopupAmt('');
                } finally {
                  setTopupLoading(false);
                }
              }}
              className="w-full py-2.5 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] disabled:bg-slate-400 text-white font-extrabold cursor-pointer"
            >
              {topupLoading ? 'Adding test balance…' : 'Add test balance'}
            </button>
            <p className="text-[10px] text-slate-600">
              Adds a simulated balance for testing only. No M-Pesa prompt is sent and no money is received.
            </p>
          </div>
          <div className="border-t border-slate-200 pt-3 space-y-3">
            <h3 className="font-extrabold text-sm text-[#254a1c]">Simulate wallet withdrawal</h3>
            <input
              type="number"
              min="1"
              step="1"
              value={wdAmt}
              onChange={(event) => setWdAmt(event.target.value)}
              placeholder="Test withdrawal amount (KES)"
              className="w-full px-3 py-2 border border-[#4d8c32]/35 rounded-xl font-extrabold"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={wdPin}
              onChange={(event) => setWdPin(event.target.value.replace(/\D/g, ''))}
              placeholder="4-digit wallet PIN"
              className="w-full px-3 py-2 border border-[#4d8c32]/35 rounded-xl font-mono"
            />
            <button
              type="button"
              onClick={() => {
                onWithdrawWallet(Number(wdAmt), wdPin);
                setWdAmt('');
                setWdPin('');
              }}
              className="w-full py-2.5 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white font-extrabold cursor-pointer"
            >
              Simulate withdrawal
            </button>
            <p className="text-[10px] text-slate-600">
              Test ledger adjustment only. No M-Pesa payout is made; this balance is not cash.
            </p>
          </div>
        </div>
        )
      )}

      {tab === 'activity' && (
        <div className="space-y-4">
          <section className="bg-white rounded-2xl border border-[#254a1c]/15 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#254a1c]">Your Yearly Recap</h2>
                <p className="text-xs text-slate-600">
                  Account transactions and shops you have viewed.
                </p>
              </div>
              <select
                value={recapYear}
                onChange={(event) => setRecapYear(Number(event.target.value))}
                className="px-3 py-2 rounded-xl border border-[#4d8c32]/30 text-xs font-bold"
              >
                {[...new Set([
                  new Date().getFullYear(),
                  ...transactions.map((transaction) =>
                    new Date(transaction.createdAt || 0).getFullYear()
                  )
                ])]
                  .filter((year) => year > 1970)
                  .sort((a, b) => b - a)
                  .map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#edf5e6] p-3">
                <div className="text-[10px] font-bold text-[#4d8c32]">Transactions</div>
                <div className="text-lg font-extrabold text-[#254a1c]">
                  {recapTransactions.length}
                </div>
              </div>
              <div className="rounded-xl bg-[#edf5e6] p-3">
                <div className="text-[10px] font-bold text-[#4d8c32]">Recorded total</div>
                <div className="text-lg font-extrabold text-[#254a1c]">
                  {formatKES(recapTotal)}
                </div>
              </div>
            </div>

            {recapTransactions.length ? (
              <div className="divide-y divide-[#edf5e6]">
                {recapTransactions.map((transaction) => (
                  <div
                    key={transaction.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-extrabold text-[#254a1c]">
                        {String(transaction.type || 'Transaction').replaceAll('_', ' ')}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {transaction.shopName || transaction.paymentMethod || 'Smart Trolley'} ·{' '}
                        {new Date(transaction.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="font-extrabold text-[#4d8c32]">
                      {formatKES(transaction.amountKes)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No transaction records are available for {recapYear}.
              </p>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-[#254a1c]/15 p-4 sm:p-5">
            <h3 className="text-sm font-extrabold text-[#254a1c] mb-3">Recently Viewed Shops</h3>
            <div className="flex flex-wrap gap-2">
              {viewedShopIds
                .map((id) => shops.find((shop) => shop.id === id))
                .filter(Boolean)
                .map((shop) => (
                  <button
                    key={shop.id}
                    type="button"
                    onClick={() => openShopProfile(shop.id)}
                    className="px-3 py-2 rounded-xl bg-[#edf5e6] hover:bg-[#dcebcf] text-[#254a1c] text-xs font-bold"
                  >
                    {shop.name} · {shop.area}
                  </button>
                ))}
              {!viewedShopIds.length && (
                <p className="text-xs text-slate-500">Viewed shops will be collected here.</p>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}