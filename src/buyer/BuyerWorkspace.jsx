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
  Mic,
  Square,
  Paperclip,
  X
} from 'lucide-react';
import { formatKES, formatCountdown } from '../lib/formatters.js';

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

function compressChatImage(file, maxDim = 800, quality = 0.78) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(String(reader.result || ''));
        }
      };
      img.onerror = () => resolve(String(reader.result || ''));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export default function BuyerWorkspace({
  isGuest = false,
  buyerName,
  buyerPhone = '',
  onRequireAuth,
  shops,
  cart,
  onUpdateCart,
  orders,
  chats,
  typingByShop = {},
  navigationTarget = null,
  onNotifyTyping,
  onMarkChatRead,
  onSendChat,
  paymentRequests,
  walletBalance,
  onWithdrawWallet,
  onOpenCheckout,
  onAdvanceOrder,
  onRateShop,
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
  const [enquiringProduct, setEnquiringProduct] = useState(null);
  const [chatText, setChatText] = useState('');
  const [offerPriceInput, setOfferPriceInput] = useState('');
  const [arrivalCallPhone, setArrivalCallPhone] = useState(buyerPhone || '');
  const [wdAmt, setWdAmt] = useState('');
  const [wdPin, setWdPin] = useState('');

  // Multimedia Chat State (Voice Note + Photo/Video)
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordTimerRef = useRef(null);
  const chatMediaInputRef = useRef(null);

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

  const handleToggleVoiceNote = async () => {
    if (!currentShop) return;
    if (isGuest && onRequireAuth && !onRequireAuth('send a voice message')) return;

    if (isRecordingAudio) {
      try {
        mediaRecorderRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      clearInterval(recordTimerRef.current);
      setIsRecordingAudio(false);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      notify('Microphone is unavailable on this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          const audioDataUrl = String(reader.result || '');
          if (audioDataUrl) {
            onSendChat(currentShop.id, {
              type: 'voice_note',
              mediaUrl: audioDataUrl,
              durationSec: recordingSeconds,
              arrivalPhone: arrivalCallPhone,
              text: `🎤 Voice message (${recordingSeconds || 1}s)`
            });
          }
          setRecordingSeconds(0);
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingSeconds(1);
      setIsRecordingAudio(true);
      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds((s) => {
          if (s >= 45) {
            try {
              recorder.stop();
            } catch {
              // Ignore
            }
            clearInterval(recordTimerRef.current);
            setIsRecordingAudio(false);
            return 45;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      notify('Allow microphone permission to record voice notes.');
    }
  };

  const handleChatMediaSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !currentShop) return;
    if (isGuest && onRequireAuth && !onRequireAuth('send photos or videos')) return;

    const isVideo = file.type.startsWith('video/');
    if (isVideo) {
      if (file.size > 6 * 1024 * 1024) {
        notify('Please pick a short video under 6MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const videoUrl = String(reader.result || '');
        if (videoUrl) {
          onSendChat(currentShop.id, {
            type: 'media_attachment',
            mediaKind: 'video',
            mediaUrl: videoUrl,
            arrivalPhone: arrivalCallPhone,
            text: '🎥 Video'
          });
        }
      };
      reader.readAsDataURL(file);
    } else {
      const imgUrl = await compressChatImage(file, 800, 0.78);
      if (imgUrl) {
        onSendChat(currentShop.id, {
          type: 'media_attachment',
          mediaKind: 'image',
          mediaUrl: imgUrl,
          arrivalPhone: arrivalCallPhone,
          text: '📷 Photo'
        });
      }
    }
  };

  const handleSelectTab = (nextTab) => {
    if (nextTab === 'market') {
      setTab('market');
      return;
    }
    if (isGuest && onRequireAuth) {
      const actionMap = {
        cart: 'view your cart',
        inbox: 'message shops',
        orders: 'track your orders',
        wallet: 'access your wallet'
      };
      if (!onRequireAuth(actionMap[nextTab] || 'continue')) return;
    }
    setTab(nextTab);
  };

  const buyerChatThreads = shops.map((s) => {
    const msgs = chats[s.id] || [];
    const last = msgs[msgs.length - 1];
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
      isTyping,
      lastText: isTyping ? 'Typing...' : last?.text || 'Start chat',
      lastTime: last?.time || ''
    };
  });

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
    return { text: 'In Stock', cls: 'text-emerald-700 font-extrabold', out: false };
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
        cls: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
      };
    }
    const days = (shop.openDays || []).join(', ');
    return {
      label: `OPEN (${days || 'Daily'} • ${shop.opensAt} - ${shop.closesAt})`,
      cls: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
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
          (s) => `Nearby (${s.area || 'Nairobi'})`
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

  const handleEnquireSingleProduct = (shop, product, chosenVariant = null) => {
    const labelName = chosenVariant ? `${product.name} (${chosenVariant.size})` : product.name;
    const labelPrice = chosenVariant ? chosenVariant.price : product.price;

    if (
      isGuest &&
      onRequireAuth &&
      !onRequireAuth(`enquire about ${labelName}`)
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
      `Hi ${shop.name}! Is "${labelName}" (${formatKES(labelPrice)}) available?`
    );
    setTab('inbox');
  };

  const handleSendCartCatalogue = () => {
    if (isGuest && onRequireAuth && !onRequireAuth('send your cart')) {
      return;
    }
    if (cartItems.length === 0) {
      notify('Your cart is empty.');
      return;
    }
    const targetShopId = cartItems[0].shopId || currentShop?.id;
    if (!targetShopId) return;

    const proposedOffer = Number(offerPriceInput || 0);
    const itemsListText = cartItems.map((it) => `${it.qty}x ${it.name}`).join(', ');
    const offerText =
      proposedOffer > 0
        ? `Order: ${itemsListText} (Listed: ${formatKES(
            cartSubtotal
          )}) • Offer: ${formatKES(proposedOffer)} • Phone: ${arrivalCallPhone || buyerPhone}`
        : `Cart: ${itemsListText} (${formatKES(cartSubtotal)}) • Phone: ${
            arrivalCallPhone || buyerPhone
          }`;

    onSendChat(targetShopId, {
      type: 'cart_catalogue',
      buyerName,
      arrivalPhone: arrivalCallPhone || buyerPhone,
      proposedOffer: proposedOffer > 0 ? proposedOffer : undefined,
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
  };

  const profiledShop = shops.find((s) => s.id === viewingShopProfileId) || null;
  const shopCallPhone =
    currentShop?.ownerPhone ||
    activeShopMessages.find((m) => m.sender === 'seller' && m.senderPhone)?.senderPhone ||
    '';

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
        className="border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-slate-400 hover:shadow-md transition bg-white"
      >
        <div>
          {showShopHeader && (
            <button
              type="button"
              onClick={() => setViewingShopProfileId(shop.id)}
              className="w-full px-3 py-2 bg-slate-50 hover:bg-emerald-50/70 border-b border-slate-100 flex items-center justify-between gap-2 text-left group cursor-pointer transition"
            >
              <div className="flex items-center gap-2 min-w-0">
                {shop.avatar ? (
                  <img
                    src={shop.avatar}
                    alt={shop.name}
                    className="w-7 h-7 rounded-lg object-cover border shrink-0"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-slate-900 group-hover:bg-emerald-800 text-white flex items-center justify-center text-[10px] font-extrabold shrink-0 transition">
                    {shop.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-extrabold text-slate-900 truncate group-hover:text-emerald-800 group-hover:underline">
                      {shop.name}
                    </span>
                    {shop.kycVerified && (
                      <Sparkles className="w-3 h-3 text-sky-700 shrink-0" />
                    )}
                  </div>
                  <div className="text-[9px] text-slate-500 truncate">
                    {shop.area || shop.pinnedAddress} • ★ {Number(shop.rating || 5).toFixed(1)}
                  </div>
                </div>
              </div>

              <span className="text-[10px] font-extrabold text-emerald-700 group-hover:translate-x-0.5 transition shrink-0">
                View Shop →
              </span>
            </button>
          )}

          {displayImage && (
            <div className="w-full h-52 bg-slate-50/70 border-b border-slate-100 flex items-center justify-center p-2 relative">
              {hasDiscount && (
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold shadow-xs">
                  {p.discountLabel ||
                    `SAVE ${Math.round(
                      ((Number(displayOriginalPrice) - Number(displayPrice)) /
                        Number(displayOriginalPrice)) *
                        100
                    )}%`}
                </span>
              )}
              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-white/95 border border-slate-200 text-slate-800 text-[9px] font-extrabold">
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
                <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-900 font-bold truncate">
                  {locationTag}
                </span>
              ) : (
                !displayImage && (
                  <span className="text-slate-500 font-bold">{sectionName}</span>
                )
              )}
            </div>

            <h4 className="text-xs font-extrabold text-slate-950">{p.name}</h4>

            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-base font-extrabold text-slate-950">
                {formatKES(displayPrice)}
              </span>
              {hasDiscount && (
                <span className="text-xs font-bold line-through text-slate-400">
                  {formatKES(displayOriginalPrice)}
                </span>
              )}
              {activeTier && tiers.length > 1 && (
                <span className="text-[11px] font-bold text-sky-800">({activeTier.size})</span>
              )}
            </div>

            {hasDiscount && (p.discountReason || p.discountEndsAt) && (
              <div className="px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[10px] font-extrabold text-amber-950">
                🎉 {p.discountReason || 'Special Offer'}
                {p.discountEndsAt ? ` • ${p.discountEndsAt}` : ''}
              </div>
            )}

            {tiers.length > 1 && (
              <div className="pt-1 space-y-1">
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
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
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
              <div className="text-[10px] text-slate-500 pt-0.5">{p.deliveryPolicyText}</div>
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
                notify(`Added ${addedLabel} (${totalCartCount + 1})`);
              }}
              className="py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
            >
              {st.out ? 'Out of Stock' : '+ Cart'}
            </button>
            <button
              type="button"
              onClick={() =>
                handleEnquireSingleProduct(shop, p, tiers.length > 1 ? activeTier : null)
              }
              className="py-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Tag className="w-3 h-3" /> Enquire
            </button>
          </div>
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
            className="w-full py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-extrabold disabled:bg-slate-300 cursor-pointer"
          >
            Buy {activeTier && tiers.length > 1 ? activeTier.size : 'Now'} (
            {formatKES(displayPrice)})
          </button>
        </div>
      </div>
    );
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 space-y-4">
      {isGuest && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-extrabold text-emerald-950">Smart Trolley Marketplace</span>
          <button
            type="button"
            onClick={() => onRequireAuth && onRequireAuth('enquire, bargain, and buy')}
            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Sign In / Register
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['market', 'Discover'],
            ['cart', `Cart (${totalCartCount})`],
            ['inbox', 'Chat'],
            ['orders', `Orders (${orders.length})`],
            ['wallet', `Wallet (${formatKES(walletBalance)})`]
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                tab === id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-bold text-emerald-700 px-2 flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5" /> 6-Hour Escrow
        </span>
      </div>

      {tab === 'market' && (
        <div className="space-y-4">
          <div className="bg-white p-3.5 rounded-2xl border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder='Search e.g. "rice around kasarani", "beans", "tissue papers"...'
                className="flex-1 min-w-[220px] px-3.5 py-2 text-xs border border-slate-300 rounded-xl font-medium"
              />

              <div className="flex flex-wrap items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold bg-slate-50"
                >
                  <option value="random_mix">Mix Across Shops</option>
                  <option value="discounts">Discounts First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="verified">Pro Verified Only</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setSortBy('random_mix');
                    setFeedSeed(Math.floor(100000 + Math.random() * 899999));
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5 text-emerald-700" /> Shuffle
                </button>
              </div>

              {totalCartCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('cart')}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Cart ({totalCartCount} • {formatKES(cartSubtotal)})
                </button>
              )}
            </div>

            {commodityCategories.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                {commodityCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCommodity(cat)}
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${
                      selectedCommodity === cat
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cat === 'ALL' ? 'All' : cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isFallbackNearbyResult && parsedSearch.locationTerm && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <span>
                Showing nearby shops delivering to{' '}
                <strong className="capitalize">{parsedSearch.locationTerm}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSearch(parsedSearch.itemTerm)}
                className="px-3 py-1 rounded-lg bg-amber-200/80 hover:bg-amber-300 font-extrabold cursor-pointer"
              >
                All Locations
              </button>
            </div>
          )}

          {feedEntries.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              No matching products found.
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

      {profiledShop && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 overflow-y-auto flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="p-4 sm:p-5 bg-slate-950 text-white flex items-start justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3.5">
                {profiledShop.avatar ? (
                  <img
                    src={profiledShop.avatar}
                    alt={profiledShop.name}
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-emerald-500 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-emerald-700 text-white flex items-center justify-center text-lg font-extrabold shrink-0">
                    {profiledShop.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold">{profiledShop.name}</h2>
                    {profiledShop.kycVerified && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-sky-600 text-white">
                        PRO VERIFIED
                      </span>
                    )}
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-400 text-slate-950">
                      ★ {Number(profiledShop.rating || 5).toFixed(1)} (
                      {profiledShop.reviewCount || 0})
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    {profiledShop.pinnedAddress} ({profiledShop.area})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setViewingShopProfileId(null)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border space-y-1">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-emerald-700" />
                    Hours
                  </div>
                  <div className="font-extrabold text-slate-900">
                    {getShopScheduleBadge(profiledShop).label}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border space-y-1">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    Delivery
                  </div>
                  <div className="font-extrabold text-slate-900">
                    {profiledShop.deliveryCostBearer === 'seller'
                      ? 'Free Delivery'
                      : `Buyer Pays (+${formatKES(profiledShop.deliveryFeeKes)})`}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border space-y-1">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    Escrow &amp; Direct Till
                  </div>
                  <div className="font-extrabold text-emerald-800">
                    6-Hour Escrow Active
                  </div>
                  {profiledShop.directPaybillInfo && (
                    <div className="text-[10px] text-slate-600">
                      {profiledShop.directPaybillInfo}
                    </div>
                  )}
                </div>
              </div>

              {profiledShop.description && (
                <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                  <p className="text-slate-800 leading-relaxed">{profiledShop.description}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t">
                <h3 className="text-sm font-extrabold text-slate-950">
                  Shop Catalogue ({profiledShop.products?.length || 0})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {profiledShop.ownerPhone && (
                    <a
                      href={`tel:${profiledShop.ownerPhone}`}
                      className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5"
                    >
                      <PhoneCall className="w-3.5 h-3.5" /> Call Shop
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = profiledShop.id;
                      if (
                        isGuest &&
                        onRequireAuth &&
                        !onRequireAuth(`message ${profiledShop.name}`)
                      ) {
                        return;
                      }
                      setViewingShopProfileId(null);
                      setActiveShopId(targetId);
                      setEnquiringProduct(null);
                      setTab('inbox');
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-300" />
                    Message Shop
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
        <div className="bg-white rounded-2xl border p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <h2 className="text-base font-extrabold">
              Cart ({totalCartCount} • {formatKES(cartSubtotal)})
            </h2>
          </div>

          {cartItems.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Your cart is empty.</p>
          ) : (
            <>
              <div className="divide-y">
                {cartItems.map((it) => (
                  <div key={it.cartKey} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <strong>{it.name}</strong>
                      <div className="text-slate-500">
                        {formatKES(it.price)} • {it.shopName}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onUpdateCart(it.cartKey, -1)}
                        className="px-2.5 py-1 border rounded font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="font-extrabold">{it.qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateCart(it.cartKey, 1)}
                        className="px-2.5 py-1 border rounded font-bold cursor-pointer"
                      >
                        +
                      </button>
                      <span className="font-extrabold w-24 text-right">
                        {formatKES(it.lineTotal)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="number"
                    value={offerPriceInput}
                    onChange={(e) => setOfferPriceInput(e.target.value)}
                    placeholder={`Proposed Offer (Optional — e.g. ${Math.max(
                      100,
                      Math.round(cartSubtotal * 0.9)
                    )})`}
                    className="w-full px-3 py-2 text-xs border rounded-xl bg-white font-extrabold"
                  />
                  <input
                    value={arrivalCallPhone}
                    onChange={(e) => setArrivalCallPhone(e.target.value)}
                    placeholder="Phone on Arrival (+2547...)"
                    className="w-full px-3 py-2 text-xs border rounded-xl bg-white font-bold"
                  />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSendCartCatalogue}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Send Cart to Chat →
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCheckout({
                        type: 'cart',
                        shopId: cartItems[0]?.shopId,
                        overrideSubtotal: cartSubtotal
                      })
                    }
                    className="py-2.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Checkout ({formatKES(cartSubtotal)})
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: MULTIMEDIA CHAT (VOICE NOTES, PHOTOS, VIDEOS & VOICE CALL) */}
      {tab === 'inbox' && (
        <div className="bg-white rounded-2xl border grid grid-cols-1 md:grid-cols-12 min-h-[520px] max-h-[78vh] overflow-hidden">
          <div className="md:col-span-4 border-r border-slate-200 bg-slate-50 flex flex-col max-h-44 md:max-h-none min-h-0">
            <div className="p-3 bg-slate-950 text-white text-xs font-extrabold shrink-0">
              Chats ({buyerChatThreads.length})
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200 min-h-0">
              {buyerChatThreads.map((th) => {
                const isSelected = currentShop?.id === th.shopId;
                return (
                  <button
                    key={th.shopId}
                    type="button"
                    onClick={() => {
                      setActiveShopId(th.shopId);
                      setEnquiringProduct(null);
                    }}
                    className={`w-full p-3 text-left flex items-center gap-2.5 transition cursor-pointer ${
                      isSelected ? 'bg-emerald-50 border-l-4 border-emerald-700' : 'hover:bg-white'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-slate-200 flex items-center justify-center text-xs font-extrabold text-slate-700 shrink-0">
                      {th.shopName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between items-center gap-1">
                        <span className="text-xs font-extrabold text-slate-900 truncate">
                          {th.shopName}
                        </span>
                        {th.hasPendingLink && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold shrink-0">
                            PAY
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-[11px] truncate ${
                          th.isTyping ? 'text-emerald-700 font-extrabold italic' : 'text-slate-600'
                        }`}
                      >
                        {th.lastText}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-8 flex flex-col min-h-[420px] max-h-[78vh] overflow-hidden">
            <div className="p-3 bg-slate-900 text-white space-y-2 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold">
                    {currentShop?.name || 'Select a Shop'}
                  </div>
                  {sellerTypingInfo && (
                    <div className="text-[11px] font-extrabold text-emerald-300 animate-pulse">
                      {sellerTypingInfo.senderName} is typing...
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {shopCallPhone && (
                    <a
                      href={`tel:${shopCallPhone}`}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center gap-1"
                    >
                      <PhoneCall className="w-3.5 h-3.5" /> Voice Call
                    </a>
                  )}
                  {cartItems.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSendCartCatalogue}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      + Cart ({totalCartCount})
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-800/90 px-3 py-1.5 rounded-xl border border-slate-700 text-[11px]">
                <span className="flex items-center gap-1.5 text-emerald-300 font-bold">
                  <PhoneCall className="w-3.5 h-3.5" />
                  Arrival Phone:
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    value={arrivalCallPhone}
                    onChange={(e) => setArrivalCallPhone(e.target.value)}
                    placeholder="+2547..."
                    className="px-2.5 py-0.5 rounded bg-slate-950 text-white font-mono font-bold border border-slate-600 w-36 text-xs"
                  />
                  {currentShop && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!arrivalCallPhone.trim()) return;
                        onSendChat(currentShop.id, {
                          type: 'arrival_phone',
                          arrivalPhone: arrivalCallPhone.trim(),
                          text: `📞 ${arrivalCallPhone.trim()}`
                        });
                      }}
                      className="px-2.5 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold cursor-pointer"
                    >
                      Share
                    </button>
                  )}
                </div>
              </div>
            </div>

            {enquiringProduct && enquiringProduct.shopId === currentShop?.id && (
              <div className="px-4 py-2 bg-sky-50 border-b border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                <span className="font-extrabold text-sky-950">
                  {enquiringProduct.product.name} ({formatKES(enquiringProduct.product.price)})
                </span>
                <button
                  type="button"
                  onClick={() => setEnquiringProduct(null)}
                  className="text-[11px] font-bold text-slate-500 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5 bg-slate-50">
              {activeShopMessages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[85%] p-3 rounded-2xl text-xs ${
                    m.sender === 'buyer'
                      ? 'ml-auto bg-emerald-800 text-white'
                      : 'bg-white border border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="text-[10px] font-extrabold opacity-80 mb-0.5">
                    {m.senderName || (m.sender === 'buyer' ? buyerName : currentShop?.name)}
                  </div>

                  {m.type === 'voice_note' && m.mediaUrl ? (
                    <div className="space-y-1 min-w-[210px]">
                      <audio controls src={m.mediaUrl} className="w-full h-8" />
                      <div className="text-[10px] opacity-80">{m.text}</div>
                    </div>
                  ) : m.type === 'media_attachment' && m.mediaUrl ? (
                    <div className="space-y-1.5">
                      {m.mediaKind === 'video' ? (
                        <video
                          controls
                          src={m.mediaUrl}
                          className="max-h-56 rounded-xl bg-black"
                        />
                      ) : (
                        <img
                          src={m.mediaUrl}
                          alt="Attachment"
                          className="max-h-60 rounded-xl object-contain"
                        />
                      )}
                    </div>
                  ) : m.type === 'product_enquiry' && m.product ? (
                    <div className="space-y-1.5 min-w-[220px]">
                      <div className="font-extrabold border-b border-emerald-400/40 pb-1">
                        🏷️ {m.product.name} • {formatKES(m.product.price)}
                      </div>
                      <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                    </div>
                  ) : m.type === 'cart_catalogue' ? (
                    <div className="space-y-1.5 min-w-[230px]">
                      <div className="font-extrabold border-b border-emerald-400/40 pb-1">
                        🛒 Cart ({m.items?.length || 0} items)
                      </div>
                      {(m.items || []).map((it) => (
                        <div key={it.id} className="flex justify-between gap-3 text-[11px]">
                          <span>
                            {it.qty}x {it.name}
                          </span>
                          <span className="font-bold">{formatKES(it.lineTotal)}</span>
                        </div>
                      ))}
                      <div className="pt-1 border-t border-emerald-400/40 flex justify-between font-extrabold">
                        <span>Subtotal:</span>
                        <span>{formatKES(m.subtotal)}</span>
                      </div>
                      {m.proposedOffer && (
                        <div className="p-1.5 rounded bg-emerald-950/60 font-extrabold text-amber-200">
                          Offer: {formatKES(m.proposedOffer)}
                        </div>
                      )}
                    </div>
                  ) : m.type === 'payment_link' && m.request ? (
                    <div className="space-y-2 min-w-[240px]">
                      <div className="font-extrabold text-emerald-800">
                        🔗 Payment Link [{m.request.txCode}] • {formatKES(m.request.agreedTotal)}
                      </div>
                      <div className="text-[11px] text-slate-700">
                        {(m.request.items || [])
                          .map((i) => `${i.qty}x ${i.name} (${formatKES(i.lineTotal)})`)
                          .join(', ')}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenCheckout({
                            type: 'request',
                            shopId: currentShop.id,
                            customRequest: m.request
                          })
                        }
                        className="w-full py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Pay {formatKES(m.request.agreedTotal)} →
                      </button>
                    </div>
                  ) : (
                    <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                  )}

                  <div className="flex items-center justify-end gap-1.5 text-[9px] mt-1">
                    <span className="opacity-75">{m.time}</span>
                    {m.sender === 'buyer' && (
                      <span
                        className={`inline-flex items-center gap-0.5 font-extrabold ${
                          m.read ? 'text-lime-400' : 'text-slate-300/80'
                        }`}
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        {m.read && <span>Read</span>}
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {sellerTypingInfo && (
                <div className="max-w-[65%] p-2.5 rounded-2xl bg-white border border-emerald-200 text-xs text-emerald-800 font-bold italic">
                  {sellerTypingInfo.senderName} is typing...
                </div>
              )}

              {currentShop && paymentRequests[currentShop.id] && (
                <div className="p-4 rounded-2xl bg-white border-2 border-emerald-600 space-y-2 text-xs">
                  <div className="font-extrabold text-emerald-800">
                    🔗 Payment Link • {formatKES(paymentRequests[currentShop.id].agreedTotal)}
                  </div>
                  {paymentRequests[currentShop.id].status === 'PENDING_CUSTOMER_PAYMENT' && (
                    <button
                      type="button"
                      onClick={() => onOpenCheckout({ type: 'request', shopId: currentShop.id })}
                      className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-extrabold cursor-pointer"
                    >
                      Pay Now
                    </button>
                  )}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatText.trim() || !currentShop) return;
                if (enquiringProduct && enquiringProduct.shopId === currentShop.id) {
                  onSendChat(currentShop.id, {
                    type: 'product_enquiry',
                    product: {
                      id: enquiringProduct.product.id,
                      name: enquiringProduct.product.name,
                      price: enquiringProduct.product.price
                    },
                    arrivalPhone: arrivalCallPhone,
                    text: chatText.trim()
                  });
                  setEnquiringProduct(null);
                } else {
                  onSendChat(currentShop.id, {
                    type: 'text',
                    arrivalPhone: arrivalCallPhone,
                    text: chatText.trim()
                  });
                }
                setChatText('');
              }}
              className="p-2.5 border-t border-slate-200 flex items-center gap-1.5 bg-white shrink-0"
            >
              <input
                ref={chatMediaInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleChatMediaSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => chatMediaInputRef.current?.click()}
                className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer shrink-0"
                title="Send Photo or Video"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleToggleVoiceNote}
                className={`p-2.5 rounded-xl cursor-pointer shrink-0 flex items-center gap-1 text-xs font-extrabold ${
                  isRecordingAudio
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
                title="Record Voice Note"
              >
                {isRecordingAudio ? (
                  <>
                    <Square className="w-4 h-4" />
                    <span>{recordingSeconds}s</span>
                  </>
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              <input
                value={chatText}
                onChange={(e) => {
                  setChatText(e.target.value);
                  if (onNotifyTyping && currentShop) {
                    onNotifyTyping(currentShop.id);
                  }
                }}
                placeholder="Message..."
                className="flex-1 min-w-0 px-3.5 py-2.5 text-xs border-2 border-slate-300 focus:border-emerald-600 outline-none rounded-xl bg-white text-slate-900"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              No orders yet.
            </div>
          ) : (
            orders.map((ord) => {
              const canConfirmReceipt =
                ord.status !== 'RELEASED' && ord.status !== 'REFUNDED_TO_WALLET';
              return (
                <div key={ord.id} className="bg-white rounded-2xl border p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-sm">
                        {ord.id} • {ord.shopName} • {formatKES(ord.buyerPaidTotal)}
                      </div>
                      <div className="text-slate-600 mt-0.5">{ord.paymentMethod}</div>
                      <div className="text-slate-700 mt-0.5">
                        {ord.deliveryLocation} • 📞 {ord.arrivalPhone}
                      </div>
                    </div>

                    <span className="px-3 py-1.5 rounded-xl bg-slate-100 font-extrabold">
                      {ord.status.replace(/_/g, ' ')}
                      {ord.status === 'INSPECTION_WINDOW' &&
                        ` (${formatCountdown(ord.remainingSeconds)})`}
                    </span>
                  </div>

                  {canConfirmReceipt && (
                    <div className="pt-2 border-t flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onAdvanceOrder(ord.id, 'RELEASED')}
                        className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirm Received &amp; Release Funds
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onAdvanceOrder(ord.id, 'DISPUTE_FLAGGED_FOR_ADMIN');
                          notify('Flagged for Admin Review.');
                        }}
                        className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Report Issue
                      </button>
                    </div>
                  )}

                  {ord.status === 'RELEASED' && (
                    <div className="pt-2 border-t flex items-center justify-between">
                      <span className="text-emerald-700 font-extrabold">✓ Completed</span>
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

      {tab === 'wallet' && (
        <div className="max-w-md bg-white rounded-2xl border p-5 space-y-3 text-xs">
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="font-bold text-emerald-900">Buyer Wallet</div>
            <div className="text-2xl font-extrabold text-emerald-950 mt-1">
              {formatKES(walletBalance)}
            </div>
          </div>
          <input
            type="number"
            value={wdAmt}
            onChange={(e) => setWdAmt(e.target.value)}
            placeholder="Amount (KES)"
            className="w-full px-3 py-2 border rounded-xl font-extrabold"
          />
          <input
            type="password"
            maxLength={4}
            value={wdPin}
            onChange={(e) => setWdPin(e.target.value.replace(/\D/g, ''))}
            placeholder="4-Digit Wallet PIN"
            className="w-full px-3 py-2 border rounded-xl font-mono"
          />
          <button
            type="button"
            onClick={() => {
              onWithdrawWallet(Number(wdAmt), wdPin);
              setWdAmt('');
              setWdPin('');
            }}
            className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-extrabold cursor-pointer"
          >
            Withdraw to M-Pesa
          </button>
        </div>
      )}
    </main>
  );
}