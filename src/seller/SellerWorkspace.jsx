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
  PlusCircle,
  Building2,
  Utensils,
  Scissors,
  Wrench,
  CalendarDays,
  BriefcaseBusiness,
  Paperclip,
  Smile,
  Receipt,
  Share2
} from 'lucide-react';
import { formatKES } from '../lib/formatters.js';
import { WALLET_ACTIONS_ENABLED } from '../lib/financialMode.js';
import { getChatActivityTime, sortChatThreadsByRecent } from '../lib/chatOrdering.js';
import { readChatAttachment } from '../lib/chatAttachments.js';
import { getProductCategory } from '../lib/productTaxonomy.js';
import EmojiPicker from 'emoji-picker-react';
import VoiceCallControl from '../components/VoiceCallControl.jsx';
import VoiceNoteRecorder from '../components/VoiceNoteRecorder.jsx';

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function detectGeneralProductCategory(nameStr = '', descStr = '') {
  if (!`${nameStr} ${descStr}`.trim()) return '';
  return getProductCategory({ name: nameStr, description: descStr });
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
  onDeleteChatMessage,
  onIssueOrderReceipt,
  onPushPaymentRequest,
  orders,
  onAdvanceOrder,
  auditLogs,
  lockedBalance,
  clearedBalance,
  onWithdrawCleared,
  onTriggerSuccessRedirect,
  services = [],
  serviceBookings = [],
  onSaveServiceProvider,
  onUpdateServiceBooking,
  notify = () => {}
}) {
  const [tab, setTab] = useState('studio');
  const [manualShareLink, setManualShareLink] = useState('');
  const [providerSection, setProviderSection] = useState('overview');
  const [providerName, setProviderName] = useState(sellerAccount?.displayName || '');
  const [providerType, setProviderType] = useState('service');
  const [providerArea, setProviderArea] = useState(sellerAccount?.location || '');
  const [providerPhone, setProviderPhone] = useState(sellerAccount?.phone || '');
  const [providerDescription, setProviderDescription] = useState(sellerAccount?.description || '');
  const [offeringName, setOfferingName] = useState('');
  const [offeringPrice, setOfferingPrice] = useState('');
  const [offeringDuration, setOfferingDuration] = useState('');
  const [offeringDescription, setOfferingDescription] = useState('');
  const [studioSection, setStudioSection] = useState('catalogue');
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const buildShopShareLink = ({ category = '', productId = '' } = {}) => {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('portal', 'buyer');
    url.searchParams.set('shareShop', shop?.id || '');
    if (category) url.searchParams.set('shareCategory', category);
    if (productId) url.searchParams.set('shareProduct', productId);
    return url.toString();
  };

  const shareShopLink = async (label, options = {}) => {
    if (!shop?.id) {
      notify('Save your shop profile before sharing a link.');
      return;
    }
    const url = buildShopShareLink(options);
    const title = `${shop.name || 'Smart Trolley shop'} — ${label}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: `View ${label} from ${shop.name}.`, url });
        setManualShareLink('');
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setManualShareLink('');
        notify(`${label} link copied. Paste it into WhatsApp or another app.`);
        return;
      }
      setManualShareLink(url);
      notify('Copy the link shown below and paste it into WhatsApp or another app.');
    } catch (error) {
      if (error?.name === 'AbortError') return;
      setManualShareLink(url);
      notify('Could not open sharing or copy automatically. Copy the link shown below.');
    }
  };

  const [name, setName] = useState(shop?.name || sellerAccount?.displayName || '');
  const [area, setArea] = useState(shop?.area || sellerAccount?.location || '');
  const [address, setAddress] = useState(shop?.pinnedAddress || sellerAccount?.location || '');
  const [shopCoordinates, setShopCoordinates] = useState({
    latitude: Number(shop?.latitude) || null,
    longitude: Number(shop?.longitude) || null
  });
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
  const [prodDeliveryText, setProdDeliveryText] = useState(
    'Free delivery within town, Buyer caters outside'
  );
  const [prodStockTier, setProdStockTier] = useState('large');
  const [prodStock, setProdStock] = useState('40');
  const [prodImage, setProdImage] = useState('');
  const [prodVideoUrl, setProdVideoUrl] = useState('');
  const [prodVideoCaption, setProdVideoCaption] = useState('');
  const [isScanningPhoto, setIsScanningPhoto] = useState(false);
  const [photoScanBanner, setPhotoScanBanner] = useState('');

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
  const [bulkDiscountPct, setBulkDiscountPct] = useState('20');
  const [bulkDiscountReason, setBulkDiscountReason] = useState('Black November Offer');
  const [bulkDiscountEndsAt, setBulkDiscountEndsAt] = useState('');

  const [addingSizeToProd, setAddingSizeToProd] = useState(null);
  const [extraSizeLabel, setExtraSizeLabel] = useState('');
  const [extraSizePrice, setExtraSizePrice] = useState('');
  const [extraSizeImage, setExtraSizeImage] = useState('');
  const [isScanningExtraSize, setIsScanningExtraSize] = useState(false);

  const [videoModalProd, setVideoModalProd] = useState(null);
  const [modalVideoUrl, setModalVideoUrl] = useState('');
  const [modalVideoCaption, setModalVideoCaption] = useState('');

  const [activeThreadId, setActiveThreadId] = useState(shop?.id || '');
  const [replyText, setReplyText] = useState('');
  const [replyOfferPrice, setReplyOfferPrice] = useState('');
  const [replyAttachment, setReplyAttachment] = useState(null);
  const [showReplyEmojis, setShowReplyEmojis] = useState(false);
  const [showReplyOffer, setShowReplyOffer] = useState(false);
  const [refundOrderTarget, setRefundOrderTarget] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedProdIds, setSelectedProdIds] = useState([]);
  const [selectedCartItems, setSelectedCartItems] = useState([]);
  const [cartPriceEdits, setCartPriceEdits] = useState({});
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
  const currentBuyerId = String(currentThreadId || '').split('::')[1] || '';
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

  const handleVideoFileToDataUrl = (file, setter) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      if (onTriggerSuccessRedirect) {
        onTriggerSuccessRedirect('Please pick a short video under 15MB.');
      }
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
        detectGeneralProductCategory(detectedName || prodName, `${detectedQty} ${detectedCat}`) ||
        detectedCat ||
        '';
      if (resolvedAutoCat) setProdCategory(resolvedAutoCat);

      if (detectedQty) {
        setProdVariants((prev) => {
          const idx = prev.findIndex((v) => v.size.toLowerCase() === detectedQty.toLowerCase());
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
          `Detected: "${detectedName || prodName || 'Product'}"${
            resolvedAutoCat ? ` • ${resolvedAutoCat}` : ''
          }${detectedQty ? ` • ${detectedQty}` : ''}`
        );
      } else {
        setPhotoScanBanner('Photo attached.');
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
      if (vision?.quantitySize) setExtraSizeLabel(vision.quantitySize);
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
      const calculatedNewPrice =
        Math.max(1, Math.round(baseOrig * (1 - pct / 100) * 100) / 100);
      setEditOriginalPrice(String(baseOrig));
      setEditBasePrice(String(calculatedNewPrice));
      if (editTiersList.length > 0) {
        setEditTiersList((prev) =>
          prev.map((t) => {
            const tierOrig = Math.max(1, Number(t.originalPrice || t.price || 0));
            return {
              ...t,
              originalPrice: String(tierOrig),
              price: String(Math.max(1, Math.round(tierOrig * (1 - pct / 100) * 100) / 100))
            };
          })
        );
      }
    } else if (baseOrig > 0) {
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

  const handleEditBasePriceChange = (priceRaw) => {
    setEditBasePrice(priceRaw);
    const original = Number(editOriginalPrice || 0);
    const price = Number(priceRaw || 0);
    setEditDiscountPct(original > price && original > 0
      ? String(Math.round(((original - price) / original) * 10000) / 100)
      : '');
    if (editTiersList.length > 0) {
      setEditTiersList((previous) =>
        previous.map((tier, index) =>
          index === 0 ? { ...tier, price: priceRaw } : tier
        )
      );
    }
  };

  const handleEditOriginalPriceChange = (originalRaw) => {
    setEditOriginalPrice(originalRaw);
    const original = Number(originalRaw || 0);
    const price = Number(editBasePrice || 0);
    setEditDiscountPct(original > price && original > 0
      ? String(Math.round(((original - price) / original) * 10000) / 100)
      : '');
  };

  const handleSavePriceDiscount = async (e) => {
    e.preventDefault();
    if (!editingPriceProd || !onUpdateProduct) return;

    const newBase = Math.max(1, Number(editBasePrice || editingPriceProd.price || 0));
    const origNum = Number(editOriginalPrice || 0);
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
    const hasValidDiscount = origNum > effectiveFirstPrice;
    const computedPct = hasValidDiscount
      ? Math.round(((origNum - effectiveFirstPrice) / origNum) * 10000) / 100
      : 0;
    const finalBadge = computedPct > 0 ? `SAVE ${computedPct}%` : '';

    const saved = await onUpdateProduct(editingPriceProd.id, {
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
    if (!saved) return;
    setEditingPriceProd(null);
  };

  const handleRemoveSingleDiscount = async (prod) => {
    if (!prod || !onUpdateProduct) return;
    const restoredBase = Number(prod.originalPrice || prod.price || 0);
    const restoredTiers = Array.isArray(prod.sizeTiers)
      ? prod.sizeTiers.map((t) => ({
          ...t,
          price: Number(t.originalPrice || t.price || 0),
          originalPrice: undefined
        }))
      : prod.sizeTiers;

    await onUpdateProduct(prod.id, {
      price: restoredBase,
      originalPrice: undefined,
      discountPercent: 0,
      discountLabel: '',
      discountReason: '',
      discountEndsAt: '',
      sizeTiers: restoredTiers,
      conversionNote:
        restoredTiers?.length > 0
          ? restoredTiers.map((t) => `${t.size} @ ${formatKES(t.price)}`).join(' • ')
          : `${formatKES(restoredBase)}`
    });
  };

  const handleApplyBulkDiscount = async (e) => {
    e.preventDefault();
    const pct = Math.max(0, Math.min(95, Number(bulkDiscountPct || 0)));
    const targetIds =
      bulkSelectedProdIds.length > 0
        ? bulkSelectedProdIds
        : (shop?.products || []).map((p) => p.id);
    if (targetIds.length === 0 || !onBulkUpdateProducts) return;

    await onBulkUpdateProducts(targetIds, (prod) => {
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

  const handleSaveExtraSizeOption = async (e) => {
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

    const saved = await onUpdateProduct(addingSizeToProd.id, {
      sizeTiers: updatedTiers,
      image: addingSizeToProd.image || extraSizeImage || '',
      conversionNote: updatedTiers.map((t) => `${t.size} @ ${formatKES(t.price)}`).join(' • ')
    });
    if (!saved) return;

    setAddingSizeToProd(null);
    setExtraSizeLabel('');
    setExtraSizePrice('');
    setExtraSizeImage('');
  };

  const chatThreadList = (() => {
    const providerId = (services || []).find(
      (provider) => provider.ownerAccountId === sellerAccount?.id
    )?.id;
    const businessId = providerId || shop?.id;
    const purchasedBuyerThreads = (orders || [])
      .filter((order) => order.shopId === shop?.id && order.buyerId)
      .map((order) => `${shop?.id}::${order.buyerId}`);
    const bookedBuyerThreads = (serviceBookings || [])
      .filter((booking) => booking.providerId === providerId && booking.buyerId)
      .map((booking) => `${providerId}::${booking.buyerId}`);
    const keys = new Set(
      [
        shop?.id,
        ...Object.keys(chats || {}).filter(
          (threadId) =>
            threadId === shop?.id ||
            (!!businessId && threadId.startsWith(`${businessId}::`))
        ),
        ...purchasedBuyerThreads,
        ...bookedBuyerThreads
      ].filter(Boolean)
    );
    const threads = Array.from(keys).map((sid) => {
      const msgs = chats[sid] || [];
      const last = msgs[msgs.length - 1];
      const buyerMsg = [...msgs].reverse().find((m) => m.sender === 'buyer');
      const booking = (serviceBookings || []).find(
        (item) => `${item.providerId}::${item.buyerId}` === sid
      );
      const isTyping = typingByShop[sid]?.role === 'buyer';
      return {
        id: sid,
        title:
          buyerMsg?.senderName ||
          booking?.buyerName ||
          (sid === shop?.id ? 'Direct Shop Customers' : `Customer Thread ${sid.slice(-4)}`),
        isTyping,
        lastText: isTyping ? 'Buyer is typing...' : last?.text || 'No messages yet',
        lastTime: last?.time || '',
        lastActivityAt: getChatActivityTime(last),
        count: msgs.length
      };
    });
    return sortChatThreadsByRecent(threads);
  })();

  const handlePinRealShopLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setPinningShopLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          setShopCoordinates({ latitude, longitude });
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
      () => setPinningShopLocation(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleToggleDeliveryVoice = () => {
    if (isRecordingDeliveryVoice) {
      try {
        deliveryRecognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setIsRecordingDeliveryVoice(false);
      return;
    }
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRecognition) return;
    try {
      const rec = new SpeechRecognition();
      rec.lang = 'en-KE';
      rec.interimResults = true;
      rec.continuous = false;

      rec.onstart = () => {
        setIsRecordingDeliveryVoice(true);
        setDeliveryVoiceStatus('Listening...');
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
          setProdDeliveryText(cleaned.charAt(0).toUpperCase() + cleaned.slice(1));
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
      rec.onerror = () => setIsRecordingDeliveryVoice(false);
      rec.onend = () => {
        setIsRecordingDeliveryVoice(false);
        setDeliveryVoiceStatus('');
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
      extractedName = mainPart.slice(0, firstPriceIdx).replace(/[,:-]+$/, '').trim();
      extractedPrices = mainPart.slice(firstPriceIdx).trim();
      if (extractedName) {
        extractedName = extractedName.charAt(0).toUpperCase() + extractedName.slice(1);
        setProdName(extractedName);
        const autoCat = detectGeneralProductCategory(extractedName, extractedPrices);
        if (autoCat && !prodCategory.trim()) setProdCategory(autoCat);
      }
      if (extractedPrices) setProdDescriptionText(extractedPrices);
    } else {
      const words = mainPart.split(' ');
      if (!prodName.trim() && words.length > 0) {
        const guessName = words.slice(0, Math.min(3, words.length)).join(' ');
        extractedName = guessName.charAt(0).toUpperCase() + guessName.slice(1);
        setProdName(extractedName);
      }
      setProdDescriptionText(mainPart);
      const autoCat = detectGeneralProductCategory(extractedName || prodName, mainPart);
      if (autoCat && !prodCategory.trim()) setProdCategory(autoCat);
    }

    const parsedTiers = extractSizeTiersFromText(extractedName, extractedPrices);
    if (parsedTiers.length > 0) syncParsedTiersToVariantRows(parsedTiers);
    if (spokenDelivery) {
      setProdDeliveryText(spokenDelivery.charAt(0).toUpperCase() + spokenDelivery.slice(1));
    }
  };

  const handleToggleVoiceRecord = () => {
    if (isRecordingVoice) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setIsRecordingVoice(false);
      return;
    }
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRecognition) return;
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-KE';
      recognition.interimResults = true;
      recognition.continuous = true;
      let finalCaptured = '';

      recognition.onstart = () => {
        setIsRecordingVoice(true);
        setVoiceTranscript('');
        setVoiceStatus('Listening...');
      };
      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalCaptured += ` ${piece}`;
          else interim += piece;
        }
        const combined = `${finalCaptured} ${interim}`.trim();
        setVoiceTranscript(combined);
        applyVoiceTranscriptToProduct(combined);
      };
      recognition.onerror = () => setIsRecordingVoice(false);
      recognition.onend = () => {
        setIsRecordingVoice(false);
        setVoiceStatus('');
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsRecordingVoice(false);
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
      if (basePrice > 0) tiers.push({ size: 'Standard Unit', price: basePrice, image: '' });
    }

    const pct = Math.max(0, Math.min(95, Number(firstDiscountPct || 0)));
    const discountedTiers =
      pct > 0
        ? tiers.map((t) => {
            const newP = Math.max(1, Math.round(t.price * (1 - pct / 100)));
            return { ...t, originalPrice: t.price > newP ? t.price : undefined, price: newP };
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
    const hasQuantity =
      product.stock !== null &&
      product.stock !== undefined &&
      Number.isFinite(Number(product.stock));
    const n = hasQuantity ? Number(product.stock) : null;
    const tier = hasQuantity
      ? n <= 0
        ? 'out'
        : n <= 5
        ? 'low'
        : n < 25
        ? 'medium'
        : 'large'
      : product.stockTier;
    if (tier === 'out' || (hasQuantity && n <= 0)) {
      return { tier: 'out', label: 'Out of Stock', cls: 'text-rose-600 font-extrabold' };
    }
    if (tier === 'low') {
      return { tier: 'low', label: 'Low Stock', cls: 'text-orange-700 font-extrabold' };
    }
    if (tier === 'medium') {
      return { tier: 'medium', label: 'Medium Stock', cls: 'text-amber-700 font-extrabold' };
    }
    return { tier: 'large', label: 'Large Stock', cls: 'text-[#4d8c32] font-extrabold' };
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

  const sendElectronicReceipt = (order) => {
    if (!order.buyerId || !onIssueOrderReceipt) {
      onTriggerSuccessRedirect?.('Cannot issue receipt: this order is not linked to a buyer account.');
      return;
    }
    void onIssueOrderReceipt(order.id);
  };

  const ownedProvider = (services || []).find(
    (provider) => provider.ownerAccountId === sellerAccount?.id
  );
  const ownedProviderBookings = (serviceBookings || []).filter(
    (booking) => booking.providerId === ownedProvider?.id
  );
  const pendingBookingCount = ownedProviderBookings.filter(
    (booking) => booking.status === 'PENDING_CONFIRMATION' || !booking.status
  ).length;

  const saveProviderProfile = (e) => {
    e?.preventDefault?.();
    if (!providerName.trim() || !providerArea.trim()) {
      if (onTriggerSuccessRedirect) onTriggerSuccessRedirect('Enter your service business name and area.');
      return;
    }
    const provider = {
      ...(ownedProvider || {}),
      id: ownedProvider?.id || `srv-${sellerAccount?.id || 'merchant'}-${Date.now()}`,
      ownerAccountId: sellerAccount?.id || '',
      name: providerName.trim(),
      providerType,
      area: providerArea.trim(),
      phone: providerPhone.trim(),
      description: providerDescription.trim(),
      planKes: 2500,
      verified: ownedProvider?.verified ?? true,
      rating: ownedProvider?.rating ?? 5,
      offerings: ownedProvider?.offerings || [],
      active: ownedProvider?.active !== false
    };
    if (onSaveServiceProvider) onSaveServiceProvider(provider);
    if (onTriggerSuccessRedirect) onTriggerSuccessRedirect('Service provider profile saved!');
  };

  const addProviderOffering = (e) => {
    e?.preventDefault?.();
    if (!offeringName.trim() || Number(offeringPrice) <= 0) {
      if (onTriggerSuccessRedirect) onTriggerSuccessRedirect('Enter an offering name and valid price.');
      return;
    }
    if (!ownedProvider) {
      if (onTriggerSuccessRedirect) onTriggerSuccessRedirect('Save the provider profile first.');
      return;
    }
    const provider = {
      ...ownedProvider,
      offerings: [
        ...(ownedProvider.offerings || []),
        {
          id: `off-${Date.now()}`,
          name: offeringName.trim(),
          price: Number(offeringPrice),
          duration: offeringDuration.trim(),
          description: offeringDescription.trim()
        }
      ]
    };
    if (onSaveServiceProvider) onSaveServiceProvider(provider);
    setOfferingName('');
    setOfferingPrice('');
    setOfferingDuration('');
    setOfferingDescription('');
    if (onTriggerSuccessRedirect) onTriggerSuccessRedirect('Service offering published!');
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['studio', 'Catalogue, Products & Discounts'],
            ['reels', '▶ Reels & Videos'],
            ['profile', 'Shop Profile'],
            ['services', `Services Provider Portal (${pendingBookingCount})`],
            ['inbox', 'Customer Enquiries & Chat'],
            ['orders', `Orders & Dispatch (${orders.length})`],
            ['audit', 'Sales & Stock Audit'],
            ['wallet', 'Seller Wallet (test only)']
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                tab === id ? 'bg-[#4d8c32] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-bold text-[#4d8c32] px-2">
          First 30 Days Free Trial Active
        </span>
      </div>

      {shop && sellerAccount && (
        <div className="flex justify-end rounded-xl bg-[#4d8c32] px-3 py-2">
          <VoiceCallControl
            threadId={currentThreadId}
            selfId={sellerAccount.id}
            peerId={currentBuyerId}
            peerName={
              chatThreadList.find((thread) => thread.id === currentThreadId)?.title || 'Buyer'
            }
            selfName={sellerAccount.displayName || shop.name}
          />
        </div>
      )}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
        {shop && sellerAccount && chatThreadList
          .filter((thread) => thread.id.includes('::') && thread.id !== currentThreadId)
          .map((thread) => {
            const buyerId = thread.id.split('::')[1];
            return (
              <VoiceCallControl
                key={thread.id}
                threadId={thread.id}
                selfId={sellerAccount.id}
                peerId={buyerId}
                peerName={thread.title}
                selfName={sellerAccount.displayName || shop.name}
                listenOnly
              />
            );
          })}
      </div>

      {tab === 'services' && (
        <div className="space-y-4">
          <div className="bg-slate-950 text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BriefcaseBusiness className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base sm:text-lg font-extrabold">Services Provider Mini Portal</h3>
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                Publish services, manage offerings, accept bookings and work with customers.
              </p>
            </div>
            <div className="text-xs font-extrabold bg-emerald-700/40 border border-emerald-500/30 px-3 py-2 rounded-xl">
              KES 2,500/month • 0% commission
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              ['overview', 'Overview'],
              ['listings', 'Listings & Profile'],
              ['bookings', `Bookings (${ownedProviderBookings.length})`]
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setProviderSection(id)}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold ${providerSection === id ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
              >
                {label}
              </button>
            ))}
          </div>

          {providerSection === 'overview' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white border rounded-2xl p-4">
                <div className="text-[11px] font-bold text-slate-500">Active Listings</div>
                <div className="text-2xl font-extrabold text-slate-950">{ownedProvider?.offerings?.length || 0}</div>
              </div>
              <div className="bg-white border rounded-2xl p-4">
                <div className="text-[11px] font-bold text-slate-500">Pending Bookings</div>
                <div className="text-2xl font-extrabold text-amber-700">{pendingBookingCount}</div>
              </div>
              <div className="bg-white border rounded-2xl p-4">
                <div className="text-[11px] font-bold text-slate-500">Total Bookings</div>
                <div className="text-2xl font-extrabold text-emerald-700">{ownedProviderBookings.length}</div>
              </div>
              <div className="sm:col-span-3 bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-wrap justify-between gap-3 items-center">
                <div>
                  <div className="text-sm font-extrabold text-emerald-950">
                    {ownedProvider ? 'Your service provider profile is live' : 'Start your services business'}
                  </div>
                  <div className="text-[11px] text-emerald-800 mt-1">
                    Save a profile, add offerings, then manage customer bookings here.
                  </div>
                </div>
                <button type="button" onClick={() => setProviderSection('listings')} className="px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold">
                  {ownedProvider ? 'Manage Listings' : 'Create Provider Profile'}
                </button>
              </div>
            </div>
          )}

          {providerSection === 'listings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <form onSubmit={saveProviderProfile} className="bg-white border rounded-2xl p-4 space-y-3">
                <div className="font-extrabold text-sm text-slate-950">Provider Profile</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input value={providerName} onChange={(e) => setProviderName(e.target.value)} placeholder="Business / Provider Name *" className="px-3 py-2.5 border rounded-xl text-xs" />
                  <select value={providerType} onChange={(e) => setProviderType(e.target.value)} className="px-3 py-2.5 border rounded-xl text-xs bg-slate-50">
                    <option value="hotel">Hotel / Airbnb / Lodge</option>
                    <option value="restaurant">Restaurant / Cafe / Lounge</option>
                    <option value="salon_spa">Salon / Barber / Spa</option>
                    <option value="service">Local Professional Service</option>
                  </select>
                  <input value={providerArea} onChange={(e) => setProviderArea(e.target.value)} placeholder="Location / Town *" className="px-3 py-2.5 border rounded-xl text-xs" />
                  <input value={providerPhone} onChange={(e) => setProviderPhone(e.target.value)} placeholder="Booking Phone" className="px-3 py-2.5 border rounded-xl text-xs" />
                </div>
                <textarea value={providerDescription} onChange={(e) => setProviderDescription(e.target.value)} placeholder="About your service business" className="w-full px-3 py-2.5 border rounded-xl text-xs min-h-20" />
                <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-950 text-white text-xs font-extrabold">Save Provider Profile</button>
              </form>

              <form onSubmit={addProviderOffering} className="bg-white border rounded-2xl p-4 space-y-3">
                <div className="font-extrabold text-sm text-slate-950">Add Service / Room / Menu / Style</div>
                {!ownedProvider && <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2">Save the provider profile before adding offerings.</div>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input value={offeringName} onChange={(e) => setOfferingName(e.target.value)} placeholder="Offering name *" className="px-3 py-2.5 border rounded-xl text-xs" />
                  <input type="number" min="1" value={offeringPrice} onChange={(e) => setOfferingPrice(e.target.value)} placeholder="Price in KES *" className="px-3 py-2.5 border rounded-xl text-xs" />
                  <input value={offeringDuration} onChange={(e) => setOfferingDuration(e.target.value)} placeholder="Duration / unit" className="sm:col-span-2 px-3 py-2.5 border rounded-xl text-xs" />
                </div>
                <textarea value={offeringDescription} onChange={(e) => setOfferingDescription(e.target.value)} placeholder="Offering description" className="w-full px-3 py-2.5 border rounded-xl text-xs min-h-16" />
                <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold">Publish Offering</button>
              </form>

              {ownedProvider?.offerings?.length > 0 && (
                <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {ownedProvider.offerings.map((offering) => (
                    <div key={offering.id} className="bg-slate-50 border rounded-2xl p-4 flex justify-between gap-3">
                      <div>
                        <div className="text-xs font-extrabold text-slate-950">{offering.name}</div>
                        <div className="text-[11px] text-slate-500 mt-1">{offering.duration || 'Flexible duration'} • {formatKES(offering.price)}</div>
                        {offering.description && <div className="text-[11px] text-slate-600 mt-2">{offering.description}</div>}
                      </div>
                      <span className="text-[10px] font-extrabold text-emerald-700 h-fit px-2 py-1 rounded-full bg-emerald-100">ACTIVE</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {providerSection === 'bookings' && (
            <div className="space-y-3">
              {!ownedProvider ? (
                <div className="bg-white border border-dashed rounded-2xl p-8 text-center text-xs text-slate-500">Create and save a provider profile to receive bookings.</div>
              ) : ownedProviderBookings.length === 0 ? (
                <div className="bg-white border border-dashed rounded-2xl p-8 text-center text-xs text-slate-500">No service bookings yet.</div>
              ) : ownedProviderBookings.map((booking) => (
                <div key={booking.bookingCode} className="bg-white border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-slate-950">{booking.offeringName}</div>
                    <div className="text-[11px] text-slate-500 mt-1">{booking.buyerName || 'Customer'} • {booking.contactPhone}</div>
                    <div className="text-[11px] text-slate-600 mt-1"><CalendarDays className="w-3 h-3 inline mr-1" />{booking.bookingDate} {booking.bookingTime}</div>
                    {booking.specialNote && <div className="text-[11px] text-slate-600 mt-1">Note: {booking.specialNote}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-emerald-700">{formatKES(booking.totalAmount)}</span>
                    <select
                      value={booking.status || 'PENDING_CONFIRMATION'}
                      onChange={(e) => onUpdateServiceBooking?.(booking.bookingCode, e.target.value)}
                      className="px-2.5 py-2 border rounded-xl text-[11px] font-bold bg-slate-50"
                    >
                      <option value="PENDING_CONFIRMATION">Pending</option>
                      <option value="CONFIRMED">Confirm</option>
                      <option value="IN_PROGRESS">Working</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* DEDICATED SELLER REELS & VIDEOS TAB */}
      {tab === 'reels' && (
        <div className="bg-white rounded-2xl border p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-950">
                ▶ Product Reels &amp; How-to-Use Videos
              </h3>
              <p className="text-[11px] text-slate-500">
                Attach a short video to any product below so buyers can watch it in the TikTok-style Reels feed.
              </p>
            </div>
          </div>

          {!shop || (shop.products || []).length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 border border-dashed rounded-xl">
              Add a product first in <strong>Catalogue, Products &amp; Discounts</strong> to attach a video reel.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {shop.products.map((p) => (
                <div
                  key={`seller-reel-${p.id}`}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-950 truncate">{p.name}</span>
                      <span className="text-[10px] font-extrabold text-[#4d8c32] shrink-0">
                        {formatKES(p.price)}
                      </span>
                    </div>
                    {p.videoUrl ? (
                      <video
                        src={p.videoUrl}
                        controls
                        className="w-full h-44 rounded-lg bg-black object-contain"
                      />
                    ) : (
                      <div className="w-full h-32 rounded-lg bg-slate-200/80 border border-dashed border-slate-300 flex items-center justify-center text-[11px] font-bold text-slate-500">
                        No Video Reel Yet
                      </div>
                    )}
                    {p.videoCaption && (
                      <p className="text-[11px] text-slate-600 line-clamp-2">{p.videoCaption}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('studio');
                      setStudioSection('catalogue');
                      setVideoModalProd(p);
                      setModalVideoUrl(p.videoUrl || '');
                      setModalVideoCaption(p.videoCaption || '');
                    }}
                    className="w-full py-2 rounded-xl bg-slate-900 hover:bg-[#356e24] text-emerald-300 hover:text-white text-xs font-extrabold cursor-pointer transition"
                  >
                    {p.videoUrl ? 'Edit / Replace Video Reel' : '+ Upload Video Reel'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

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
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#4d8c32]">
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
                  <div className="text-[10px] font-bold uppercase text-slate-500">Description</div>
                  <div className="font-semibold text-slate-800 mt-1">
                    {description || 'No description added yet.'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Direct Paybill / Till
                  </div>
                  <div className="font-extrabold text-slate-900 mt-1">
                    {directPaybillInfo || 'Not set (6-Hour Escrow)'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Operating Hours
                  </div>
                  <div className="font-extrabold text-slate-900 mt-1">
                    {tempClosedActive
                      ? `Temporarily Closed (${closedNote})`
                      : scheduleMode === 'open_forever'
                      ? 'Open 24/7'
                      : `${openDays.join(', ')} • ${opensAt} - ${closesAt}`}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Delivery</div>
                  <div className="font-extrabold text-slate-900 mt-1">
                    {bearer === 'seller'
                      ? 'Free Delivery'
                      : `Buyer Pays Delivery (${formatKES(fee)})`}
                  </div>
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
                  latitude: shopCoordinates.latitude,
                  longitude: shopCoordinates.longitude,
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
                <h3 className="text-base font-extrabold">Edit Shop Profile</h3>
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-bold text-slate-600 cursor-pointer"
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
                  <div className="w-14 h-14 rounded-xl bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-500 shrink-0">
                    Logo
                  </div>
                )}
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

              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Shop Name *"
                className="w-full px-3 py-2 text-xs border rounded-xl font-bold"
              />
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description..."
                className="w-full px-3 py-2 text-xs border rounded-xl"
              />
              <input
                value={directPaybillInfo}
                onChange={(e) => setDirectPaybillInfo(e.target.value)}
                placeholder="Optional Direct M-Pesa Till / Paybill"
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
                  placeholder="Street / Building *"
                  className="px-3 py-2 text-xs border rounded-xl"
                />
              </div>
              <button
                type="button"
                onClick={handlePinRealShopLocation}
                disabled={pinningShopLocation}
                className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-[11px] font-extrabold border border-slate-300 cursor-pointer"
              >
                {pinningShopLocation ? 'Detecting...' : 'Pin Real Shop Location'}
              </button>

              <div className="p-3 rounded-xl bg-slate-50 border space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setScheduleMode('open_forever')}
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                      scheduleMode === 'open_forever'
                        ? 'bg-[#4d8c32] text-white border-[#4d8c32]'
                        : 'bg-white text-slate-700'
                    }`}
                  >
                    Open 24/7
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleMode('scheduled_hours')}
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                      scheduleMode === 'scheduled_hours'
                        ? 'bg-[#4d8c32] text-white border-[#4d8c32]'
                        : 'bg-white text-slate-700'
                    }`}
                  >
                    Scheduled Hours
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
                        : 'bg-slate-200 text-slate-800'
                    }`}
                  >
                    {tempClosedActive ? 'CLOSED' : 'OPEN'}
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
                  <span className="text-xs font-extrabold text-slate-900">Delivery Rule</span>
                  <button
                    type="button"
                    onClick={handleToggleDeliveryVoice}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${
                      isRecordingDeliveryVoice
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'bg-[#4d8c32] text-white'
                    }`}
                  >
                    <Mic className="w-3 h-3" />
                    {isRecordingDeliveryVoice ? 'Stop' : 'Speak'}
                  </button>
                </div>
                {deliveryVoiceStatus && (
                  <div className="text-[10px] font-bold text-sky-900">{deliveryVoiceStatus}</div>
                )}
                <input
                  value={prodDeliveryText}
                  onChange={(e) => setProdDeliveryText(e.target.value)}
                  placeholder="Delivery rule"
                  className="w-full px-3 py-2 text-xs border rounded-xl bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={bearer}
                    onChange={(e) => setBearer(e.target.value)}
                    className="px-3 py-2 text-xs border rounded-xl font-bold bg-white"
                  >
                    <option value="buyer">Buyer Caters Delivery</option>
                    <option value="seller">Free Delivery</option>
                  </select>
                  {bearer === 'buyer' && (
                    <input
                      type="number"
                      value={fee}
                      onChange={(e) => setFee(e.target.value)}
                      placeholder="Fee (KES)"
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
                  className="flex-1 py-2.5 rounded-xl bg-[#4d8c32] text-white text-xs font-extrabold cursor-pointer"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === 'studio' && (
        <div className="space-y-4">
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
                    {shop?.products?.length || 0} items grouped by category
                  </div>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStudioSection('add')}
              className={`p-3.5 rounded-2xl border text-left flex items-center justify-between cursor-pointer transition ${
                studioSection === 'add'
                  ? 'bg-[#356e24] text-white border-[#356e24] shadow-sm'
                  : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    studioSection === 'add'
                      ? 'bg-white text-[#254a1c]'
                      : 'bg-[#edf5e6] text-[#4d8c32]'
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
                    {activeDiscountedCount} active deals
                  </div>
                </div>
              </div>
            </button>
          </div>

          {studioSection === 'add' && (
            <div className="max-w-3xl mx-auto">
              <form
                onSubmit={async (e) => {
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
                    const saved = await onUpdateProduct(existingSameProduct.id, {
                      sizeTiers: mergedTiers,
                      image: existingSameProduct.image || liveAnalysis.primaryImage,
                      videoUrl: prodVideoUrl || existingSameProduct.videoUrl || '',
                      videoCaption: prodVideoCaption.trim() || existingSameProduct.videoCaption || '',
                      conversionNote: mergedTiers
                        .map((t) => `${t.size} @ ${formatKES(t.price)}`)
                        .join(' • ')
                    });
                    if (!saved) return;
                  } else {
                    const hasFirstDiscount = liveAnalysis.discountPct > 0;
                    const saved = await onAddProduct({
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
                      image: liveAnalysis.primaryImage,
                      videoUrl: prodVideoUrl || '',
                      videoCaption: prodVideoCaption.trim() || ''
                    });
                    if (!saved) return;
                  }

                  setProdName('');
                  setProdCategory('');
                  setProdDescriptionText('');
                  setProdVariants([]);
                  setProdDeliveryText('Free delivery within town, Buyer caters outside');
                  setProdStockTier('large');
                  setProdStock('40');
                  setProdImage('');
                  setProdVideoUrl('');
                  setProdVideoCaption('');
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
                  <h3 className="text-base font-extrabold text-slate-950">Add Product</h3>
                  <div className="flex rounded-xl border p-1 bg-slate-50 text-[11px] font-extrabold">
                    <button
                      type="button"
                      onClick={() => setEntryMode('photo')}
                      className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                        entryMode === 'photo' ? 'bg-[#4d8c32] text-white' : 'text-slate-600'
                      }`}
                    >
                      AI Photo Detect
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryMode('voice')}
                      className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                        entryMode === 'voice' ? 'bg-[#4d8c32] text-white' : 'text-slate-600'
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

                <div className="p-4 rounded-xl bg-[#edf5e6] border-2 border-[#4d8c32]/35 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <ScanLine className="w-5 h-5 text-[#4d8c32] shrink-0 mt-0.5" />
                    <div className="text-xs font-extrabold text-[#254a1c]">
                      AI Photo Product Detector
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
                      {isScanningPhoto ? 'Detecting...' : 'Take Photo'}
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
                      className="px-3.5 py-2 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      {isScanningPhoto ? 'Reading...' : 'Upload Photo'}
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
                    <div className="text-[11px] font-extrabold text-[#254a1c] bg-white px-3 py-2 rounded-xl border border-emerald-400">
                      {photoScanBanner}
                    </div>
                  )}
                </div>

                {entryMode === 'voice' && (
                  <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-sky-950">
                        Speak product &amp; pack prices:
                      </span>
                      <button
                        type="button"
                        onClick={handleToggleVoiceRecord}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                          isRecordingVoice
                            ? 'bg-rose-600 text-white animate-pulse'
                            : 'bg-[#4d8c32] text-white'
                        }`}
                      >
                        {isRecordingVoice ? (
                          <>
                            <Square className="w-3.5 h-3.5" /> Stop
                          </>
                        ) : (
                          <>
                            <Mic className="w-3.5 h-3.5" /> Record
                          </>
                        )}
                      </button>
                    </div>
                    {voiceStatus && (
                      <div className="text-[11px] font-semibold text-sky-900">{voiceStatus}</div>
                    )}
                    {voiceTranscript && (
                      <div className="text-[11px] text-slate-700 italic bg-white/80 p-2 rounded-lg border">
                        Heard: &ldquo;{voiceTranscript}&rdquo;
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={prodName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProdName(val);
                      const autoCat = detectGeneralProductCategory(val, prodDescriptionText);
                      if (autoCat) setProdCategory(autoCat);
                    }}
                    placeholder="Product Name *"
                    className="w-full px-3 py-2 text-xs border rounded-xl font-bold"
                  />
                  <input
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    placeholder="Category (e.g. Rice, Beans, Tissue Papers) *"
                    list="st-seller-prod-categories"
                    className="w-full px-3 py-2 text-xs border border-sky-200 bg-sky-50/40 rounded-xl font-extrabold text-slate-900"
                  />
                  <datalist id="st-seller-prod-categories">
                    {[
                      'Rice', 'Beans', 'Lentils & Green Grams', 'Tissue Papers', 'Cooking Oil',
                      'Maize Flour', 'Wheat Flour', 'Sugar', 'Salt', 'Milk', 'Bread',
                      'Tea & Coffee', 'Beverages & Water', 'Soaps & Detergents', 'Electronics',
                      'Clothing & Shoes'
                    ].map((catOpt) => (
                      <option key={catOpt} value={catOpt} />
                    ))}
                  </datalist>
                </div>

                <textarea
                  rows={2}
                  required={prodVariants.length === 0}
                  value={prodDescriptionText}
                  onChange={(e) => {
                    const val = e.target.value;
                    setProdDescriptionText(val);
                    const parsed = extractSizeTiersFromText(prodName, val);
                    if (parsed.length > 0) syncParsedTiersToVariantRows(parsed);
                  }}
                  placeholder="Pack sizes & prices e.g. 1kg @ 220, 5kg @ 1050 *"
                  className="w-full px-3 py-2 text-xs border rounded-xl font-medium"
                />

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-slate-900 flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-[#4d8c32]" />
                      Pack Sizes &amp; Prices
                    </span>
                    <button
                      type="button"
                      onClick={addVariantRow}
                      className="px-2.5 py-1 rounded-lg bg-[#4d8c32] text-white text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Size
                    </button>
                  </div>
                  {prodVariants.map((v, idx) => (
                    <div
                      key={v.id}
                      className="p-2.5 rounded-xl bg-white border flex items-center gap-1.5"
                    >
                      <input
                        required
                        value={v.size}
                        onChange={(e) => updateVariantRow(v.id, { size: e.target.value })}
                        placeholder={idx === 0 ? '1kg Pack' : '5kg Pack'}
                        className="flex-1 px-2.5 py-1.5 text-xs border rounded-lg font-bold"
                      />
                      <input
                        required
                        type="number"
                        value={v.price}
                        onChange={(e) => updateVariantRow(v.id, { price: e.target.value })}
                        placeholder="KES *"
                        className="w-24 px-2 py-1.5 text-xs border-2 border-emerald-400 rounded-lg font-extrabold text-[#4d8c32]"
                      />
                      <button
                        type="button"
                        onClick={() => removeVariantRow(v.id)}
                        className="p-1.5 text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                  <div className="text-[11px] font-extrabold text-amber-950 flex items-center gap-1">
                    <Percent className="w-3.5 h-3.5 text-amber-700" />
                    Optional Launch Discount
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="number"
                      min="0"
                      max="95"
                      value={firstDiscountPct}
                      onChange={(e) => setFirstDiscountPct(e.target.value)}
                      placeholder="Discount %"
                      className="px-2.5 py-2 text-xs border rounded-lg bg-white font-extrabold"
                    />
                    <input
                      value={firstDiscountReason}
                      onChange={(e) => setFirstDiscountReason(e.target.value)}
                      placeholder="Offer Name"
                      className="px-2.5 py-2 text-xs border rounded-lg bg-white"
                    />
                    <input
                      value={firstDiscountEndsAt}
                      onChange={(e) => setFirstDiscountEndsAt(e.target.value)}
                      placeholder="Ends?"
                      className="px-2.5 py-2 text-xs border rounded-lg bg-white"
                    />
                  </div>
                </div>

                {/* Optional Product Tutorial Video / Reel */}
                <div className="p-3.5 rounded-xl bg-slate-900 text-white border border-slate-700 space-y-2">
                  <div className="text-[11px] font-extrabold text-emerald-300">
                    Optional: Product Reel / How-to-Use Video
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold cursor-pointer">
                      {prodVideoUrl ? 'Change Video Reel' : 'Upload / Record Video'}
                      <input
                        type="file"
                        accept="video/*"
                        onChange={(e) => handleVideoFileToDataUrl(e.target.files?.[0], setProdVideoUrl)}
                        className="hidden"
                      />
                    </label>
                    {prodVideoUrl && (
                      <button
                        type="button"
                        onClick={() => setProdVideoUrl('')}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Remove Video
                      </button>
                    )}
                  </div>
                  <input
                    value={prodVideoCaption}
                    onChange={(e) => setProdVideoCaption(e.target.value)}
                    placeholder='Caption e.g. "How to connect this Smart TV to Wi-Fi"'
                    className="w-full px-3 py-2 text-xs rounded-lg bg-slate-800 border border-slate-600 text-white placeholder:text-slate-400"
                  />
                  {prodVideoUrl && (
                    <video
                      src={prodVideoUrl}
                      controls
                      className="w-full max-h-40 rounded-lg bg-black mt-1"
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={prodDeliveryText}
                    onChange={(e) => setProdDeliveryText(e.target.value)}
                    placeholder="Delivery rule *"
                    className="w-full px-3 py-2 text-xs border rounded-xl"
                  />
                  <div className="grid grid-cols-4 gap-1">
                    {[['large', 'Large'], ['medium', 'Medium'], ['low', 'Low'], ['out', 'Out']].map(
                      ([tId, tLabel]) => (
                        <button
                          key={tId}
                          type="button"
                          onClick={() => {
                            setProdStockTier(tId);
                            setProdStock(
                              tId === 'large' ? '40' : tId === 'medium' ? '15' : tId === 'low' ? '4' : '0'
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
                      )
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white text-xs font-extrabold cursor-pointer"
                >
                  Confirm &amp; Publish Product to Catalogue
                </button>
              </form>
            </div>
          )}

          {studioSection === 'catalogue' && (
            <div className="bg-white rounded-2xl border p-5 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <h3 className="text-base font-extrabold text-slate-950">
                  Organized Shop Catalogue ({shop?.products?.length || 0} Items)
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => shareShopLink(`the ${shop?.name || 'shop'} catalogue`)}
                    className="px-3.5 py-2 rounded-xl bg-[#edf5e6] hover:bg-[#dcebcf] text-[#254a1c] border border-[#4d8c32]/30 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Share Shop
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioSection('add')}
                    className="px-3.5 py-2 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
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

              {manualShareLink && (
                <div className="p-3 rounded-xl bg-[#edf5e6] border border-[#4d8c32]/25 space-y-1.5">
                  <label htmlFor="seller-share-link" className="text-[11px] font-bold text-[#254a1c]">
                    Copy this link and paste it into WhatsApp or another app:
                  </label>
                  <input
                    id="seller-share-link"
                    readOnly
                    value={manualShareLink}
                    onFocus={(event) => event.target.select()}
                    className="w-full px-3 py-2 rounded-lg border border-[#4d8c32]/30 bg-white text-[11px]"
                  />
                </div>
              )}

              {shop?.products?.length > 0 && (() => {
                const sellerCats = [
                  'ALL',
                  ...Array.from(
                    new Set(
                      shop.products.map(
                        (item) => getProductCategory(item)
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
                                getProductCategory(item) === catName
                            ).length;
                      return (
                        <button
                          key={catName}
                          type="button"
                          onClick={() => setSellerInventoryCategoryFilter(catName)}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer ${
                            sellerInventoryCategoryFilter === catName
                              ? 'bg-[#4d8c32] text-white'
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
                    className="px-4 py-2 rounded-xl bg-[#4d8c32] text-white font-extrabold cursor-pointer"
                  >
                    + Add Your First Product Now
                  </button>
                </div>
              ) : (() => {
                const enrichedProducts = shop.products.map((p) => ({
                  ...p,
                  resolvedCat: getProductCategory(p)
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
                      <span className="text-xs font-extrabold text-slate-900">📂 {groupTitle}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-extrabold text-slate-600">
                          {groupItems.length} {groupItems.length === 1 ? 'item' : 'items'}
                        </span>
                        <button
                          type="button"
                          onClick={() => shareShopLink(`${groupTitle} category`, { category: groupTitle })}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#edf5e6] border border-[#4d8c32]/25 text-[#254a1c] text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <Share2 className="w-3 h-3" /> Share Category
                        </button>
                      </div>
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
                                    {hasDiscount && (
                                      <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold">
                                        {p.discountLabel || 'DISCOUNT'}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#4d8c32] font-bold flex flex-wrap items-center gap-2 mt-0.5">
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
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1">
                              {[
                                ['large', 'Large Stock', 'bg-[#4d8c32] text-white border-[#4d8c32]', 'border-[#4d8c32]/35 bg-[#edf5e6] text-[#254a1c]'],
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
                              <div className="flex flex-wrap items-center gap-1">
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
                                  className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-[#4d8c32] text-sky-900 hover:text-white border border-sky-200 text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                                >
                                  <Tag className="w-3 h-3" /> Price / Discount
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVideoModalProd(p);
                                    setModalVideoUrl(p.videoUrl || '');
                                    setModalVideoCaption(p.videoCaption || '');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-[#356e24] text-emerald-300 hover:text-white border border-slate-700 text-[10px] font-extrabold cursor-pointer"
                                >
                                  {p.videoUrl ? 'Edit Video' : '+ Video'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    shareShopLink(p.name, {
                                      category: p.resolvedCat,
                                      productId: p.id
                                    })
                                  }
                                  className="px-2 py-1 rounded-lg bg-[#edf5e6] hover:bg-[#dcebcf] text-[#254a1c] border border-[#4d8c32]/25 text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                                >
                                  <Share2 className="w-3 h-3" /> Share Product
                                </button>
                                {hasDiscount && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSingleDiscount(p)}
                                    className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-600 text-amber-900 hover:text-white border border-amber-300 text-[10px] font-extrabold cursor-pointer"
                                  >
                                    Remove %
                                  </button>
                                )}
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

          {studioSection === 'discounts' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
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
                  </div>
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
                  <div className="flex flex-wrap gap-1.5">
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
                  <input
                    value={bulkDiscountReason}
                    onChange={(e) => setBulkDiscountReason(e.target.value)}
                    placeholder="Offer Name"
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                  <input
                    value={bulkDiscountEndsAt}
                    onChange={(e) => setBulkDiscountEndsAt(e.target.value)}
                    placeholder="End Date (Optional)"
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold cursor-pointer"
                  >
                    Apply {bulkDiscountPct || 0}% Discount to{' '}
                    {bulkSelectedProdIds.length || shop?.products?.length || 0} Products
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white rounded-2xl border p-5 space-y-3.5 text-xs shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
                  <h4 className="text-sm font-extrabold">
                    Select Products ({bulkSelectedProdIds.length} Selected)
                  </h4>
                  {shop?.products?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const allIds = shop.products.map((p) => p.id);
                        setBulkSelectedProdIds(
                          bulkSelectedProdIds.length === allIds.length ? [] : allIds
                        );
                      }}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckSquare className="w-3.5 h-3.5 text-[#4d8c32]" />
                      {bulkSelectedProdIds.length === shop.products.length
                        ? 'Unselect All'
                        : `Select All (${shop.products.length})`}
                    </button>
                  )}
                </div>
                <div className="divide-y">
                  {(shop?.products || []).map((p) => {
                    const checked = bulkSelectedProdIds.includes(p.id);
                    const hasDiscount = Number(p.originalPrice || 0) > Number(p.price || 0);
                    return (
                      <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBulkSelectProd(p.id)}
                            className="w-4 h-4 cursor-pointer"
                          />
                          <div>
                            <div className="font-extrabold text-slate-950">{p.name}</div>
                            <div className="text-[11px] font-bold text-[#4d8c32]">
                              {hasDiscount && (
                                <span className="line-through text-slate-400 mr-1.5">
                                  {formatKES(p.originalPrice)}
                                </span>
                              )}
                              {formatKES(p.price)}
                            </div>
                          </div>
                        </label>
                        <button
                          type="button"
                          onClick={() => openPriceDiscountModal(p)}
                          className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-[#4d8c32] text-sky-900 hover:text-white border border-sky-200 text-[11px] font-extrabold cursor-pointer"
                        >
                          Edit Single Price / %
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {editingPriceProd && (
            <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
              <form
                onSubmit={handleSavePriceDiscount}
                className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 text-xs"
              >
                <div className="flex justify-between items-center border-b pb-2.5">
                  <h4 className="text-sm font-extrabold">
                    Price &amp; Discount — {editingPriceProd.name}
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
                      Original
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={editOriginalPrice}
                      onChange={(e) => handleEditOriginalPriceChange(e.target.value)}
                      className="w-full px-2.5 py-2 border rounded-xl font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-amber-800 mb-1">
                      Discount %
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="95"
                      step="0.01"
                      value={editDiscountPct}
                      onChange={(e) => handleEditPctChange(e.target.value)}
                      className="w-full px-2.5 py-2 border border-amber-400 rounded-xl font-extrabold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#4d8c32] mb-1">
                      New Price *
                    </label>
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={editBasePrice}
                      onChange={(e) => handleEditBasePriceChange(e.target.value)}
                      className="w-full px-2.5 py-2 border-2 border-emerald-500 rounded-xl font-extrabold"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[5, 10, 15, 20, 25, 30, 50].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleEditPctChange(String(pct))}
                      className="px-2.5 py-1 rounded-lg bg-[#edf5e6] hover:bg-[#356e24] text-[#254a1c] hover:text-white border border-[#4d8c32]/25 text-[10px] font-extrabold cursor-pointer"
                    >
                      -{pct}%
                    </button>
                  ))}
                </div>

                <input
                  value={editDiscountReason}
                  onChange={(e) => setEditDiscountReason(e.target.value)}
                  placeholder="Offer Name (Optional)"
                  className="w-full px-3 py-2 border rounded-xl"
                />
                <input
                  value={editDiscountEndsAt}
                  onChange={(e) => setEditDiscountEndsAt(e.target.value)}
                  placeholder="End Date (Optional)"
                  className="w-full px-3 py-2 border rounded-xl"
                />

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white font-extrabold cursor-pointer"
                >
                  Save Updated Price &amp; Discount Live
                </button>
                {Number(editingPriceProd.originalPrice || 0) >
                  Number(editingPriceProd.price || 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      handleRemoveSingleDiscount(editingPriceProd);
                      setEditingPriceProd(null);
                    }}
                    className="w-full py-2 rounded-xl bg-amber-50 hover:bg-amber-600 text-amber-900 hover:text-white border border-amber-300 font-extrabold cursor-pointer"
                  >
                    Remove Discount &amp; Restore Original Price (
                    {formatKES(editingPriceProd.originalPrice)})
                  </button>
                )}
              </form>
            </div>
          )}

          {addingSizeToProd && (
            <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
              <form
                onSubmit={handleSaveExtraSizeOption}
                className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 text-xs"
              >
                <div className="flex justify-between items-center border-b pb-2.5">
                  <h4 className="text-sm font-extrabold">Add Size — {addingSizeToProd.name}</h4>
                  <button
                    type="button"
                    onClick={() => setAddingSizeToProd(null)}
                    className="font-bold text-slate-500 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <label className="px-3 py-2 rounded-xl bg-slate-900 text-white font-bold flex items-center gap-1.5 cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5" />
                    {isScanningExtraSize ? 'Detecting...' : 'Upload Size Photo'}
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
                  placeholder="Size Label (e.g. 5kg Bag) *"
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
                <input
                  required
                  type="number"
                  value={extraSizePrice}
                  onChange={(e) => setExtraSizePrice(e.target.value)}
                  placeholder="Price (KES) *"
                  className="w-full px-3 py-2 border rounded-xl font-extrabold text-[#4d8c32]"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white font-extrabold cursor-pointer"
                >
                  Save Size
                </button>
              </form>
            </div>
          )}

          {videoModalProd && (
            <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!onUpdateProduct) return;
                  const saved = await onUpdateProduct(videoModalProd.id, {
                    videoUrl: modalVideoUrl,
                    videoCaption: modalVideoCaption.trim()
                  });
                  if (!saved) return;
                  setVideoModalProd(null);
                }}
                className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 text-xs"
              >
                <div className="flex justify-between items-center border-b pb-2.5">
                  <h4 className="text-sm font-extrabold">
                    How-to-Use Video — {videoModalProd.name}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setVideoModalProd(null)}
                    className="font-bold text-slate-500 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3 py-2 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white font-extrabold cursor-pointer">
                    {modalVideoUrl ? 'Replace Video' : 'Upload / Record Video'}
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => handleVideoFileToDataUrl(e.target.files?.[0], setModalVideoUrl)}
                      className="hidden"
                    />
                  </label>
                  {modalVideoUrl && (
                    <button
                      type="button"
                      onClick={() => setModalVideoUrl('')}
                      className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-bold cursor-pointer"
                    >
                      Remove Video
                    </button>
                  )}
                </div>

                <input
                  value={modalVideoCaption}
                  onChange={(e) => setModalVideoCaption(e.target.value)}
                  placeholder='e.g. "How to connect this TV to Wi-Fi"'
                  className="w-full px-3 py-2 border rounded-xl font-medium"
                />

                {modalVideoUrl && (
                  <video
                    src={modalVideoUrl}
                    controls
                    className="w-full max-h-56 rounded-xl bg-black"
                  />
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold cursor-pointer"
                >
                  Save Video to Product &amp; Reels Feed
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {tab === 'inbox' && (
        <div className="bg-white rounded-2xl border border-[#4d8c32]/25 grid grid-cols-1 md:grid-cols-12 min-h-[520px] max-h-[78vh] overflow-hidden relative shadow-sm">
          <div className="md:col-span-4 border-r border-slate-200 bg-white flex flex-col max-h-44 md:max-h-none min-h-0">
            <div className="p-3 bg-[#4d8c32] text-white text-xs font-extrabold shrink-0">
              Buyer Enquiries &amp; Chats ({chatThreadList.length})
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 min-h-0">
              {chatThreadList.map((t) => {
                const active = currentThreadId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveThreadId(t.id)}
                    className={`w-full p-3 text-left transition cursor-pointer ${
                      active
                        ? 'bg-[#edf5e6] border-l-4 border-emerald-600'
                        : 'hover:bg-slate-50'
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
                        t.isTyping ? 'text-[#4d8c32] font-extrabold italic' : 'text-slate-600'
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
            <div className="p-3 bg-[#4d8c32] text-white flex items-center justify-between shrink-0">
              <div>
                <div className="text-xs font-extrabold">{shop?.name || 'Your Shop'}</div>
                {buyerTypingInfo && (
                  <div className="text-[11px] font-extrabold text-emerald-100 animate-pulse">
                    {buyerTypingInfo.senderName} is typing...
                  </div>
                )}
              </div>

              <div className="relative flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCartItems([]);
                    if (selectedProdIds.length === 0 && shop?.products?.length > 0) {
                      setSelectedProdIds([shop.products[0].id]);
                      setAgreedTotalInput(String(shop.products[0].price));
                    }
                    setPaymentModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white text-[#4d8c32] hover:bg-[#edf5e6] text-[11px] font-extrabold cursor-pointer"
                >
                  + Send Payment Link
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  className="p-2 rounded-xl bg-[#356e24] hover:bg-[#254a1c] text-white cursor-pointer"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 top-10 w-64 rounded-2xl bg-white text-slate-900 shadow-xl border py-1.5 z-30">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setSelectedCartItems([]);
                        if (selectedProdIds.length === 0 && shop?.products?.length > 0) {
                          setSelectedProdIds([shop.products[0].id]);
                          setAgreedTotalInput(String(shop.products[0].price));
                        }
                        setPaymentModalOpen(true);
                      }}
                      className="w-full px-4 py-2.5 text-left text-xs font-extrabold text-[#4d8c32] hover:bg-[#edf5e6] cursor-pointer"
                    >
                      Process Payment of Product / Cart →
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5 bg-[#e5e7eb]">
              {shopMessages.length === 0 ? (
                <div className="text-center text-xs text-slate-600 bg-white/80 rounded-2xl p-6 mx-auto max-w-sm">
                  No messages yet.
                </div>
              ) : (
                shopMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-[82%] p-3 rounded-2xl text-xs shadow-2xs ${
                      m.sender === 'seller'
                        ? 'ml-auto bg-emerald-600 text-white rounded-br-sm'
                        : 'bg-white border border-slate-200 text-slate-900 rounded-bl-sm'
                    }`}
                  >
                    <div className="text-[10px] font-extrabold opacity-80 mb-0.5">
                      {m.senderName || (m.sender === 'seller' ? shop?.name : 'Buyer')}
                    </div>
                    {m.type === 'receipt' && (
                      <div className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-100 flex items-center gap-1">
                        <Receipt className="w-3.5 h-3.5" /> Electronic order receipt • {m.receiptId || 'Order'}
                      </div>
                    )}
                    <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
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
                          className={`block underline font-bold ${m.sender === 'seller' ? 'text-white' : 'text-[#4d8c32]'}`}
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
                    {(m.type === 'cart_catalogue' || m.type === 'bargain_offer') &&
                      Array.isArray(m.items) && (
                      <div className="mt-2 border-t border-current/20 pt-2 space-y-2">
                        <div className="font-extrabold">
                          {m.type === 'bargain_offer'
                            ? 'Buyer product offer'
                            : 'Buyer cart and proposed prices'}
                        </div>
                        {m.items.map((item, index) => {
                          const itemKey = item.id || `${item.name}-${index}`;
                          const suggestedPrice = Number(
                            cartPriceEdits[m.id]?.[itemKey] ??
                              item.proposedUnitPrice ??
                              item.price ??
                              (Number(item.lineTotal || 0) / Math.max(1, Number(item.qty || 1)))
                          );
                          return (
                            <label
                              key={itemKey}
                              className="flex items-center justify-between gap-2 text-[10px]"
                            >
                              <span className="min-w-0">
                                {item.qty}x {item.name} · listed{' '}
                                {formatKES(
                                  Number(
                                    item.listedUnitPrice ??
                                      item.price ??
                                      Number(item.lineTotal || 0) /
                                        Math.max(1, Number(item.qty || 1))
                                  )
                                )}
                              </span>
                              <span className="flex items-center gap-1 shrink-0">
                                <span>KES</span>
                                <input
                                  type="number"
                                  min="1"
                                  value={suggestedPrice}
                                  aria-label={`Agreed unit price for ${item.name}`}
                                  onChange={(event) =>
                                    setCartPriceEdits((previous) => ({
                                      ...previous,
                                      [m.id]: {
                                        ...(previous[m.id] || {}),
                                        [itemKey]: event.target.value
                                      }
                                    }))
                                  }
                                  className="w-24 rounded-md border border-[#4d8c32]/30 bg-white px-2 py-1 text-slate-900"
                                />
                              </span>
                            </label>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            const agreedItems = m.items.map((item, index) => {
                              const itemKey = item.id || `${item.name}-${index}`;
                              const unitPrice = Number(
                                cartPriceEdits[m.id]?.[itemKey] ??
                                  item.proposedUnitPrice ??
                                  item.price ??
                                  Number(item.lineTotal || 0) /
                                    Math.max(1, Number(item.qty || 1))
                              );
                              return {
                                ...item,
                                agreedUnitPrice: unitPrice,
                                lineTotal: unitPrice * Number(item.qty || 1)
                              };
                            });
                            if (
                              agreedItems.some(
                                (item) =>
                                  !Number.isFinite(Number(item.agreedUnitPrice)) ||
                                  Number(item.agreedUnitPrice) <= 0 ||
                                  !Number.isFinite(Number(item.qty)) ||
                                  Number(item.qty) <= 0
                              )
                            ) {
                              onTriggerSuccessRedirect?.(
                                'Enter a valid agreed price and quantity for each cart item.'
                              );
                              return;
                            }
                            setSelectedCartItems(agreedItems);
                            setSelectedProdIds(
                              agreedItems.map((item) => item.id).filter(Boolean)
                            );
                            setAgreedTotalInput(
                              String(
                                agreedItems.reduce(
                                  (total, item) => total + Number(item.lineTotal || 0),
                                  0
                                )
                              )
                            );
                            setPaymentModalOpen(true);
                          }}
                          className="w-full rounded-lg bg-[#4d8c32] px-3 py-2 text-[10px] font-extrabold text-white"
                        >
                          Review agreed prices &amp; create payment link
                        </button>
                      </div>
                    )}
                    <div className="flex items-center justify-end gap-1.5 text-[9px] mt-1">
                      <span className="opacity-75">{m.time}</span>
                      {m.sender === 'seller' && (
                        <span
                          className={`inline-flex items-center gap-0.5 font-extrabold ${
                            m.read ? 'text-lime-200' : 'text-white/80'
                          }`}
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          {m.read && <span>Read</span>}
                        </span>
                      )}
                      {m.sender === 'seller' &&
                        m.type !== 'deleted' &&
                        (!m.read ||
                          (m.readAt &&
                            Date.now() - new Date(m.readAt).getTime() < 10 * 60 * 1000)) && (
                          <button
                            type="button"
                            onClick={() => void onDeleteChatMessage?.(currentThreadId, m.id)}
                            className="ml-1 underline font-bold"
                            title="Delete for everyone"
                          >
                            Delete
                          </button>
                        )}
                    </div>
                  </div>
                ))
              )}
              {buyerTypingInfo && (
                <div className="max-w-[65%] p-2.5 rounded-2xl bg-white border border-[#4d8c32]/25 text-xs text-[#4d8c32] font-bold italic">
                  {buyerTypingInfo.senderName} is typing...
                </div>
              )}
            </div>

            {showReplyOffer && (
              <div className="px-3 py-2 bg-[#edf5e6] border-t border-[#4d8c32]/20 flex gap-2">
                <input
                  type="number"
                  min="1"
                  value={replyOfferPrice}
                  onChange={(e) => setReplyOfferPrice(e.target.value)}
                  placeholder="Your offer in KES"
                  className="flex-1 px-3 py-2 text-xs border border-[#4d8c32]/25 rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!currentThreadId || Number(replyOfferPrice) <= 0) return;
                    onSendChat(currentThreadId, {
                      type: 'bargain_offer',
                      offerPrice: Number(replyOfferPrice),
                      text: `🤝 Seller offer: ${formatKES(Number(replyOfferPrice))}`
                    });
                    setReplyOfferPrice('');
                    setShowReplyOffer(false);
                  }}
                  className="px-3 py-2 rounded-xl bg-[#4d8c32] text-white text-xs font-extrabold"
                >
                  Send offer
                </button>
              </div>
            )}
            {showReplyEmojis && (
              <div className="border-t border-[#edf5e6] max-h-[360px] overflow-hidden">
                <EmojiPicker
                  width="100%"
                  height={350}
                  previewConfig={{ showPreview: false }}
                  onEmojiClick={(emojiData) =>
                    setReplyText((text) => `${text}${emojiData.emoji}`)
                  }
                />
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if ((!replyText.trim() && !replyAttachment) || !currentThreadId) return;
                onSendChat(currentThreadId, {
                  type: replyAttachment
                    ? 'attachment'
                    : selectedCartItems.length
                    ? 'cart_catalogue'
                    : 'text',
                  text: replyText.trim() || `Shared ${replyAttachment?.name || 'a receipt'}`,
                  attachment: replyAttachment || undefined,
                  items: selectedCartItems.length ? selectedCartItems : undefined,
                  subtotal: selectedCartItems.length
                    ? selectedCartItems.reduce(
                        (total, item) => total + Number(item.lineTotal || 0),
                        0
                      )
                    : undefined
                });
                setReplyText('');
                setReplyAttachment(null);
                setSelectedCartItems([]);
              }}
              className="p-3 border-t border-slate-200 flex flex-wrap gap-2 bg-white shrink-0"
            >
              <button
                type="button"
                onClick={() => setShowReplyEmojis((visible) => !visible)}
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
                      .then(setReplyAttachment)
                      .catch((error) => onTriggerSuccessRedirect?.(error.message));
                    e.target.value = '';
                  }}
                />
              </label>
              <VoiceNoteRecorder
                onRecorded={(attachment) =>
                  onSendChat(currentThreadId, {
                    type: 'voice_note',
                    text: 'Voice message',
                    attachment
                  })
                }
                onError={onTriggerSuccessRedirect}
              />
              <button
                type="button"
                onClick={() => setShowReplyOffer((visible) => !visible)}
                className="px-3 py-2 rounded-full bg-[#edf5e6] text-[#254a1c] text-[10px] font-extrabold"
              >
                Offer
              </button>
              <input
                value={replyText}
                onChange={(e) => {
                  setReplyText(e.target.value);
                  if (onNotifyTyping && currentThreadId) onNotifyTyping(currentThreadId);
                }}
                placeholder={replyAttachment?.name || 'Message, emoji, or attach a receipt...'}
                className="flex-1 px-3.5 py-2.5 text-xs border border-slate-300 focus:border-emerald-600 outline-none rounded-xl bg-white text-slate-900"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-[#356e24] text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                Send
              </button>
            </form>
          </div>

          {paymentModalOpen && (
            <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs">
                <div className="flex justify-between items-center border-b pb-2.5">
                  <h4 className="text-sm font-extrabold">Send Payment Link</h4>
                  <button
                    type="button"
                    onClick={() => setPaymentModalOpen(false)}
                    className="font-bold text-slate-500 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                {selectedCartItems.length > 0 && (
                  <div className="max-h-36 overflow-y-auto border rounded-xl divide-y">
                    {selectedCartItems.map((item, index) => (
                      <div
                        key={`${item.id || item.name}-${index}`}
                        className="p-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-bold">{item.qty}x {item.name}</span>
                        <span className="font-extrabold">
                          {formatKES(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {selectedCartItems.length === 0 && (
                <div className="max-h-36 overflow-y-auto border rounded-xl divide-y">
                  {(shop?.products || []).map((p) => (
                    <label key={p.id} className="p-2.5 flex items-center justify-between text-xs cursor-pointer">
                      <span className="flex items-center gap-2 font-bold">
                        <input
                          type="checkbox"
                          checked={selectedProdIds.includes(p.id)}
                          onChange={(e) =>
                            setSelectedProdIds((prev) =>
                              e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                            )
                          }
                        />
                        <span>{p.name}</span>
                      </span>
                      <span className="font-extrabold">{formatKES(p.price)}</span>
                    </label>
                  ))}
                </div>
                )}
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
                  placeholder="Seller 4-Digit Login PIN *"
                  className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const agreedTotal = Number(agreedTotalInput);
                    if (!Number.isFinite(agreedTotal) || agreedTotal <= 0) {
                      onTriggerSuccessRedirect?.('Enter an agreed total greater than zero.');
                      return;
                    }
                    const picked =
                      selectedCartItems.length > 0
                        ? selectedCartItems
                        : (shop?.products || [])
                            .filter((p) => selectedProdIds.includes(p.id))
                            .map((p) => ({
                              id: p.id,
                              name: p.name,
                              qty: 1,
                              lineTotal: Number(p.price || 0)
                            }));
                    if (!picked.length) {
                      onTriggerSuccessRedirect?.('Select at least one product for the payment link.');
                      return;
                    }
                    const sent = await onPushPaymentRequest(
                      currentThreadId,
                      picked,
                      agreedTotal,
                      reqPinInput
                    );
                    if (!sent) return;
                    setReqPinInput('');
                    setSelectedCartItems([]);
                    setPaymentModalOpen(false);
                  }}
                  disabled={!WALLET_ACTIONS_ENABLED}
                  className="w-full py-2.5 rounded-xl bg-[#4d8c32] text-white text-xs font-extrabold cursor-pointer disabled:bg-slate-400 disabled:cursor-not-allowed"
                >
                {WALLET_ACTIONS_ENABLED ? 'Send Payment Link to Buyer' : 'Payment links disabled'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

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
                  <div className="font-extrabold">
                    {ord.id} •{' '}
                    {ord.isDirectOffEscrow
                      ? 'Direct Paybill Order'
                      : `Seller Net: ${formatKES(ord.sellerNetPayout)}`}{' '}
                    ({ord.buyerName})
                  </div>
                  {ord.isTestSimulation && (
                    <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                      TEST ONLY — NO PAYMENT
                    </span>
                  )}
                  <div className="text-slate-600">{ord.paymentMethod}</div>
                  <div>
                    <strong>Location:</strong> {ord.deliveryLocation} • <strong>Phone:</strong>{' '}
                    {ord.arrivalPhone}
                  </div>
                  {ord.deliveryNote && (
                    <div className="text-slate-700">
                      <strong>Delivery instructions:</strong> {ord.deliveryNote}
                    </div>
                  )}
                  {Number.isFinite(
                    Number(ord.deliveryCoordinates?.latitude ?? ord.deliveryCoordinates?.lat)
                  ) &&
                    Number.isFinite(
                      Number(ord.deliveryCoordinates?.longitude ?? ord.deliveryCoordinates?.lng)
                    ) && (
                      <a
                        href={`https://www.google.com/maps?q=${ord.deliveryCoordinates.latitude ?? ord.deliveryCoordinates.lat},${ord.deliveryCoordinates.longitude ?? ord.deliveryCoordinates.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex text-[#356e24] font-bold underline"
                      >
                        Open delivery pin in Maps
                      </a>
                    )}
                  {Array.isArray(ord.items) && ord.items.length > 0 && (
                    <div className="text-slate-700">
                      <strong>Items:</strong>{' '}
                      {ord.items
                        .map(
                          (item) =>
                            `${item.qty}x ${item.name} (${formatKES(item.lineTotal)})`
                        )
                        .join(', ')}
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
                      className="px-4 py-2 rounded-xl bg-[#4d8c32] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" /> Dispatch
                    </button>
                  )}
                  {ord.status === 'IN_TRANSIT' && (
                    <button
                      type="button"
                      onClick={() => onAdvanceOrder(ord.id, 'ARRIVED_AWAITING_RECEIPT')}
                      className="px-4 py-2 rounded-xl bg-[#4d8c32] text-white text-xs font-extrabold cursor-pointer"
                    >
                      Mark Arrived
                    </button>
                  )}
                  {WALLET_ACTIONS_ENABLED &&
                    !ord.isDirectOffEscrow &&
                    ['NEW_PAID_ORDER', 'SCHEDULED_FOR_OPENING'].includes(ord.status) && (
                      <button
                        type="button"
                        onClick={() => {
                          setRefundOrderTarget(ord);
                          setRefundReason('');
                        }}
                        className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-extrabold"
                      >
                        Refund buyer (unavailable / expired)
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => sendElectronicReceipt(ord)}
                    disabled={Boolean(ord.receiptIssuedAt)}
                    className="px-3 py-2 rounded-xl bg-[#edf5e6] text-[#254a1c] border border-[#4d8c32]/25 text-xs font-extrabold flex items-center gap-1"
                  >
                    <Receipt className="w-3.5 h-3.5" />{' '}
                    {ord.receiptIssuedAt ? 'Receipt issued' : 'Issue e-receipt'}
                  </button>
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
                  if (!riderNameInput.trim() || !riderPhoneInput.trim() || !riderPlateInput.trim()) return;
                  const dispatchDetails = {
                    riderName: riderNameInput.trim(),
                    riderPhone: riderPhoneInput.trim(),
                    riderPlate: riderPlateInput.trim().toUpperCase(),
                    loggedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  };
                  onAdvanceOrder(dispatchOrderTarget.id, 'IN_TRANSIT', dispatchDetails);
                  setDispatchOrderTarget(null);
                }}
                className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs"
              >
                <div className="flex justify-between items-center border-b pb-2.5">
                  <h4 className="text-sm font-extrabold">Log Rider Dispatch</h4>
                  <button
                    type="button"
                    onClick={() => setDispatchOrderTarget(null)}
                    className="font-bold text-slate-500 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <input
                  required
                  value={riderNameInput}
                  onChange={(e) => setRiderNameInput(e.target.value)}
                  placeholder="Rider Full Name *"
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
                <input
                  required
                  value={riderPhoneInput}
                  onChange={(e) => setRiderPhoneInput(e.target.value)}
                  placeholder="Rider Phone (+2547...) *"
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
                <input
                  required
                  value={riderPlateInput}
                  onChange={(e) => setRiderPlateInput(e.target.value.toUpperCase())}
                  placeholder="Plate / Waybill *"
                  className="w-full px-3 py-2 border rounded-xl font-mono font-extrabold"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#4d8c32] text-white font-extrabold cursor-pointer"
                >
                  Confirm Dispatch
                </button>
              </form>
            </div>
          )}
          {WALLET_ACTIONS_ENABLED && refundOrderTarget && (
            <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!refundReason.trim()) return;
                  onAdvanceOrder(refundOrderTarget.id, 'REFUNDED_TO_WALLET', {
                    reason: refundReason.trim()
                  });
                  setRefundOrderTarget(null);
                }}
                className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-3 border-b pb-2.5">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-950">Refund escrow order</h4>
                    <p className="text-slate-600 mt-1">
                      {refundOrderTarget.id} • {formatKES(refundOrderTarget.buyerPaidTotal)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRefundOrderTarget(null)}
                    className="font-bold text-slate-500"
                  >
                    Close
                  </button>
                </div>
                <p className="text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3">
                  The full escrow amount will be credited to the buyer’s in-app wallet and the order
                  will be marked refunded. This does not reverse a direct M-Pesa payment.
                </p>
                <textarea
                  required
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Reason (for example: item unavailable or expired) *"
                  className="w-full px-3 py-2.5 border rounded-xl min-h-20"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-rose-700 text-white font-extrabold"
                >
                  Confirm refund to buyer wallet
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <h4 className="font-extrabold text-sm">
              Unified Sales, Price Changes &amp; Stock Audit Ledger
            </h4>
            <span className="text-[11px] font-bold text-slate-500">
              {auditLogs.length} recorded events
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#edf5e6] border border-[#4d8c32]/25">
              <div className="text-[10px] font-extrabold uppercase text-[#4d8c32]">
                Total Units Sold
              </div>
              <div className="text-xl font-extrabold text-[#254a1c] mt-0.5">
                {auditLogs
                  .filter((l) => Number(l.qtyDelta || 0) < 0)
                  .reduce((sum, l) => sum + Math.abs(Number(l.qtyDelta || 0)), 0)}{' '}
                units
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200">
              <div className="text-[10px] font-extrabold uppercase text-sky-800">
                Total Units Restocked
              </div>
              <div className="text-xl font-extrabold text-sky-950 mt-0.5">
                {auditLogs
                  .filter((l) => Number(l.qtyDelta || 0) > 0)
                  .reduce((sum, l) => sum + Number(l.qtyDelta || 0), 0)}{' '}
                units
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
              <div className="text-[10px] font-extrabold uppercase text-amber-800">
                Paid Orders Logged
              </div>
              <div className="text-xl font-extrabold text-amber-950 mt-0.5">
                {orders.length} orders
              </div>
            </div>
          </div>

          {auditLogs.length === 0 ? (
            <p className="text-slate-500">No sales or stock changes yet.</p>
          ) : (
            <div className="divide-y">
              {auditLogs.map((l) => (
                <div key={l.id} className="py-2.5 flex justify-between items-center gap-2">
                  <div>
                    <strong>{l.productName}</strong> •{' '}
                    <span className="text-slate-500">
                      {l.time} • {l.note}
                    </span>
                  </div>
                  <div
                    className={`font-extrabold ${
                      l.qtyDelta > 0
                        ? 'text-[#4d8c32]'
                        : l.qtyDelta < 0
                        ? 'text-amber-700'
                        : 'text-[#4d8c32]'
                    }`}
                  >
                    {l.qtyDelta > 0 ? `+${l.qtyDelta} units` : `${l.qtyDelta} units`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'wallet' && (
        !WALLET_ACTIONS_ENABLED ? (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-xs text-amber-950 space-y-2">
            <h2 className="font-extrabold text-sm">Seller test wallet</h2>
            <p>Top-ups, purchases, refunds and payouts are local test amounts only. No real money or M-Pesa is used.</p>
          </div>
        ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border p-5 space-y-3">
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-xs font-extrabold text-amber-900">
                  Internal Ledger — Order Amounts Not Yet Released
                </div>
                <div className="text-xl font-extrabold text-amber-950">
                  {formatKES(lockedBalance)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#edf5e6] border border-[#4d8c32]/25">
                <div className="text-xs font-extrabold text-[#254a1c]">
                  Internal Ledger — Released Order Amounts
                </div>
                <div className="text-xl font-extrabold text-[#254a1c]">
                  {formatKES(clearedBalance)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-sky-50 border border-sky-200">
                <div className="text-xs font-extrabold text-sky-900">
                  Total Released Orders
                </div>
                <div className="text-xl font-extrabold text-sky-950">
                  {formatKES(
                    orders
                      .filter((o) => o.status === 'RELEASED')
                      .reduce((sum, o) => sum + Number(o.sellerNetPayout || 0), 0)
                  )}
                </div>
              </div>
            </div>
            <div className="bg-white rounded-2xl border p-5 space-y-3 h-fit">
              <h4 className="text-sm font-extrabold">Simulate seller payout</h4>
              <input
                type="number"
                min="1"
                step="1"
                value={wdAmt}
                onChange={(event) => setWdAmt(event.target.value)}
                placeholder="Test payout amount (KES)"
                className="w-full px-3 py-2 text-xs border rounded-lg font-extrabold"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={wdPin}
                onChange={(event) => setWdPin(event.target.value.replace(/\D/g, ''))}
                placeholder="4-digit wallet PIN"
                className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  onWithdrawCleared(Number(wdAmt), wdPin);
                  setWdAmt('');
                  setWdPin('');
                }}
                className="w-full py-2.5 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white text-xs font-extrabold cursor-pointer"
              >
                Simulate payout
              </button>
              <p className="text-xs text-slate-600">
                Test ledger adjustment only. No M-Pesa payout is made; this balance is not cash.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border p-5 space-y-2 text-xs">
            <h4 className="font-extrabold text-sm">Released Order Ledger &amp; History</h4>
            {orders.filter((o) => o.status === 'RELEASED').length === 0 ? (
              <p className="text-slate-500">No released escrow payouts yet.</p>
            ) : (
              <div className="divide-y">
                {orders
                  .filter((o) => o.status === 'RELEASED')
                  .map((ord) => (
                    <div key={ord.id} className="py-2.5 flex justify-between items-center">
                      <div>
                        <strong className="text-slate-900">{ord.id}</strong> •{' '}
                        <span className="text-slate-600">
                          {ord.buyerName} • Ref: {ord.txCode || ord.id}
                        </span>
                      </div>
                      <span className="font-extrabold text-[#4d8c32]">
                        +{formatKES(ord.sellerNetPayout)} Released
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
        )
      )}
    </main>
  );
}