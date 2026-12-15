import React, { useState, useEffect } from 'react';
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
  Store,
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
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedProductGroupByShop, setSelectedProductGroupByShop] = useState({});
  const [sortBy, setSortBy] = useState('featured');
  const [selectedTierByProd, setSelectedTierByProd] = useState({});
  const [activeShopId, setActiveShopId] = useState(shops[0]?.id || '');
  const [viewingShopProfileId, setViewingShopProfileId] = useState(null);
  const [enquiringProduct, setEnquiringProduct] = useState(null);
  const [chatText, setChatText] = useState('');
  const [offerPriceInput, setOfferPriceInput] = useState('');
  const [arrivalCallPhone, setArrivalCallPhone] = useState(buyerPhone || '');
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

  const categories = [
    'ALL',
    ...Array.from(
      new Set(
        (shops || [])
          .map((s) => String(s.category || '').trim())
          .filter(Boolean)
      )
    )
  ];

  const handleSelectTab = (nextTab) => {
    if (nextTab === 'market') {
      setTab('market');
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
      lastText: isTyping
        ? 'Typing...'
        : last?.text || 'Tap to enquire & bargain with this shop',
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
      return { text: 'Low Stock — Few Left', cls: 'text-orange-700 font-extrabold', out: false };
    }
    if (tier === 'medium' || (qty > 5 && qty < 25)) {
      return { text: 'Medium Stock', cls: 'text-amber-700 font-extrabold', out: false };
    }
    return { text: 'In Stock', cls: 'text-emerald-700 font-extrabold', out: false };
  };

  // General commodity grouping (Rice, Beans, Tissue Papers, Cooking Oil, etc. — NOT brand names)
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
        label: shop.closedNote || 'Closed temporarily until further notice',
        cls: 'bg-rose-100 text-rose-800 border border-rose-200'
      };
    }
    if (shop.scheduleMode === 'open_forever') {
      return {
        label: 'OPEN NOW (24/7)',
        cls: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
      };
    }
    const days = (shop.openDays || []).join(', ');
    return {
      label: `OPEN (${days || 'Daily'} • ${shop.opensAt} - ${shop.closesAt})`,
      cls: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
    };
  };

  const parsedSearch = parseLocationSearchQuery(search);

  const sortProductList = (list) => {
    const copy = [...list];
    if (sortBy === 'price_asc') {
      copy.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    } else if (sortBy === 'price_desc') {
      copy.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    } else if (sortBy === 'discounts') {
      copy.sort((a, b) => {
        const discA = Number(a.originalPrice || 0) > Number(a.price || 0) ? 1 : 0;
        const discB = Number(b.originalPrice || 0) > Number(b.price || 0) ? 1 : 0;
        return discB - discA;
      });
    }
    return copy;
  };

  const baseCategoryShops = shops.filter((s) => {
    if (selectedCategory !== 'ALL' && s.category !== selectedCategory) return false;
    if (sortBy === 'verified' && !s.kycVerified) return false;
    return true;
  });

  const matchProductsForTerm = (shopObj, term) => {
    const prods = [...(shopObj.products || [])];
    if (!term) return prods;
    const matched = prods.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        resolveBuyerProductGroup(p).toLowerCase().includes(term) ||
        (p.discountReason || '').toLowerCase().includes(term) ||
        (p.conversionNote || '').toLowerCase().includes(term) ||
        shopObj.area.toLowerCase().includes(term) ||
        shopObj.name.toLowerCase().includes(term)
    );
    if (matched.length > 0) return matched;
    if (
      shopObj.name.toLowerCase().includes(term) ||
      shopObj.area.toLowerCase().includes(term) ||
      (shopObj.pinnedAddress || '').toLowerCase().includes(term)
    ) {
      return prods;
    }
    return [];
  };

  let isFallbackNearbyResult = false;

  const filteredShops = (() => {
    const { itemTerm, locationTerm } = parsedSearch;

    if (locationTerm) {
      const exactLocationShops = baseCategoryShops
        .filter((s) => {
          const locBlob = `${s.area || ''} ${s.pinnedAddress || ''} ${s.name || ''}`.toLowerCase();
          return locBlob.includes(locationTerm);
        })
        .map((s) => ({
          ...s,
          products: sortProductList(matchProductsForTerm(s, itemTerm)),
          matchedLocationBadge: `In ${s.area || locationTerm}`
        }))
        .filter((s) => s.products.length > 0);

      if (exactLocationShops.length > 0) {
        return exactLocationShops;
      }

      const nearbyProductShops = baseCategoryShops
        .map((s) => ({
          ...s,
          products: sortProductList(matchProductsForTerm(s, itemTerm)),
          matchedLocationBadge: `Nearby / Alternative Shop (${s.area || 'Nairobi'})`
        }))
        .filter((s) => s.products.length > 0);

      if (nearbyProductShops.length > 0) {
        isFallbackNearbyResult = true;
        return nearbyProductShops;
      }
    }

    return baseCategoryShops
      .map((s) => ({
        ...s,
        products: sortProductList(matchProductsForTerm(s, itemTerm))
      }))
      .filter((s) => s.products.length > 0);
  })();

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
      )}) still available? What is your best final price & delivery time?`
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
    const targetShopId = cartItems[0].shopId || currentShop?.id;
    if (!targetShopId) return;

    const proposedOffer = Number(offerPriceInput || 0);
    const itemsListText = cartItems.map((it) => `${it.qty}x ${it.name}`).join(', ');
    const offerText =
      proposedOffer > 0
        ? `Hi! I'd like to order: ${itemsListText} (Listed: ${formatKES(
            cartSubtotal
          )}). My proposed offer price is ${formatKES(proposedOffer)}. Call me on ${
            arrivalCallPhone || buyerPhone
          } when ready.`
        : `Hi! Here is my Cart Catalogue (${itemsListText}) — Listed Subtotal: ${formatKES(
            cartSubtotal
          )}. Let's discuss the best price! Arrival Phone: ${arrivalCallPhone || buyerPhone}`;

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
    notify('Cart Catalogue & price offer sent to Shop Chat!');
  };

  const profiledShop = shops.find((s) => s.id === viewingShopProfileId) || null;

  const renderProductCard = (shop, p, sectionName) => {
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
        key={p.id}
        className="border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-400 transition bg-white"
      >
        <div>
          {displayImage && (
            <div className="w-full h-56 bg-slate-50 border-b border-slate-100 flex items-center justify-center p-2 relative">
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
            <div className="flex justify-between items-center text-[10px]">
              <span className={st.cls}>{st.text}</span>
              <span className="text-slate-500 font-bold">{sectionName}</span>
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
                🎉 {p.discountReason || 'Special Discount'}
                {p.discountEndsAt ? ` • ${p.discountEndsAt}` : ''}
              </div>
            )}

            {tiers.length > 1 && (
              <div className="pt-1 space-y-1">
                <div className="text-[10px] font-bold text-slate-500">Select Pack / Size:</div>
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
                notify(`Added ${addedLabel} to Cart (${totalCartCount + 1} items).`);
              }}
              className="py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
            >
              {st.out ? 'Out of Stock' : '+ Add Cart'}
            </button>
            <button
              type="button"
              onClick={() =>
                handleEnquireSingleProduct(shop, p, tiers.length > 1 ? activeTier : null)
              }
              className="py-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Tag className="w-3 h-3" /> Enquire / Offer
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
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="font-extrabold text-emerald-950">
              Welcome to Smart Trolley Marketplace!
            </span>{' '}
            <span className="text-emerald-900">
              Explore verified shops, choose pack sizes, and pay safely in 6-hour M-Pesa Escrow.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onRequireAuth && onRequireAuth('enquire, bargain, and buy')}
            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Create Free Buyer Account / Sign In
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['market', 'Browse Shops'],
            ['cart', `Cart & Bargain (${totalCartCount})`],
            ['inbox', 'Enquiries & Chat'],
            ['orders', `My Escrow Orders (${orders.length})`],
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
          <ShieldCheck className="w-3.5 h-3.5" /> 6-Hour Escrow Buyer Protection
        </span>
      </div>

      {/* TAB 1: BROWSE SHOPS & LOCATION-AWARE SEARCH */}
      {tab === 'market' && (
        <div className="space-y-4">
          <div className="bg-white p-3.5 rounded-2xl border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder='Search e.g. "rice around kasarani", "beans", "tissue papers", or shop name...'
                className="flex-1 min-w-[220px] px-3.5 py-2 text-xs border border-slate-300 rounded-xl font-medium"
              />

              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold bg-slate-50"
                >
                  <option value="featured">Sort: Featured Shops</option>
                  <option value="discounts">Discounts &amp; Black November Deals First</option>
                  <option value="price_asc">Price: Lowest to Highest</option>
                  <option value="price_desc">Price: Highest to Lowest</option>
                  <option value="verified">Pro Verified Shops Only</option>
                </select>
              </div>

              {totalCartCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('cart')}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Cart &amp; Bargain ({totalCartCount} • {formatKES(cartSubtotal)})
                </button>
              )}
            </div>

            {categories.length > 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cat === 'ALL' ? 'All Shop Types' : cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isFallbackNearbyResult && parsedSearch.locationTerm && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <div>
                No shop directly inside{' '}
                <strong className="capitalize">{parsedSearch.locationTerm}</strong> has{' '}
                <strong>&ldquo;{parsedSearch.itemTerm}&rdquo;</strong> listed yet — showing{' '}
                <strong>{filteredShops.length} nearby &amp; alternative shops</strong> that deliver
                there!
              </div>
              <button
                type="button"
                onClick={() => setSearch(parsedSearch.itemTerm)}
                className="px-3 py-1 rounded-lg bg-amber-200/80 hover:bg-amber-300 font-extrabold cursor-pointer"
              >
                Show All Locations
              </button>
            </div>
          )}

          {filteredShops.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              No matching shops or products found yet. Try clearing your search filter.
            </div>
          ) : (
            filteredShops.map((shop) => {
              const sched = getShopScheduleBadge(shop);
              return (
                <div
                  key={shop.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
                >
                  <div className="p-4 bg-slate-50 border-b flex flex-wrap items-center justify-between gap-3">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setViewingShopProfileId(shop.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setViewingShopProfileId(shop.id);
                      }}
                      className="flex items-center gap-3 cursor-pointer group text-left"
                      title="Click to view full Shop Profile, Timelines & Catalogue"
                    >
                      {shop.avatar ? (
                        <img
                          src={shop.avatar}
                          alt={shop.name}
                          className="w-12 h-12 rounded-xl object-cover border group-hover:ring-2 group-hover:ring-emerald-600 transition"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center text-xs font-extrabold group-hover:bg-emerald-800 transition">
                          {shop.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-extrabold group-hover:text-emerald-800 underline-offset-2 group-hover:underline">
                            {shop.name}
                          </h3>
                          {shop.kycVerified && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-sky-900 text-white flex items-center gap-1">
                              <Sparkles className="w-2.5 h-2.5 text-amber-300" /> PRO VERIFIED
                            </span>
                          )}
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                            ★ {Number(shop.rating || 5).toFixed(1)} ({shop.reviewCount || 0})
                          </span>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${sched.cls}`}
                          >
                            {sched.label}
                          </span>
                          {shop.matchedLocationBadge && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-sky-100 text-sky-900">
                              {shop.matchedLocationBadge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {shop.pinnedAddress} •{' '}
                          {shop.deliveryCostBearer === 'seller'
                            ? 'Free Delivery (Seller Cost)'
                            : `Buyer Pays Delivery (+${formatKES(shop.deliveryFeeKes)})`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingShopProfileId(shop.id)}
                        className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Store className="w-3.5 h-3.5 text-sky-700" />
                        Shop Profile &amp; Hours
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            isGuest &&
                            onRequireAuth &&
                            !onRequireAuth(`enquire and bargain with ${shop.name}`)
                          ) {
                            return;
                          }
                          setActiveShopId(shop.id);
                          setEnquiringProduct(null);
                          setTab('inbox');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-300" />
                        Chat &amp; Bargain
                      </button>
                    </div>
                  </div>

                  {(() => {
                    const shopProds = shop.products || [];
                    const productGroups = Array.from(
                      new Set(shopProds.map((item) => resolveBuyerProductGroup(item)))
                    );
                    const activeShopGroup = selectedProductGroupByShop[shop.id] || 'ALL';
                    const visibleShopProds =
                      activeShopGroup === 'ALL'
                        ? shopProds
                        : shopProds.filter(
                            (item) => resolveBuyerProductGroup(item) === activeShopGroup
                          );

                    const groupedSections = visibleShopProds.reduce((acc, item) => {
                      const grp = resolveBuyerProductGroup(item);
                      if (!acc[grp]) acc[grp] = [];
                      acc[grp].push(item);
                      return acc;
                    }, {});

                    return (
                      <div className="p-4 space-y-4">
                        {productGroups.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-100">
                            <span className="text-[10px] font-extrabold uppercase text-slate-500 mr-1">
                              Catalogue Categories:
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedProductGroupByShop((prev) => ({
                                  ...prev,
                                  [shop.id]: 'ALL'
                                }))
                              }
                              className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${
                                activeShopGroup === 'ALL'
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                              }`}
                            >
                              All Items ({shopProds.length})
                            </button>
                            {productGroups.map((grpName) => {
                              const grpCount = shopProds.filter(
                                (item) => resolveBuyerProductGroup(item) === grpName
                              ).length;
                              return (
                                <button
                                  key={`${shop.id}-grp-${grpName}`}
                                  type="button"
                                  onClick={() =>
                                    setSelectedProductGroupByShop((prev) => ({
                                      ...prev,
                                      [shop.id]: grpName
                                    }))
                                  }
                                  className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${
                                    activeShopGroup === grpName
                                      ? 'bg-emerald-700 text-white'
                                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                  }`}
                                >
                                  {grpName} ({grpCount})
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {Object.entries(groupedSections).map(([sectionName, sectionProducts]) => (
                          <div key={`${shop.id}-sec-${sectionName}`} className="space-y-3">
                            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200">
                              <span className="text-xs font-extrabold text-slate-900">
                                📦 {sectionName}
                              </span>
                              <span className="text-[10px] font-bold text-slate-600">
                                {sectionProducts.length}{' '}
                                {sectionProducts.length === 1 ? 'option' : 'options'}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                              {sectionProducts.map((p) =>
                                renderProductCard(shop, p, sectionName)
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* FULL SHOP PROFILE, TIMELINES & COMPLETE CATALOGUE MODAL */}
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
                      {profiledShop.reviewCount || 0} reviews)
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
                    Operating Hours &amp; Timelines
                  </div>
                  <div className="font-extrabold text-slate-900">
                    {getShopScheduleBadge(profiledShop).label}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border space-y-1">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    Delivery Policy
                  </div>
                  <div className="font-extrabold text-slate-900">
                    {profiledShop.deliveryCostBearer === 'seller'
                      ? 'Free Delivery (Covered by Seller)'
                      : `Buyer Pays Delivery (+${formatKES(profiledShop.deliveryFeeKes)})`}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border space-y-1">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    Payment &amp; Escrow
                  </div>
                  <div className="font-extrabold text-emerald-800">
                    6-Hour M-Pesa Escrow Supported
                  </div>
                  {profiledShop.directPaybillInfo && (
                    <div className="text-[10px] text-slate-600">
                      Direct Till/Paybill: <strong>{profiledShop.directPaybillInfo}</strong>
                    </div>
                  )}
                </div>
              </div>

              {profiledShop.description && (
                <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                  <div className="text-[10px] font-extrabold uppercase text-emerald-900 mb-1">
                    About {profiledShop.name}
                  </div>
                  <p className="text-slate-800 leading-relaxed">{profiledShop.description}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t">
                <h3 className="text-sm font-extrabold text-slate-950">
                  Full Shop Catalogue ({profiledShop.products?.length || 0} Items)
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
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-300" />
                  Message &amp; Bargain With {profiledShop.name}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(profiledShop.products || []).map((p) =>
                  renderProductCard(profiledShop, p, resolveBuyerProductGroup(p))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CART & SEND CATALOGUE TO SHOP TO BARGAIN */}
      {tab === 'cart' && (
        <div className="bg-white rounded-2xl border p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <h2 className="text-base font-extrabold">
                Your Cart ({totalCartCount} items • Listed Subtotal: {formatKES(cartSubtotal)})
              </h2>
              <p className="text-[11px] text-slate-500">
                Add your proposed offer price below and send your Cart Catalogue straight to the
                shop&apos;s chat so the seller can send you a custom payment link!
              </p>
            </div>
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
                        {formatKES(it.price)} each • {it.shopName}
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
                <div className="text-xs font-extrabold text-emerald-950">
                  Bargain &amp; Send Cart Catalogue to {cartItems[0]?.shopName}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">
                      Your Proposed Offer Price (Optional — KES)
                    </label>
                    <input
                      type="number"
                      value={offerPriceInput}
                      onChange={(e) => setOfferPriceInput(e.target.value)}
                      placeholder={`e.g. ${Math.max(100, Math.round(cartSubtotal * 0.9))}`}
                      className="w-full px-3 py-2 text-xs border rounded-xl bg-white font-extrabold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">
                      Phone Number to Call on Arrival *
                    </label>
                    <input
                      value={arrivalCallPhone}
                      onChange={(e) => setArrivalCallPhone(e.target.value)}
                      placeholder="+2547..."
                      className="w-full px-3 py-2 text-xs border rounded-xl bg-white font-bold"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSendCartCatalogue}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Send Cart Catalogue &amp; Bargain in Chat →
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
                    Pay Listed Price Now ({formatKES(cartSubtotal)})
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: SHOP CHAT */}
      {tab === 'inbox' && (
        <div className="bg-white rounded-2xl border grid grid-cols-1 md:grid-cols-12 min-h-[520px] max-h-[78vh] overflow-hidden">
          <div className="md:col-span-4 border-r border-slate-200 bg-slate-50 flex flex-col max-h-44 md:max-h-none min-h-0">
            <div className="p-3 bg-slate-950 text-white text-xs font-extrabold shrink-0">
              Shop Enquiries &amp; Chats ({buyerChatThreads.length})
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
                            PAY LINK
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
                    Live Enquiry &amp; Bargain — {currentShop?.name || 'Select a Shop'}
                  </div>
                  {sellerTypingInfo && (
                    <div className="text-[11px] font-extrabold text-emerald-300 animate-pulse">
                      {sellerTypingInfo.senderName} is typing...
                    </div>
                  )}
                </div>
                {cartItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSendCartCatalogue}
                    className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold cursor-pointer"
                  >
                    + Attach Cart Catalogue ({totalCartCount} items)
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-800/90 px-3 py-1.5 rounded-xl border border-slate-700 text-[11px]">
                <span className="flex items-center gap-1.5 text-emerald-300 font-bold">
                  <PhoneCall className="w-3.5 h-3.5" />
                  Number to Call on Arrival:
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
                          text: `📞 Arrival Contact Number Confirmed: ${arrivalCallPhone.trim()} (Please call this number when the order arrives).`
                        });
                        notify('Arrival call number pinned in chat for seller!');
                      }}
                      className="px-2.5 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold cursor-pointer"
                    >
                      Share Number
                    </button>
                  )}
                </div>
              </div>
            </div>

            {enquiringProduct && enquiringProduct.shopId === currentShop?.id && (
              <div className="px-4 py-2 bg-sky-50 border-b border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                <div>
                  <span className="font-extrabold text-sky-950">
                    Enquiring Item: {enquiringProduct.product.name}
                  </span>{' '}
                  <span className="text-sky-800 font-bold">
                    ({formatKES(enquiringProduct.product.price)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setEnquiringProduct(null)}
                  className="text-[11px] font-bold text-slate-500 hover:underline cursor-pointer"
                >
                  Clear Item
                </button>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5 bg-slate-50">
              {activeShopMessages.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500 space-y-1">
                  <div className="font-extrabold text-slate-700">
                    Start an enquiry or bargain with {currentShop?.name}
                  </div>
                  <p>
                    Type in the message box below to ask about pack sizes, wholesale discounts, or
                    delivery time—then pay safely in 6-hour M-Pesa Escrow once agreed.
                  </p>
                </div>
              )}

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

                  {m.type === 'product_enquiry' && m.product ? (
                    <div className="space-y-1.5 min-w-[220px]">
                      <div className="font-extrabold border-b border-emerald-400/40 pb-1">
                        🏷️ Product Enquiry: {m.product.name}
                      </div>
                      <div className="text-[11px] font-bold">
                        Listed Price: {formatKES(m.product.price)}
                      </div>
                      <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                    </div>
                  ) : m.type === 'cart_catalogue' ? (
                    <div className="space-y-1.5 min-w-[230px]">
                      <div className="font-extrabold border-b border-emerald-400/40 pb-1">
                        🛒 Cart Catalogue ({m.items?.length || 0} items)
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
                        <span>Listed Subtotal:</span>
                        <span>{formatKES(m.subtotal)}</span>
                      </div>
                      {m.proposedOffer && (
                        <div className="p-1.5 rounded bg-emerald-950/60 font-extrabold text-amber-200">
                          Buyer Offer: {formatKES(m.proposedOffer)}
                        </div>
                      )}
                      {m.arrivalPhone && (
                        <div className="text-[10px] font-bold">
                          📞 Arrival Phone: {m.arrivalPhone}
                        </div>
                      )}
                    </div>
                  ) : m.type === 'payment_link' && m.request ? (
                    <div className="space-y-2 min-w-[240px]">
                      <div className="font-extrabold text-emerald-800">
                        🔗 Agreed Price Payment Link [{m.request.txCode}]
                      </div>
                      <div className="text-[11px] text-slate-700">
                        {(m.request.items || [])
                          .map((i) => `${i.qty}x ${i.name} (${formatKES(i.lineTotal)})`)
                          .join(', ')}
                      </div>
                      <div className="text-[11px] font-bold text-slate-800">
                        Agreed Total: {formatKES(m.request.agreedTotal)}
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
                        Pay Agreed Price Once ({formatKES(m.request.agreedTotal)}) →
                      </button>
                    </div>
                  ) : (
                    <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                  )}

                  <div className="flex items-center justify-end gap-1.5 text-[9px] mt-1">
                    <span className="opacity-75">{m.time}</span>
                    {m.sender === 'buyer' && (
                      <span
                        title={m.read ? 'Read by Shop' : 'Delivered to Shop'}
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
                <div className="max-w-[65%] p-2.5 rounded-2xl bg-white border border-emerald-200 text-xs text-emerald-800 font-bold italic flex items-center gap-2">
                  <span>{sellerTypingInfo.senderName} is typing...</span>
                </div>
              )}

              {currentShop && paymentRequests[currentShop.id] && (
                <div className="p-4 rounded-2xl bg-white border-2 border-emerald-600 space-y-2 text-xs">
                  <div className="font-extrabold text-emerald-800">
                    🔗 Latest Agreed Payment Link From {currentShop.name} •{' '}
                    {formatKES(paymentRequests[currentShop.id].agreedTotal)} (
                    {paymentRequests[currentShop.id].status.replace(/_/g, ' ')})
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {(paymentRequests[currentShop.id].items || [])
                      .map((i) => `${i.qty}x ${i.name}`)
                      .join(', ')}
                  </div>
                  {paymentRequests[currentShop.id].status === 'PENDING_CUSTOMER_PAYMENT' && (
                    <button
                      type="button"
                      onClick={() => onOpenCheckout({ type: 'request', shopId: currentShop.id })}
                      className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-extrabold cursor-pointer"
                    >
                      Pay Agreed Price Once via M-Pesa or Wallet
                    </button>
                  )}
                </div>
              )}
            </div>

            {currentShop && (
              <div className="px-3 pt-2 pb-1 bg-white border-t flex gap-1.5 overflow-x-auto shrink-0">
                {[
                  'Is this pack size in stock right now?',
                  'What is your best wholesale / final price?',
                  'Can you deliver today?',
                  'Send payment link — I am ready to pay in escrow!'
                ].map((quickPrompt) => (
                  <button
                    key={quickPrompt}
                    type="button"
                    onClick={() => {
                      setChatText(quickPrompt);
                      if (onNotifyTyping && currentShop) onNotifyTyping(currentShop.id);
                    }}
                    className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {quickPrompt}
                  </button>
                ))}
              </div>
            )}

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
              className="p-3 border-t border-slate-200 flex gap-2 bg-white shrink-0"
            >
              <input
                value={chatText}
                onChange={(e) => {
                  setChatText(e.target.value);
                  if (onNotifyTyping && currentShop) {
                    onNotifyTyping(currentShop.id);
                  }
                }}
                placeholder="Type your message, enquiry, or offer price here..."
                className="flex-1 px-3.5 py-2.5 text-xs border-2 border-slate-300 focus:border-emerald-600 outline-none rounded-xl bg-white text-slate-900"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: MY ESCROW ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              No escrow orders yet.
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
                        <strong>Delivery Location:</strong> {ord.deliveryLocation} •{' '}
                        <strong>Call Phone:</strong> {ord.arrivalPhone}
                      </div>
                      {ord.deliveryNote && (
                        <div className="text-sky-900 font-semibold mt-0.5">
                          <strong>Delivery Instructions:</strong> {ord.deliveryNote}
                        </div>
                      )}
                    </div>

                    <span className="px-3 py-1.5 rounded-xl bg-slate-100 font-extrabold">
                      {ord.status.replace(/_/g, ' ')}
                      {ord.status === 'INSPECTION_WINDOW' &&
                        ` (${formatCountdown(ord.remainingSeconds)})`}
                    </span>
                  </div>

                  {canConfirmReceipt && (
                    <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500">
                        Received your package? Tick below to release escrow payment to{' '}
                        <strong>{ord.shopName}</strong>:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onAdvanceOrder(ord.id, 'RELEASED')}
                          className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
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
                    <div className="pt-2 border-t flex items-center justify-between">
                      <span className="text-emerald-700 font-extrabold">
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
        <div className="max-w-md bg-white rounded-2xl border p-5 space-y-3 text-xs">
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="font-bold text-emerald-900">Buyer Escrow Refund &amp; Top-Up Wallet</div>
            <div className="text-2xl font-extrabold text-emerald-950 mt-1">
              {formatKES(walletBalance)}
            </div>
          </div>
          <input
            type="number"
            value={wdAmt}
            onChange={(e) => setWdAmt(e.target.value)}
            placeholder="Withdraw Amount (KES)"
            className="w-full px-3 py-2 border rounded-xl font-extrabold"
          />
          <input
            type="password"
            maxLength={4}
            value={wdPin}
            onChange={(e) => setWdPin(e.target.value.replace(/\D/g, ''))}
            placeholder="Enter 4-Digit Wallet PIN"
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