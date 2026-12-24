import React, { useState, useRef, useEffect, useMemo } from 'react';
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
  Truck,
  Tag,
  Percent,
  CheckSquare,
  ScanLine,
  Package,
  PlusCircle,
  Briefcase,
  X,
  Receipt,
  Bell
} from 'lucide-react';
import { formatKES } from '../lib/formatters.js';
import WhatsAppChatBox from '../components/WhatsAppChatBox.jsx';
import NotificationsCenter from '../components/NotificationsCenter.jsx';

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MAX_REEL_BYTES = 1024 * 1024 * 1024; // 1GB

export function detectGeneralProductCategory(nameStr = '', descStr = '') {
  const text = `${nameStr} ${descStr}`.toLowerCase();
  if (!text.trim()) return '';
  if (/\b(?:rice|mchele|pishori|biryani|basmati|bismati|sindano|daawat|pearl)\b/.test(text)) return 'Rice';
  if (/\b(?:beans?|maharagwe|rosecoco|nyayo|wairimu|yellow\s*beans|red\s*kidney)\b/.test(text)) return 'Beans';
  if (/\b(?:green\s*grams?|ndengu|lentils?|kamande|peas|njahi)\b/.test(text)) return 'Lentils & Green Grams';
  if (/\b(?:tissue|toilet\s*paper|serviette|paper\s*towel|hanan|hannan|toilex|rosy)\b/.test(text)) return 'Tissue Papers';
  if (/\b(?:cooking\s*oil|elianto|fresh\s*fri|rina|salit|mafuta|vegetable\s*oil|sunflower\s*oil)\b/.test(text)) return 'Cooking Oil';
  if (/\b(?:maize\s*flour|maize\s*meal|soko|pembe|jogoo|hostess|unga\s*wa\s*ugali)\b/.test(text)) return 'Maize Flour';
  if (/\b(?:wheat\s*flour|chapati\s*flour|exe|ajab|atta|baking\s*flour)\b/.test(text)) return 'Wheat Flour';
  if (/\b(?:sugar|sukari|kabras|mumias|butali|nzoia)\b/.test(text)) return 'Sugar';
  if (/\b(?:salt|chumvi|kensalt|kaysalt)\b/.test(text)) return 'Salt';
  if (/\b(?:milk|maziwa|brookside|tuzo|ilama|fresh\s*milk|lala)\b/.test(text)) return 'Milk';
  if (/\b(?:bread|mkate|supaloaf|broadways|festive)\b/.test(text)) return 'Bread';
  if (/\b(?:tea|majani|ketepa|fahari|coffee|nescafe|dormans)\b/.test(text)) return 'Tea & Coffee';
  if (/\b(?:soda|juice|water|minute\s*maid|del\s*monte|dasani|keringet|aquamist)\b/.test(text)) return 'Beverages & Water';
  if (/\b(?:soap|detergent|omo|ariel|sunlight|jamaa|menengai|bleach|jik|persil|toss)\b/.test(text)) return 'Soaps & Detergents';
  if (/\b(?:phone|charger|cable|earphone|airpod|laptop|tv|speaker|battery|bulb|extension)\b/.test(text)) return 'Electronics';
  if (/\b(?:shoe|sneaker|shirt|dress|trouser|jacket|bag|skirt|blouse)\b/.test(text)) return 'Clothing & Shoes';
  return '';
}

function compressPhotoForVision(file, maxDim = 768, quality = 0.78) {
  return new Promise((resolve) => {
    if (!file) return resolve('');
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
  mode = 'seller', // 'seller' | 'provider'
  identity = '',
  shop,
  sellerAccount,
  onSaveShop,
  onAddProduct,
  onUpdateProduct,
  onBulkUpdateProducts,
  onDeleteProduct,
  onAdjustStock,
  onSetExactStock,
  chats = {},
  typingByShop = {},
  typingByThread = {},
  navigationTarget = null,
  onNotifyTyping,
  onMarkChatRead,
  onSendChat,
  onPushPaymentRequest,
  onSendReceipt,
  notifications = [],
  onMarkAllNotificationsRead,
  onMarkOneNotificationRead,
  orders = [],
  bookings = [],
  onUpdateBookingStatus,
  onAdvanceOrder,
  auditLogs = [],
  lockedBalance = 0,
  clearedBalance = 0,
  onWithdrawCleared,
  onTriggerSuccessRedirect
}) {
  const isProvider =
    mode === 'provider' ||
    shop?.providerType === 'service' ||
    sellerAccount?.accountType === 'service';

  const [tab, setTab] = useState(isProvider ? 'services' : 'studio');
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

  const [entryMode, setEntryMode] = useState('photo');
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [sellerInventoryCategoryFilter, setSellerInventoryCategoryFilter] = useState('ALL');
  const [prodDescriptionText, setProdDescriptionText] = useState('');
  const [prodVariants, setProdVariants] = useState([]);
  const [prodDeliveryText, setProdDeliveryText] = useState('Free delivery within town, Buyer caters outside');
  const [prodStockTier, setProdStockTier] = useState('large');
  const [prodStock, setProdStock] = useState('40');
  const [prodImage, setProdImage] = useState('');
  const [prodVideoUrl, setProdVideoUrl] = useState('');
  const [prodVideoCaption, setProdVideoCaption] = useState('');
  const [isScanningPhoto, setIsScanningPhoto] = useState(false);
  const [photoScanBanner, setPhotoScanBanner] = useState('');

  const [srvName, setSrvName] = useState('');
  const [srvCategory, setSrvCategory] = useState('Hotel / Room');
  const [srvPrice, setSrvPrice] = useState('');
  const [srvDuration, setSrvDuration] = useState('Per Night / Session');
  const [srvDescription, setSrvDescription] = useState('');
  const [srvImage, setSrvImage] = useState('');
  const [srvDiscountPct, setSrvDiscountPct] = useState('');
  const [srvDiscountReason, setSrvDiscountReason] = useState('');
  const [srvDiscountEndsAt, setSrvDiscountEndsAt] = useState('');
  const [serviceFilterCategory, setServiceFilterCategory] = useState('ALL');

  const [firstDiscountPct, setFirstDiscountPct] = useState('');
  const [firstDiscountReason, setFirstDiscountReason] = useState('');
  const [firstDiscountEndsAt, setFirstDiscountEndsAt] = useState('');

  const [stockDeltas, setStockDeltas] = useState({});

  const [editingPriceProd, setEditingPriceProd] = useState(null);
  const [editBasePrice, setEditBasePrice] = useState('');
  const [editDiscountPct, setEditDiscountPct] = useState('');
  const [editOriginalPrice, setEditOriginalPrice] = useState('');
  const [editDiscountReason, setEditDiscountReason] = useState('');
  const [editDiscountEndsAt, setEditDiscountEndsAt] = useState('');
  const [editTiersList, setEditTiersList] = useState([]);

  const [bulkSelectedProdIds, setBulkSelectedProdIds] = useState([]);
  const [bulkScope, setBulkScope] = useState(isProvider ? 'services' : 'products');
  const [bulkDiscountPct, setBulkDiscountPct] = useState('20');
  const [bulkDiscountReason, setBulkDiscountReason] = useState('Promo Offer');
  const [bulkDiscountEndsAt, setBulkDiscountEndsAt] = useState('');

  const [addingSizeToProd, setAddingSizeToProd] = useState(null);
  const [extraSizeLabel, setExtraSizeLabel] = useState('');
  const [extraSizePrice, setExtraSizePrice] = useState('');
  const [extraSizeImage, setExtraSizeImage] = useState('');
  const [isScanningExtraSize, setIsScanningExtraSize] = useState(false);

  const [videoModalProd, setVideoModalProd] = useState(null);
  const [modalVideoUrl, setModalVideoUrl] = useState('');
  const [modalVideoCaption, setModalVideoCaption] = useState('');

  const [activeThreadId, setActiveThreadId] = useState('');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedProdIds, setSelectedProdIds] = useState([]);
  const [agreedTotalInput, setAgreedTotalInput] = useState('');
  const [reqPinInput, setReqPinInput] = useState('');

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
  const srvPhotoRef = useRef(null);
  const recognitionRef = useRef(null);
  const deliveryRecognitionRef = useRef(null);

  useEffect(() => {
    if (!navigationTarget) return;
    if (navigationTarget.shopId) setActiveThreadId(navigationTarget.shopId);
    if (navigationTarget.tab) setTab(navigationTarget.tab);
  }, [navigationTarget]);

  const allItems = useMemo(() => shop?.products || [], [shop?.products]);
  const sellerServices = useMemo(() => allItems.filter((p) => p.itemType === 'service'), [allItems]);
  const sellerProducts = useMemo(() => allItems.filter((p) => p.itemType !== 'service'), [allItems]);

  const mergedTyping = useMemo(() => {
    const out = { ...(typingByThread || {}) };
    Object.entries(typingByShop || {}).forEach(([k, v]) => {
      if (v) out[k] = { active: true, role: v.role, senderName: v.senderName };
    });
    return out;
  }, [typingByThread, typingByShop]);

  const chatThreads = useMemo(() => {
    const keys = Object.keys(chats || {});
    return keys.map((tid) => {
      const msgs = chats[tid] || [];
      const buyerMsg = [...msgs].reverse().find((m) => m.senderRole === 'buyer' || m.sender === 'buyer');
      return {
        id: tid,
        title: buyerMsg?.senderName || `Customer • ${tid.slice(-4)}`,
        subtitle: `${isProvider ? 'Service Provider' : 'Seller'} Account`,
        phone: buyerMsg?.senderPhone || ''
      };
    });
  }, [chats, isProvider]);

  const currentThreadId = activeThreadId || chatThreads[0]?.id || shop?.id || '';
  const unreadNotifications = notifications.filter(
    (n) => !n.read && (n.audience === mode || n.audience === 'all')
  ).length;

  const handleFileToDataUrl = async (file, setter) => {
    if (!file) return;
    const compressed = await compressPhotoForVision(file, 640, 0.76);
    if (compressed) setter(compressed);
  };

  const handleVideoFileToDataUrl = (file, setter) => {
    if (!file) return;
    if (file.size > MAX_REEL_BYTES) {
      if (onTriggerSuccessRedirect) onTriggerSuccessRedirect('Please pick a video under 1GB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result) setter(String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  const handleMainProductPhotoScan = async (file) => {
    if (!file) return;
    setIsScanningPhoto(true);
    setPhotoScanBanner('Reading product details from photo...');
    try {
      const dataUrl = await compressPhotoForVision(file, 800, 0.8);
      if (!dataUrl) return;
      setProdImage(dataUrl);
      const vision = await analyzeImageWithVisionApi(dataUrl);
      const detectedName = String(vision?.productName || '').trim();
      const detectedQty = String(vision?.quantitySize || '').trim();
      const detectedCat = String(vision?.category || '').trim();
      if (detectedName) setProdName(detectedName);
      const resolvedAutoCat =
        detectGeneralProductCategory(detectedName || prodName, `${detectedQty} ${detectedCat}`) || detectedCat || '';
      if (resolvedAutoCat) setProdCategory(resolvedAutoCat);
      if (detectedQty) {
        setProdVariants((prev) => [
          ...prev,
          { id: `var-${Date.now()}`, size: detectedQty, price: '', image: dataUrl }
        ]);
      }
      setPhotoScanBanner(`Detected: "${detectedName || prodName || 'Product'}"`);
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
      if (vision?.quantitySize) setExtraSizeLabel(vision.quantitySize);
    } finally {
      setIsScanningExtraSize(false);
    }
  };

  const handlePublishService = (e) => {
    e.preventDefault();
    if (!srvName.trim() || Number(srvPrice) <= 0 || !onAddProduct) return;
    const rawPrice = Number(srvPrice);
    const pct = Math.max(0, Math.min(95, Number(srvDiscountPct || 0)));
    const finalPrice = pct > 0 ? Math.max(1, Math.round(rawPrice * (1 - pct / 100))) : rawPrice;
    const hasDiscount = pct > 0 && rawPrice > finalPrice;

    onAddProduct({
      itemType: 'service',
      name: srvName.trim(),
      productCategory: srvCategory,
      price: finalPrice,
      originalPrice: hasDiscount ? rawPrice : undefined,
      discountPercent: hasDiscount ? pct : 0,
      discountLabel: hasDiscount ? `SAVE ${pct}%` : '',
      discountReason: hasDiscount ? srvDiscountReason.trim() : '',
      discountEndsAt: hasDiscount ? srvDiscountEndsAt.trim() : '',
      duration: srvDuration.trim() || 'Per Session',
      conversionNote: `${srvCategory} • ${srvDuration.trim() || 'Per Session'}`,
      description: srvDescription.trim(),
      stock: 999,
      stockTier: 'large',
      image: srvImage
    });
    setSrvName('');
    setSrvPrice('');
    setSrvDescription('');
    setSrvImage('');
    setSrvDiscountPct('');
    setSrvDiscountReason('');
    setSrvDiscountEndsAt('');
  };

  const toggleDay = (day) => setOpenDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  const addVariantRow = () => setProdVariants((prev) => [...prev, { id: `var-${Date.now()}`, size: '', price: '', image: '' }]);
  const updateVariantRow = (id, patch) => setProdVariants((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  const removeVariantRow = (id) => setProdVariants((prev) => prev.filter((v) => v.id !== id));

  const openPriceDiscountModal = (prod) => {
    setEditingPriceProd(prod);
    const activePrice = Number(prod.price || 0);
    const origPrice = Number(prod.originalPrice || activePrice);
    setEditOriginalPrice(String(origPrice));
    setEditBasePrice(String(activePrice));
    setEditDiscountPct(origPrice > activePrice ? String(Math.round(((origPrice - activePrice) / origPrice) * 100)) : '');
    setEditDiscountReason(prod.discountReason || '');
    setEditDiscountEndsAt(prod.discountEndsAt || '');
    setEditTiersList(Array.isArray(prod.sizeTiers) ? prod.sizeTiers : []);
  };

  const handleEditPctChange = (pctRaw) => {
    setEditDiscountPct(pctRaw);
    const pct = Math.max(0, Math.min(95, Number(pctRaw || 0)));
    const baseOrig = Math.max(1, Number(editOriginalPrice || editingPriceProd?.price || 0));
    if (pct > 0) {
      setEditOriginalPrice(String(baseOrig));
      setEditBasePrice(String(Math.max(1, Math.round(baseOrig * (1 - pct / 100)))));
    }
  };

  const handleSavePriceDiscount = (e) => {
    e.preventDefault();
    if (!editingPriceProd || !onUpdateProduct) return;
    const newBase = Math.max(1, Number(editBasePrice || editingPriceProd.price || 0));
    const origNum = Number(editOriginalPrice || 0);
    const hasValidDiscount = origNum > newBase;
    const pct = hasValidDiscount ? Math.round(((origNum - newBase) / origNum) * 100) : 0;

    onUpdateProduct(editingPriceProd.id, {
      price: newBase,
      originalPrice: hasValidDiscount ? origNum : undefined,
      discountPercent: pct,
      discountLabel: pct > 0 ? `SAVE ${pct}%` : '',
      discountReason: hasValidDiscount ? editDiscountReason.trim() : '',
      discountEndsAt: hasValidDiscount ? editDiscountEndsAt.trim() : ''
    });
    setEditingPriceProd(null);
  };

  const scopedBulkItems = useMemo(() => {
    if (bulkScope === 'services') return sellerServices;
    if (bulkScope === 'products') return sellerProducts;
    return allItems;
  }, [bulkScope, allItems, sellerServices, sellerProducts]);

  const handleApplyBulkDiscount = (e) => {
    e.preventDefault();
    const pct = Math.max(0, Math.min(95, Number(bulkDiscountPct || 0)));
    const targetIds = bulkSelectedProdIds.length > 0 ? bulkSelectedProdIds : scopedBulkItems.map((p) => p.id);
    if (targetIds.length === 0 || !onBulkUpdateProducts) return;
    onBulkUpdateProducts(targetIds, (prod) => {
      const baseOrig = Number(prod.originalPrice || prod.price || 0);
      if (pct <= 0) return { ...prod, price: baseOrig, originalPrice: undefined, discountLabel: '' };
      const next = Math.max(1, Math.round(baseOrig * (1 - pct / 100)));
      return {
        ...prod,
        price: next,
        originalPrice: baseOrig > next ? baseOrig : undefined,
        discountLabel: `SAVE ${pct}%`,
        discountReason: bulkDiscountReason.trim(),
        discountEndsAt: bulkDiscountEndsAt.trim()
      };
    });
  };

  const handleSaveExtraSizeOption = (e) => {
    e.preventDefault();
    if (!addingSizeToProd || !extraSizeLabel.trim() || Number(extraSizePrice) <= 0 || !onUpdateProduct) return;
    const existing = Array.isArray(addingSizeToProd.sizeTiers) ? addingSizeToProd.sizeTiers : [];
    const nextTiers = [...existing, { size: extraSizeLabel.trim(), price: Number(extraSizePrice), image: extraSizeImage }];
    onUpdateProduct(addingSizeToProd.id, {
      sizeTiers: nextTiers,
      conversionNote: nextTiers.map((t) => `${t.size} @ ${formatKES(t.price)}`).join(' • ')
    });
    setAddingSizeToProd(null);
    setExtraSizeLabel('');
    setExtraSizePrice('');
    setExtraSizeImage('');
  };

  const handlePinRealShopLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setPinningShopLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
          );
          const data = await res.json();
          const addr = data?.address || {};
          const town = addr.city || addr.town || addr.county || '';
          if (town) setArea(town);
          setAddress([addr.road, town].filter(Boolean).join(', ') || 'Pinned Location');
        } finally {
          setPinningShopLocation(false);
        }
      },
      () => setPinningShopLocation(false)
    );
  };

  const handleToggleDeliveryVoice = () => {
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) return;
    if (isRecordingDeliveryVoice) {
      deliveryRecognitionRef.current?.stop();
      setIsRecordingDeliveryVoice(false);
      return;
    }
    const rec = new SR();
    rec.lang = 'en-KE';
    rec.onstart = () => { setIsRecordingDeliveryVoice(true); setDeliveryVoiceStatus('Listening...'); };
    rec.onresult = (ev) => setProdDeliveryText(ev.results[0][0].transcript);
    rec.onend = () => { setIsRecordingDeliveryVoice(false); setDeliveryVoiceStatus(''); };
    deliveryRecognitionRef.current = rec;
    rec.start();
  };

  const handleToggleVoiceRecord = () => {
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) return;
    if (isRecordingVoice) {
      recognitionRef.current?.stop();
      setIsRecordingVoice(false);
      return;
    }
    const rec = new SR();
    rec.lang = 'en-KE';
    rec.onstart = () => { setIsRecordingVoice(true); setVoiceStatus('Listening...'); };
    rec.onresult = (ev) => {
      const txt = ev.results[0][0].transcript;
      setVoiceTranscript(txt);
      setProdDescriptionText(txt);
    };
    rec.onend = () => { setIsRecordingVoice(false); setVoiceStatus(''); };
    recognitionRef.current = rec;
    rec.start();
  };

  const activeDiscountedCount = allItems.filter((p) => Number(p.originalPrice || 0) > Number(p.price || 0)).length;

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-[#3b7a1f]/20 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['services', `Services & Menu (${sellerServices.length})`],
            ['studio', `Catalogue & Discounts (${sellerProducts.length})`],
            ['reels', '▶ Reels (Max 1GB)'],
            ['profile', 'Profile'],
            ['inbox', `WhatsApp Chat (${chatThreads.length})`],
            ['notifications', `Notifications (${unreadNotifications})`],
            ['orders', `Orders (${orders.length})`],
            ['bookings', `Bookings (${bookings.length})`],
            ['audit', 'Audit'],
            ['wallet', `Wallet (${formatKES(clearedBalance)})`]
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                tab === id ? 'bg-[#3b7a1f] text-white' : 'text-[#255213] hover:bg-[#e8f4e2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-bold text-[#3b7a1f] px-2 flex items-center gap-1">
          <Briefcase className="w-3.5 h-3.5" /> {identity || (isProvider ? 'Provider' : 'Seller')}
        </span>
      </div>

      {tab === 'services' && (
        <div className="space-y-4">
          <form onSubmit={handlePublishService} className="bg-white rounded-2xl border border-[#3b7a1f]/25 p-5 space-y-3 text-xs max-w-3xl">
            <h3 className="text-base font-extrabold text-[#255213]">Add Service / Hotel Room / Salon / Menu</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input required value={srvName} onChange={(e) => setSrvName(e.target.value)} placeholder="Service Name *" className="px-3 py-2 border rounded-xl font-bold" />
              <select value={srvCategory} onChange={(e) => setSrvCategory(e.target.value)} className="px-3 py-2 border rounded-xl bg-white font-bold text-[#255213]">
                <option value="Hotel / Room">Hotel / Room / Airbnb</option>
                <option value="Restaurant / Menu">Restaurant / Menu</option>
                <option value="Salon / Barber / Spa">Salon / Barber / Spa</option>
                <option value="Plumbing / Electrical">Plumbing / Electrical</option>
                <option value="Other Service">Other Service</option>
              </select>
              <input required type="number" value={srvPrice} onChange={(e) => setSrvPrice(e.target.value)} placeholder="Price (KES) *" className="px-3 py-2 border rounded-xl font-extrabold" />
              <input value={srvDuration} onChange={(e) => setSrvDuration(e.target.value)} placeholder="Per Night / Hour" className="px-3 py-2 border rounded-xl" />
            </div>
            <textarea rows={2} value={srvDescription} onChange={(e) => setSrvDescription(e.target.value)} placeholder="Details..." className="w-full px-3 py-2 border rounded-xl" />
            <div className="p-3 rounded-xl bg-[#f4f9f1] border border-[#3b7a1f]/25 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input type="number" min="0" max="95" value={srvDiscountPct} onChange={(e) => setSrvDiscountPct(e.target.value)} placeholder="Discount %" className="px-2.5 py-2 border rounded-lg bg-white font-extrabold" />
              <input value={srvDiscountReason} onChange={(e) => setSrvDiscountReason(e.target.value)} placeholder="Offer Name" className="px-2.5 py-2 border rounded-lg bg-white" />
              <input value={srvDiscountEndsAt} onChange={(e) => setSrvDiscountEndsAt(e.target.value)} placeholder="Ends?" className="px-2.5 py-2 border rounded-lg bg-white" />
            </div>
            <div className="flex items-center gap-3">
              <input ref={srvPhotoRef} type="file" accept="image/*" onChange={(e) => handleFileToDataUrl(e.target.files?.[0], setSrvImage)} className="hidden" />
              <button type="button" onClick={() => srvPhotoRef.current?.click()} className="px-3.5 py-2 rounded-xl bg-[#e8f4e2] text-[#255213] font-extrabold flex items-center gap-1.5 cursor-pointer">
                <ImageIcon className="w-4 h-4" /> Service Photo
              </button>
              {srvImage && <img src={srvImage} alt="preview" className="w-12 h-12 rounded-xl object-cover" />}
            </div>
            <button type="submit" className="w-full py-3 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">
              Publish Service Live
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {['ALL', ...new Set(sellerServices.map((s) => s.productCategory || 'Other Service'))].map((cat) => (
              <button key={cat} type="button" onClick={() => setServiceFilterCategory(cat)} className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${serviceFilterCategory === cat ? 'bg-[#3b7a1f] text-white' : 'bg-[#e8f4e2] text-[#255213]'}`}>
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
            {sellerServices
              .filter((s) => serviceFilterCategory === 'ALL' || (s.productCategory || 'Other Service') === serviceFilterCategory)
              .map((s) => (
                <div key={s.id} className="bg-white rounded-2xl border border-[#3b7a1f]/20 p-3 flex flex-col justify-between space-y-2">
                  <div>
                    {s.image && <img src={s.image} alt={s.name} className="w-full h-32 object-cover rounded-xl mb-2" />}
                    <div className="font-extrabold text-[#255213]">{s.name}</div>
                    <div className="text-[10px] text-[#3b7a1f]">{s.productCategory} • {s.duration}</div>
                    <div className="text-sm font-extrabold text-[#3b7a1f] mt-1">{formatKES(s.price)}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button type="button" onClick={() => openPriceDiscountModal(s)} className="py-1.5 rounded-lg bg-[#e8f4e2] text-[#255213] font-extrabold text-[10px] cursor-pointer">Discount</button>
                    <button type="button" onClick={() => onDeleteProduct(s.id)} className="py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold text-[10px] cursor-pointer">Remove</button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {tab === 'studio' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              ['catalogue', '1. Catalogue', Package, `${sellerProducts.length} products`],
              ['add', '2. Add Product / AI Scan', PlusCircle, 'Photo & voice'],
              ['discounts', '3. Discounts', Percent, `${activeDiscountedCount} active`]
            ].map(([id, title, Icon, sub]) => (
              <button key={id} type="button" onClick={() => setStudioSection(id)} className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 cursor-pointer ${studioSection === id ? 'bg-[#3b7a1f] text-white border-[#3b7a1f]' : 'bg-white text-[#255213]'}`}>
                <Icon className="w-4 h-4" />
                <div><div className="text-xs font-extrabold">{title}</div><div className="text-[10px] opacity-80">{sub}</div></div>
              </button>
            ))}
          </div>

          {studioSection === 'add' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!prodName.trim()) return;
                onAddProduct({
                  itemType: 'product',
                  name: prodName.trim(),
                  productCategory: prodCategory.trim() || detectGeneralProductCategory(prodName, prodDescriptionText) || 'General Items',
                  price: Number(prodVariants[0]?.price || firstDiscountPct || 100),
                  stock: Number(prodStock || 40),
                  stockTier: prodStockTier,
                  image: prodImage,
                  videoUrl: prodVideoUrl,
                  videoCaption: prodVideoCaption
                });
                setProdName('');
                setStudioSection('catalogue');
              }}
              className="bg-white rounded-2xl border p-5 space-y-3 text-xs max-w-2xl"
            >
              <div className="flex gap-2">
                <input ref={prodCamRef} type="file" accept="image/*" capture="environment" onChange={(e) => handleMainProductPhotoScan(e.target.files?.[0])} className="hidden" />
                <button type="button" onClick={() => prodCamRef.current?.click()} className="px-3 py-2 rounded-xl bg-slate-900 text-white font-extrabold flex items-center gap-1 cursor-pointer">
                  <ScanLine className="w-4 h-4 text-emerald-400" /> AI Scan
                </button>
                <input ref={prodGalRef} type="file" accept="image/*" onChange={(e) => handleMainProductPhotoScan(e.target.files?.[0])} className="hidden" />
                <button type="button" onClick={() => prodGalRef.current?.click()} className="px-3 py-2 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">Upload Photo</button>
                <button type="button" onClick={handleToggleVoiceRecord} className="px-3 py-2 rounded-xl bg-[#e8f4e2] text-[#255213] font-extrabold flex items-center gap-1 cursor-pointer">
                  {isRecordingVoice ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />} Voice
                </button>
              </div>
              {photoScanBanner && <div className="text-[#255213] font-bold">{photoScanBanner}</div>}
              {voiceStatus && <div className="text-[#3b7a1f] font-bold">{voiceStatus} {voiceTranscript}</div>}
              <input required value={prodName} onChange={(e) => setProdName(e.target.value)} placeholder="Product Name *" className="w-full px-3 py-2 border rounded-xl font-bold" />
              <input value={prodCategory} onChange={(e) => setProdCategory(e.target.value)} placeholder="Category" className="w-full px-3 py-2 border rounded-xl" />
              <textarea rows={2} value={prodDescriptionText} onChange={(e) => setProdDescriptionText(e.target.value)} placeholder="Pack sizes & prices" className="w-full px-3 py-2 border rounded-xl" />
              <div className="flex gap-2">
                <button type="button" onClick={addVariantRow} className="px-3 py-1.5 rounded-lg bg-[#e8f4e2] text-[#255213] font-extrabold cursor-pointer">+ Variant</button>
              </div>
              {prodVariants.map((v) => (
                <div key={v.id} className="flex gap-1.5">
                  <input value={v.size} onChange={(e) => updateVariantRow(v.id, { size: e.target.value })} placeholder="Size" className="flex-1 px-2.5 py-1.5 border rounded-lg" />
                  <input type="number" value={v.price} onChange={(e) => updateVariantRow(v.id, { price: e.target.value })} placeholder="KES" className="w-24 px-2 py-1.5 border rounded-lg" />
                  <button type="button" onClick={() => removeVariantRow(v.id)} className="text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
              <div className="p-3 rounded-xl bg-slate-900 text-white space-y-2">
                <label className="text-[11px] font-extrabold text-emerald-300 cursor-pointer block">
                  Reel Video (up to 1GB)
                  <input type="file" accept="video/*" onChange={(e) => handleVideoFileToDataUrl(e.target.files?.[0], setProdVideoUrl)} className="hidden" />
                </label>
                <input value={prodVideoCaption} onChange={(e) => setProdVideoCaption(e.target.value)} placeholder="Reel caption" className="w-full px-3 py-1.5 rounded-lg bg-slate-800 text-white" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">Publish Product</button>
            </form>
          )}

          {studioSection === 'discounts' && (
            <form onSubmit={handleApplyBulkDiscount} className="bg-white rounded-2xl border p-5 space-y-3 text-xs max-w-md">
              <div className="grid grid-cols-3 gap-1.5">
                {[['all', 'All'], ['services', 'Services'], ['products', 'Products']].map(([sc, lbl]) => (
                  <button key={sc} type="button" onClick={() => setBulkScope(sc)} className={`py-1.5 rounded-lg font-extrabold border cursor-pointer ${bulkScope === sc ? 'bg-[#3b7a1f] text-white' : 'bg-[#f4f9f1] text-[#255213]'}`}>
                    {lbl}
                  </button>
                ))}
              </div>
              <input type="number" min="0" max="95" value={bulkDiscountPct} onChange={(e) => setBulkDiscountPct(e.target.value)} className="w-full px-3 py-2 border rounded-xl font-extrabold" />
              <input value={bulkDiscountReason} onChange={(e) => setBulkDiscountReason(e.target.value)} placeholder="Offer Name" className="w-full px-3 py-2 border rounded-xl" />
              <input value={bulkDiscountEndsAt} onChange={(e) => setBulkDiscountEndsAt(e.target.value)} placeholder="End Date" className="w-full px-3 py-2 border rounded-xl" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-600 text-white font-extrabold cursor-pointer">Apply Discount</button>
            </form>
          )}

          {studioSection === 'catalogue' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              {sellerProducts
                .filter((p) => sellerInventoryCategoryFilter === 'ALL' || (p.productCategory || 'General Items') === sellerInventoryCategoryFilter)
                .map((p) => {
                  const delta = Number(stockDeltas[p.id] || 1);
                  return (
                    <div key={p.id} className="bg-white rounded-2xl border p-3.5 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <div className="font-extrabold text-[#255213]">{p.name}</div>
                          <div className="text-[#3b7a1f] font-bold">{formatKES(p.price)} • Stock: {p.stock}</div>
                        </div>
                        <div className="flex gap-1">
                          <button type="button" onClick={() => openPriceDiscountModal(p)} className="px-2 py-1 rounded-lg bg-[#e8f4e2] text-[#255213] font-extrabold cursor-pointer"><Tag className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => setAddingSizeToProd(p)} className="px-2 py-1 rounded-lg bg-slate-100 text-[#255213] font-extrabold cursor-pointer"><Layers className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => onDeleteProduct(p.id)} className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input type="number" min={1} value={delta} onChange={(e) => setStockDeltas({ ...stockDeltas, [p.id]: Number(e.target.value) })} className="w-14 px-2 py-1 border rounded-lg text-center" />
                        <button type="button" onClick={() => onAdjustStock(p.id, -delta)} className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 font-extrabold cursor-pointer">- Sale</button>
                        <button type="button" onClick={() => onAdjustStock(p.id, delta)} className="px-2.5 py-1 rounded-lg bg-[#3b7a1f] text-white font-extrabold cursor-pointer">+ Stock</button>
                        <button type="button" onClick={() => onSetExactStock(p.id, 0, 'out')} className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold cursor-pointer">Out</button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {tab === 'reels' && (
        <div className="bg-white rounded-2xl border p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {allItems.map((p) => (
            <div key={p.id} className="p-3 rounded-xl border bg-[#f4f9f1] space-y-2">
              <div className="font-extrabold text-[#255213]">{p.name}</div>
              {p.videoUrl && <video src={p.videoUrl} controls className="w-full h-40 rounded-lg bg-black" />}
              <button type="button" onClick={() => { setVideoModalProd(p); setModalVideoUrl(p.videoUrl || ''); }} className="w-full py-2 rounded-xl bg-slate-900 text-emerald-300 font-extrabold cursor-pointer">
                Upload Reel (Max 1GB)
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'profile' && (
        <div className="max-w-2xl bg-white rounded-2xl border p-5 space-y-3 text-xs">
          {!isEditingProfile ? (
            <>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {avatar && <img src={avatar} alt="logo" className="w-12 h-12 rounded-xl object-cover" />}
                  <div>
                    <div className="font-extrabold text-sm text-[#255213]">{name || 'Unnamed'}</div>
                    <div className="text-slate-500">{area} • {address}</div>
                  </div>
                </div>
                <button type="button" onClick={() => setIsEditingProfile(true)} className="px-3.5 py-2 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">Edit</button>
              </div>
              <div className="flex gap-2 text-[11px]">
                {sellerAccount?.kycVerified ? <span className="text-[#3b7a1f] font-extrabold flex items-center gap-1"><FileCheck2 className="w-3.5 h-3.5" /> Verified</span> : <span className="text-amber-700 font-extrabold flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5" /> Pending</span>}
              </div>
            </>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); onSaveShop && onSaveShop({ name, area, pinnedAddress: address, description, directPaybillInfo, avatar, scheduleMode, openDays, opensAt, closesAt, tempClosedActive, closedNote, deliveryCostBearer: bearer, deliveryFeeKes: Number(fee) }); setIsEditingProfile(false); }} className="space-y-2.5">
              <div className="flex gap-2">
                <input ref={shopLogoCamRef} type="file" accept="image/*" capture="environment" onChange={(e) => handleFileToDataUrl(e.target.files?.[0], setAvatar)} className="hidden" />
                <button type="button" onClick={() => shopLogoCamRef.current?.click()} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold flex items-center gap-1 cursor-pointer"><Camera className="w-3.5 h-3.5" /> Camera</button>
                <input ref={shopLogoGalRef} type="file" accept="image/*" onChange={(e) => handleFileToDataUrl(e.target.files?.[0], setAvatar)} className="hidden" />
                <button type="button" onClick={() => shopLogoGalRef.current?.click()} className="px-3 py-1.5 rounded-lg border font-bold cursor-pointer">Photo</button>
                <button type="button" onClick={handlePinRealShopLocation} className="px-3 py-1.5 rounded-lg bg-[#e8f4e2] text-[#255213] font-bold cursor-pointer">{pinningShopLocation ? 'Pinning...' : 'Pin Location'}</button>
              </div>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="w-full px-3 py-2 border rounded-xl font-bold" />
              <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Area" className="w-full px-3 py-2 border rounded-xl" />
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address" className="w-full px-3 py-2 border rounded-xl" />
              <input value={directPaybillInfo} onChange={(e) => setDirectPaybillInfo(e.target.value)} placeholder="Paybill / Till" className="w-full px-3 py-2 border rounded-xl" />
              <div className="flex flex-wrap gap-1">
                {ALL_DAYS.map((d) => (
                  <button key={d} type="button" onClick={() => toggleDay(d)} className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer ${openDays.includes(d) ? 'bg-[#3b7a1f] text-white' : 'bg-white'}`}>{d}</button>
                ))}
              </div>
              <div className="flex gap-2">
                <input value={prodDeliveryText} onChange={(e) => setProdDeliveryText(e.target.value)} placeholder="Delivery rule" className="flex-1 px-3 py-2 border rounded-xl" />
                <button type="button" onClick={handleToggleDeliveryVoice} className="px-3 py-2 rounded-xl bg-[#e8f4e2] text-[#255213] font-bold cursor-pointer">{deliveryVoiceStatus || 'Voice'}</button>
              </div>
              <div className="flex gap-2">
                <select value={bearer} onChange={(e) => setBearer(e.target.value)} className="px-3 py-2 border rounded-xl">
                  <option value="buyer">Buyer Pays</option>
                  <option value="seller">Free Delivery</option>
                </select>
                <input type="number" value={fee} onChange={(e) => setFee(e.target.value)} className="w-28 px-3 py-2 border rounded-xl" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">Save</button>
            </form>
          )}
        </div>
      )}

      {tab === 'inbox' && (
        <WhatsAppChatBox
          currentRole={mode}
          threads={chatThreads}
          activeThreadId={currentThreadId}
          onSelectThread={setActiveThreadId}
          messagesByThread={chats}
          typingByThread={mergedTyping}
          onSendMessage={onSendChat}
          onMarkRead={onMarkChatRead}
          onNotifyTyping={onNotifyTyping}
          onOpenBargainLinkModal={() => {
            if (selectedProdIds.length === 0 && allItems.length > 0) {
              setSelectedProdIds([allItems[0].id]);
              setAgreedTotalInput(String(allItems[0].price));
            }
            setPaymentModalOpen(true);
          }}
          onSendReceipt={(tid) => onSendReceipt && onSendReceipt(tid)}
        />
      )}

      {tab === 'notifications' && (
        <NotificationsCenter
          notifications={notifications}
          roleFilter={mode}
          onMarkAllRead={onMarkAllNotificationsRead}
          onMarkOneRead={onMarkOneNotificationRead}
        />
      )}

      {tab === 'orders' && (
        <div className="space-y-3 text-xs">
          {orders.map((ord) => (
            <div key={ord.id} className="bg-white rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-extrabold">{ord.id} • {ord.buyerName} • {formatKES(ord.buyerPaidTotal)}</div>
                <div className="text-slate-600">{ord.status}</div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setDispatchOrderTarget(ord); setRiderNameInput(''); setRiderPhoneInput(''); setRiderPlateInput(''); }} className="px-3 py-1.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold flex items-center gap-1 cursor-pointer">
                  <Truck className="w-3.5 h-3.5" /> Dispatch
                </button>
                {!ord.isDirectOffEscrow && (
                  <button type="button" onClick={() => onAdvanceOrder(ord.id, 'REFUNDED_TO_WALLET')} className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 font-extrabold cursor-pointer">
                    Out of Stock — Refund Wallet
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-3 text-xs">
          {bookings.map((b) => (
            <div key={b.id} className="bg-white rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-extrabold text-[#255213]">{b.id} • {b.serviceName} • {b.date}</div>
                <div className="text-slate-600">{formatKES(b.price)} • {b.status}</div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => onUpdateBookingStatus && onUpdateBookingStatus(b.id, 'CONFIRMED')} className="px-3 py-1.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">Confirm</button>
                <button type="button" onClick={() => onUpdateBookingStatus && onUpdateBookingStatus(b.id, 'REFUNDED')} className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 font-extrabold cursor-pointer">Refund</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border p-5 space-y-2 text-xs">
          {auditLogs.map((l) => (
            <div key={l.id} className="py-2 border-b flex justify-between">
              <span><strong>{l.productName}</strong> • {l.note}</span>
              <span className="font-extrabold text-[#3b7a1f]">{l.qtyDelta}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'wallet' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-white rounded-2xl border p-5 space-y-2">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
              <div className="font-extrabold text-amber-900">Locked Escrow</div>
              <div className="text-xl font-extrabold">{formatKES(lockedBalance)}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#e8f4e2] border border-[#3b7a1f]/25">
              <div className="font-extrabold text-[#255213]">Cleared Balance</div>
              <div className="text-xl font-extrabold">{formatKES(clearedBalance)}</div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border p-5 space-y-3 h-fit">
            <input type="number" value={wdAmt} onChange={(e) => setWdAmt(e.target.value)} placeholder="Amount (KES)" className="w-full px-3 py-2 border rounded-xl font-extrabold" />
            <input type="password" maxLength={4} value={wdPin} onChange={(e) => setWdPin(e.target.value.replace(/\D/g, ''))} placeholder="4-Digit PIN" className="w-full px-3 py-2 border rounded-xl font-mono" />
            <button type="button" onClick={() => { onWithdrawCleared(Number(wdAmt), wdPin); setWdAmt(''); setWdPin(''); }} className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">
              Withdraw to M-Pesa
            </button>
          </div>
        </div>
      )}

      {editingPriceProd && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleSavePriceDiscount} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs">
            <div className="flex justify-between font-extrabold"><span>Discount — {editingPriceProd.name}</span><button type="button" onClick={() => setEditingPriceProd(null)} className="cursor-pointer"><X className="w-4 h-4" /></button></div>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" value={editOriginalPrice} onChange={(e) => setEditOriginalPrice(e.target.value)} className="px-2.5 py-2 border rounded-xl" />
              <input type="number" value={editDiscountPct} onChange={(e) => handleEditPctChange(e.target.value)} className="px-2.5 py-2 border rounded-xl" />
              <input required type="number" value={editBasePrice} onChange={(e) => setEditBasePrice(e.target.value)} className="px-2.5 py-2 border-2 border-[#3b7a1f] rounded-xl font-extrabold" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">Save</button>
          </form>
        </div>
      )}

      {addingSizeToProd && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleSaveExtraSizeOption} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs">
            <h4 className="font-extrabold">Add Size — {addingSizeToProd.name}</h4>
            <label className="px-3 py-2 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-1 cursor-pointer">
              <ImageIcon className="w-3.5 h-3.5" /> {isScanningExtraSize ? 'Scanning...' : 'Size Photo'}
              <input type="file" accept="image/*" onChange={(e) => handleScanExtraSizePhoto(e.target.files?.[0])} className="hidden" />
            </label>
            <input required value={extraSizeLabel} onChange={(e) => setExtraSizeLabel(e.target.value)} placeholder="Size Label *" className="w-full px-3 py-2 border rounded-xl" />
            <input required type="number" value={extraSizePrice} onChange={(e) => setExtraSizePrice(e.target.value)} placeholder="Price (KES) *" className="w-full px-3 py-2 border rounded-xl" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">Save Size</button>
          </form>
        </div>
      )}

      {videoModalProd && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={(e) => { e.preventDefault(); onUpdateProduct(videoModalProd.id, { videoUrl: modalVideoUrl, videoCaption: modalVideoCaption }); setVideoModalProd(null); }} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs">
            <h4 className="font-extrabold">Reel Video — {videoModalProd.name}</h4>
            <input type="file" accept="video/*" onChange={(e) => handleVideoFileToDataUrl(e.target.files?.[0], setModalVideoUrl)} />
            <input value={modalVideoCaption} onChange={(e) => setModalVideoCaption(e.target.value)} placeholder="Caption" className="w-full px-3 py-2 border rounded-xl" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">Save Video</button>
          </form>
        </div>
      )}

      {paymentModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs">
            <div className="flex justify-between font-extrabold"><span>Send Payment Link</span><button type="button" onClick={() => setPaymentModalOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button></div>
            <div className="max-h-36 overflow-y-auto border rounded-xl divide-y">
              {allItems.map((p) => (
                <label key={p.id} className="p-2 flex justify-between cursor-pointer">
                  <span><input type="checkbox" checked={selectedProdIds.includes(p.id)} onChange={() => setSelectedProdIds((prev) => prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id])} className="mr-2" />{p.name}</span>
                  <strong>{formatKES(p.price)}</strong>
                </label>
              ))}
            </div>
            <input type="number" value={agreedTotalInput} onChange={(e) => setAgreedTotalInput(e.target.value)} placeholder="Agreed Price (KES)" className="w-full px-3 py-2 border rounded-xl font-extrabold" />
            <input type="password" maxLength={4} value={reqPinInput} onChange={(e) => setReqPinInput(e.target.value.replace(/\D/g, ''))} placeholder="4-Digit PIN" className="w-full px-3 py-2 border rounded-xl font-mono" />
            <button type="button" onClick={() => { const picked = allItems.filter((p) => selectedProdIds.includes(p.id)).map((p) => ({ id: p.id, name: p.name, qty: 1, lineTotal: Number(agreedTotalInput) || p.price })); onPushPaymentRequest && onPushPaymentRequest(currentThreadId, picked, Number(agreedTotalInput), reqPinInput); setPaymentModalOpen(false); }} className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">Send Link</button>
          </div>
        </div>
      )}

      {dispatchOrderTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={(e) => { e.preventDefault(); onAdvanceOrder(dispatchOrderTarget.id, 'IN_TRANSIT', { riderName: riderNameInput, riderPhone: riderPhoneInput, riderPlate: riderPlateInput }); setDispatchOrderTarget(null); }} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs">
            <h4 className="font-extrabold">Dispatch {dispatchOrderTarget.id}</h4>
            <input required value={riderNameInput} onChange={(e) => setRiderNameInput(e.target.value)} placeholder="Rider Name *" className="w-full px-3 py-2 border rounded-xl" />
            <input required value={riderPhoneInput} onChange={(e) => setRiderPhoneInput(e.target.value)} placeholder="Rider Phone *" className="w-full px-3 py-2 border rounded-xl" />
            <input required value={riderPlateInput} onChange={(e) => setRiderPlateInput(e.target.value)} placeholder="Plate *" className="w-full px-3 py-2 border rounded-xl" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#3b7a1f] text-white font-extrabold cursor-pointer">Confirm Dispatch</button>
          </form>
        </div>
      )}
    </main>
  );
}