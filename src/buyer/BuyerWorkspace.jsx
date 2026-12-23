import React, { useState, useEffect, useMemo } from 'react';
import {
  PhoneCall,
  CheckCircle2,
  AlertTriangle,
  ShoppingBag,
  UserPlus,
  MessageSquare,
  SlidersHorizontal,
  Sparkles,
  Tag,
  MapPin,
  Clock,
  Shuffle,
  X,
  Gift,
  Search,
  Briefcase
} from 'lucide-react';
import { formatKES, formatCountdown } from '../lib/formatters.js';
import WhatsAppChatBox from '../components/WhatsAppChatBox.jsx';

function parseLocationSearchQuery(rawQuery) {
  const clean = String(rawQuery || '').trim().toLowerCase();
  if (!clean) return { itemTerm: '', locationTerm: '' };
  const match = clean.match(
    /^(.*?)\s+\b(?:around|near|in|at|within|from)\b\s+([a-z0-9\s,.-]+)$/i
  );
  if (match) {
    return { itemTerm: match[1].trim(), locationTerm: match[2].trim() };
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
  buyerId = '',
  buyerName = 'Guest Buyer',
  buyerPhone = '',
  onRequireAuth,
  shops = [],
  services = [],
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
  const [reelsSearch, setReelsSearch] = useState('');
  const [reelsSeed, setReelsSeed] = useState(() =>
    Math.floor(100000 + Math.random() * 899999)
  );
  const [focusedReelProdId, setFocusedReelProdId] = useState(null);
  const [offerPriceInput, setOfferPriceInput] = useState('');
  const [arrivalCallPhone, setArrivalCallPhone] = useState(buyerPhone || '');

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
      setActiveShopId(String(navigationTarget.shopId).split('::')[0]);
    }
    if (navigationTarget.tab) {
      setTab(navigationTarget.tab);
    }
  }, [navigationTarget]);

  const currentShop = shops.find((s) => s.id === activeShopId) || shops[0] || null;
  const activeThreadKey = currentShop?.id
    ? `${currentShop.id}::${buyerId || 'guest'}`
    : '';
  const activeShopMessages = (activeThreadKey && chats[activeThreadKey]) || [];
  const sellerTypingInfo =
    (activeThreadKey && typingByShop[activeThreadKey]?.role === 'seller'
      ? typingByShop[activeThreadKey]
      : null) || null;

  useEffect(() => {
    if (tab !== 'inbox' || !activeThreadKey || !onMarkChatRead) return;
    const hasUnread = activeShopMessages.some((m) => m.sender !== 'buyer' && !m.read);
    if (hasUnread) onMarkChatRead(activeThreadKey);
  }, [tab, activeThreadKey, activeShopMessages, onMarkChatRead]);

  const buyerChatThreads = useMemo(() => {
    return shops.map((s) => {
      const privateKey = `${s.id}::${buyerId || 'guest'}`;
      const msgs = chats[privateKey] || [];
      const last = msgs[msgs.length - 1];
      const unreadCount = msgs.filter((m) => m.sender !== 'buyer' && !m.read).length;
      const isTyping = typingByShop[privateKey]?.role === 'seller';
      return {
        id: privateKey,
        shopId: s.id,
        name: s.name,
        subtitle: s.area || 'Verified Shop',
        avatar: s.avatar || '',
        isTyping,
        unreadCount,
        lastText: last?.text || 'Tap to chat privately',
        lastTime: last?.time || ''
      };
    });
  }, [shops, chats, buyerId, typingByShop]);

  const handleSelectTab = (nextTab) => {
    if (nextTab === 'market' || nextTab === 'reels' || nextTab === 'services') {
      setTab(nextTab);
      return;
    }
    if (isGuest && onRequireAuth) {
      const actionMap = {
        cart: 'view your cart and bargain prices',
        inbox: 'message shops privately',
        orders: 'track your orders',
        wallet: 'access your Buyer wallet'
      };
      if (!onRequireAuth(actionMap[nextTab] || 'continue')) return;
    }
    setTab(nextTab);
  };

  const filteredServices = useMemo(() => {
    const q = servicesSearch.trim().toLowerCase();
    return (services || []).filter((srv) => {
      if (!q) return true;
      const inBiz =
        (srv.name || '').toLowerCase().includes(q) ||
        (srv.area || '').toLowerCase().includes(q) ||
        (srv.providerType || '').toLowerCase().includes(q);
      const inOff = (srv.offerings || []).some(
        (o) =>
          (o.name || '').toLowerCase().includes(q) ||
          (o.description || '').toLowerCase().includes(q)
      );
      return inBiz || inOff;
    });
  }, [services, servicesSearch]);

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

  const getCustomerStockLabel = (product) => {
    const tier = product.stockTier;
    const qty = Number(product.stock ?? 0);
    if (tier === 'out' || qty <= 0) {
      return { text: 'Out of Stock', cls: 'text-rose-600 font-extrabold', out: true };
    }
    if (tier === 'low' || (qty > 0 && qty <= 5)) {
      return { text: 'Low Stock', cls: 'text-orange-700 font-extrabold', out: false };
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
    if (/\b(?:rice|mchele|pishori|biryani|basmati|bismati|sindano|daawat|pearl)\b/.test(text)) return 'Rice';
    if (/\b(?:beans?|maharagwe|rosecoco|nyayo|wairimu|yellow\s*beans|red\s*kidney)\b/.test(text)) return 'Beans';
    if (/\b(?:green\s*grams?|ndengu|lentils?|kamande|peas|njahi)\b/.test(text)) return 'Lentils & Green Grams';
    if (/\b(?:tissue|toilet\s*paper|serviette|paper\s*towel|hanan|hannan|toilex|rosy)\b/.test(text)) return 'Tissue Papers';
    if (/\b(?:cooking\s*oil|elianto|fresh\s*fri|rina|salit|mafuta|vegetable\s*oil|sunflower\s*oil)\b/.test(text)) return 'Cooking Oil';
    if (/\b(?:maize\s*flour|maize\s*meal|soko|pembe|jogoo|hostess|unga\s*wa\s*ugali)\b/.test(text)) return 'Maize Flour';
    if (/\b(?:wheat\s*flour|chapati\s*flour|exe|ajab|atta|baking\s*flour)\b/.test(text)) return 'Wheat Flour';
    if (/\b(?:sugar|sukari|kabras|mumias|butali|nzoia)\b/.test(text)) return 'Sugar';
    if (/\b(?:phone|charger|cable|earphone|airpod|laptop|tv|speaker|battery|bulb|extension)\b/.test(text)) return 'Electronics';
    if (/\b(?:shoe|sneaker|shirt|dress|trouser|jacket|bag|skirt|blouse)\b/.test(text)) return 'Clothing & Shoes';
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
        cls: 'bg-[#e8f4e2] text-[#255213] border border-[#3b7a1f]/30'
      };
    }
    const days = (shop.openDays || []).join(', ');
    return {
      label: `OPEN (${days || 'Daily'} • ${shop.opensAt} - ${shop.closesAt})`,
      cls: 'bg-[#e8f4e2] text-[#255213] border border-[#3b7a1f]/30'
    };
  };

  const commodityCategories = useMemo(() => {
    const allGroups = new Set();
    (shops || []).forEach((s) => {
      (s.products || []).forEach((p) => {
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
            const grp = resolveBuyerProductGroup(p);
            if (selectedCommodity !== 'ALL' && grp !== selectedCommodity) return false;
            if (!itemTerm) return true;
            return (
              p.name.toLowerCase().includes(itemTerm) ||
              grp.toLowerCase().includes(itemTerm) ||
              (p.discountReason || '').toLowerCase().includes(itemTerm) ||
              (p.conversionNote || '').toLowerCase().includes(itemTerm) ||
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
        if (matchedItems.length > 0) buckets.push({ shop: s, items: matchedItems });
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
        buckets = buildShopBuckets(shops || [], (s) => `Delivers (${s.area || 'Kenya'})`);
        if (buckets.length > 0) fallbackUsed = true;
      }
    } else {
      buckets = buildShopBuckets(shops || []);
    }

    let mixedEntries = interleaveProductsAcrossShops(buckets, feedSeed);
    if (sortBy === 'price_asc') {
      mixedEntries = [...mixedEntries].sort((a, b) => Number(a.product.price || 0) - Number(b.product.price || 0));
    } else if (sortBy === 'price_desc') {
      mixedEntries = [...mixedEntries].sort((a, b) => Number(b.product.price || 0) - Number(a.product.price || 0));
    } else if (sortBy === 'discounts') {
      mixedEntries = [...mixedEntries].sort((a, b) => {
        const discA = Number(a.product.originalPrice || 0) > Number(a.product.price || 0) ? 1 : 0;
        const discB = Number(b.product.originalPrice || 0) > Number(b.product.price || 0) ? 1 : 0;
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
        if (match) list.push({ shop: s, product: p });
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
    if (isGuest && onRequireAuth && !onRequireAuth(`enquire about ${labelName} from ${shop.name}`)) return;
    const privateKey = `${shop.id}::${buyerId || 'guest'}`;
    setViewingShopProfileId(null);
    setActiveShopId(shop.id);
    onSendChat(
      privateKey,
      `Hi ${shop.name}! Is "${labelName}" (Listed at ${formatKES(labelPrice)}) still available? What is your best price?`
    );
    setTab('inbox');
  };

  const handleEnquireService = (srv, off) => {
    if (isGuest && onRequireAuth && !onRequireAuth(`enquire about ${off.name} from ${srv.name}`)) return;
    const privateKey = `${srv.id}::${buyerId || 'guest'}`;
    setActiveShopId(srv.id);
    onSendChat(
      privateKey,
      `Hi ${srv.name}! I'd like to enquire/bargain for "${off.name}" (${formatKES(off.price)}). Is it available?`
    );
    setTab('inbox');
  };

  const handleSendCartCatalogue = () => {
    if (isGuest && onRequireAuth && !onRequireAuth('send your cart and bargain prices')) return;
    if (cartItems.length === 0) {
      notify('Your cart is empty! Add products first.');
      return;
    }
    if (shopForOther && (!recipientName.trim() || !recipientPhone.trim() || !recipientLocation.trim())) {
      notify('Enter recipient name, phone number, and delivery location.');
      return;
    }
    const targetShopId = cartItems[0].shopId || currentShop?.id;
    if (!targetShopId) return;
    const privateKey = `${targetShopId}::${buyerId || 'guest'}`;
    const proposedOffer = Number(offerPriceInput || 0);
    const itemsListText = cartItems.map((it) => `${it.qty}x ${it.name}`).join(', ');
    const contactPhone = shopForOther ? recipientPhone.trim() : arrivalCallPhone || buyerPhone;
    const recipientText = shopForOther
      ? ` • GIFT FOR: ${recipientName.trim()} (${recipientPhone.trim()}) • Location: ${recipientLocation.trim()}${
          recipientNote.trim() ? ` • Note: ${recipientNote.trim()}` : ''
        }`
      : '';
    const offerText =
      proposedOffer > 0
        ? `Hi! I'd like to order: ${itemsListText} (Listed: ${formatKES(cartSubtotal)}). My offer: ${formatKES(proposedOffer)}. Call: ${contactPhone}${recipientText}`
        : `Hi! Here is my Cart (${itemsListText}) — Subtotal: ${formatKES(cartSubtotal)}. Call: ${contactPhone}${recipientText}`;

    onSendChat(privateKey, {
      type: 'cart_catalogue',
      buyerName,
      arrivalPhone: contactPhone,
      proposedOffer: proposedOffer > 0 ? proposedOffer : undefined,
      isGiftFromAbroad: shopForOther,
      recipientName: shopForOther ? recipientName.trim() : buyerName,
      recipientPhone: contactPhone,
      recipientLocation: shopForOther ? recipientLocation.trim() : '',
      items: cartItems.map((it) => ({ id: it.id, name: it.name, qty: it.qty, lineTotal: it.lineTotal })),
      subtotal: cartSubtotal,
      text: offerText
    });

    setActiveShopId(targetShopId);
    setOfferPriceInput('');
    setTab('inbox');
    notify('Cart sent privately to shop chat!');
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
        className="border border-[#3b7a1f]/20 rounded-xl sm:rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#3b7a1f] hover:shadow-md transition bg-white"
      >
        <div>
          {showShopHeader && (
            <button
              type="button"
              onClick={() => setViewingShopProfileId(shop.id)}
              className="w-full px-1.5 sm:px-3 py-1.5 sm:py-2 bg-[#f4f9f1] hover:bg-[#e8f4e2] border-b border-[#3b7a1f]/15 flex items-center justify-between gap-1 text-left group cursor-pointer transition"
            >
              <div className="flex items-center gap-1 sm:gap-2 min-w-0">
                {shop.avatar ? (
                  <img
                    src={shop.avatar}
                    alt={shop.name}
                    className="w-5 h-5 sm:w-7 sm:h-7 rounded-full object-cover border border-[#3b7a1f]/30 shrink-0"
                  />
                ) : (
                  <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-[#3b7a1f] text-white flex items-center justify-center text-[8px] sm:text-[10px] font-extrabold shrink-0">
                    {(shop.name || 'SH').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-0.5 flex-wrap">
                    <span className="text-[9px] sm:text-[11px] font-extrabold text-[#255213] truncate group-hover:underline">
                      {shop.name}
                    </span>
                    {shop.kycVerified ? (
                      <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#3b7a1f] shrink-0" />
                    ) : (
                      <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[8px] font-extrabold shrink-0">
                        Unverified Seller
                      </span>
                    )}
                  </div>
                  <div className="hidden sm:block text-[9px] text-[#3b7a1f]/80 truncate">
                    {shop.area || shop.pinnedAddress} • ★ {Number(shop.rating || 5).toFixed(1)}
                  </div>
                </div>
              </div>
              <span className="hidden sm:inline text-[10px] font-extrabold text-[#3b7a1f] shrink-0">
                Shop →
              </span>
            </button>
          )}

          {displayImage && (
            <div className="w-full h-24 sm:h-48 lg:h-52 bg-white border-b border-[#e8f4e2] flex items-center justify-center p-1 sm:p-2 relative">
              {hasDiscount && (
                <span className="absolute top-1 left-1 px-1 sm:px-2 py-0.5 rounded bg-[#3b7a1f] text-white text-[8px] sm:text-[10px] font-extrabold">
                  {p.discountLabel ||
                    `-${Math.round(((Number(displayOriginalPrice) - Number(displayPrice)) / Number(displayOriginalPrice)) * 100)}%`}
                </span>
              )}
              <span className="hidden sm:inline absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#e8f4e2] border border-[#3b7a1f]/20 text-[#255213] text-[9px] font-extrabold">
                {sectionName}
              </span>
              <img
                src={displayImage}
                alt={activeTier ? `${p.name} - ${activeTier.size}` : p.name}
                className={`max-h-full max-w-full w-auto h-auto object-contain rounded-lg ${
                  st.out ? 'opacity-50 grayscale' : ''
                }`}
              />
            </div>
          )}

          <div className="p-1.5 sm:p-3.5 space-y-1">
            <div className="hidden sm:flex justify-between items-center text-[10px] gap-1">
              <span className={st.cls}>{st.text}</span>
              {locationTag && (
                <span className="px-1.5 py-0.5 rounded bg-[#e8f4e2] text-[#255213] font-bold truncate">
                  {locationTag}
                </span>
              )}
            </div>

            <h4 className="text-[10px] sm:text-xs font-extrabold text-slate-900 line-clamp-2 leading-tight">
              {p.name}
            </h4>

            <div className="flex flex-wrap items-baseline gap-1">
              <span className="text-[11px] sm:text-base font-extrabold text-[#3b7a1f]">
                {formatKES(displayPrice)}
              </span>
              {hasDiscount && (
                <span className="text-[9px] sm:text-xs font-bold line-through text-slate-400">
                  {formatKES(displayOriginalPrice)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="p-1.5 sm:p-3 pt-0 space-y-1">
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              disabled={st.out}
              onClick={() => {
                if (isGuest && onRequireAuth && !onRequireAuth(`add ${p.name} to cart`)) return;
                onUpdateCart(cartTargetKey, 1);
                notify(`Added ${p.name} to Cart.`);
              }}
              className="py-1.5 sm:py-2 rounded-lg border border-[#3b7a1f]/40 text-[#3b7a1f] hover:bg-[#e8f4e2] text-[9px] sm:text-[11px] font-bold disabled:opacity-40 cursor-pointer"
            >
              {st.out ? 'Out' : '+ Cart'}
            </button>
            <button
              type="button"
              onClick={() =>
                handleEnquireSingleProduct(shop, p, tiers.length > 1 ? activeTier : null)
              }
              className="py-1.5 sm:py-2 rounded-lg bg-[#e8f4e2] hover:bg-[#d6ebc9] text-[#255213] border border-[#3b7a1f]/30 text-[9px] sm:text-[11px] font-extrabold flex items-center justify-center gap-0.5 cursor-pointer"
            >
              <Tag className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> Chat
            </button>
          </div>
          {shop.ownerPhone && (
            <a
              href={`tel:${shop.ownerPhone}`}
              className="w-full py-1 sm:py-1.5 rounded-lg bg-[#f4f9f1] hover:bg-[#e8f4e2] text-[#255213] border border-[#3b7a1f]/25 text-[9px] sm:text-[10px] font-extrabold flex items-center justify-center gap-1"
            >
              <PhoneCall className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> Call
            </a>
          )}
          <button
            type="button"
            disabled={st.out}
            onClick={() => {
              if (isGuest && onRequireAuth && !onRequireAuth(`buy ${p.name}`)) return;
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
            className="w-full py-1.5 sm:py-2.5 rounded-lg bg-[#3b7a1f] hover:bg-[#2f6318] text-white text-[9px] sm:text-[11px] font-extrabold disabled:bg-slate-300 cursor-pointer"
          >
            Buy {formatKES(displayPrice)}
          </button>
        </div>
      </div>
    );
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-2 sm:px-6 py-4 space-y-4">
      {isGuest && (
        <div className="bg-[#3b7a1f] text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
          <div className="font-extrabold">
            Welcome to SMART Trolley! Browse shops &amp; services across Kenya.
          </div>
          <button
            type="button"
            onClick={() => onRequireAuth && onRequireAuth('chat, bargain, and buy')}
            className="px-4 py-2 rounded-xl bg-white hover:bg-[#e8f4e2] text-[#255213] font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" /> Login / Register
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-2xl border border-[#3b7a1f]/20 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['market', 'Products'],
            ['services', 'Services'],
            ['reels', '▶ Reels'],
            ['cart', `Cart (${totalCartCount})`],
            ['inbox', 'Chats'],
            ['orders', `Orders (${orders.length})`],
            ['wallet', `Wallet (${formatKES(walletBalance)})`]
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectTab(id)}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                tab === id
                  ? 'bg-[#3b7a1f] text-white shadow-xs'
                  : 'text-[#255213] hover:bg-[#e8f4e2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'services' && (
        <div className="space-y-4">
          <div className="bg-white p-3.5 rounded-2xl border border-[#3b7a1f]/20 flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#3b7a1f] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={servicesSearch}
                onChange={(e) => setServicesSearch(e.target.value)}
                placeholder="Search services, hotels, salons, menus..."
                className="w-full pl-9 pr-3.5 py-2 text-xs border border-[#3b7a1f]/25 rounded-xl font-medium"
              />
            </div>
            <a
              href="?portal=seller"
              className="px-4 py-2 rounded-xl bg-[#3b7a1f] hover:bg-[#2f6318] text-white text-xs font-extrabold flex items-center gap-1.5"
            >
              <Briefcase className="w-3.5 h-3.5" /> List Service
            </a>
          </div>
          {filteredServices.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-10 text-center text-xs text-slate-500">
              No services or hotels listed yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredServices.map((srv) => (
                <div key={srv.id} className="bg-white rounded-2xl border border-[#3b7a1f]/20 overflow-hidden flex flex-col">
                  <div className="p-3.5 bg-[#f4f9f1] border-b border-[#3b7a1f]/15 flex items-center justify-between">
                    <div>
                      <div className="font-extrabold text-xs text-[#255213]">{srv.name}</div>
                      <div className="text-[10px] text-[#3b7a1f] flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {srv.area}
                      </div>
                    </div>
                  </div>
                  <div className="p-3.5 space-y-2">
                    {(srv.offerings || []).map((off) => (
                      <div key={off.id} className="p-2.5 rounded-xl border border-[#3b7a1f]/20 space-y-2">
                        <div className="flex justify-between">
                          <span className="font-extrabold text-xs">{off.name}</span>
                          <span className="font-extrabold text-xs text-[#3b7a1f]">{formatKES(off.price)}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEnquireService(srv, off)}
                            className="py-1.5 rounded-lg bg-[#e8f4e2] text-[#255213] text-[11px] font-extrabold cursor-pointer"
                          >
                            Chat
                          </button>
                          <a
                            href={srv.phone ? `tel:${srv.phone}` : '#'}
                            className="py-1.5 rounded-lg bg-[#3b7a1f] text-white text-[11px] font-extrabold text-center"
                          >
                            Call
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'reels' && (
        <div className="space-y-3">
          {reelEntries.length === 0 ? (
            <div className="bg-[#255213] text-white rounded-2xl p-12 text-center text-xs">
              No product videos uploaded yet.
            </div>
          ) : (
            <div className="max-w-md mx-auto h-[72vh] overflow-y-auto snap-y snap-mandatory rounded-3xl bg-black border border-[#3b7a1f]">
              {reelEntries.map(({ shop, product }) => (
                <div key={product.id} className="relative w-full h-[72vh] snap-start flex items-center justify-center bg-black">
                  <video src={product.videoUrl} controls loop playsInline className="w-full h-full object-contain" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'market' && (
        <div className="space-y-3">
          <div className="bg-white p-3 rounded-2xl border border-[#3b7a1f]/20 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder='Search "rice around kasarani", "beans", "shoes"...'
                className="flex-1 min-w-[180px] px-3.5 py-2 text-xs border border-[#3b7a1f]/25 rounded-xl font-medium"
              />
              <button
                type="button"
                onClick={() => {
                  setSortBy('random_mix');
                  setFeedSeed(Math.floor(100000 + Math.random() * 899999));
                }}
                className="px-3 py-2 rounded-xl bg-[#e8f4e2] text-[#255213] text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" /> Shuffle
              </button>
              {totalCartCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('cart')}
                  className="px-3.5 py-2 rounded-xl bg-[#3b7a1f] text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" /> {totalCartCount}
                </button>
              )}
            </div>

            {commodityCategories.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#e8f4e2]">
                {commodityCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCommodity(cat)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold cursor-pointer ${
                      selectedCommodity === cat
                        ? 'bg-[#3b7a1f] text-white'
                        : 'bg-[#e8f4e2] text-[#255213]'
                    }`}
                  >
                    {cat === 'ALL' ? 'All' : cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {feedEntries.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-10 text-center text-xs text-slate-500">
              No matching products found yet.
            </div>
          ) : (
            <div className="grid grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-1.5 sm:gap-4">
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

      {profiledShop && (
        <div className="fixed inset-0 z-50 bg-black/75 overflow-y-auto flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden border border-[#3b7a1f]/30">
            <div className="p-4 bg-[#3b7a1f] text-white flex items-center justify-between">
              <div className="font-extrabold text-sm">{profiledShop.name}</div>
              <button type="button" onClick={() => setViewingShopProfileId(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#255213] flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> {getShopScheduleBadge(profiledShop).label}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setViewingShopProfileId(null);
                    setActiveShopId(profiledShop.id);
                    setTab('inbox');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Message
                </button>
              </div>
              <div className="grid grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-4">
                {(profiledShop.products || []).map((p) =>
                  renderProductCard(profiledShop, p, resolveBuyerProductGroup(p), {
                    showShopHeader: false
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'cart' && (
        <div className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-4 space-y-4">
          <h2 className="text-base font-extrabold text-[#255213]">
            Cart ({totalCartCount} • {formatKES(cartSubtotal)})
          </h2>
          {cartItems.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Your cart is empty.</p>
          ) : (
            <>
              <div className="divide-y divide-[#e8f4e2]">
                {cartItems.map((it) => (
                  <div key={it.cartKey} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-extrabold">{it.name}</div>
                      <div className="text-[#3b7a1f]">{formatKES(it.price)}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => onUpdateCart(it.cartKey, -1)} className="w-6 h-6 border border-[#3b7a1f]/40 rounded font-bold cursor-pointer">-</button>
                      <span className="font-extrabold">{it.qty}</span>
                      <button type="button" onClick={() => onUpdateCart(it.cartKey, 1)} className="w-6 h-6 border border-[#3b7a1f]/40 rounded font-bold cursor-pointer">+</button>
                      <span className="font-extrabold w-20 text-right text-[#3b7a1f]">{formatKES(it.lineTotal)}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-[#f4f9f1] border border-[#3b7a1f]/25 space-y-2 text-xs">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="font-extrabold text-[#255213] flex items-center gap-1.5">
                    <Gift className="w-4 h-4 text-[#3b7a1f]" /> Shopping for Someone Else?
                  </span>
                  <input type="checkbox" checked={shopForOther} onChange={(e) => setShopForOther(e.target.checked)} className="accent-[#3b7a1f]" />
                </label>
                {shopForOther && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                    <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Recipient Name *" className="px-3 py-2 border rounded-xl bg-white" />
                    <input value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} placeholder="Recipient Phone *" className="px-3 py-2 border rounded-xl bg-white" />
                    <input value={recipientLocation} onChange={(e) => setRecipientLocation(e.target.value)} placeholder="Location / Maps Link *" className="sm:col-span-2 px-3 py-2 border rounded-xl bg-white" />
                    <input value={recipientNote} onChange={(e) => setRecipientNote(e.target.value)} placeholder="Gift Note (optional)" className="sm:col-span-2 px-3 py-2 border rounded-xl bg-white" />
                  </div>
                )}
              </div>

              <div className="flex gap-2 text-xs">
                <button type="button" onClick={handleSendCartCatalogue} className="flex-1 py-2.5 rounded-xl bg-[#255213] text-white font-extrabold cursor-pointer">
                  Send Cart in Chat
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenCheckout({
                      type: 'cart',
                      shopId: cartItems[0]?.shopId || currentShop?.id,
                      overrideSubtotal: cartSubtotal
                    })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer"
                >
                  Checkout
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'inbox' && (
        <WhatsAppChatBox
          role="buyer"
          threads={buyerChatThreads}
          activeThreadId={activeThreadKey}
          messages={activeShopMessages}
          isOtherTyping={Boolean(sellerTypingInfo)}
          otherPhone={currentShop?.ownerPhone || ''}
          headerTitle={currentShop?.name || 'Select a Shop'}
          headerSubtitle={currentShop?.area || 'Online'}
          headerAvatar={currentShop?.avatar || ''}
          onSelectThread={(threadKey) => {
            setActiveShopId(String(threadKey).split('::')[0]);
          }}
          onSendMessage={(threadKey, payload) => onSendChat(threadKey, payload)}
          onNotifyTyping={(threadKey) => onNotifyTyping && onNotifyTyping(threadKey)}
          onOpenPaymentLink={(reqObj) =>
            onOpenCheckout({
              type: 'request',
              shopId: reqObj.shopId,
              customRequest: reqObj
            })
          }
        />
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-10 text-center text-xs text-slate-500">
              No orders yet.
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <strong className="text-[#255213]">{ord.id} • {ord.shopName}</strong>
                  <span className="px-2 py-0.5 rounded bg-[#e8f4e2] text-[#255213] font-extrabold">
                    {ord.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <div>{formatKES(ord.buyerPaidTotal)} • {ord.deliveryLocation}</div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wallet' && (
        <div className="max-w-md bg-white rounded-2xl border border-[#3b7a1f]/20 p-5 space-y-3 text-xs">
          <div className="p-4 rounded-xl bg-[#3b7a1f] text-white">
            <div className="font-bold text-[#e8f4e2]">Buyer Wallet</div>
            <div className="text-2xl font-extrabold">{formatKES(walletBalance)}</div>
          </div>
          <input type="number" value={wdAmt} onChange={(e) => setWdAmt(e.target.value)} placeholder="Amount (KES)" className="w-full px-3 py-2 border rounded-xl font-extrabold" />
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
    </main>
  );
}