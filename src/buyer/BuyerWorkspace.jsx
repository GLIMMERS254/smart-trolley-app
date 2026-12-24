import React, { useState, useEffect, useMemo } from 'react';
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
  X,
  Gift,
  Send,
  Search,
  UserCheck,
  Briefcase,
  CalendarCheck,
  Smile,
  Receipt
} from 'lucide-react';
import { formatKES, formatCountdown } from '../lib/formatters.js';

const QUICK_EMOJIS = ['👍', '🙏', '🔥', '✅', '💰', '📦', '🤝', '😊', '❤️', '🧾', '🚚', '⭐'];

function parseLocationSearchQuery(rawQuery) {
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

export default function BuyerWorkspace({
  isGuest = false,
  buyerName,
  buyerPhone = '',
  onRequireAuth,
  shops = [],
  services = [],
  bookings = [],
  onBookService,
  cart = {},
  onUpdateCart,
  orders = [],
  chats = {},
  typingByShop = {},
  navigationTarget = null,
  onNotifyTyping,
  onMarkChatRead,
  onSendChat,
  paymentRequests = {},
  walletBalance = 0,
  onWithdrawWallet,
  onOpenCheckout,
  onAdvanceOrder,
  onRateShop,
  notify
}) {
  const [tab, setTab] = useState('market');
  const [search, setSearch] = useState('');
  const [servicesSearch, setServicesSearch] = useState('');
  const [selectedCommodity, setSelectedCommodity] = useState('ALL');
  const [sortBy, setSortBy] = useState('random_mix');
  const [feedSeed, setFeedSeed] = useState(() =>
    Math.floor(100000 + Math.random() * 899999)
  );
  const [selectedTierByProd, setSelectedTierByProd] = useState({});
  const [activeShopId, setActiveShopId] = useState(shops[0]?.id || '');
  const [viewingShopProfileId, setViewingShopProfileId] = useState(null);
  const [enquiringProduct, setEnquiringProduct] = useState(null);
  const [reelsSearch, setReelsSearch] = useState('');
  const [reelsSeed, setReelsSeed] = useState(() =>
    Math.floor(100000 + Math.random() * 899999)
  );
  const [focusedReelProdId, setFocusedReelProdId] = useState(null);
  const [chatText, setChatText] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const [offerPriceInput, setOfferPriceInput] = useState('');
  const [arrivalCallPhone, setArrivalCallPhone] = useState(buyerPhone || '');

  const [bookingTarget, setBookingTarget] = useState(null);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingNotes, setBookingNotes] = useState('');

  // Shop for Other People (Gift / Proxy Shopping) state
  const [shopForOther, setShopForOther] = useState(false);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientLocation, setRecipientLocation] = useState('');
  const [recipientNote, setRecipientNote] = useState('');

  const [wdAmt, setWdAmt] = useState('');
  const [wdPin, setWdPin] = useState('');

  useEffect(() => {
    if (!navigationTarget) return;
    if (navigationTarget.shopId) {
      setActiveShopId(navigationTarget.shopId);
    }
    if (navigationTarget.tab) {
      setTab(navigationTarget.tab);
    }
  }, [navigationTarget]);

  const currentShop = shops.find((s) => s.id === activeShopId) || shops[0] || null;
  const activeShopMessages = chats[currentShop?.id] || [];
  const sellerTypingInfo =
    currentShop && typingByShop[currentShop.id]?.role === 'seller'
      ? typingByShop[currentShop.id]
      : null;

  useEffect(() => {
    if (tab !== 'inbox' || !currentShop?.id || !onMarkChatRead) return;
    const hasUnreadFromSeller = activeShopMessages.some(
      (m) => m.sender !== 'buyer' && !m.read
    );
    if (hasUnreadFromSeller) {
      onMarkChatRead(currentShop.id);
    }
  }, [tab, currentShop?.id, activeShopMessages, onMarkChatRead]);

  const handleSelectTab = (nextTab) => {
    if (nextTab === 'market' || nextTab === 'reels' || nextTab === 'services') {
      setTab(nextTab);
      return;
    }
    if (isGuest && onRequireAuth) {
      const actionMap = {
        cart: 'view your cart and bargain prices',
        inbox: 'message shops and make enquiries',
        orders: 'track your escrow orders',
        bookings: 'track your service bookings',
        wallet: 'access your Buyer wallet'
      };
      if (!onRequireAuth(actionMap[nextTab] || 'continue')) return;
    }
    setTab(nextTab);
  };

  const buyerChatThreads = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    return shops
      .map((s) => {
        const msgs = chats[s.id] || [];
        const last = msgs[msgs.length - 1];
        const unreadCount = msgs.filter((m) => m.sender !== 'buyer' && !m.read).length;
        const hasPendingLink =
          paymentRequests[s.id]?.status === 'PENDING_CUSTOMER_PAYMENT';
        const isTyping = typingByShop[s.id]?.role === 'seller';
        return {
          shopId: s.id,
          shopName: s.name,
          area: s.area,
          avatar: s.avatar,
          kycVerified: s.kycVerified,
          hasPendingLink,
          unreadCount,
          isTyping,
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
  }, [shops, chats, paymentRequests, typingByShop, chatSearch]);

  const cartItems = [];
  shops.forEach((s) => {
    (s.products || []).forEach((p) => {
      if (p.itemType === 'service') return;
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

  const serviceEntries = useMemo(() => {
    const q = servicesSearch.trim().toLowerCase();
    const list = [];
    (shops || []).forEach((s) => {
      (s.products || [])
        .filter((p) => p.itemType === 'service')
        .forEach((srv) => list.push({ provider: s, service: srv }));
    });
    (services || []).forEach((srv) => {
      list.push({
        provider: {
          id: srv.providerId || 'provider-hub',
          name: srv.providerName || 'Service Provider',
          area: srv.area || 'Local',
          ownerPhone: srv.phone || ''
        },
        service: srv
      });
    });
    return list.filter(({ provider, service }) => {
      const blob = `${service.name || ''} ${service.productCategory || ''} ${
        service.description || ''
      } ${provider.name || ''} ${provider.area || ''}`.toLowerCase();
      return !q || blob.includes(q);
    });
  }, [shops, services, servicesSearch]);

  const getCustomerStockLabel = (product) => {
    const tier = product.stockTier;
    const qty = Number(product.stock ?? 0);
    if (tier === 'out' || qty <= 0) {
      return { text: 'Out of Stock', cls: 'text-rose-600 font-extrabold', out: true };
    }
    if (tier === 'low' || (qty > 0 && qty <= 5)) {
      return { text: 'Low Stock — Few Left', cls: 'text-orange-700 font-extrabold', out: false };
    }
    if (tier === 'medium' || (qty > 5 && qty < 25)) {
      return { text: 'Medium Stock', cls: 'text-amber-700 font-extrabold', out: false };
    }
    return { text: 'In Stock', cls: 'text-[#3b7a1f] font-extrabold', out: false };
  };

  const resolveBuyerProductGroup = (product) => {
    const text = `${product?.name || ''} ${product?.conversionNote || ''} ${
      product?.productCategory || ''
    }`.toLowerCase();
    if (/\b(?:rice|mchele|pishori|biryani|basmati|bismati|sindano|daawat|pearl)\b/.test(text)) {
      return 'Rice';
    }
    if (/\b(?:beans?|maharagwe|rosecoco|nyayo|wairimu|yellow\s*beans|red\s*kidney)\b/.test(text)) {
      return 'Beans';
    }
    if (/\b(?:green\s*grams?|ndengu|lentils?|kamande|peas|njahi)\b/.test(text)) {
      return 'Lentils & Green Grams';
    }
    if (/\b(?:tissue|toilet\s*paper|serviette|paper\s*towel|hanan|hannan|toilex|rosy)\b/.test(text)) {
      return 'Tissue Papers';
    }
    if (/\b(?:cooking\s*oil|elianto|fresh\s*fri|rina|salit|mafuta|vegetable\s*oil|sunflower\s*oil)\b/.test(text)) {
      return 'Cooking Oil';
    }
    if (/\b(?:maize\s*flour|maize\s*meal|soko|pembe|jogoo|hostess|unga\s*wa\s*ugali)\b/.test(text)) {
      return 'Maize Flour';
    }
    if (/\b(?:wheat\s*flour|chapati\s*flour|exe|ajab|atta|baking\s*flour)\b/.test(text)) {
      return 'Wheat Flour';
    }
    if (/\b(?:sugar|sukari|kabras|mumias|butali|nzoia)\b/.test(text)) {
      return 'Sugar';
    }
    if (/\b(?:salt|chumvi|kensalt|kaysalt)\b/.test(text)) {
      return 'Salt';
    }
    if (/\b(?:milk|maziwa|brookside|tuzo|ilama|fresh\s*milk|lala)\b/.test(text)) {
      return 'Milk';
    }
    if (/\b(?:bread|mkate|supaloaf|broadways|festive)\b/.test(text)) {
      return 'Bread';
    }
    if (/\b(?:tea|majani|ketepa|fahari|coffee|nescafe|dormans)\b/.test(text)) {
      return 'Tea & Coffee';
    }
    if (/\b(?:soda|juice|water|minute\s*maid|del\s*monte|dasani|keringet|aquamist)\b/.test(text)) {
      return 'Beverages & Water';
    }
    if (/\b(?:soap|detergent|omo|ariel|sunlight|jamaa|menengai|bleach|jik|persil|toss)\b/.test(text)) {
      return 'Soaps & Detergents';
    }
    if (/\b(?:phone|charger|cable|earphone|airpod|laptop|tv|speaker|battery|bulb|extension)\b/.test(text)) {
      return 'Electronics';
    }
    if (/\b(?:shoe|sneaker|shirt|dress|trouser|jacket|bag|skirt|blouse)\b/.test(text)) {
      return 'Clothing & Shoes';
    }
    if (product?.productCategory && String(product.productCategory).trim()) {
      return String(product.productCategory).trim();
    }
    return 'General Items';
  };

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
        cls: 'bg-[#e8f4e2] text-[#255213] border border-[#3b7a1f]/35'
      };
    }
    const days = (shop.openDays || []).join(', ');
    return {
      label: `OPEN (${days || 'Daily'} • ${shop.opensAt} - ${shop.closesAt})`,
      cls: 'bg-[#e8f4e2] text-[#255213] border border-[#3b7a1f]/35'
    };
  };

  const commodityCategories = useMemo(() => {
    const allGroups = new Set();
    (shops || []).forEach((s) => {
      (s.products || []).forEach((p) => {
        if (p.itemType === 'service') return;
        allGroups.add(resolveBuyerProductGroup(p));
      });
    });
    return ['ALL', ...Array.from(allGroups)];
  }, [shops]);

  const parsedSearch = parseLocationSearchQuery(search);

  const { feedEntries, isFallbackNearbyResult } = useMemo(() => {
    const { itemTerm, locationTerm } = parsedSearch;

    const buildShopBuckets = (shopList, locationTagBuilder = null) => {
      const buckets = [];
      shopList.forEach((s) => {
        if (sortBy === 'verified' && !s.kycVerified) return;
        const prods = s.products || [];
        const matchedItems = prods
          .filter((p) => {
            if (p.itemType === 'service') return false;
            const grp = resolveBuyerProductGroup(p);
            if (selectedCommodity !== 'ALL' && grp !== selectedCommodity) return false;
            if (!itemTerm) return true;
            return (
              p.name.toLowerCase().includes(itemTerm) ||
              grp.toLowerCase().includes(itemTerm) ||
              (p.discountReason || '').toLowerCase().includes(itemTerm) ||
              (p.conversionNote || '').toLowerCase().includes(itemTerm) ||
              s.area.toLowerCase().includes(itemTerm) ||
              s.name.toLowerCase().includes(itemTerm)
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
      const inAreaShops = (shops || []).filter((s) => {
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
      buckets = buildShopBuckets(shops || []);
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

    return { feedEntries: mixedEntries, isFallbackNearbyResult: fallbackUsed };
  }, [shops, parsedSearch.itemTerm, parsedSearch.locationTerm, selectedCommodity, sortBy, feedSeed]);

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
    setActiveShopId(shop.id);
    setEnquiringProduct({
      shopId: shop.id,
      shopName: shop.name,
      product: { ...product, name: labelName, price: labelPrice }
    });
    setChatText(
      `Hi ${shop.name}! Is "${labelName}" (Listed at ${formatKES(
        labelPrice
      )}) still available? What is your best final price?`
    );
    setTab('inbox');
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
    const targetShopId = cartItems[0].shopId || currentShop?.id;
    if (!targetShopId) return;

    const proposedOffer = Number(offerPriceInput || 0);
    const itemsListText = cartItems.map((it) => `${it.qty}x ${it.name}`).join(', ');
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
      items: cartItems.map((it) => ({
        id: it.id,
        name: it.name,
        qty: it.qty,
        lineTotal: it.lineTotal
      })),
      subtotal: cartSubtotal,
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

  const handleConfirmBooking = (e) => {
    e.preventDefault();
    if (!bookingTarget) return;
    if (isGuest && onRequireAuth && !onRequireAuth('book this service')) return;
    if (onBookService) {
      onBookService({
        providerId: bookingTarget.provider.id,
        providerName: bookingTarget.provider.name,
        service: bookingTarget.service,
        date: bookingDate || 'Flexible',
        notes: bookingNotes.trim()
      });
    }
    setBookingTarget(null);
    setBookingDate('');
    setBookingNotes('');
    setTab('bookings');
    notify('Booking request sent.');
  };

  const profiledShop = shops.find((s) => s.id === viewingShopProfileId) || null;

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
        className="border border-[#255213]/15 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#3b7a1f] hover:shadow-md transition bg-white"
      >
        <div>
          {showShopHeader && (
            <button
              type="button"
              onClick={() => setViewingShopProfileId(shop.id)}
              className="w-full px-3 py-2 bg-[#e8f4e2]/70 hover:bg-[#d6ebc9]/70 border-b border-[#3b7a1f]/15 flex items-center justify-between gap-2 text-left group cursor-pointer transition"
            >
              <div className="flex items-center gap-2 min-w-0">
                {shop.avatar ? (
                  <img
                    src={shop.avatar}
                    alt={shop.name}
                    className="w-7 h-7 rounded-lg object-cover border border-[#3b7a1f]/25 shrink-0"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-[#3b7a1f] text-white flex items-center justify-center text-[10px] font-extrabold shrink-0">
                    {shop.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-extrabold text-[#255213] truncate group-hover:underline">
                      {shop.name}
                    </span>
                    {shop.kycVerified && <Sparkles className="w-3 h-3 text-[#3b7a1f] shrink-0" />}
                  </div>
                  <div className="text-[9px] text-[#3b7a1f]/70 truncate">
                    {shop.area || shop.pinnedAddress} • ★ {Number(shop.rating || 5).toFixed(1)}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-extrabold text-[#3b7a1f] shrink-0">View →</span>
            </button>
          )}

          {displayImage && (
            <div className="w-full h-52 bg-white border-b border-[#e8f4e2] flex items-center justify-center p-2 relative">
              {hasDiscount && (
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#3b7a1f] text-white text-[10px] font-extrabold">
                  {p.discountLabel || 'SAVE'}
                </span>
              )}
              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#e8f4e2] border border-[#3b7a1f]/25 text-[#255213] text-[9px] font-extrabold">
                {sectionName}
              </span>
              <img
                src={displayImage}
                alt={p.name}
                className={`max-h-full max-w-full object-contain rounded-lg ${
                  st.out ? 'opacity-50 grayscale' : ''
                }`}
              />
            </div>
          )}

          <div className="p-3.5 space-y-1.5">
            <div className="flex justify-between items-center text-[10px] gap-1">
              <span className={st.cls}>{st.text}</span>
              {locationTag && (
                <span className="px-1.5 py-0.5 rounded bg-[#e8f4e2] text-[#255213] font-bold truncate">
                  {locationTag}
                </span>
              )}
            </div>
            <h4 className="text-xs font-extrabold text-[#255213]">{p.name}</h4>
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-base font-extrabold text-[#3b7a1f]">
                {formatKES(displayPrice)}
              </span>
              {hasDiscount && (
                <span className="text-xs font-bold line-through text-slate-400">
                  {formatKES(displayOriginalPrice)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="p-3 pt-0 space-y-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={st.out}
              onClick={() => {
                if (isGuest && onRequireAuth && !onRequireAuth(`add ${p.name} to cart`)) return;
                onUpdateCart(cartTargetKey, 1);
                notify(`Added ${p.name} to Cart.`);
              }}
              className="py-2 rounded-lg border border-[#3b7a1f]/40 text-[#3b7a1f] hover:bg-[#e8f4e2] text-[11px] font-bold disabled:opacity-40 cursor-pointer"
            >
              {st.out ? 'Out of Stock' : '+ Add Cart'}
            </button>
            <button
              type="button"
              onClick={() => handleEnquireSingleProduct(shop, p, tiers.length > 1 ? activeTier : null)}
              className="py-2 rounded-lg bg-[#e8f4e2] hover:bg-[#d6ebc9] text-[#255213] border border-[#3b7a1f]/35 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Tag className="w-3 h-3" /> Bargain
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
              className="w-full py-2 rounded-lg bg-[#255213] hover:bg-[#2f6318] text-white text-[11px] font-extrabold cursor-pointer"
            >
              ▶ Watch Reel
            </button>
          )}
          <button
            type="button"
            disabled={st.out}
            onClick={() => {
              if (isGuest && onRequireAuth && !onRequireAuth(`buy ${p.name}`)) return;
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
            className="w-full py-2.5 rounded-lg bg-[#3b7a1f] hover:bg-[#2f6318] text-white text-[11px] font-extrabold disabled:bg-slate-300 cursor-pointer"
          >
            Buy ({formatKES(displayPrice)})
          </button>
        </div>
      </div>
    );
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 space-y-4">
      {isGuest && (
        <div className="bg-[#3b7a1f] text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
          <div>
            <span className="font-extrabold">Welcome to Smart Trolley Marketplace!</span>{' '}
            <span className="text-[#e8f4e2]">
              Shop products, book services &amp; hotels, bargain live, and pay with 6-hour Escrow.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onRequireAuth && onRequireAuth('enquire, bargain, and buy')}
            className="px-4 py-2 rounded-xl bg-white hover:bg-[#e8f4e2] text-[#3b7a1f] font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" /> Sign In / Create Account
          </button>
        </div>
      )}

      {/* Top Buyer Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-[#255213]/15 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['market', 'Discover Products'],
            ['services', `Services & Hotels (${serviceEntries.length})`],
            ['bookings', `Bookings (${bookings.length})`],
            ['reels', '▶ Reels'],
            ['cart', `Cart & Bargain (${totalCartCount})`],
            ['inbox', 'WhatsApp Chat'],
            ['orders', `Orders (${orders.length})`],
            ['wallet', `Wallet (${formatKES(walletBalance)})`]
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                tab === id
                  ? 'bg-[#3b7a1f] text-white shadow-xs'
                  : 'text-[#255213] hover:bg-[#e8f4e2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-bold text-[#3b7a1f] px-2 flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5" /> 6-Hour Escrow Protection
        </span>
      </div>

      {/* SERVICES & HOTELS TAB */}
      {tab === 'services' && (
        <div className="space-y-4">
          <div className="bg-white p-3.5 rounded-2xl border border-[#3b7a1f]/20 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#3b7a1f] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={servicesSearch}
                onChange={(e) => setServicesSearch(e.target.value)}
                placeholder='Search hotels, rooms, salons, mechanics, menus...'
                className="w-full pl-9 pr-3.5 py-2 text-xs border border-[#3b7a1f]/25 rounded-xl font-medium"
              />
            </div>
          </div>

          {serviceEntries.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              No services or hotels listed yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              {serviceEntries.map(({ provider, service }) => (
                <div
                  key={`${provider.id}-${service.id}`}
                  className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-4 flex flex-col justify-between space-y-3 shadow-2xs"
                >
                  <div className="space-y-1.5">
                    {service.image && (
                      <img
                        src={service.image}
                        alt={service.name}
                        className="w-full h-36 object-cover rounded-xl bg-[#f4f9f1]"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#e8f4e2] text-[#255213] text-[10px] font-extrabold">
                        {service.productCategory || 'Service'}
                      </span>
                      <span className="text-[10px] text-slate-500">{provider.area}</span>
                    </div>
                    <div className="font-extrabold text-sm text-[#255213]">{service.name}</div>
                    <div className="text-[11px] font-bold text-[#3b7a1f]">
                      {provider.name} • {service.duration || 'Per Session'}
                    </div>
                    <div className="text-base font-extrabold text-[#3b7a1f]">
                      {formatKES(service.price)}
                    </div>
                    {service.description && (
                      <p className="text-slate-600 line-clamp-2">{service.description}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBookingTarget({ provider, service })}
                      className="py-2 rounded-xl bg-[#3b7a1f] hover:bg-[#2f6318] text-white font-extrabold cursor-pointer"
                    >
                      Book
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEnquireSingleProduct(provider, service)}
                      className="py-2 rounded-xl bg-[#e8f4e2] text-[#255213] font-extrabold cursor-pointer"
                    >
                      Bargain
                    </button>
                    {provider.ownerPhone ? (
                      <a
                        href={`tel:${provider.ownerPhone}`}
                        className="py-2 rounded-xl border border-[#3b7a1f]/35 text-[#255213] font-extrabold flex items-center justify-center gap-1"
                      >
                        <PhoneCall className="w-3 h-3" /> Call
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setBookingTarget({ provider, service })}
                        className="py-2 rounded-xl border border-[#3b7a1f]/35 text-[#255213] font-extrabold cursor-pointer"
                      >
                        Quote
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* BOOKINGS TAB */}
      {tab === 'bookings' && (
        <div className="space-y-3 text-xs">
          {bookings.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-slate-500">
              No service bookings yet.
            </div>
          ) : (
            bookings.map((b) => (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-4 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="font-extrabold text-sm text-[#255213]">
                    {b.id} • {b.serviceName} • {b.providerName}
                  </div>
                  <div className="text-slate-600">
                    Date: {b.date} • {formatKES(b.price)}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#e8f4e2] text-[#255213] font-extrabold">
                  {b.status || 'PENDING'}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* REELS FEED */}
      {tab === 'reels' && (
        <div className="space-y-3">
          <div className="bg-white p-3 rounded-2xl border border-[#255213]/15 flex flex-wrap items-center gap-2">
            <input
              value={reelsSearch}
              onChange={(e) => {
                setFocusedReelProdId(null);
                setReelsSearch(e.target.value);
              }}
              placeholder='Search reels...'
              className="flex-1 min-w-[200px] px-3.5 py-2 text-xs border border-[#3b7a1f]/25 rounded-xl font-medium"
            />
            <button
              type="button"
              onClick={() => {
                setFocusedReelProdId(null);
                setReelsSeed(Math.floor(100000 + Math.random() * 899999));
              }}
              className="px-3.5 py-2 rounded-xl bg-[#3b7a1f] text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" /> Shuffle Reels
            </button>
          </div>
          {reelEntries.length === 0 ? (
            <div className="bg-[#3b7a1f] text-white rounded-2xl p-12 text-center text-xs">
              No product videos found yet.
            </div>
          ) : (
            <div className="max-w-md mx-auto h-[72vh] overflow-y-auto snap-y snap-mandatory rounded-3xl bg-black border border-[#255213] shadow-2xl">
              {reelEntries.map(({ shop, product }) => (
                <div
                  key={`reel-${shop.id}-${product.id}`}
                  className="relative w-full h-[72vh] snap-start flex items-center justify-center bg-black overflow-hidden"
                >
                  <video src={product.videoUrl} controls loop playsInline className="w-full h-full object-contain" />
                  <div className="absolute bottom-14 left-3 right-3 p-3.5 rounded-2xl bg-[#3b7a1f]/90 text-white space-y-2">
                    <div className="flex justify-between text-xs font-extrabold">
                      <span>{product.name}</span>
                      <span>{formatKES(product.price)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MARKET FEED */}
      {tab === 'market' && (
        <div className="space-y-4">
          <div className="bg-white p-3.5 rounded-2xl border border-[#255213]/15 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder='Search e.g. "rice around kasarani", "beans", or shop name...'
                className="flex-1 min-w-[220px] px-3.5 py-2 text-xs border border-[#3b7a1f]/25 rounded-xl font-medium"
              />
              <div className="flex flex-wrap items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#3b7a1f]" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-2 text-xs border border-[#3b7a1f]/25 rounded-xl font-bold bg-[#e8f4e2]/50 text-[#255213]"
                >
                  <option value="random_mix">Feed: Dynamic Mix</option>
                  <option value="discounts">Discounts First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="verified">Verified Only</option>
                </select>
                <button
                  type="button"
                  onClick={() => setFeedSeed(Math.floor(100000 + Math.random() * 899999))}
                  className="px-3 py-2 rounded-xl bg-[#e8f4e2] text-[#3b7a1f] border border-[#3b7a1f]/35 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Shuffle
                </button>
              </div>
              {totalCartCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('cart')}
                  className="px-4 py-2 rounded-xl bg-[#3b7a1f] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Cart ({totalCartCount} • {formatKES(cartSubtotal)})
                </button>
              )}
            </div>

            {commodityCategories.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#e8f4e2]">
                {commodityCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCommodity(cat)}
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${
                      selectedCommodity === cat
                        ? 'bg-[#3b7a1f] text-white'
                        : 'bg-[#e8f4e2] text-[#255213] hover:bg-[#d6ebc9]'
                    }`}
                  >
                    {cat === 'ALL' ? 'All Products' : cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isFallbackNearbyResult && parsedSearch.locationTerm && (
            <div className="p-3.5 rounded-2xl bg-[#e8f4e2] border border-[#3b7a1f]/35 text-xs text-[#255213]">
              Showing nearby shops that deliver to <strong>{parsedSearch.locationTerm}</strong>.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {feedEntries.map(({ shop, product, commodityGroup, locationTag }) =>
              renderProductCard(shop, product, commodityGroup, { showShopHeader: true, locationTag })
            )}
          </div>
        </div>
      )}

      {/* SHOP PROFILE MODAL */}
      {profiledShop && (
        <div className="fixed inset-0 z-50 bg-black/75 overflow-y-auto flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden">
            <div className="p-4 bg-[#3b7a1f] text-white flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold">{profiledShop.name}</h2>
                <p className="text-xs text-[#e8f4e2]">{profiledShop.area}</p>
              </div>
              <button type="button" onClick={() => setViewingShopProfileId(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(profiledShop.products || []).map((p) =>
                renderProductCard(profiledShop, p, resolveBuyerProductGroup(p), { showShopHeader: false })
              )}
            </div>
          </div>
        </div>
      )}

      {/* CART */}
      {tab === 'cart' && (
        <div className="bg-white rounded-2xl border border-[#255213]/15 p-5 space-y-4">
          <h2 className="text-base font-extrabold text-[#255213]">
            Cart ({totalCartCount} items • {formatKES(cartSubtotal)})
          </h2>
          {cartItems.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Your cart is empty.</p>
          ) : (
            <>
              <div className="divide-y divide-[#e8f4e2]">
                {cartItems.map((it) => (
                  <div key={it.cartKey} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-extrabold text-[#255213]">{it.name}</div>
                      <div className="text-[#3b7a1f]/70">{it.shopName}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => onUpdateCart(it.cartKey, -1)} className="w-7 h-7 rounded-lg border font-bold cursor-pointer">-</button>
                      <span className="font-extrabold w-5 text-center">{it.qty}</span>
                      <button type="button" onClick={() => onUpdateCart(it.cartKey, 1)} className="w-7 h-7 rounded-lg border font-bold cursor-pointer">+</button>
                      <span className="font-extrabold w-24 text-right text-[#3b7a1f]">{formatKES(it.lineTotal)}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-[#e8f4e2] border border-[#3b7a1f]/35 space-y-3 text-xs">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="font-extrabold text-[#255213] flex items-center gap-2">
                    <Gift className="w-4 h-4" /> Shopping for Someone Else?
                  </span>
                  <input type="checkbox" checked={shopForOther} onChange={(e) => setShopForOther(e.target.checked)} className="w-5 h-5 accent-[#3b7a1f]" />
                </label>
                {shopForOther && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#3b7a1f]/25">
                    <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Recipient Name *" className="px-3 py-2 border rounded-xl bg-white" />
                    <input value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} placeholder="Recipient Phone *" className="px-3 py-2 border rounded-xl bg-white" />
                    <input value={recipientLocation} onChange={(e) => setRecipientLocation(e.target.value)} placeholder="Recipient Location *" className="sm:col-span-2 px-3 py-2 border rounded-xl bg-white" />
                    <input value={recipientNote} onChange={(e) => setRecipientNote(e.target.value)} placeholder="Gift Note" className="sm:col-span-2 px-3 py-2 border rounded-xl bg-white" />
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#3b7a1f]/25 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input type="number" value={offerPriceInput} onChange={(e) => setOfferPriceInput(e.target.value)} placeholder={`Bargain Offer (Listed: ${cartSubtotal})`} className="px-3 py-2 border rounded-xl font-extrabold" />
                  {!shopForOther && (
                    <input value={arrivalCallPhone} onChange={(e) => setArrivalCallPhone(e.target.value)} placeholder="Phone on Arrival" className="px-3 py-2 border rounded-xl font-bold" />
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={handleSendCartCatalogue} className="flex-1 py-2.5 rounded-xl bg-[#255213] text-white font-extrabold cursor-pointer">
                    Send Bargain Offer in Chat
                  </button>
                  <button type="button" onClick={() => onOpenCheckout({ type: 'cart', shopId: cartItems[0]?.shopId || currentShop?.id, overrideSubtotal: cartSubtotal })} className="flex-1 py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">
                    Checkout ({formatKES(cartSubtotal)})
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* WHATSAPP-STYLE INBOX */}
      {tab === 'inbox' && (
        <div className="bg-white rounded-2xl border border-[#255213]/20 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[75vh]">
          <div className="lg:col-span-4 border-r border-[#e8f4e2] flex flex-col bg-white">
            <div className="p-3 bg-[#3b7a1f] text-white flex items-center justify-between shrink-0">
              <div className="font-extrabold text-sm flex items-center gap-2">
                <MessageSquare className="w-4 h-4" /> Chats
              </div>
              <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full">
                {buyerChatThreads.length}
              </span>
            </div>
            <div className="p-2 border-b border-[#e8f4e2]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#3b7a1f] absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={chatSearch} onChange={(e) => setChatSearch(e.target.value)} placeholder="Search chats..." className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#e8f4e2]/60 border border-[#3b7a1f]/25 rounded-full outline-none" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#e8f4e2]">
              {buyerChatThreads.map((t) => (
                <button
                  key={t.shopId}
                  type="button"
                  onClick={() => setActiveShopId(t.shopId)}
                  className={`w-full px-3 py-3 text-left flex items-center gap-3 cursor-pointer ${
                    currentShop?.id === t.shopId ? 'bg-[#e8f4e2]' : 'hover:bg-[#e8f4e2]/40'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-[#3b7a1f] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                    {t.shopName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#255213] truncate">{t.shopName}</span>
                      <span className="text-[10px] text-[#3b7a1f]/70">{t.lastTime}</span>
                    </div>
                    <div className="flex justify-between gap-2 mt-0.5">
                      <p className="text-[11px] text-[#255213]/70 truncate">{t.lastText}</p>
                      {t.unreadCount > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#3b7a1f] text-white text-[10px] font-extrabold flex items-center justify-center">
                          {t.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 flex flex-col bg-[#f4f9f1]">
            <div className="px-4 py-2.5 bg-[#3b7a1f] text-white flex items-center justify-between shrink-0">
              <div>
                <div className="text-xs font-extrabold">{currentShop?.name || 'Select a Shop'}</div>
                <div className="text-[10px] text-[#e8f4e2]">
                  {sellerTypingInfo ? 'typing...' : currentShop?.area || 'Online'}
                </div>
              </div>
              {currentShop?.ownerPhone && (
                <a href={`tel:${currentShop.ownerPhone}`} className="px-3 py-1.5 rounded-full bg-white text-[#3b7a1f] text-[11px] font-extrabold flex items-center gap-1">
                  <PhoneCall className="w-3.5 h-3.5" /> Call
                </a>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {activeShopMessages.map((m) => {
                const isMine = m.sender === 'buyer';
                return (
                  <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-xs space-y-1 ${isMine ? 'bg-[#3b7a1f] text-white' : 'bg-white text-[#255213] border border-[#3b7a1f]/25'}`}>
                      {m.type === 'receipt' && (
                        <div className="text-[10px] font-extrabold flex items-center gap-1">
                          <Receipt className="w-3 h-3" /> Receipt • {m.receiptId || 'PAID'}
                        </div>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                      {m.type === 'payment_link' && m.request && (
                        <button
                          type="button"
                          onClick={() => onOpenCheckout({ type: 'request', shopId: m.request.shopId, customRequest: m.request })}
                          className="mt-1 w-full py-2 px-3 rounded-xl bg-white text-[#3b7a1f] font-extrabold cursor-pointer"
                        >
                          Pay Agreed Link ({formatKES(m.request.agreedTotal)})
                        </button>
                      )}
                      <div className="text-[9px] flex items-center justify-end gap-1 opacity-80">
                        <span>{m.time}</span>
                        {isMine && <CheckCheck className="w-3 h-3" />}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {showEmojis && (
              <div className="px-3 py-2 bg-white border-t border-[#e8f4e2] flex flex-wrap gap-1.5">
                {QUICK_EMOJIS.map((em) => (
                  <button key={em} type="button" onClick={() => setChatText((t) => `${t}${em}`)} className="px-2 py-1 rounded-lg hover:bg-[#e8f4e2] cursor-pointer">
                    {em}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatText.trim() || !currentShop) return;
                onSendChat(currentShop.id, chatText.trim());
                setChatText('');
                setShowEmojis(false);
                setEnquiringProduct(null);
              }}
              className="p-2.5 bg-white border-t border-[#3b7a1f]/25 flex items-center gap-2 shrink-0"
            >
              <button type="button" onClick={() => setShowEmojis((v) => !v)} className="w-9 h-9 rounded-full bg-[#e8f4e2] text-[#255213] flex items-center justify-center cursor-pointer shrink-0">
                <Smile className="w-4 h-4" />
              </button>
              <input
                value={chatText}
                onChange={(e) => {
                  setChatText(e.target.value);
                  if (onNotifyTyping && currentShop) onNotifyTyping(currentShop.id);
                }}
                placeholder="Type a message or bargain offer..."
                className="flex-1 px-4 py-2.5 text-xs bg-[#e8f4e2]/50 border border-[#3b7a1f]/25 rounded-full outline-none"
              />
              <button type="submit" className="w-10 h-10 rounded-full bg-[#3b7a1f] text-white flex items-center justify-center cursor-pointer shrink-0">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-[#255213]/60">
              You have no orders yet.
            </div>
          ) : (
            orders.map((ord) => {
              const canConfirmReceipt =
                !ord.isDirectOffEscrow &&
                ['NEW_PAID_ORDER', 'SCHEDULED_FOR_OPENING', 'IN_TRANSIT', 'INSPECTION_WINDOW'].includes(ord.status);
              return (
                <div key={ord.id} className="bg-white rounded-2xl border border-[#255213]/15 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-sm text-[#255213]">
                        {ord.id} • {ord.shopName} • {formatKES(ord.buyerPaidTotal)}
                      </div>
                      <div className="text-[#3b7a1f]/80">{ord.paymentMethod}</div>
                      <div className="text-[#255213] mt-0.5">
                        <strong>Delivery:</strong> {ord.deliveryLocation} • <strong>Phone:</strong> {ord.arrivalPhone}
                      </div>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-[#e8f4e2] text-[#3b7a1f] font-extrabold">
                      {ord.status.replace(/_/g, ' ')}
                      {ord.status === 'INSPECTION_WINDOW' && ` (${formatCountdown(ord.remainingSeconds)})`}
                    </span>
                  </div>

                  {canConfirmReceipt && (
                    <div className="pt-2 border-t border-[#e8f4e2] flex flex-wrap gap-2">
                      {(ord.status === 'NEW_PAID_ORDER' || ord.status === 'SCHEDULED_FOR_OPENING') && (
                        <button
                          type="button"
                          onClick={() => {
                            onAdvanceOrder(ord.id, 'REFUNDED_TO_WALLET');
                            notify('Cancelled & refunded to your Wallet! Pick another product.');
                            setTab('market');
                          }}
                          className="px-3 py-2 rounded-xl bg-amber-50 text-amber-900 border border-amber-300 font-extrabold cursor-pointer"
                        >
                          Change Product / Refund to Wallet
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onAdvanceOrder(ord.id, 'RELEASED')}
                        className="px-4 py-2 rounded-xl bg-[#3b7a1f] text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Confirm Received &amp; Release Funds
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onAdvanceOrder(ord.id, 'DISPUTE_FLAGGED_FOR_ADMIN');
                          notify('Flagged for Smart Trolley Admin Review.');
                        }}
                        className="px-3 py-2 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" /> Report Problem
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* WALLET */}
      {tab === 'wallet' && (
        <div className="max-w-md bg-white rounded-2xl border border-[#255213]/15 p-5 space-y-3 text-xs">
          <div className="p-4 rounded-xl bg-[#3b7a1f] text-white">
            <div className="font-bold text-[#e8f4e2]">Buyer Wallet</div>
            <div className="text-2xl font-extrabold mt-1">{formatKES(walletBalance)}</div>
          </div>
          <input type="number" value={wdAmt} onChange={(e) => setWdAmt(e.target.value)} placeholder="Withdraw Amount (KES)" className="w-full px-3 py-2 border rounded-xl font-extrabold" />
          <input type="password" maxLength={4} value={wdPin} onChange={(e) => setWdPin(e.target.value.replace(/\D/g, ''))} placeholder="4-Digit PIN" className="w-full px-3 py-2 border rounded-xl font-mono" />
          <button
            type="button"
            onClick={() => {
              onWithdrawWallet(Number(wdAmt), wdPin);
              setWdAmt('');
              setWdPin('');
            }}
            className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer"
          >
            Withdraw to M-Pesa
          </button>
        </div>
      )}

      {/* BOOKING MODAL */}
      {bookingTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleConfirmBooking} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-[#255213] flex items-center gap-1.5">
              <CalendarCheck className="w-4 h-4 text-[#3b7a1f]" /> Book {bookingTarget.service.name}
            </h3>
            <input type="date" value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} className="w-full px-3 py-2 border rounded-xl" />
            <textarea rows={2} value={bookingNotes} onChange={(e) => setBookingNotes(e.target.value)} placeholder="Preferred time, guests, or notes..." className="w-full px-3 py-2 border rounded-xl" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setBookingTarget(null)} className="flex-1 py-2 rounded-xl border cursor-pointer">Cancel</button>
              <button type="submit" className="flex-1 py-2 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">Confirm Booking</button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}