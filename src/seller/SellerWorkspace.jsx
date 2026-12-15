import React, { useState, useRef, useEffect } from 'react';
import {
  MoreVertical,
  Camera,
  Image as ImageIcon,
  FileCheck2,
  ShieldAlert,
  Trash2,
  Mic,
  Square,
  Plus,
  Layers,
  CheckCheck,
  Truck,
  Tag,
  Percent,
  CheckSquare,
  ScanLine,
  Package,
  PlusCircle
} from 'lucide-react';
import { formatKES } from '../lib/formatters.js';

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// General product type detector (categorizes by general commodity like "Rice", "Beans", "Tissue Papers", NOT brand names)
export function detectGeneralProductCategory(nameStr = '', descStr = '') {
  const text = `${nameStr} ${descStr}`.toLowerCase();
  if (!text.trim()) return '';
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
  return '';
}

function compressPhotoForVision(file, maxDim = 768, quality = 0.78) {
  return new Promise((resolve) => {
    if (!file) {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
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

async function analyzeImageWithVisionApi(dataUrl) {
  try {
    const res = await fetch('/api/ai/scan-product', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: dataUrl })
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ok ? data : null;
  } catch {
    return null;
  }
}

export default function SellerWorkspace({
  shop,
  sellerAccount,
  onSaveShop,
  onAddProduct,
  onUpdateProduct,
  onBulkUpdateProducts,
  onDeleteProduct,
  onAdjustStock,
  onSetExactStock,
  chats,
  typingByShop = {},
  navigationTarget = null,
  onNotifyTyping,
  onMarkChatRead,
  onSendChat,
  onPushPaymentRequest,
  orders,
  onAdvanceOrder,
  auditLogs,
  lockedBalance,
  clearedBalance,
  onWithdrawCleared,
  onTriggerSuccessRedirect
}) {
  const [tab, setTab] = useState('studio');
  // Organized Sub-Section inside Products & Inventory: 'catalogue' | 'add' | 'discounts'
  const [studioSection, setStudioSection] = useState('catalogue');
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const [name, setName] = useState(shop?.name || sellerAccount?.displayName || '');
  const [area, setArea] = useState(shop?.area || sellerAccount?.location || '');
  const [address, setAddress] = useState(shop?.pinnedAddress || sellerAccount?.location || '');
  const [description, setDescription] = useState(shop?.description || sellerAccount?.description || '');
  const [directPaybillInfo, setDirectPaybillInfo] = useState(shop?.directPaybillInfo || '');
  const [avatar, setAvatar] = useState(shop?.avatar || sellerAccount?.avatar || '');
  const [scheduleMode, setScheduleMode] = useState(shop?.scheduleMode || 'open_forever');
  const [openDays, setOpenDays] = useState(shop?.openDays || ALL_DAYS);
  const [opensAt, setOpensAt] = useState(shop?.opensAt || '08:00 AM');
  const [closesAt, setClosesAt] = useState(shop?.closesAt || '08:00 PM');
  const [tempClosedActive, setTempClosedActive] = useState(!!shop?.tempClosedActive);
  const [closedNote, setClosedNote] = useState(shop?.closedNote || 'Closed now until 4:00 PM');
  const [bearer, setBearer] = useState(shop?.deliveryCostBearer || 'buyer');
  const [fee, setFee] = useState(shop?.deliveryFeeKes ?? 150);

  // Add Product State
  const [entryMode, setEntryMode] = useState('photo');
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [sellerInventoryCategoryFilter, setSellerInventoryCategoryFilter] = useState('ALL');
  const [prodDescriptionText, setProdDescriptionText] = useState('');
  const [prodVariants, setProdVariants] = useState([]);
  const [prodDeliveryText, setProdDeliveryText] = useState(
    'Free delivery within town, Buyer caters outside'
  );
  const [prodStockTier, setProdStockTier] = useState('large');
  const [prodStock, setProdStock] = useState('40');
  const [prodImage, setProdImage] = useState('');
  const [isScanningPhoto, setIsScanningPhoto] = useState(false);
  const [photoScanBanner, setPhotoScanBanner] = useState('');

  // Optional First-Entry Discount Fields
  const [firstDiscountPct, setFirstDiscountPct] = useState('');
  const [firstDiscountReason, setFirstDiscountReason] = useState('');
  const [firstDiscountEndsAt, setFirstDiscountEndsAt] = useState('');

  const [stockDeltas, setStockDeltas] = useState({});

  // Single Product Price & Discount Editor Modal State
  const [editingPriceProd, setEditingPriceProd] = useState(null);
  const [editBasePrice, setEditBasePrice] = useState('');
  const [editDiscountPct, setEditDiscountPct] = useState('');
  const [editOriginalPrice, setEditOriginalPrice] = useState('');
  const [editDiscountReason, setEditDiscountReason] = useState('');
  const [editDiscountEndsAt, setEditDiscountEndsAt] = useState('');
  const [editTiersList, setEditTiersList] = useState([]);

  // Dedicated Discounts Component State
  const [bulkSelectedProdIds, setBulkSelectedProdIds] = useState([]);
  const [bulkDiscountPct, setBulkDiscountPct] = useState('20');
  const [bulkDiscountReason, setBulkDiscountReason] = useState('Black November Offer');
  const [bulkDiscountEndsAt, setBulkDiscountEndsAt] = useState('');

  // Add Extra Size/Pack Photo to an Existing Product Modal
  const [addingSizeToProd, setAddingSizeToProd] = useState(null);
  const [extraSizeLabel, setExtraSizeLabel] = useState('');
  const [extraSizePrice, setExtraSizePrice] = useState('');
  const [extraSizeImage, setExtraSizeImage] = useState('');
  const [isScanningExtraSize, setIsScanningExtraSize] = useState(false);

  const [activeThreadId, setActiveThreadId] = useState(shop?.id || '');
  const [replyText, setReplyText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedProdIds, setSelectedProdIds] = useState([]);
  const [agreedTotalInput, setAgreedTotalInput] = useState('');
  const [reqPinInput, setReqPinInput] = useState('');

  // Rider Dispatch / Handoff Log Modal State
  const [dispatchOrderTarget, setDispatchOrderTarget] = useState(null);
  const [riderNameInput, setRiderNameInput] = useState('');
  const [riderPhoneInput, setRiderPhoneInput] = useState('');
  const [riderPlateInput, setRiderPlateInput] = useState('');

  const [wdAmt, setWdAmt] = useState('');
  const [wdPin, setWdPin] = useState('');

  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceStatus, setVoiceStatus] = useState('');
  const [isRecordingDeliveryVoice, setIsRecordingDeliveryVoice] = useState(false);
  const [deliveryVoiceStatus, setDeliveryVoiceStatus] = useState('');
  const [pinningShopLocation, setPinningShopLocation] = useState(false);

  const shopLogoCamRef = useRef(null);
  const shopLogoGalRef = useRef(null);
  const prodCamRef = useRef(null);
  const prodGalRef = useRef(null);
  const recognitionRef = useRef(null);
  const deliveryRecognitionRef = useRef(null);

  useEffect(() => {
    if (!navigationTarget) return;
    if (navigationTarget.shopId) {
      setActiveThreadId(navigationTarget.shopId);
    }
    if (navigationTarget.tab) {
      setTab(navigationTarget.tab);
    }
  }, [navigationTarget]);

  const currentThreadId = activeThreadId || shop?.id;
  const shopMessages = chats[currentThreadId] || [];
  const buyerTypingInfo =
    currentThreadId && typingByShop[currentThreadId]?.role === 'buyer'
      ? typingByShop[currentThreadId]
      : null;

  useEffect(() => {
    if (tab !== 'inbox' || !currentThreadId || !onMarkChatRead) return;
    const hasUnreadFromBuyer = shopMessages.some((m) => m.sender !== 'seller' && !m.read);
    if (hasUnreadFromBuyer) {
      onMarkChatRead(currentThreadId);
    }
  }, [tab, currentThreadId, shopMessages, onMarkChatRead]);

  const handleFileToDataUrl = async (file, setter) => {
    if (!file) return;
    const compressed = await compressPhotoForVision(file, 640, 0.76);
    if (compressed) setter(compressed);
  };

  // AI Photo Detail Detector: detects Product Name, Pack Quantity & General Category (e.g., "Rice", "Beans")
  const handleMainProductPhotoScan = async (file) => {
    if (!file) return;
    setIsScanningPhoto(true);
    setPhotoScanBanner(
      '🔍 Smart Trolley AI is reading the product name, general category & pack quantity from your photo...'
    );
    try {
      const dataUrl = await compressPhotoForVision(file, 800, 0.8);
      if (!dataUrl) return;
      setProdImage(dataUrl);

      const vision = await analyzeImageWithVisionApi(dataUrl);
      const detectedName = String(vision?.productName || '').trim();
      const detectedQty = String(vision?.quantitySize || '').trim();
      const detectedCat = String(vision?.category || '').trim();

      if (detectedName) {
        setProdName(detectedName);
      }

      const resolvedAutoCat =
        detectGeneralProductCategory(detectedName || prodName, `${detectedQty} ${detectedCat}`) ||
        detectedCat ||
        '';
      if (resolvedAutoCat) {
        setProdCategory(resolvedAutoCat);
      }

      if (detectedQty) {
        setProdVariants((prev) => {
          const idx = prev.findIndex(
            (v) => v.size.toLowerCase() === detectedQty.toLowerCase()
          );
          if (idx >= 0) {
            return prev.map((v, i) => (i === idx ? { ...v, image: dataUrl } : v));
          }
          return [
            ...prev,
            {
              id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              size: detectedQty,
              price: '',
              image: dataUrl
            }
          ];
        });
      }

      if (detectedName || detectedQty) {
        setPhotoScanBanner(
          `✅ AI Detected: "${detectedName || prodName || 'Product'}"${
            resolvedAutoCat ? ` • Category: ${resolvedAutoCat}` : ''
          }${detectedQty ? ` • Pack Size: ${detectedQty}` : ''} — Enter your KES price below!`
        );
      } else {
        setPhotoScanBanner(
          '📸 Photo attached! Enter or speak the product name, general category & price below.'
        );
      }
    } finally {
      setIsScanningPhoto(false);
    }
  };

  const handleScanExtraSizePhoto = async (file) => {
    if (!file) return;
    setIsScanningExtraSize(true);
    try {
      const dataUrl = await compressPhotoForVision(file, 800, 0.8);
      if (!dataUrl) return;
      setExtraSizeImage(dataUrl);
      const vision = await analyzeImageWithVisionApi(dataUrl);
      if (vision?.quantitySize) {
        setExtraSizeLabel(vision.quantitySize);
      }
    } finally {
      setIsScanningExtraSize(false);
    }
  };

  const toggleDay = (day) => {
    setOpenDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const addVariantRow = () => {
    setProdVariants((prev) => [
      ...prev,
      {
        id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        size: '',
        price: '',
        image: ''
      }
    ]);
  };

  const updateVariantRow = (id, patch) => {
    setProdVariants((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  };

  const removeVariantRow = (id) => {
    setProdVariants((prev) => prev.filter((v) => v.id !== id));
  };

  const openPriceDiscountModal = (prod) => {
    setEditingPriceProd(prod);
    const activePrice = Number(prod.price || 0);
    const origPrice = Number(prod.originalPrice || activePrice);
    setEditOriginalPrice(String(origPrice));
    setEditBasePrice(String(activePrice));
    const initPct =
      origPrice > activePrice
        ? String(Math.round(((origPrice - activePrice) / origPrice) * 100))
        : '';
    setEditDiscountPct(initPct);
    setEditDiscountReason(prod.discountReason || '');
    setEditDiscountEndsAt(prod.discountEndsAt || '');
    setEditTiersList(
      Array.isArray(prod.sizeTiers)
        ? prod.sizeTiers.map((t) => ({
            ...t,
            price: String(t.price || ''),
            originalPrice: String(t.originalPrice || t.price || '')
          }))
        : []
    );
  };

  const handleEditPctChange = (pctRaw) => {
    setEditDiscountPct(pctRaw);
    const pct = Math.max(0, Math.min(95, Number(pctRaw || 0)));
    const baseOrig = Math.max(
      1,
      Number(editOriginalPrice || editingPriceProd?.originalPrice || editingPriceProd?.price || 0)
    );
    if (pct > 0 && baseOrig > 0) {
      const calculatedNewPrice = Math.max(1, Math.round(baseOrig * (1 - pct / 100)));
      setEditOriginalPrice(String(baseOrig));
      setEditBasePrice(String(calculatedNewPrice));
      if (editTiersList.length > 0) {
        setEditTiersList((prev) =>
          prev.map((t) => {
            const tierOrig = Math.max(1, Number(t.originalPrice || t.price || 0));
            return {
              ...t,
              originalPrice: String(tierOrig),
              price: String(Math.max(1, Math.round(tierOrig * (1 - pct / 100))))
            };
          })
        );
      }
    } else if (!pctRaw && baseOrig > 0) {
      setEditBasePrice(String(baseOrig));
      if (editTiersList.length > 0) {
        setEditTiersList((prev) =>
          prev.map((t) => ({
            ...t,
            price: String(t.originalPrice || t.price || '')
          }))
        );
      }
    }
  };

  const handleSavePriceDiscount = (e) => {
    e.preventDefault();
    if (!editingPriceProd || !onUpdateProduct) return;

    const newBase = Math.max(1, Number(editBasePrice || editingPriceProd.price || 0));
    const origNum = Number(editOriginalPrice || 0);
    const hasValidDiscount = origNum > newBase;

    const updatedTiers = editTiersList.map((t, idx) => {
      const tPrice =
        idx === 0 && editTiersList.length <= 1 ? newBase : Math.max(1, Number(t.price || 0));
      const tOrig = Number(t.originalPrice || 0);
      return {
        ...t,
        price: tPrice,
        originalPrice: tOrig > tPrice ? tOrig : undefined
      };
    });

    const effectiveFirstPrice = updatedTiers[0]?.price || newBase;
    const computedPct = hasValidDiscount
      ? Math.round(((origNum - effectiveFirstPrice) / origNum) * 100)
      : 0;
    const finalBadge = computedPct > 0 ? `SAVE ${computedPct}%` : '';

    onUpdateProduct(editingPriceProd.id, {
      price: effectiveFirstPrice,
      originalPrice: hasValidDiscount ? origNum : undefined,
      discountPercent: computedPct,
      discountLabel: finalBadge,
      discountReason: hasValidDiscount ? editDiscountReason.trim() : '',
      discountEndsAt: hasValidDiscount ? editDiscountEndsAt.trim() : '',
      sizeTiers: updatedTiers.length > 0 ? updatedTiers : editingPriceProd.sizeTiers,
      conversionNote:
        updatedTiers.length > 0
          ? updatedTiers.map((t) => `${t.size} @ ${formatKES(t.price)}`).join(' • ')
          : editingPriceProd.conversionNote
    });

    setEditingPriceProd(null);
  };

  const handleApplyBulkDiscount = (e) => {
    e.preventDefault();
    const pct = Math.max(0, Math.min(95, Number(bulkDiscountPct || 0)));
    const targetIds =
      bulkSelectedProdIds.length > 0
        ? bulkSelectedProdIds
        : (shop?.products || []).map((p) => p.id);
    if (targetIds.length === 0 || !onBulkUpdateProducts) return;

    onBulkUpdateProducts(targetIds, (prod) => {
      const baseOrig = Number(prod.originalPrice || prod.price || 0);
      if (pct <= 0) {
        const restoredTiers = Array.isArray(prod.sizeTiers)
          ? prod.sizeTiers.map((t) => ({
              ...t,
              price: Number(t.originalPrice || t.price || 0),
              originalPrice: undefined
            }))
          : prod.sizeTiers;
        return {
          ...prod,
          price: baseOrig,
          originalPrice: undefined,
          discountPercent: 0,
          discountLabel: '',
          discountReason: '',
          discountEndsAt: '',
          sizeTiers: restoredTiers,
          conversionNote:
            restoredTiers?.length > 0
              ? restoredTiers.map((t) => `${t.size} @ ${formatKES(t.price)}`).join(' • ')
              : prod.conversionNote
        };
      }

      const newBase = Math.max(1, Math.round(baseOrig * (1 - pct / 100)));
      const updatedTiers = Array.isArray(prod.sizeTiers)
        ? prod.sizeTiers.map((t) => {
            const tOrig = Number(t.originalPrice || t.price || 0);
            const tNew = Math.max(1, Math.round(tOrig * (1 - pct / 100)));
            return {
              ...t,
              originalPrice: tOrig > tNew ? tOrig : undefined,
              price: tNew
            };
          })
        : prod.sizeTiers;

      return {
        ...prod,
        price: updatedTiers?.[0]?.price || newBase,
        originalPrice: baseOrig > newBase ? baseOrig : undefined,
        discountPercent: pct,
        discountLabel: `SAVE ${pct}%`,
        discountReason: bulkDiscountReason.trim(),
        discountEndsAt: bulkDiscountEndsAt.trim(),
        sizeTiers: updatedTiers,
        conversionNote:
          updatedTiers?.length > 0
            ? updatedTiers.map((t) => `${t.size} @ ${formatKES(t.price)}`).join(' • ')
            : prod.conversionNote
      };
    });
  };

  const handleSaveExtraSizeOption = (e) => {
    e.preventDefault();
    if (!addingSizeToProd || !extraSizeLabel.trim() || Number(extraSizePrice) <= 0 || !onUpdateProduct) {
      return;
    }
    const existingTiers =
      Array.isArray(addingSizeToProd.sizeTiers) && addingSizeToProd.sizeTiers.length > 0
        ? [...addingSizeToProd.sizeTiers]
        : [
            {
              size: 'Standard Pack',
              price: Number(addingSizeToProd.price || 0),
              image: addingSizeToProd.image || ''
            }
          ];

    const updatedTiers = [
      ...existingTiers,
      {
        size: extraSizeLabel.trim(),
        price: Number(extraSizePrice),
        image: extraSizeImage || ''
      }
    ];

    onUpdateProduct(addingSizeToProd.id, {
      sizeTiers: updatedTiers,
      image: addingSizeToProd.image || extraSizeImage || '',
      conversionNote: updatedTiers.map((t) => `${t.size} @ ${formatKES(t.price)}`).join(' • ')
    });

    setAddingSizeToProd(null);
    setExtraSizeLabel('');
    setExtraSizePrice('');
    setExtraSizeImage('');
  };

  const chatThreadList = (() => {
    const keys = new Set([shop?.id, ...Object.keys(chats || {})].filter(Boolean));
    return Array.from(keys).map((sid) => {
      const msgs = chats[sid] || [];
      const last = msgs[msgs.length - 1];
      const buyerMsg = [...msgs].reverse().find((m) => m.sender === 'buyer');
      const isTyping = typingByShop[sid]?.role === 'buyer';
      return {
        id: sid,
        title:
          buyerMsg?.senderName ||
          (sid === shop?.id ? 'Direct Shop Customers' : `Customer Thread ${sid.slice(-4)}`),
        isTyping,
        lastText: isTyping ? 'Buyer is typing...' : last?.text || 'No messages yet',
        lastTime: last?.time || '',
        count: msgs.length
      };
    });
  })();

  const handlePinRealShopLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setDeliveryVoiceStatus('Location services unavailable on this browser.');
      return;
    }
    setPinningShopLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
          );
          const data = await res.json();
          const addr = data?.address || {};
          const street = addr.road || addr.neighbourhood || addr.suburb || addr.village || '';
          const town = addr.city || addr.town || addr.county || addr.state || '';
          const readablePlace =
            [street, town].filter(Boolean).join(', ') ||
            data?.display_name?.split(',').slice(0, 3).join(', ') ||
            'Pinned Shop Location';
          if (town) setArea(town);
          setAddress(readablePlace);
        } catch {
          setAddress('Pinned Current Shop Area');
        } finally {
          setPinningShopLocation(false);
        }
      },
      () => {
        setPinningShopLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleToggleDeliveryVoice = () => {
    if (isRecordingDeliveryVoice) {
      try {
        deliveryRecognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setIsRecordingDeliveryVoice(false);
      return;
    }
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRecognition) {
      setDeliveryVoiceStatus(
        'Voice input not supported in this browser. Type your delivery rule below.'
      );
      return;
    }
    try {
      const rec = new SpeechRecognition();
      rec.lang = 'en-KE';
      rec.interimResults = true;
      rec.continuous = false;

      rec.onstart = () => {
        setIsRecordingDeliveryVoice(true);
        setDeliveryVoiceStatus(
          'Listening... Say your delivery message & charge (e.g. "Free delivery within town, buyer pays 150 outside").'
        );
      };

      rec.onresult = (event) => {
        let spoken = '';
        for (let i = 0; i < event.results.length; i += 1) {
          spoken += ` ${event.results[i][0].transcript}`;
        }
        const cleaned = spoken
          .replace(/\b(?:shillings|shilling|bob|kes|ksh)\b/gi, 'KES ')
          .replace(/\s+/g, ' ')
          .trim();
        if (cleaned) {
          const formatted = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
          setProdDeliveryText(formatted);
          const feeMatch = cleaned.match(/(\d{2,5})/);
          if (/free/i.test(cleaned) && !feeMatch) {
            setBearer('seller');
            setFee(0);
          } else if (feeMatch) {
            setBearer('buyer');
            setFee(Number(feeMatch[1]));
          }
        }
      };

      rec.onerror = () => {
        setIsRecordingDeliveryVoice(false);
        setDeliveryVoiceStatus('Stopped listening. You can edit the delivery message below.');
      };

      rec.onend = () => {
        setIsRecordingDeliveryVoice(false);
        setDeliveryVoiceStatus('Delivery message translated! Edit or confirm below.');
      };

      deliveryRecognitionRef.current = rec;
      rec.start();
    } catch {
      setIsRecordingDeliveryVoice(false);
    }
  };

  const extractSizeTiersFromText = (nameStr, descStr) => {
    const combined = `${nameStr} ${descStr}`;
    const tiers = [];
    const pairRegex =
      /(\d+(?:\.\d+)?\s*(?:rolls?\s*pack|rolls?|pack|kg|kgs|g|gm|grams|l|ltr|litres|ml|pcs|pieces|crate|box|bale|tray|dozen|bag|sack)s?|\b(?:single\s*(?:pack|roll)|single|small|medium|large|whole|half|quarter)\b)\s*(?:@|at|for|=|-|:|is)?\s*(?:kes|ksh)?\s*(\d[\d,]*)/gi;
    let match;
    while ((match = pairRegex.exec(combined)) !== null) {
      const rawLabel = match[1].trim();
      const sizeLabel = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
      const numericPrice = Number(match[2].replace(/,/g, ''));
      if (numericPrice > 0 && !tiers.some((t) => t.size.toLowerCase() === sizeLabel.toLowerCase())) {
        tiers.push({
          id: `tier-${tiers.length}-${Date.now()}`,
          size: sizeLabel,
          price: numericPrice,
          image: ''
        });
      }
    }
    return tiers;
  };

  const syncParsedTiersToVariantRows = (parsedTiers) => {
    if (!parsedTiers || parsedTiers.length === 0) return;
    setProdVariants((prev) =>
      parsedTiers.map((pt, idx) => {
        const existing =
          prev.find((old) => old.size.toLowerCase() === pt.size.toLowerCase()) || prev[idx];
        return existing
          ? { ...existing, size: pt.size, price: String(pt.price) }
          : { id: pt.id, size: pt.size, price: String(pt.price), image: '' };
      })
    );
  };

  const applyVoiceTranscriptToProduct = (spokenRaw) => {
    const clean = String(spokenRaw || '').trim();
    if (!clean) return;

    const normalized = clean
      .replace(/\b(?:shillings|shilling|bob|kes|ksh)\b/gi, '')
      .replace(/\b(\d+)\s*(?:kilo|kilos|kilogram|kilograms)\b/gi, '$1kg')
      .replace(/\b(\d+)\s*(?:gram|grams)\b/gi, '$1g')
      .replace(/\b(\d+)\s*(?:litre|litres|liter|liters)\b/gi, '$1l')
      .replace(/\s+/g, ' ')
      .trim();

    const deliverySplit = normalized.match(
      /(.*?)(\b(?:free delivery|delivery|deliver|buyer pays|buyer caters).*)$/i
    );
    const mainPart = deliverySplit ? deliverySplit[1].trim() : normalized;
    const spokenDelivery = deliverySplit ? deliverySplit[2].trim() : '';

    const firstPriceIdx = mainPart.search(
      /(\d+(?:\.\d+)?\s*(?:rolls?\s*pack|rolls?|pack|kg|g|l|ml|pcs|pieces|crate|box|bale|tray|dozen|bag|sack)|\bsingle\b|@|\bat\b|\bfor\b|\bprice\b|\d{2,6})/i
    );

    let extractedName = prodName;
    let extractedPrices = mainPart;

    if (firstPriceIdx > 1) {
      extractedName = mainPart
        .slice(0, firstPriceIdx)
        .replace(/[,:-]+$/, '')
        .trim();
      extractedPrices = mainPart.slice(firstPriceIdx).trim();
      if (extractedName) {
        extractedName = extractedName.charAt(0).toUpperCase() + extractedName.slice(1);
        setProdName(extractedName);
        const autoCat = detectGeneralProductCategory(extractedName, extractedPrices);
        if (autoCat && !prodCategory.trim()) {
          setProdCategory(autoCat);
        }
      }
      if (extractedPrices) {
        setProdDescriptionText(extractedPrices);
      }
    } else {
      const words = mainPart.split(' ');
      if (!prodName.trim() && words.length > 0) {
        const guessName = words.slice(0, Math.min(3, words.length)).join(' ');
        extractedName = guessName.charAt(0).toUpperCase() + guessName.slice(1);
        setProdName(extractedName);
      }
      setProdDescriptionText(mainPart);
      const autoCat = detectGeneralProductCategory(extractedName || prodName, mainPart);
      if (autoCat && !prodCategory.trim()) {
        setProdCategory(autoCat);
      }
    }

    const parsedTiers = extractSizeTiersFromText(extractedName, extractedPrices);
    if (parsedTiers.length > 0) {
      syncParsedTiersToVariantRows(parsedTiers);
    }

    if (spokenDelivery) {
      setProdDeliveryText(spokenDelivery.charAt(0).toUpperCase() + spokenDelivery.slice(1));
    }
  };

  const handleToggleVoiceRecord = () => {
    if (isRecordingVoice) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setIsRecordingVoice(false);
      return;
    }

    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setVoiceStatus(
        'Voice typing is not supported in this browser. Please use Google Chrome or type below.'
      );
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-KE';
      recognition.interimResults = true;
      recognition.continuous = true;

      let finalCaptured = '';

      recognition.onstart = () => {
        setIsRecordingVoice(true);
        setVoiceTranscript('');
        setVoiceStatus(
          'Listening... Say product & pack prices (e.g. "Daawat Basmati Rice 1kg at 220, 5kg at 1100").'
        );
      };

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalCaptured += ` ${piece}`;
          } else {
            interim += piece;
          }
        }
        const combined = `${finalCaptured} ${interim}`.trim();
        setVoiceTranscript(combined);
        applyVoiceTranscriptToProduct(combined);
      };

      recognition.onerror = (event) => {
        setIsRecordingVoice(false);
        setVoiceStatus(
          event.error === 'not-allowed'
            ? 'Microphone permission blocked. Allow microphone access in your browser.'
            : 'Stopped listening. Each pack price is listed below!'
        );
      };

      recognition.onend = () => {
        setIsRecordingVoice(false);
        setVoiceStatus('Translated! Review your pack prices below.');
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsRecordingVoice(false);
      setVoiceStatus('Could not start microphone. Please try again.');
    }
  };

  const analyzeProductAndDelivery = (nameStr, descStr, deliveryStr, explicitVariants = []) => {
    const cleanExplicit = (explicitVariants || [])
      .filter((v) => String(v.size || '').trim() && Number(v.price) > 0)
      .map((v) => ({
        size: String(v.size).trim(),
        price: Number(v.price),
        image: v.image || ''
      }));

    let tiers = cleanExplicit;

    if (tiers.length === 0) {
      tiers = extractSizeTiersFromText(nameStr, descStr).map((t) => ({
        size: t.size,
        price: t.price,
        image: ''
      }));
    }

    if (tiers.length === 0) {
      const combined = `${nameStr} ${descStr}`;
      const fallbackNum = combined.match(/(?:@|at|for|kes|ksh|price)?\s*(\d[\d,]{1,6})/i);
      const basePrice = fallbackNum ? Number(fallbackNum[1].replace(/,/g, '')) : 0;
      if (basePrice > 0) {
        tiers.push({ size: 'Standard Unit', price: basePrice, image: '' });
      }
    }

    const pct = Math.max(0, Math.min(95, Number(firstDiscountPct || 0)));
    const discountedTiers =
      pct > 0
        ? tiers.map((t) => {
            const newP = Math.max(1, Math.round(t.price * (1 - pct / 100)));
            return {
              ...t,
              originalPrice: t.price > newP ? t.price : undefined,
              price: newP
            };
          })
        : tiers;

    const rawBasePrice = tiers[0]?.price || 0;
    const finalBasePrice = discountedTiers[0]?.price || 0;

    const delLower = String(deliveryStr || '').toLowerCase();
    const isFree = delLower.includes('free') && !delLower.includes('not free');
    const feeMatch = delLower.match(/(?:kes|ksh)?\s*(\d[\d,]*)/i);
    const parsedFee = feeMatch ? Number(feeMatch[1].replace(/,/g, '')) : 0;

    const firstVariantWithPhoto = discountedTiers.find((t) => t.image)?.image || '';

    return {
      rawBasePrice,
      basePrice: finalBasePrice,
      discountPct: pct,
      sizeTiers: discountedTiers,
      primaryImage: prodImage || firstVariantWithPhoto,
      sizeSummary: discountedTiers.map((t) => `${t.size} @ ${formatKES(t.price)}`).join(' • '),
      deliverySummary: deliveryStr.trim() || (isFree ? 'Free Delivery' : 'Buyer Caters Delivery'),
      isFreeDelivery: isFree && parsedFee === 0,
      deliveryFee: parsedFee
    };
  };

  const liveAnalysis = analyzeProductAndDelivery(
    prodName,
    prodDescriptionText,
    prodDeliveryText,
    prodVariants
  );

  const getStockLabel = (product) => {
    const tier = product.stockTier;
    const n = Number(product.stock ?? 0);
    if (tier === 'out' || n <= 0) {
      return { tier: 'out', label: 'Out of Stock', cls: 'text-rose-600 font-extrabold' };
    }
    if (tier === 'low' || (n > 0 && n <= 5)) {
      return { tier: 'low', label: 'Low Stock', cls: 'text-orange-700 font-extrabold' };
    }
    if (tier === 'medium' || (n > 5 && n < 25)) {
      return { tier: 'medium', label: 'Medium Stock', cls: 'text-amber-700 font-extrabold' };
    }
    return { tier: 'large', label: 'Large Stock', cls: 'text-emerald-700 font-extrabold' };
  };

  const handleSetTier = (prodId, tier) => {
    const defaultUnits = tier === 'large' ? 40 : tier === 'medium' ? 15 : tier === 'low' ? 4 : 0;
    onSetExactStock(prodId, defaultUnits, tier);
  };

  const toggleBulkSelectProd = (id) => {
    setBulkSelectedProdIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const activeDiscountedCount = (shop?.products || []).filter(
    (p) => Number(p.originalPrice || 0) > Number(p.price || 0)
  ).length;

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 space-y-4">
      {/* Main Seller Studio Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['studio', 'Catalogue, Products & Discounts'],
            ['profile', 'Shop Profile'],
            ['inbox', 'Customer Enquiries & Chat'],
            ['orders', `Orders & Dispatch (${orders.length})`],
            ['audit', 'Sales & Stock Audit'],
            ['wallet', `Seller Wallet (${formatKES(clearedBalance)})`]
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                tab === id ? 'bg-sky-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-bold text-emerald-700 px-2">
          First 30 Days Free Trial Active
        </span>
      </div>

      {/* DEDICATED SHOP PROFILE TAB */}
      {tab === 'profile' && (
        <div className="max-w-3xl mx-auto">
          {!isEditingProfile ? (
            <div className="bg-white rounded-2xl border p-6 space-y-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
                <div className="flex items-center gap-4">
                  {avatar ? (
                    <img
                      src={avatar}
                      alt={name}
                      className="w-16 h-16 rounded-2xl object-cover border-2 border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-slate-900 text-white flex items-center justify-center text-lg font-extrabold shrink-0">
                      {(name || 'SH').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-extrabold text-slate-950">
                        {name || 'Unnamed Shop'}
                      </h2>
                      {sellerAccount?.kycVerified ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          <FileCheck2 className="w-3 h-3" /> Verified Shop
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          <ShieldAlert className="w-3 h-3" /> Verification Pending
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {address || 'No street pinned'} • {area || 'No area set'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsEditingProfile(true)}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  Edit Profile
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Business Description
                  </div>
                  <div className="font-semibold text-slate-800 mt-1">
                    {description || 'No description added yet.'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Direct Paybill / Buy Goods Till (Optional)
                  </div>
                  <div className="font-extrabold text-slate-900 mt-1">
                    {directPaybillInfo || 'Not set (Buyers pay via 6-Hour Escrow)'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Operating Status &amp; Hours
                  </div>
                  <div className="font-extrabold text-slate-900 mt-1">
                    {tempClosedActive
                      ? `Temporarily Closed (${closedNote})`
                      : scheduleMode === 'open_forever'
                      ? 'Open 24/7 (Open Forever)'
                      : `${openDays.join(', ')} • ${opensAt} - ${closesAt}`}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Delivery Policy &amp; Charges
                  </div>
                  <div className="font-extrabold text-slate-900 mt-1">
                    {bearer === 'seller'
                      ? 'Free Delivery (Seller Covers Cost)'
                      : `Buyer Pays Delivery (${formatKES(fee)})`}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{prodDeliveryText}</div>
                </div>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveShop({
                  name,
                  area,
                  pinnedAddress: address,
                  description,
                  directPaybillInfo: directPaybillInfo.trim(),
                  avatar,
                  scheduleMode,
                  openDays,
                  opensAt,
                  closesAt,
                  tempClosedActive,
                  closedNote,
                  isOpen: !tempClosedActive,
                  deliveryCostBearer: bearer,
                  deliveryFeeKes: Number(fee)
                });
                setIsEditingProfile(false);
              }}
              className="bg-white rounded-2xl border p-6 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="text-base font-extrabold">Edit Shop Profile, Paybill &amp; Hours</h3>
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border">
                {avatar ? (
                  <img
                    src={avatar}
                    alt="Shop Logo"
                    className="w-14 h-14 rounded-xl object-cover border shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-500 text-center px-1 shrink-0">
                    Shop Logo
                  </div>
                )}
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold">Business Profile Photo / Logo</div>
                  <div className="flex flex-wrap gap-1.5">
                    <input
                      ref={shopLogoCamRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleFileToDataUrl(e.target.files?.[0], setAvatar)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => shopLogoCamRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3 h-3" /> Camera
                    </button>
                    <input
                      ref={shopLogoGalRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileToDataUrl(e.target.files?.[0], setAvatar)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => shopLogoGalRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg border bg-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <ImageIcon className="w-3 h-3" /> Media
                    </button>
                  </div>
                </div>
              </div>

              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Business / Shop Name *"
                className="w-full px-3 py-2 text-xs border rounded-xl font-bold"
              />
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Shop Description (What you sell, wholesale discounts, delivery areas...)"
                className="w-full px-3 py-2 text-xs border rounded-xl"
              />
              <input
                value={directPaybillInfo}
                onChange={(e) => setDirectPaybillInfo(e.target.value)}
                placeholder="Optional Direct M-Pesa Till / Paybill (e.g. Buy Goods Till 849201 or Paybill 247247 Acc 0712...)"
                className="w-full px-3 py-2 text-xs border rounded-xl font-bold bg-amber-50/40"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Area / Town *"
                  className="px-3 py-2 text-xs border rounded-xl"
                />
                <input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Exact Street / Building *"
                  className="px-3 py-2 text-xs border rounded-xl"
                />
              </div>
              <button
                type="button"
                onClick={handlePinRealShopLocation}
                disabled={pinningShopLocation}
                className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-[11px] font-extrabold border border-slate-300 cursor-pointer"
              >
                {pinningShopLocation
                  ? 'Detecting Street & Area Name...'
                  : 'Pin My Real Shop Location (Auto-Fills Street & Town)'}
              </button>

              <div className="p-3 rounded-xl bg-slate-50 border space-y-2">
                <div className="text-[11px] font-extrabold text-slate-900">Operating Hours</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setScheduleMode('open_forever')}
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                      scheduleMode === 'open_forever'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700'
                    }`}
                  >
                    Open Forever (24/7)
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleMode('scheduled_hours')}
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                      scheduleMode === 'scheduled_hours'
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-white text-slate-700'
                    }`}
                  >
                    Set Specific Days &amp; Times
                  </button>
                </div>

                {scheduleMode === 'scheduled_hours' && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap gap-1">
                      {ALL_DAYS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDay(d)}
                          className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer ${
                            openDays.includes(d)
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={opensAt}
                        onChange={(e) => setOpensAt(e.target.value)}
                        placeholder="08:00 AM"
                        className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                      />
                      <input
                        value={closesAt}
                        onChange={(e) => setClosesAt(e.target.value)}
                        placeholder="08:00 PM"
                        className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-slate-900">
                    Temporary Closure Override
                  </span>
                  <button
                    type="button"
                    onClick={() => setTempClosedActive((v) => !v)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                      tempClosedActive
                        ? 'bg-rose-700 text-white'
                        : 'bg-slate-200 text-slate-800 hover:bg-rose-100'
                    }`}
                  >
                    {tempClosedActive ? 'CLOSED OVERRIDE ON' : 'Shop Open (Click to Close)'}
                  </button>
                </div>
                {tempClosedActive && (
                  <input
                    value={closedNote}
                    onChange={(e) => setClosedNote(e.target.value)}
                    placeholder="Reason e.g. Closed until 4:00 PM"
                    className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                  />
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900">
                    Delivery Message &amp; Charges
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleDeliveryVoice}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${
                      isRecordingDeliveryVoice
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'bg-sky-700 text-white'
                    }`}
                  >
                    <Mic className="w-3 h-3" />
                    {isRecordingDeliveryVoice ? 'Stop Voice' : 'Speak Delivery Rule'}
                  </button>
                </div>
                {deliveryVoiceStatus && (
                  <div className="text-[10px] font-bold text-sky-900">{deliveryVoiceStatus}</div>
                )}
                <input
                  value={prodDeliveryText}
                  onChange={(e) => setProdDeliveryText(e.target.value)}
                  placeholder="Type or speak delivery rule e.g. Free within town, Buyer pays KES 150 outside"
                  className="w-full px-3 py-2 text-xs border rounded-xl bg-white font-medium"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={bearer}
                    onChange={(e) => setBearer(e.target.value)}
                    className="px-3 py-2 text-xs border rounded-xl font-bold bg-white"
                  >
                    <option value="buyer">Buyer Caters Delivery</option>
                    <option value="seller">Seller Caters (Free)</option>
                  </select>
                  {bearer === 'buyer' && (
                    <input
                      type="number"
                      value={fee}
                      onChange={(e) => setFee(e.target.value)}
                      placeholder="Delivery Fee (KES)"
                      className="px-3 py-2 text-xs border rounded-xl font-extrabold bg-white"
                    />
                  )}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="flex-1 py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ORGANIZED PRODUCTS, CATALOGUE & DEDICATED DISCOUNTS WORKSPACE */}
      {tab === 'studio' && (
        <div className="space-y-4">
          {/* 3 Clean Section Switcher Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setStudioSection('catalogue')}
              className={`p-3.5 rounded-2xl border text-left flex items-center justify-between cursor-pointer transition ${
                studioSection === 'catalogue'
                  ? 'bg-slate-950 text-white border-slate-950 shadow-sm'
                  : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    studioSection === 'catalogue'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-extrabold">1. Organized Shop Catalogue</div>
                  <div
                    className={`text-[10px] ${
                      studioSection === 'catalogue' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {shop?.products?.length || 0} items grouped by general category
                  </div>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStudioSection('add')}
              className={`p-3.5 rounded-2xl border text-left flex items-center justify-between cursor-pointer transition ${
                studioSection === 'add'
                  ? 'bg-emerald-800 text-white border-emerald-800 shadow-sm'
                  : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    studioSection === 'add'
                      ? 'bg-white text-emerald-900'
                      : 'bg-emerald-50 text-emerald-800'
                  }`}
                >
                  <PlusCircle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-extrabold">2. Add Products &amp; AI Photo Scan</div>
                  <div
                    className={`text-[10px] ${
                      studioSection === 'add' ? 'text-emerald-100' : 'text-slate-500'
                    }`}
                  >
                    Auto-detects Rice, Beans, Tissue Papers &amp; sizes
                  </div>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStudioSection('discounts')}
              className={`p-3.5 rounded-2xl border text-left flex items-center justify-between cursor-pointer transition ${
                studioSection === 'discounts'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                  : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    studioSection === 'discounts'
                      ? 'bg-white text-amber-800'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  <Percent className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-extrabold">3. Discounts &amp; Black November</div>
                  <div
                    className={`text-[10px] ${
                      studioSection === 'discounts' ? 'text-amber-100' : 'text-slate-500'
                    }`}
                  >
                    {activeDiscountedCount} active deals • Bulk or single % calculator
                  </div>
                </div>
              </div>
            </button>
          </div>

          {/* SECTION A: ADD PRODUCTS & AI PHOTO DETECTOR */}
          {studioSection === 'add' && (
            <div className="max-w-3xl mx-auto">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!prodName.trim() || liveAnalysis.basePrice <= 0) return;
                  const units =
                    prodStockTier === 'out'
                      ? 0
                      : Math.max(
                          1,
                          Number(
                            prodStock ||
                              (prodStockTier === 'large'
                                ? 40
                                : prodStockTier === 'medium'
                                ? 15
                                : 4)
                          )
                        );
                  const resolvedCategory =
                    prodCategory.trim() ||
                    detectGeneralProductCategory(prodName, prodDescriptionText) ||
                    'General Items';

                  const existingSameProduct = (shop?.products || []).find(
                    (p) => p.name.trim().toLowerCase() === prodName.trim().toLowerCase()
                  );

                  if (existingSameProduct && onUpdateProduct) {
                    const prevTiers =
                      Array.isArray(existingSameProduct.sizeTiers) &&
                      existingSameProduct.sizeTiers.length > 0
                        ? [...existingSameProduct.sizeTiers]
                        : [
                            {
                              size: 'Standard Unit',
                              price: existingSameProduct.price,
                              image: existingSameProduct.image || ''
                            }
                          ];

                    const mergedTiers = [...prevTiers];
                    liveAnalysis.sizeTiers.forEach((nt) => {
                      const idx = mergedTiers.findIndex(
                        (ot) => ot.size.toLowerCase() === nt.size.toLowerCase()
                      );
                      if (idx >= 0) {
                        mergedTiers[idx] = {
                          ...mergedTiers[idx],
                          ...nt,
                          image: nt.image || mergedTiers[idx].image
                        };
                      } else {
                        mergedTiers.push(nt);
                      }
                    });

                    onUpdateProduct(existingSameProduct.id, {
                      sizeTiers: mergedTiers,
                      image: existingSameProduct.image || liveAnalysis.primaryImage,
                      conversionNote: mergedTiers
                        .map((t) => `${t.size} @ ${formatKES(t.price)}`)
                        .join(' • ')
                    });

                    if (onTriggerSuccessRedirect) {
                      onTriggerSuccessRedirect(
                        `Added new size options to "${existingSameProduct.name}"!`,
                        () => setStudioSection('catalogue')
                      );
                    }
                  } else {
                    const hasFirstDiscount = liveAnalysis.discountPct > 0;
                    onAddProduct({
                      name: prodName.trim(),
                      productCategory: resolvedCategory,
                      price: liveAnalysis.basePrice,
                      originalPrice: hasFirstDiscount ? liveAnalysis.rawBasePrice : undefined,
                      discountPercent: liveAnalysis.discountPct,
                      discountLabel: hasFirstDiscount ? `SAVE ${liveAnalysis.discountPct}%` : '',
                      discountReason: hasFirstDiscount ? firstDiscountReason.trim() : '',
                      discountEndsAt: hasFirstDiscount ? firstDiscountEndsAt.trim() : '',
                      sizeTiers: liveAnalysis.sizeTiers,
                      conversionNote: liveAnalysis.sizeSummary,
                      deliveryPolicyText: liveAnalysis.deliverySummary,
                      stockTier: prodStockTier,
                      stock: units,
                      image: liveAnalysis.primaryImage
                    });

                    if (onTriggerSuccessRedirect) {
                      onTriggerSuccessRedirect(
                        `Product "${prodName.trim()}" Categorized under "${resolvedCategory}" & Published!`,
                        () => setStudioSection('catalogue')
                      );
                    }
                  }

                  setProdName('');
                  setProdCategory('');
                  setProdDescriptionText('');
                  setProdVariants([]);
                  setProdDeliveryText('Free delivery within town, Buyer caters outside');
                  setProdStockTier('large');
                  setProdStock('40');
                  setProdImage('');
                  setPhotoScanBanner('');
                  setFirstDiscountPct('');
                  setFirstDiscountReason('');
                  setFirstDiscountEndsAt('');
                  setVoiceTranscript('');
                  setVoiceStatus('');
                }}
                className="bg-white rounded-2xl border p-5 sm:p-6 space-y-4 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-950">
                      Add Product to Your Shop Catalogue
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Choose AI Photo Detector, Voice Note, or Manual Entry.
                    </p>
                  </div>
                  <div className="flex rounded-xl border p-1 bg-slate-50 text-[11px] font-extrabold">
                    <button
                      type="button"
                      onClick={() => setEntryMode('photo')}
                      className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                        entryMode === 'photo' ? 'bg-emerald-700 text-white' : 'text-slate-600'
                      }`}
                    >
                      AI Photo Detect
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryMode('voice')}
                      className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                        entryMode === 'voice' ? 'bg-sky-700 text-white' : 'text-slate-600'
                      }`}
                    >
                      Voice Note
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryMode('type')}
                      className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                        entryMode === 'type' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      Manual Type
                    </button>
                  </div>
                </div>

                {/* ALWAYS VISIBLE: AI PHOTO PRODUCT DETAIL DETECTOR */}
                <div className="p-4 rounded-xl bg-emerald-50 border-2 border-emerald-300 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <ScanLine className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-extrabold text-emerald-950">
                        AI Photo Product Detector — Auto-Fills Product Details
                      </div>
                      <p className="text-[11px] text-emerald-900 leading-snug mt-0.5">
                        Snap or upload a product photo. Smart Trolley AI reads the{' '}
                        <strong>Product Name, General Category (e.g. Rice, Beans, Tissue Papers)</strong>{' '}
                        and <strong>Pack Quantity/Size</strong> automatically so you only enter the price!
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      ref={prodCamRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleMainProductPhotoScan(e.target.files?.[0])}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isScanningPhoto}
                      onClick={() => prodCamRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Camera className="w-3.5 h-3.5 text-emerald-400" />
                      {isScanningPhoto ? 'Detecting Details...' : 'Take Photo to Detect Details'}
                    </button>

                    <input
                      ref={prodGalRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleMainProductPhotoScan(e.target.files?.[0])}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isScanningPhoto}
                      onClick={() => prodGalRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      {isScanningPhoto ? 'Reading Photo...' : 'Upload Photo to Detect Details'}
                    </button>

                    {prodImage && (
                      <img
                        src={prodImage}
                        alt="Detected Product"
                        className="w-12 h-12 rounded-xl object-contain bg-white border-2 border-emerald-600"
                      />
                    )}
                  </div>

                  {photoScanBanner && (
                    <div className="text-[11px] font-extrabold text-emerald-950 bg-white px-3 py-2 rounded-xl border border-emerald-400">
                      {photoScanBanner}
                    </div>
                  )}
                </div>

                {entryMode === 'voice' && (
                  <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-sky-950">
                        Speak product &amp; pack prices — e.g. &ldquo;Daawat Basmati Rice 1kg at
                        220, 5kg at 1100&rdquo;:
                      </span>
                      <button
                        type="button"
                        onClick={handleToggleVoiceRecord}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer transition ${
                          isRecordingVoice
                            ? 'bg-rose-600 text-white animate-pulse'
                            : 'bg-sky-700 hover:bg-sky-600 text-white'
                        }`}
                      >
                        {isRecordingVoice ? (
                          <>
                            <Square className="w-3.5 h-3.5" /> Stop Voice
                          </>
                        ) : (
                          <>
                            <Mic className="w-3.5 h-3.5" /> Record Voice
                          </>
                        )}
                      </button>
                    </div>
                    {voiceStatus && (
                      <div className="text-[11px] font-semibold text-sky-900">{voiceStatus}</div>
                    )}
                    {voiceTranscript && (
                      <div className="text-[11px] text-slate-700 italic bg-white/80 p-2 rounded-lg border border-sky-100">
                        Heard: &ldquo;{voiceTranscript}&rdquo;
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      Product Name (Brand + Item) *
                    </label>
                    <input
                      required
                      value={prodName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setProdName(val);
                        const autoCat = detectGeneralProductCategory(val, prodDescriptionText);
                        if (autoCat) setProdCategory(autoCat);
                      }}
                      placeholder="e.g. Daawat Basmati Rice or Rosecoco Beans *"
                      className="w-full px-3 py-2 text-xs border rounded-xl font-bold"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[10px] mb-1">
                      <span className="font-bold text-slate-600">
                        General Category (e.g. Rice, Beans) *
                      </span>
                      {detectGeneralProductCategory(prodName, prodDescriptionText) && (
                        <span className="font-extrabold text-emerald-700">
                          Detected: {detectGeneralProductCategory(prodName, prodDescriptionText)}
                        </span>
                      )}
                    </div>
                    <input
                      value={prodCategory}
                      onChange={(e) => setProdCategory(e.target.value)}
                      placeholder="e.g. Rice, Beans, Tissue Papers, Cooking Oil..."
                      list="st-seller-prod-categories"
                      className="w-full px-3 py-2 text-xs border border-sky-200 bg-sky-50/40 rounded-xl font-extrabold text-slate-900"
                    />
                    <datalist id="st-seller-prod-categories">
                      {Array.from(
                        new Set([
                          'Rice',
                          'Beans',
                          'Lentils & Green Grams',
                          'Tissue Papers',
                          'Cooking Oil',
                          'Maize Flour',
                          'Wheat Flour',
                          'Sugar',
                          'Salt',
                          'Milk',
                          'Bread',
                          'Tea & Coffee',
                          'Beverages & Water',
                          'Soaps & Detergents',
                          'Electronics',
                          'Clothing & Shoes',
                          ...(shop?.products || [])
                            .map((item) => item.productCategory)
                            .filter(Boolean)
                        ])
                      ).map((catOpt) => (
                        <option key={catOpt} value={catOpt} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <textarea
                  rows={2}
                  required={prodVariants.length === 0}
                  value={prodDescriptionText}
                  onChange={(e) => {
                    const val = e.target.value;
                    setProdDescriptionText(val);
                    const parsed = extractSizeTiersFromText(prodName, val);
                    if (parsed.length > 0) {
                      syncParsedTiersToVariantRows(parsed);
                    }
                  }}
                  placeholder="Type or speak pack sizes & prices e.g. 1kg @ 220, 2kg @ 430, 5kg @ 1050 *"
                  className="w-full px-3 py-2 text-xs border rounded-xl font-medium"
                />

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-slate-900 flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-sky-700" />
                      Pack Sizes / Quantities &amp; Prices
                    </span>
                    <button
                      type="button"
                      onClick={addVariantRow}
                      className="px-2.5 py-1 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Size
                    </button>
                  </div>

                  {prodVariants.length === 0 ? (
                    <p className="text-[10px] text-slate-500">
                      Upload a product photo above to auto-detect pack size, or click{' '}
                      <strong>+ Add Size</strong> to add different pack quantities &amp; prices.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {prodVariants.map((v, idx) => (
                        <div
                          key={v.id}
                          className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <input
                              required
                              value={v.size}
                              onChange={(e) => updateVariantRow(v.id, { size: e.target.value })}
                              placeholder={
                                idx === 0 ? 'e.g. 1kg Pack' : idx === 1 ? 'e.g. 2kg Pack' : 'e.g. 5kg Pack'
                              }
                              className="flex-1 px-2.5 py-1.5 text-xs border rounded-lg font-bold"
                            />
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-extrabold text-slate-500">KES</span>
                              <input
                                required
                                type="number"
                                value={v.price}
                                onChange={(e) => updateVariantRow(v.id, { price: e.target.value })}
                                placeholder="Price *"
                                className="w-24 px-2 py-1.5 text-xs border-2 border-emerald-400 rounded-lg font-extrabold text-emerald-800"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => removeVariantRow(v.id)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Remove Pack Option"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                            <div className="flex items-center gap-1.5">
                              <label className="px-2 py-1 rounded bg-slate-900 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer">
                                <Camera className="w-3 h-3" /> Camera
                                <input
                                  type="file"
                                  accept="image/*"
                                  capture="environment"
                                  onChange={async (e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    const url = await compressPhotoForVision(f, 768, 0.78);
                                    updateVariantRow(v.id, { image: url });
                                    const vis = await analyzeImageWithVisionApi(url);
                                    if (vis?.quantitySize && !v.size.trim()) {
                                      updateVariantRow(v.id, { size: vis.quantitySize });
                                    }
                                  }}
                                  className="hidden"
                                />
                              </label>
                              <label className="px-2 py-1 rounded border bg-slate-50 text-slate-800 text-[10px] font-bold flex items-center gap-1 cursor-pointer">
                                <ImageIcon className="w-3 h-3" /> Detect Size Photo
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={async (e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    const url = await compressPhotoForVision(f, 768, 0.78);
                                    updateVariantRow(v.id, { image: url });
                                    const vis = await analyzeImageWithVisionApi(url);
                                    if (vis?.quantitySize && !v.size.trim()) {
                                      updateVariantRow(v.id, { size: vis.quantitySize });
                                    }
                                  }}
                                  className="hidden"
                                />
                              </label>
                            </div>

                            {v.image ? (
                              <div className="flex items-center gap-1.5">
                                <img
                                  src={v.image}
                                  alt={v.size}
                                  className="w-10 h-10 rounded-lg object-contain bg-slate-100 border border-emerald-500"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateVariantRow(v.id, { image: '' })}
                                  className="text-[10px] text-rose-600 font-bold hover:underline cursor-pointer"
                                >
                                  Clear
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] font-semibold text-slate-500">
                                Photo optional
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Optional First-Entry Discount */}
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                  <div className="text-[11px] font-extrabold text-amber-950 flex items-center gap-1">
                    <Percent className="w-3.5 h-3.5 text-amber-700" />
                    Optional Launch / Promo Discount on This Item
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="number"
                      min="0"
                      max="95"
                      value={firstDiscountPct}
                      onChange={(e) => setFirstDiscountPct(e.target.value)}
                      placeholder="Discount % (e.g. 20)"
                      className="px-2.5 py-2 text-xs border rounded-lg bg-white font-extrabold"
                    />
                    <input
                      value={firstDiscountReason}
                      onChange={(e) => setFirstDiscountReason(e.target.value)}
                      placeholder="Why? e.g. Black November"
                      className="px-2.5 py-2 text-xs border rounded-lg bg-white"
                    />
                    <input
                      value={firstDiscountEndsAt}
                      onChange={(e) => setFirstDiscountEndsAt(e.target.value)}
                      placeholder="Ends? e.g. Nov 30 / 3 Days"
                      className="px-2.5 py-2 text-xs border rounded-lg bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      Delivery Rule *
                    </label>
                    <input
                      required
                      value={prodDeliveryText}
                      onChange={(e) => setProdDeliveryText(e.target.value)}
                      placeholder="Delivery rule e.g. Free within town, Buyer pays KES 150 outside *"
                      className="w-full px-3 py-2 text-xs border rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      Initial Stock Availability Level:
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        ['large', 'Large'],
                        ['medium', 'Medium'],
                        ['low', 'Low'],
                        ['out', 'Out']
                      ].map(([tId, tLabel]) => (
                        <button
                          key={tId}
                          type="button"
                          onClick={() => {
                            setProdStockTier(tId);
                            setProdStock(
                              tId === 'large'
                                ? '40'
                                : tId === 'medium'
                                ? '15'
                                : tId === 'low'
                                ? '4'
                                : '0'
                            );
                          }}
                          className={`py-2 px-1 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                            prodStockTier === tId
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-700'
                          }`}
                        >
                          {tLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {liveAnalysis.basePrice > 0 && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] space-y-1 text-emerald-950">
                    <div className="font-extrabold">
                      Live Preview — Category:{' '}
                      <span className="text-emerald-800">
                        {prodCategory.trim() ||
                          detectGeneralProductCategory(prodName, prodDescriptionText) ||
                          'General Items'}
                      </span>
                    </div>
                    {liveAnalysis.discountPct > 0 && (
                      <div className="text-amber-900 font-extrabold">
                        Original:{' '}
                        <span className="line-through">{formatKES(liveAnalysis.rawBasePrice)}</span>{' '}
                        → {liveAnalysis.discountPct}% Off = {formatKES(liveAnalysis.basePrice)}
                      </div>
                    )}
                    <div className="font-bold text-emerald-800">
                      {prodName || 'Product'}: {liveAnalysis.sizeSummary}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Confirm &amp; Publish Product to Catalogue
                </button>
              </form>
            </div>
          )}

          {/* SECTION B: ORGANIZED SHOP CATALOGUE & STOCK */}
          {studioSection === 'catalogue' && (
            <div className="bg-white rounded-2xl border p-5 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-950">
                    Organized Shop Catalogue ({shop?.products?.length || 0} Items)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Items are grouped under their general commodity category (Rice, Beans, Tissue
                    Papers, etc.) so buyers can browse and filter easily.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setStudioSection('add')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Product
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioSection('discounts')}
                    className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Percent className="w-3.5 h-3.5" /> Manage Discounts
                  </button>
                </div>
              </div>

              {shop?.products?.length > 0 && (() => {
                const sellerCats = [
                  'ALL',
                  ...Array.from(
                    new Set(
                      shop.products.map(
                        (item) =>
                          detectGeneralProductCategory(item.name, item.conversionNote) ||
                          item.productCategory ||
                          'General Items'
                      )
                    )
                  )
                ];
                return (
                  <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-100">
                    {sellerCats.map((catName) => {
                      const count =
                        catName === 'ALL'
                          ? shop.products.length
                          : shop.products.filter(
                              (item) =>
                                (detectGeneralProductCategory(item.name, item.conversionNote) ||
                                  item.productCategory ||
                                  'General Items') === catName
                            ).length;
                      return (
                        <button
                          key={catName}
                          type="button"
                          onClick={() => setSellerInventoryCategoryFilter(catName)}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer ${
                            sellerInventoryCategoryFilter === catName
                              ? 'bg-sky-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {catName === 'ALL' ? `All Categories (${count})` : `${catName} (${count})`}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}

              {!shop || shop.products.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 border border-dashed rounded-xl space-y-2">
                  <div>Your shop catalogue is empty.</div>
                  <button
                    type="button"
                    onClick={() => setStudioSection('add')}
                    className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-extrabold cursor-pointer"
                  >
                    + Add Your First Product Now
                  </button>
                </div>
              ) : (() => {
                const enrichedProducts = shop.products.map((p) => ({
                  ...p,
                  resolvedCat:
                    detectGeneralProductCategory(p.name, p.conversionNote) ||
                    p.productCategory ||
                    'General Items'
                }));

                const visibleProducts =
                  sellerInventoryCategoryFilter === 'ALL'
                    ? enrichedProducts
                    : enrichedProducts.filter(
                        (p) => p.resolvedCat === sellerInventoryCategoryFilter
                      );

                const groupedByCat = visibleProducts.reduce((acc, item) => {
                  if (!acc[item.resolvedCat]) acc[item.resolvedCat] = [];
                  acc[item.resolvedCat].push(item);
                  return acc;
                }, {});

                return Object.entries(groupedByCat).map(([groupTitle, groupItems]) => (
                  <div key={groupTitle} className="space-y-3">
                    <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200">
                      <span className="text-xs font-extrabold text-slate-900">
                        📂 {groupTitle}
                      </span>
                      <span className="text-[10px] font-extrabold text-slate-600">
                        {groupItems.length} {groupItems.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {groupItems.map((p) => {
                        const delta = Number(stockDeltas[p.id] || 1);
                        const st = getStockLabel(p);
                        const hasDiscount = Number(p.originalPrice || 0) > Number(p.price || 0);
                        return (
                          <div
                            key={p.id}
                            className="p-3.5 rounded-xl border border-slate-200 flex flex-col justify-between space-y-2.5 bg-white"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3">
                                {p.image && (
                                  <img
                                    src={p.image}
                                    alt={p.name}
                                    className="w-14 h-14 rounded-lg object-contain bg-slate-50 border shrink-0"
                                  />
                                )}
                                <div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-xs font-extrabold">{p.name}</span>
                                    <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 text-[9px] font-extrabold">
                                      {groupTitle}
                                    </span>
                                    {hasDiscount && (
                                      <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold">
                                        {p.discountLabel || 'DISCOUNT'}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-emerald-800 font-bold flex flex-wrap items-center gap-2 mt-0.5">
                                    {hasDiscount && (
                                      <span className="line-through text-slate-400">
                                        {formatKES(p.originalPrice)}
                                      </span>
                                    )}
                                    <span>
                                      {p.conversionNote || `${formatKES(p.price)}`} •{' '}
                                      <span className={st.cls}>{st.label}</span>
                                    </span>
                                  </div>
                                  {hasDiscount && (p.discountReason || p.discountEndsAt) && (
                                    <div className="text-[10px] font-extrabold text-amber-800 mt-0.5">
                                      🎉 {p.discountReason || 'Promo Offer'}
                                      {p.discountEndsAt ? ` • ${p.discountEndsAt}` : ''}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            {Array.isArray(p.sizeTiers) && p.sizeTiers.length > 1 && (
                              <div className="flex flex-wrap gap-1.5">
                                {p.sizeTiers.map((t, i) => (
                                  <div
                                    key={`${p.id}-tier-${i}`}
                                    className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-50 border text-[10px] font-bold"
                                  >
                                    {t.image && (
                                      <img
                                        src={t.image}
                                        alt={t.size}
                                        className="w-5 h-5 rounded object-contain bg-white border"
                                      />
                                    )}
                                    <span>
                                      {t.size}:{' '}
                                      {Number(t.originalPrice || 0) > Number(t.price || 0) && (
                                        <span className="line-through text-slate-400 mr-1">
                                          {formatKES(t.originalPrice)}
                                        </span>
                                      )}
                                      <strong className="text-emerald-800">
                                        {formatKES(t.price)}
                                      </strong>
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="flex flex-wrap gap-1">
                              {[
                                ['large', 'Large Stock', 'bg-emerald-700 text-white border-emerald-700', 'border-emerald-300 bg-emerald-50 text-emerald-900'],
                                ['medium', 'Medium Stock', 'bg-amber-500 text-slate-950 border-amber-500', 'border-amber-300 bg-amber-50 text-amber-900'],
                                ['low', 'Low Stock', 'bg-orange-600 text-white border-orange-600', 'border-orange-300 bg-orange-50 text-orange-900'],
                                ['out', 'Out of Stock', 'bg-rose-700 text-white border-rose-700', 'border-rose-300 bg-rose-50 text-rose-900']
                              ].map(([tKey, tName, activeCls, idleCls]) => (
                                <button
                                  key={tKey}
                                  type="button"
                                  onClick={() => handleSetTier(p.id, tKey)}
                                  className={`px-2 py-1 rounded text-[10px] font-extrabold border cursor-pointer ${
                                    st.tier === tKey ? activeCls : idleCls
                                  }`}
                                >
                                  {tName}
                                </button>
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAddingSizeToProd(p);
                                    setExtraSizeLabel('');
                                    setExtraSizePrice('');
                                    setExtraSizeImage('');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-800 text-slate-900 hover:text-white border text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" /> Add Size
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openPriceDiscountModal(p)}
                                  className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-700 text-sky-900 hover:text-white border border-sky-200 text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                                >
                                  <Tag className="w-3 h-3" /> Price / Discount
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteProduct && onDeleteProduct(p.id)}
                                  className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-[10px] font-extrabold cursor-pointer"
                                >
                                  Remove
                                </button>
                              </div>

                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min={1}
                                  value={delta}
                                  onChange={(e) =>
                                    setStockDeltas({ ...stockDeltas, [p.id]: Number(e.target.value) })
                                  }
                                  className="w-12 px-1.5 py-1 text-xs border rounded-lg text-center font-bold"
                                />
                                <button
                                  type="button"
                                  onClick={() => onAdjustStock(p.id, -delta)}
                                  className="px-2 py-1 rounded-lg bg-amber-100 text-amber-950 text-[10px] font-extrabold cursor-pointer"
                                >
                                  - Sale
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onAdjustStock(p.id, delta)}
                                  className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold cursor-pointer"
                                >
                                  + Stock
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ));
              })()}
            </div>
          )}

          {/* SECTION C: DEDICATED DISCOUNTS & BLACK NOVEMBER COMPONENT */}
          {studioSection === 'discounts' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Bulk / Campaign Discount Calculator */}
              <div className="lg:col-span-5">
                <form
                  onSubmit={handleApplyBulkDiscount}
                  className="bg-white rounded-2xl border p-5 space-y-3.5 text-xs shadow-2xs"
                >
                  <div className="border-b pb-2.5">
                    <h3 className="text-sm font-extrabold text-slate-950 flex items-center gap-1.5">
                      <Percent className="w-4 h-4 text-amber-600" />
                      Campaign &amp; Bulk Discount Calculator
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Tick specific products on the right (or leave all selected), enter a %
                      discount (e.g. <code>20</code>), and Smart Trolley calculates all new prices
                      automatically. Set <code>0</code> to clear discounts.
                    </p>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">
                      Discount Percentage (%) *
                    </label>
                    <input
                      required
                      type="number"
                      min="0"
                      max="95"
                      value={bulkDiscountPct}
                      onChange={(e) => setBulkDiscountPct(e.target.value)}
                      placeholder="e.g. 20"
                      className="w-full px-3 py-2 border-2 border-amber-400 rounded-xl font-extrabold text-sm"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {[10, 15, 20, 25, 30, 50, 0].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setBulkDiscountPct(String(preset))}
                          className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-600 text-amber-950 hover:text-white border border-amber-200 text-[10px] font-extrabold cursor-pointer"
                        >
                          {preset === 0 ? 'Clear (0%)' : `-${preset}%`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">
                      Optional Reason / Offer Name
                    </label>
                    <input
                      value={bulkDiscountReason}
                      onChange={(e) => setBulkDiscountReason(e.target.value)}
                      placeholder="e.g. Black November Offer, End-Month Clearance..."
                      className="w-full px-3 py-2 border rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">
                      Optional End Date / Duration (Leave blank to stay until changed)
                    </label>
                    <input
                      value={bulkDiscountEndsAt}
                      onChange={(e) => setBulkDiscountEndsAt(e.target.value)}
                      placeholder="e.g. Ends Sunday 8:00 PM or Valid for 5 Days"
                      className="w-full px-3 py-2 border rounded-xl font-medium"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold cursor-pointer"
                  >
                    Apply {bulkDiscountPct || 0}% Discount to{' '}
                    {bulkSelectedProdIds.length || shop?.products?.length || 0} Products
                  </button>
                </form>
              </div>

              {/* Right: Select One, Multiple, or All Products for Discounts */}
              <div className="lg:col-span-7 bg-white rounded-2xl border p-5 space-y-3.5 text-xs shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
                  <div>
                    <h4 className="text-sm font-extrabold">
                      Select Products for Discount ({bulkSelectedProdIds.length} Selected)
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Click any product&apos;s <strong>Edit Single Price / %</strong> button to
                      calculate a single item&apos;s discount (e.g. KES 900 → 20% off = KES 720).
                    </p>
                  </div>

                  {shop?.products?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const allIds = shop.products.map((p) => p.id);
                        setBulkSelectedProdIds(
                          bulkSelectedProdIds.length === allIds.length ? [] : allIds
                        );
                      }}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckSquare className="w-3.5 h-3.5 text-sky-700" />
                      {bulkSelectedProdIds.length === shop.products.length
                        ? 'Unselect All'
                        : `Select All (${shop.products.length})`}
                    </button>
                  )}
                </div>

                {!shop || shop.products.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 border border-dashed rounded-xl">
                    Add products first in <strong>2. Add Products</strong> to apply discounts.
                  </div>
                ) : (
                  <div className="divide-y">
                    {shop.products.map((p) => {
                      const checked = bulkSelectedProdIds.includes(p.id);
                      const hasDiscount = Number(p.originalPrice || 0) > Number(p.price || 0);
                      const genCat =
                        detectGeneralProductCategory(p.name, p.conversionNote) ||
                        p.productCategory ||
                        'General Items';
                      return (
                        <div
                          key={p.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <label className="flex items-center gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleBulkSelectProd(p.id)}
                              className="w-4 h-4 cursor-pointer"
                            />
                            {p.image && (
                              <img
                                src={p.image}
                                alt={p.name}
                                className="w-11 h-11 rounded-lg object-contain bg-slate-50 border"
                              />
                            )}
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-extrabold text-slate-950">{p.name}</span>
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[9px] font-bold">
                                  {genCat}
                                </span>
                                {hasDiscount && (
                                  <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold">
                                    {p.discountLabel}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-bold text-emerald-800 mt-0.5">
                                {hasDiscount && (
                                  <span className="line-through text-slate-400 mr-1.5">
                                    {formatKES(p.originalPrice)}
                                  </span>
                                )}
                                {formatKES(p.price)}
                                {hasDiscount && p.discountReason ? ` • ${p.discountReason}` : ''}
                                {hasDiscount && p.discountEndsAt ? ` (${p.discountEndsAt})` : ''}
                              </div>
                            </div>
                          </label>

                          <button
                            type="button"
                            onClick={() => openPriceDiscountModal(p)}
                            className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-700 text-sky-900 hover:text-white border border-sky-200 text-[11px] font-extrabold cursor-pointer transition"
                          >
                            Edit Single Price / %
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SINGLE PRODUCT PRICE & % DISCOUNT CALCULATOR MODAL */}
          {editingPriceProd && (
            <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
              <form
                onSubmit={handleSavePriceDiscount}
                className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 text-xs"
              >
                <div className="flex justify-between items-center border-b pb-2.5">
                  <h4 className="text-sm font-extrabold">
                    Price &amp; Discount Calculator — {editingPriceProd.name}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setEditingPriceProd(null)}
                    className="font-bold text-slate-500 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      Original Price (KES)
                    </label>
                    <input
                      type="number"
                      value={editOriginalPrice}
                      onChange={(e) => setEditOriginalPrice(e.target.value)}
                      placeholder="e.g. 900"
                      className="w-full px-2.5 py-2 border rounded-xl font-bold text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-amber-800 mb-1">
                      Discount % (Optional)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="95"
                      value={editDiscountPct}
                      onChange={(e) => handleEditPctChange(e.target.value)}
                      placeholder="e.g. 20"
                      className="w-full px-2.5 py-2 border border-amber-400 rounded-xl font-extrabold text-amber-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-emerald-800 mb-1">
                      New Price (KES) *
                    </label>
                    <input
                      required
                      type="number"
                      value={editBasePrice}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditBasePrice(val);
                        if (editTiersList.length === 1) {
                          setEditTiersList((prev) =>
                            prev.map((t, idx) => (idx === 0 ? { ...t, price: val } : t))
                          );
                        }
                      }}
                      className="w-full px-2.5 py-2 border-2 border-emerald-500 rounded-xl font-extrabold text-emerald-900"
                    />
                  </div>
                </div>

                {Number(editOriginalPrice) > Number(editBasePrice) && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 font-extrabold text-center">
                    Auto-Calculated: {formatKES(editOriginalPrice)} minus{' '}
                    {Math.round(
                      ((Number(editOriginalPrice) - Number(editBasePrice)) /
                        Number(editOriginalPrice)) *
                        100
                    )}
                    % = <span className="text-emerald-700">{formatKES(editBasePrice)}</span> (Buyer
                    saves {formatKES(Number(editOriginalPrice) - Number(editBasePrice))})
                  </div>
                )}

                <div className="space-y-1">
                  <span className="block text-[10px] font-bold text-slate-500">
                    Quick % Discount Buttons:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[5, 10, 15, 20, 25, 30, 50].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => handleEditPctChange(String(pct))}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-700 text-emerald-900 hover:text-white border border-emerald-200 text-[10px] font-extrabold cursor-pointer"
                      >
                        -{pct}%
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <input
                    value={editDiscountReason}
                    onChange={(e) => setEditDiscountReason(e.target.value)}
                    placeholder="Optional: Why are you giving this discount? (e.g. Black November)"
                    className="w-full px-3 py-2 border rounded-xl font-medium"
                  />
                  <input
                    value={editDiscountEndsAt}
                    onChange={(e) => setEditDiscountEndsAt(e.target.value)}
                    placeholder="Optional: When does it end / duration? (Leave blank to stay until changed)"
                    className="w-full px-3 py-2 border rounded-xl font-medium"
                  />
                </div>

                {editTiersList.length > 1 && (
                  <div className="space-y-2 pt-2 border-t">
                    <div className="text-[11px] font-extrabold text-slate-800">
                      Pack / Size Prices:
                    </div>
                    {editTiersList.map((t, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <span className="col-span-4 font-bold truncate">{t.size}</span>
                        <input
                          type="number"
                          value={t.originalPrice}
                          onChange={(e) =>
                            setEditTiersList((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, originalPrice: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Old KES"
                          className="col-span-4 px-2 py-1 border rounded-lg text-[11px]"
                        />
                        <input
                          required
                          type="number"
                          value={t.price}
                          onChange={(e) =>
                            setEditTiersList((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, price: e.target.value } : item
                              )
                            )
                          }
                          placeholder="New KES"
                          className="col-span-4 px-2 py-1 border border-emerald-400 rounded-lg font-extrabold text-emerald-800 text-[11px]"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold cursor-pointer"
                >
                  Save Updated Price &amp; Discount Live
                </button>
              </form>
            </div>
          )}

          {/* ADD EXTRA QUANTITY / SIZE PHOTO TO EXISTING PRODUCT MODAL */}
          {addingSizeToProd && (
            <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
              <form
                onSubmit={handleSaveExtraSizeOption}
                className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 text-xs"
              >
                <div className="flex justify-between items-center border-b pb-2.5">
                  <h4 className="text-sm font-extrabold">
                    Add Another Quantity / Size Option — {addingSizeToProd.name}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setAddingSizeToProd(null)}
                    className="font-bold text-slate-500 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <p className="text-[11px] text-slate-600">
                  Upload or snap a photo of a different quantity/pack size of{' '}
                  <strong>{addingSizeToProd.name}</strong> — Smart Trolley AI will detect the pack
                  size from the photo and group it cleanly under the same product!
                </p>

                <div className="flex items-center gap-2">
                  <label className="px-3 py-2 rounded-xl bg-slate-900 text-white font-bold flex items-center gap-1.5 cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5" />
                    {isScanningExtraSize ? 'Detecting Pack Size...' : 'Upload Photo to Detect Size'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleScanExtraSizePhoto(e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                  {extraSizeImage && (
                    <img
                      src={extraSizeImage}
                      alt="Size Preview"
                      className="w-12 h-12 rounded-xl object-contain bg-slate-50 border"
                    />
                  )}
                </div>

                <input
                  required
                  value={extraSizeLabel}
                  onChange={(e) => setExtraSizeLabel(e.target.value)}
                  placeholder="Pack / Quantity Size (Auto-detected from photo or type e.g. 5kg Bag) *"
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />

                <input
                  required
                  type="number"
                  value={extraSizePrice}
                  onChange={(e) => setExtraSizePrice(e.target.value)}
                  placeholder="Price for this Size (KES) *"
                  className="w-full px-3 py-2 border rounded-xl font-extrabold text-emerald-800"
                />

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold cursor-pointer"
                >
                  Group Size Under {addingSizeToProd.name}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CUSTOMER ENQUIRIES & LIVE BARGAIN INBOX */}
      {tab === 'inbox' && (
        <div className="bg-white rounded-2xl border grid grid-cols-1 md:grid-cols-12 min-h-[520px] max-h-[78vh] overflow-hidden relative">
          <div className="md:col-span-4 border-r border-slate-200 bg-slate-50 flex flex-col max-h-44 md:max-h-none min-h-0">
            <div className="p-3 bg-slate-900 text-white text-xs font-extrabold shrink-0">
              Buyer Enquiries &amp; Chats ({chatThreadList.length})
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200 min-h-0">
              {chatThreadList.map((t) => {
                const active = currentThreadId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveThreadId(t.id)}
                    className={`w-full p-3 text-left transition cursor-pointer ${
                      active ? 'bg-sky-50 border-l-4 border-sky-700' : 'hover:bg-white'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-extrabold text-slate-900 truncate">
                        {t.title}
                      </span>
                      <span className="text-[10px] text-slate-500">{t.lastTime}</span>
                    </div>
                    <p
                      className={`text-[11px] truncate mt-0.5 ${
                        t.isTyping ? 'text-emerald-700 font-extrabold italic' : 'text-slate-600'
                      }`}
                    >
                      {t.lastText}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-8 flex flex-col min-h-[420px] max-h-[78vh] overflow-hidden">
            <div className="p-3 bg-sky-950 text-white flex items-center justify-between shrink-0">
              <div>
                <div className="text-xs font-extrabold">
                  Customer Enquiry &amp; Bargain Chat — {shop?.name || 'Your Shop'}
                </div>
                {buyerTypingInfo ? (
                  <div className="text-[11px] font-extrabold text-emerald-300 animate-pulse">
                    {buyerTypingInfo.senderName} is typing...
                  </div>
                ) : (
                  <div className="text-[10px] text-sky-300">
                    Reply fast to buyer enquiries and click &ldquo;Send Payment Link&rdquo; to close
                    the sale in escrow.
                  </div>
                )}
              </div>

              <div className="relative flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedProdIds.length === 0 && shop?.products?.length > 0) {
                      setSelectedProdIds([shop.products[0].id]);
                      setAgreedTotalInput(String(shop.products[0].price));
                    }
                    setPaymentModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold cursor-pointer"
                >
                  + Send Payment Link
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  className="p-2 rounded-xl bg-sky-900 hover:bg-sky-800 text-white cursor-pointer"
                  title="More Actions"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 top-10 w-64 rounded-2xl bg-white text-slate-900 shadow-xl border py-1.5 z-30">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        if (selectedProdIds.length === 0 && shop?.products?.length > 0) {
                          setSelectedProdIds([shop.products[0].id]);
                          setAgreedTotalInput(String(shop.products[0].price));
                        }
                        setPaymentModalOpen(true);
                      }}
                      className="w-full px-4 py-2.5 text-left text-xs font-extrabold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                    >
                      Process Payment of Product / Cart Catalogue →
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5 bg-slate-50">
              {shopMessages.length === 0 ? (
                <div className="text-center text-xs text-slate-500 py-12">
                  No buyer enquiries yet. Type a welcome message below or wait for customer
                  enquiries to arrive here.
                </div>
              ) : (
                shopMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-[82%] p-3 rounded-2xl text-xs ${
                      m.sender === 'seller'
                        ? 'ml-auto bg-sky-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="text-[10px] font-extrabold opacity-80 mb-0.5">
                      {m.senderName || (m.sender === 'seller' ? shop?.name : 'Buyer')}
                    </div>

                    {m.type === 'product_enquiry' && m.product ? (
                      <div className="space-y-1.5 min-w-[230px]">
                        <div className="flex items-center justify-between border-b pb-1 gap-2">
                          <span className="font-extrabold text-sky-900">
                            🏷️ Enquiry: {m.product.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProdIds([m.product.id]);
                              setAgreedTotalInput(String(m.product.price || ''));
                              setPaymentModalOpen(true);
                            }}
                            className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer shrink-0"
                          >
                            Send Pay Link
                          </button>
                        </div>
                        <div className="text-[11px] font-bold text-slate-700">
                          Listed: {formatKES(m.product.price)}
                        </div>
                        <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                      </div>
                    ) : m.type === 'cart_catalogue' ? (
                      <div className="space-y-1.5 min-w-[230px]">
                        <div className="flex items-center justify-between border-b pb-1">
                          <span className="font-extrabold text-emerald-800">
                            🛒 {m.buyerName}&apos;s Cart Catalogue
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProdIds((m.items || []).map((i) => i.id));
                              setAgreedTotalInput(
                                String(m.proposedOffer || m.subtotal || '')
                              );
                              setPaymentModalOpen(true);
                            }}
                            className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer"
                          >
                            Process Payment
                          </button>
                        </div>
                        {(m.items || []).map((it) => (
                          <div key={it.id} className="flex justify-between gap-3 text-[11px]">
                            <span>
                              {it.qty}x {it.name}
                            </span>
                            <span className="font-bold">{formatKES(it.lineTotal)}</span>
                          </div>
                        ))}
                        <div className="pt-1 border-t flex justify-between font-extrabold">
                          <span>Catalogue Subtotal:</span>
                          <span>{formatKES(m.subtotal)}</span>
                        </div>
                        {m.proposedOffer && (
                          <div className="p-1.5 rounded bg-amber-50 border border-amber-200 font-extrabold text-amber-950">
                            Buyer Proposed Offer: {formatKES(m.proposedOffer)}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                    )}

                    <div className="flex items-center justify-end gap-1.5 text-[9px] mt-1">
                      <span className="opacity-75">{m.time}</span>
                      {m.sender === 'seller' && (
                        <span
                          title={m.read ? 'Read by Buyer' : 'Delivered to Buyer'}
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
                ))
              )}

              {buyerTypingInfo && (
                <div className="max-w-[65%] p-2.5 rounded-2xl bg-white border border-sky-200 text-xs text-sky-900 font-bold italic flex items-center gap-2">
                  <span>{buyerTypingInfo.senderName} is typing...</span>
                </div>
              )}
            </div>

            <div className="px-3 pt-2 pb-1 bg-white border-t flex gap-1.5 overflow-x-auto shrink-0">
              {[
                'Yes! All pack sizes are in stock right now.',
                'Offer accepted! Sending your M-Pesa escrow payment link now.',
                'We can deliver today within 1–2 hours.',
                'Can we meet halfway on that offer?'
              ].map((quickReply) => (
                <button
                  key={quickReply}
                  type="button"
                  onClick={() => {
                    setReplyText(quickReply);
                    if (onNotifyTyping && currentThreadId) onNotifyTyping(currentThreadId);
                  }}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {quickReply}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!replyText.trim() || !currentThreadId) return;
                onSendChat(currentThreadId, replyText.trim());
                setReplyText('');
              }}
              className="p-3 border-t border-slate-200 flex gap-2 bg-white shrink-0"
            >
              <input
                value={replyText}
                onChange={(e) => {
                  setReplyText(e.target.value);
                  if (onNotifyTyping && currentThreadId) {
                    onNotifyTyping(currentThreadId);
                  }
                }}
                placeholder="Type your reply & discuss prices with the buyer..."
                className="flex-1 px-3.5 py-2.5 text-xs border-2 border-slate-300 focus:border-sky-700 outline-none rounded-xl bg-white text-slate-900"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                Send
              </button>
            </form>
          </div>

          {paymentModalOpen && (
            <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs">
                <div className="flex justify-between items-center border-b pb-2.5">
                  <h4 className="text-sm font-extrabold">
                    Send Custom Escrow Payment Link to Buyer
                  </h4>
                  <button
                    type="button"
                    onClick={() => setPaymentModalOpen(false)}
                    className="font-bold text-slate-500 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Select the products, enter the agreed final price, and push the payment link into
                  the buyer&apos;s chat.
                </p>

                <div className="max-h-36 overflow-y-auto border rounded-xl divide-y">
                  {(shop?.products || []).map((p) => {
                    const checked = selectedProdIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="p-2.5 flex items-center justify-between text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2 font-bold">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedProdIds((prev) =>
                                e.target.checked
                                  ? [...prev, p.id]
                                  : prev.filter((id) => id !== p.id)
                              )
                            }
                          />
                          <span>{p.name}</span>
                        </span>
                        <span className="font-extrabold">{formatKES(p.price)}</span>
                      </label>
                    );
                  })}
                </div>

                <input
                  type="number"
                  value={agreedTotalInput}
                  onChange={(e) => setAgreedTotalInput(e.target.value)}
                  placeholder="Agreed Total Price (KES) *"
                  className="w-full px-3 py-2 text-xs border rounded-lg font-extrabold"
                />
                <input
                  type="password"
                  maxLength={4}
                  value={reqPinInput}
                  onChange={(e) => setReqPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter Seller 4-Digit Login PIN *"
                  className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    const picked = (shop?.products || [])
                      .filter((p) => selectedProdIds.includes(p.id))
                      .map((p) => ({
                        id: p.id,
                        name: p.name,
                        qty: 1,
                        lineTotal: Number(agreedTotalInput) || p.price
                      }));
                    onPushPaymentRequest(
                      currentThreadId,
                      picked,
                      Number(agreedTotalInput),
                      reqPinInput
                    );
                    setReqPinInput('');
                    setPaymentModalOpen(false);
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  Send Payment Link to Buyer
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PAID ORDERS & MANDATORY RIDER / HANDOFF LOGGING */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
              No orders yet.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-extrabold">
                    <span>
                      {ord.id} •{' '}
                      {ord.isDirectOffEscrow
                        ? 'Direct Paybill Order'
                        : `Seller Net: ${formatKES(ord.sellerNetPayout)}`}{' '}
                      ({ord.buyerName})
                    </span>
                    {ord.deliveryModeLabel && (
                      <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 text-[10px]">
                        {ord.deliveryModeLabel}
                      </span>
                    )}
                  </div>
                  <div className="text-slate-600">{ord.paymentMethod}</div>
                  <div>
                    <strong>Location:</strong> {ord.deliveryLocation} • <strong>Phone:</strong>{' '}
                    {ord.arrivalPhone}
                  </div>
                  {ord.riderDispatchInfo && (
                    <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 font-bold mt-1">
                      🏍️ Logged Rider / Handoff: {ord.riderDispatchInfo.riderName} (
                      {ord.riderDispatchInfo.riderPhone}) • Plate/Waybill:{' '}
                      {ord.riderDispatchInfo.riderPlate}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(ord.status === 'NEW_PAID_ORDER' ||
                    ord.status === 'SCHEDULED_FOR_OPENING' ||
                    ord.status === 'DIRECT_SELLER_ORDER') && (
                    <button
                      type="button"
                      onClick={() => {
                        setDispatchOrderTarget(ord);
                        setRiderNameInput('');
                        setRiderPhoneInput('');
                        setRiderPlateInput('');
                      }}
                      className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      {ord.deliveryMode === 'BUYER_DISPATCH'
                        ? 'Log Buyer Rider Pickup & Dispatch'
                        : 'Log Rider & Start Delivery'}
                    </button>
                  )}
                  {ord.status === 'IN_TRANSIT' && (
                    <button
                      type="button"
                      onClick={() => onAdvanceOrder(ord.id, 'ARRIVED_AWAITING_RECEIPT')}
                      className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Arrived — Notify Buyer ({ord.arrivalPhone})
                    </button>
                  )}
                  <span className="px-3 py-2 rounded-xl bg-slate-100 text-xs font-extrabold">
                    {ord.status.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            ))
          )}

          {dispatchOrderTarget && (
            <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (
                    !riderNameInput.trim() ||
                    !riderPhoneInput.trim() ||
                    !riderPlateInput.trim()
                  ) {
                    return;
                  }
                  const dispatchDetails = {
                    riderName: riderNameInput.trim(),
                    riderPhone: riderPhoneInput.trim(),
                    riderPlate: riderPlateInput.trim().toUpperCase(),
                    loggedAt: new Date().toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    })
                  };
                  onAdvanceOrder(dispatchOrderTarget.id, 'IN_TRANSIT', dispatchDetails);
                  if (onSendChat && shop?.id) {
                    onSendChat(shop.id, {
                      type: 'rider_dispatch_notice',
                      text: `🏍️ Order ${dispatchOrderTarget.id} Dispatched (${
                        dispatchOrderTarget.deliveryModeLabel || 'Delivery'
                      }) — Rider: ${dispatchDetails.riderName} (${
                        dispatchDetails.riderPhone
                      }), Plate/Waybill: ${dispatchDetails.riderPlate}.`
                    });
                  }
                  setDispatchOrderTarget(null);
                }}
                className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs"
              >
                <div className="flex justify-between items-center border-b pb-2.5">
                  <h4 className="text-sm font-extrabold">
                    {dispatchOrderTarget.deliveryMode === 'BUYER_DISPATCH'
                      ? 'Log Buyer-Chosen Rider Handoff'
                      : 'Log Seller-Chosen Rider Dispatch'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setDispatchOrderTarget(null)}
                    className="font-bold text-slate-500 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <p className="text-[11px] text-slate-600">
                  {dispatchOrderTarget.deliveryMode === 'BUYER_DISPATCH'
                    ? 'Record the details of the rider sent by the buyer before handing over the package at your counter.'
                    : 'Record your rider or courier details before handoff so transit accountability is logged.'}
                </p>

                <input
                  required
                  value={riderNameInput}
                  onChange={(e) => setRiderNameInput(e.target.value)}
                  placeholder="Rider / Courier Full Name *"
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
                <input
                  required
                  value={riderPhoneInput}
                  onChange={(e) => setRiderPhoneInput(e.target.value)}
                  placeholder="Rider Phone Number (+2547...) *"
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
                <input
                  required
                  value={riderPlateInput}
                  onChange={(e) => setRiderPlateInput(e.target.value.toUpperCase())}
                  placeholder="Bike Number Plate or Courier Waybill (e.g. KMFZ 419B) *"
                  className="w-full px-3 py-2 border rounded-xl font-mono font-extrabold"
                />

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-600 text-white font-extrabold cursor-pointer"
                >
                  Confirm Rider Log &amp; Mark In Transit
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: AUDIT */}
      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border p-5 space-y-2 text-xs">
          <h4 className="font-extrabold">Unified Online &amp; Physical Stock Audit Ledger</h4>
          {auditLogs.length === 0 ? (
            <p className="text-slate-500">No sales or stock changes yet.</p>
          ) : (
            auditLogs.map((l) => (
              <div key={l.id} className="py-2 border-b flex justify-between">
                <div>
                  <strong>{l.productName}</strong> •{' '}
                  <span className="text-slate-500">
                    {l.time} • {l.note}
                  </span>
                </div>
                <div className="font-extrabold">
                  {l.qtyDelta > 0 ? `+${l.qtyDelta}` : l.qtyDelta} units
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 5: SELLER WALLET */}
      {tab === 'wallet' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border p-5 space-y-3">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
              <div className="text-xs font-extrabold text-amber-900">
                Paid — Not Yet Cleared (Escrow Locked)
              </div>
              <div className="text-xl font-extrabold text-amber-950">
                {formatKES(lockedBalance)}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs font-extrabold text-emerald-900">
                Cleared &amp; Ready for Withdrawal
              </div>
              <div className="text-xl font-extrabold text-emerald-950">
                {formatKES(clearedBalance)}
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border p-5 space-y-3 h-fit">
            <h4 className="text-sm font-extrabold">
              Withdraw Cleared Funds (4-Digit Wallet PIN Required)
            </h4>
            <input
              type="number"
              value={wdAmt}
              onChange={(e) => setWdAmt(e.target.value)}
              placeholder="Amount (KES)"
              className="w-full px-3 py-2 text-xs border rounded-lg font-extrabold"
            />
            <input
              type="password"
              maxLength={4}
              value={wdPin}
              onChange={(e) => setWdPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 4-Digit Wallet PIN"
              className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
            />
            <button
              type="button"
              onClick={() => {
                onWithdrawCleared(Number(wdAmt), wdPin);
                setWdAmt('');
                setWdPin('');
              }}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
            >
              Authorize Withdrawal
            </button>
          </div>
        </div>
      )}
    </main>
  );
}