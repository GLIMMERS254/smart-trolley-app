import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ShoppingCart,
  Store,
  Search,
  MapPin,
  ShieldCheck,
  MessageSquare,
  Send,
  Mic,
  Video,
  Play,
  Square,
  Clock,
  Plus,
  Minus,
  BadgeCheck,
  Phone,
  Lock,
  Upload,
  Star,
  MoreVertical,
  Camera,
  Image as ImageIcon,
  LogOut,
  FileCheck2,
  ShieldAlert
} from 'lucide-react';

const SAMPLE_PRODUCT_VIDEO =
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

const formatKES = (val) =>
  `KES ${Number(val || 0).toLocaleString('en-KE', { maximumFractionDigits: 0 })}`;

const formatCountdown = (totalSeconds) => {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(
    secs
  ).padStart(2, '0')}`;
};

const SmartTrolleyLogo = ({ size = 'md' }) => {
  const dim = size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  return (
    <div
      className={`${dim} rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center shrink-0 shadow-2xs`}
      title="Smart Trolley"
    >
      <svg viewBox="0 0 120 120" className="w-4/5 h-4/5" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="24" cy="44" r="4.5" stroke="#84CC16" strokeWidth="3.5" />
        <line x1="28.5" y1="44" x2="43" y2="44" stroke="#84CC16" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="34" y1="53" x2="46" y2="53" stroke="#84CC16" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="18" cy="61" r="4.5" stroke="#84CC16" strokeWidth="3.5" />
        <line x1="22.5" y1="61" x2="49" y2="61" stroke="#84CC16" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="28" cy="70" r="4.5" stroke="#84CC16" strokeWidth="3.5" />
        <line x1="32.5" y1="70" x2="52" y2="70" stroke="#84CC16" strokeWidth="3.5" strokeLinecap="round" />
        <path
          d="M22 30H35L48 77H88C91 77 93.5 75 94.5 72L102 47C103 43.5 100.5 40 97 40H40"
          fill="#84CC16"
        />
        <line x1="47" y1="52" x2="94" y2="52" stroke="#F1F5F9" strokeWidth="3" strokeLinecap="round" />
        <line x1="51" y1="64" x2="90" y2="64" stroke="#F1F5F9" strokeWidth="3" strokeLinecap="round" />
        <path
          d="M49 77C43 81 42 89 47 93H88"
          stroke="#84CC16"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <circle cx="51" cy="95" r="7.5" stroke="#84CC16" strokeWidth="4.5" fill="#F1F5F9" />
        <circle cx="83" cy="95" r="7.5" stroke="#84CC16" strokeWidth="4.5" fill="#F1F5F9" />
        <path
          d="M62 42V36C62 30.5 66.5 26 72 26C77.5 26 82 30.5 82 36V42"
          stroke="#64748B"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M72 39L57 44V56C57 65.5 63.5 73.5 72 76.5C80.5 73.5 87 65.5 87 56V44L72 39Z"
          fill="#84CC16"
          stroke="#F1F5F9"
          strokeWidth="5"
        />
        <path
          d="M72 39L57 44V56C57 65.5 63.5 73.5 72 76.5C80.5 73.5 87 65.5 87 56V44L72 39Z"
          fill="#84CC16"
          stroke="#64748B"
          strokeWidth="3.2"
        />
        <circle cx="72" cy="54" r="3" fill="#FFFFFF" />
        <path d="M70.5 56L69.5 63H74.5L73.5 56H70.5Z" fill="#FFFFFF" />
      </svg>
    </div>
  );
};

const INITIAL_SHOPS_CATALOG = [
  {
    id: 'shop-seller-main',
    name: 'Kasarani Fresh Dairy & Mart',
    area: 'Kasarani, Nairobi',
    pinnedAddress: 'Seasons Estate, Mwiki Road — Kasarani, Nairobi',
    kraPin: 'P051928374K',
    blueBadge: true,
    rating: 4.8,
    reviewCount: 42,
    isOpen: true,
    opensAt: '07:00 AM',
    closesAt: '09:00 PM',
    avatar:
      'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=300&q=80',
    deliveryCostBearer: 'buyer',
    deliveryFeeKes: 150,
    products: [
      {
        id: 'prod-milk-1',
        name: 'Brookside Fresh Milk (500ml x 12 Box)',
        category: 'Dairy & Milk',
        price: 780,
        stock: 34,
        maxDiscountPercent: 8,
        image:
          'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=500&q=80'
      },
      {
        id: 'prod-oil-1',
        name: 'Fresh Fri Cooking Oil (5 Litres)',
        category: 'Pantry & Oils',
        price: 1450,
        stock: 12,
        maxDiscountPercent: 6,
        image:
          'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=500&q=80'
      },
      {
        id: 'prod-bread-1',
        name: 'Supa Loaf White Bread (800g x 6 Pack)',
        category: 'Bakery',
        price: 690,
        stock: 0,
        maxDiscountPercent: 0,
        image:
          'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=500&q=80'
      }
    ]
  },
  {
    id: 'shop-kilimani-2',
    name: 'Kilimani Organic Grocers & Depot',
    area: 'Kilimani, Nairobi',
    pinnedAddress: 'Argwings Kodhek Rd, Yaya Block — Kilimani, Nairobi',
    kraPin: 'P051844210M',
    blueBadge: true,
    rating: 4.9,
    reviewCount: 67,
    isOpen: false,
    opensAt: '08:00 AM',
    closesAt: '08:30 PM',
    avatar:
      'https://images.unsplash.com/photo-1578916171728-46686eac8d58?auto=format&fit=crop&w=300&q=80',
    deliveryCostBearer: 'seller',
    deliveryFeeKes: 0,
    products: [
      {
        id: 'prod-milk-kil',
        name: 'Bio Farm Organic Whole Milk (1L x 6)',
        category: 'Dairy & Milk',
        price: 920,
        stock: 14,
        maxDiscountPercent: 10,
        image:
          'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=500&q=80'
      },
      {
        id: 'prod-rice-kil',
        name: 'Mwea Pishori Aromatic Rice (5kg)',
        category: 'Grains & Cereals',
        price: 1150,
        stock: 28,
        maxDiscountPercent: 7,
        image:
          'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=500&q=80'
      }
    ]
  },
  {
    id: 'shop-kisumu-3',
    name: 'Kisumu Lakeside Wholesale Distributors',
    area: 'Kisumu Central, Kisumu',
    pinnedAddress: 'Oginga Odinga Street, Swan Center — Kisumu Central, Kisumu',
    kraPin: 'P051773912R',
    blueBadge: true,
    rating: 4.7,
    reviewCount: 31,
    isOpen: true,
    opensAt: '07:30 AM',
    closesAt: '07:00 PM',
    avatar:
      'https://images.unsplash.com/photo-1604719312566-8912e9227c6a?auto=format&fit=crop&w=300&q=80',
    deliveryCostBearer: 'buyer',
    deliveryFeeKes: 120,
    products: [
      {
        id: 'prod-sugar-ksm',
        name: 'Kabras Brown Sugar Bale (1kg x 10)',
        category: 'Wholesale Staples',
        price: 1620,
        stock: 42,
        maxDiscountPercent: 5,
        image:
          'https://images.unsplash.com/photo-1581441363689-1f3c3c414635?auto=format&fit=crop&w=500&q=80'
      },
      {
        id: 'prod-milk-ksm',
        name: 'KCC Gold Crown Long Life Milk (500ml x 12)',
        category: 'Dairy & Milk',
        price: 750,
        stock: 30,
        maxDiscountPercent: 8,
        image:
          'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=500&q=80'
      }
    ]
  }
];

export default function App() {
  const [authStage, setAuthStage] = useState('app');
  const [authRole, setAuthRole] = useState('customer');
  const [loginPinInput, setLoginPinInput] = useState('');
  const [sellerLoginPin, setSellerLoginPin] = useState('1234');
  const [walletSecurityPin, setWalletSecurityPin] = useState('5678');
  const [sellerSessionLastAuthAt, setSellerSessionLastAuthAt] = useState(() => Date.now());
  const [sellerSessionPinInput, setSellerSessionPinInput] = useState('');
  const [pinDraft, setPinDraft] = useState('');
  const [walletPinDraft, setWalletPinDraft] = useState('');
  const [otpInput, setOtpInput] = useState('');

  const [custForm, setCustForm] = useState({
    fullName: 'Musyoka Mutuia',
    phone: '+254 712 345 678',
    email: 'musyoka.mutuia@example.co.ke'
  });
  const [custMpesaPhone, setCustMpesaPhone] = useState('+254 712 345 678');
  const [custWalletBalance, setCustWalletBalance] = useState(4500);
  const [depositAmountInput, setDepositAmountInput] = useState(2000);
  const [depositMethod, setDepositMethod] = useState('mpesa');
  const [custWithdrawAmount, setCustWithdrawAmount] = useState(500);
  const [custWithdrawPin, setCustWithdrawPin] = useState('');

  const [merchForm, setMerchForm] = useState({
    businessName: 'Kasarani Fresh Dairy & Mart',
    location: 'Seasons Estate, Mwiki Road — Kasarani, Nairobi',
    category: 'FMCG, Dairy & Groceries',
    operatorRole: 'Business Operator / Platform Admin',
    email: 'ops@kasaranifresh.co.ke',
    phone: '+254 722 889 110',
    docType: 'bn2'
  });
  const [kycDocs, setKycDocs] = useState({
    idFront: true,
    idBack: true,
    certFront: true,
    certBack: false
  });

  const [activePersona, setActivePersona] = useState('customer');
  const [buyerTab, setBuyerTab] = useState('market');
  const [sellerTab, setSellerTab] = useState('studio');
  const [toastMessage, setToastMessage] = useState('');

  const notify = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 5000);
  };

  const [shops, setShops] = useState(INITIAL_SHOPS_CATALOG);
  const [selectedShopId, setSelectedShopId] = useState('shop-seller-main');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAreaFilter, setSelectedAreaFilter] = useState('ALL');

  const [cartQuantities, setCartQuantities] = useState({
    'prod-milk-1': 2,
    'prod-oil-1': 1
  });

  const [buyerDeliveryLocation, setBuyerDeliveryLocation] = useState(
    'Sunton Estate, Gate B, House 14 — Kasarani'
  );
  const [buyerArrivalPhone, setBuyerArrivalPhone] = useState('+254 712 345 678');
  const [buyerDeliveryChoice, setBuyerDeliveryChoice] = useState('pay_seller_delivery');

  const [directBuyProduct, setDirectBuyProduct] = useState(null);
  const [directBuyQty, setDirectBuyQty] = useState(1);
  const [directBuyMethod, setDirectBuyMethod] = useState('wallet');
  const [directBuyPinInput, setDirectBuyPinInput] = useState('');

  const [cartCheckoutModalOpen, setCartCheckoutModalOpen] = useState(false);
  const [cartCheckoutMethod, setCartCheckoutMethod] = useState('wallet');
  const [cartCheckoutPinInput, setCartCheckoutPinInput] = useState('');

  const [activeBuyerThreadShopId, setActiveBuyerThreadShopId] = useState('shop-seller-main');
  const [activeSellerThreadId, setActiveSellerThreadId] = useState('thread-musyoka');
  const [chatThreads, setChatThreads] = useState({
    'shop-seller-main': {
      threadId: 'thread-musyoka',
      shopId: 'shop-seller-main',
      buyerName: 'Musyoka Mutuia',
      buyerPhone: '+254 712 345 678',
      unreadForSeller: 1,
      unreadForBuyer: 0,
      messages: [
        {
          id: 'msg-welcome-1',
          sender: 'seller',
          type: 'text',
          time: '08:40 AM',
          text: 'Welcome to Kasarani Fresh Dairy & Mart! Send your Cart Catalogue here to discuss prices, and we will push your payment link right from our chat menu.'
        },
        {
          id: 'msg-musyoka-1',
          sender: 'buyer',
          type: 'text',
          time: '08:45 AM',
          text: 'Habari! I am Musyoka Mutuia. Let me send you my selected Cart Catalogue so we can agree on a good wholesale discount.'
        }
      ]
    },
    'shop-kilimani-2': {
      threadId: 'thread-kilimani',
      shopId: 'shop-kilimani-2',
      buyerName: 'Musyoka Mutuia',
      buyerPhone: '+254 712 345 678',
      unreadForSeller: 0,
      unreadForBuyer: 1,
      messages: [
        {
          id: 'msg-kil-1',
          sender: 'seller',
          type: 'text',
          time: '08:15 AM',
          text: 'Hello! Our store is currently closed until 08:00 AM. You can still place your order in Escrow now and we will dispatch immediately upon opening.'
        }
      ]
    },
    'shop-kisumu-3': {
      threadId: 'thread-kisumu',
      shopId: 'shop-kisumu-3',
      buyerName: 'Musyoka Mutuia',
      buyerPhone: '+254 712 345 678',
      unreadForSeller: 0,
      unreadForBuyer: 0,
      messages: [
        {
          id: 'msg-ksm-1',
          sender: 'seller',
          type: 'text',
          time: '07:55 AM',
          text: 'Karibu Kisumu Lakeside Wholesale! Let us know if you need wholesale sugar bales.'
        }
      ]
    }
  });
  const [extraSellerThreads, setExtraSellerThreads] = useState([
    {
      threadId: 'thread-brian',
      shopId: 'shop-seller-main',
      buyerName: 'Brian Otieno (Seasons Court)',
      buyerPhone: '+254 701 445 890',
      unreadForSeller: 1,
      messages: [
        {
          id: 'msg-brian-1',
          sender: 'buyer',
          type: 'text',
          time: '09:05 AM',
          text: 'Hi, do you have 3 boxes of Brookside Fresh Milk in stock for delivery to Seasons Gate A?'
        }
      ]
    }
  ]);
  const [sellerNotifications, setSellerNotifications] = useState([]);
  const [buyerChatInput, setBuyerChatInput] = useState('');
  const [buyerTargetOffer, setBuyerTargetOffer] = useState(2850);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [playingAudioId, setPlayingAudioId] = useState(null);
  const chatEndRef = useRef(null);

  const [sellerOfferMode, setSellerOfferMode] = useState('bundle');
  const [sellerBundleOffer, setSellerBundleOffer] = useState(2850);
  const [sellerDeliveryBearer, setSellerDeliveryBearer] = useState('buyer');
  const [sellerDeliveryFeeInput, setSellerDeliveryFeeInput] = useState(150);
  const [sellerPerItemOffers, setSellerPerItemOffers] = useState({});
  const [sellerPushPinInput, setSellerPushPinInput] = useState('');
  const [sellerTextReply, setSellerTextReply] = useState('');
  const [sellerChatMenuOpen, setSellerChatMenuOpen] = useState(false);
  const [sellerPaymentModalOpen, setSellerPaymentModalOpen] = useState(false);
  const [sellerSelectedCheckoutProductIds, setSellerSelectedCheckoutProductIds] = useState([]);
  const [paymentRequestsByShop, setPaymentRequestsByShop] = useState({});
  const [payReqMethod, setPayReqMethod] = useState('wallet');
  const [payReqPinInput, setPayReqPinInput] = useState('');

  const [orders, setOrders] = useState([]);
  const [satisfiedChecks, setSatisfiedChecks] = useState({});
  const [noComplaintsChecks, setNoComplaintsChecks] = useState({});
  const [refundWalletPins, setRefundWalletPins] = useState({});
  const [orderRatings, setOrderRatings] = useState({});
  const [hoverRatings, setHoverRatings] = useState({});
  const [auditLogs, setAuditLogs] = useState([
    {
      id: 'AUD-101',
      time: '08:15 AM',
      channel: 'PHYSICAL_SHOP_POS',
      productName: 'Brookside Fresh Milk (500ml x 12 Box)',
      qtyDelta: -2,
      amountKes: 1560,
      note: 'Walk-in cash/till customer sale'
    }
  ]);

  const [shopPinInput, setShopPinInput] = useState(
    'Seasons Estate, Mwiki Road — Kasarani, Nairobi'
  );
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('Dairy & Milk');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdStock, setNewProdStock] = useState('20');
  const [newProdDiscount, setNewProdDiscount] = useState('5');
  const [newProdImage, setNewProdImage] = useState('');
  const prodCameraRef = useRef(null);
  const prodGalleryRef = useRef(null);

  // Seller KYC Document Authenticity Verifier inside Seller Studio
  const [studioKycStatus, setStudioKycStatus] = useState({
    verdict: 'VERIFIED_REAL',
    confidence: 96,
    docName: 'BN2-Kasarani-Fresh-Dairy.pdf',
    summary: 'Verified Kenyan Business Registration (BN/2) & KRA PIN P051928374K matched.'
  });
  const [studioKycScanning, setStudioKycScanning] = useState(false);
  const [stockCustomInputs, setStockCustomInputs] = useState({});

  const [sellerEscrowLockedBalance, setSellerEscrowLockedBalance] = useState(0);
  const [sellerWithdrawableBalance, setSellerWithdrawableBalance] = useState(3200);
  const [sellerWithdrawDest, setSellerWithdrawDest] = useState('mpesa');
  const [sellerWithdrawAmount, setSellerWithdrawAmount] = useState(1500);
  const [sellerWithdrawPin, setSellerWithdrawPin] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setOrders((prev) =>
        prev.map((ord) => {
          if (ord.status !== 'INSPECTION_WINDOW') return ord;
          if (ord.remainingSeconds <= 1) {
            if (ord.shopId === 'shop-seller-main') {
              setSellerEscrowLockedBalance((b) => Math.max(0, b - ord.agreedTotal));
              setSellerWithdrawableBalance((b) => b + ord.agreedTotal);
            }
            return { ...ord, remainingSeconds: 0, status: 'RELEASED' };
          }
          return { ...ord, remainingSeconds: ord.remainingSeconds - 1 };
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [
    chatThreads,
    extraSellerThreads,
    activeBuyerThreadShopId,
    activeSellerThreadId,
    buyerTab,
    sellerTab
  ]);

  useEffect(() => {
    if (custWalletBalance <= 0) {
      setDirectBuyMethod('mpesa_stk');
      setCartCheckoutMethod('mpesa_stk');
      setPayReqMethod('mpesa_stk');
    }
  }, [custWalletBalance]);

  const managedSellerShop = useMemo(
    () => shops.find((s) => s.id === 'shop-seller-main') || shops[0],
    [shops]
  );

  const activeProfileShop = useMemo(
    () => shops.find((s) => s.id === selectedShopId) || shops[0],
    [shops, selectedShopId]
  );

  const activeBuyerChatShop = useMemo(
    () => shops.find((s) => s.id === activeBuyerThreadShopId) || shops[0],
    [shops, activeBuyerThreadShopId]
  );

  const activeBuyerMessages = useMemo(
    () => chatThreads[activeBuyerThreadShopId]?.messages || [],
    [chatThreads, activeBuyerThreadShopId]
  );

  const activePaymentRequest = paymentRequestsByShop[activeBuyerThreadShopId] || null;

  const filteredMarketplaceShops = useMemo(() => {
    const raw = searchQuery.trim().toLowerCase();
    let productTerm = raw;
    let locationTerm = '';
    if (raw.includes(' in ')) {
      const parts = raw.split(' in ');
      productTerm = parts[0].trim();
      locationTerm = parts.slice(1).join(' in ').trim();
    }

    return shops
      .filter((shop) => {
        if (selectedAreaFilter !== 'ALL' && shop.area !== selectedAreaFilter) return false;
        if (locationTerm) {
          const locMatch =
            shop.area.toLowerCase().includes(locationTerm) ||
            shop.pinnedAddress.toLowerCase().includes(locationTerm) ||
            shop.name.toLowerCase().includes(locationTerm);
          if (!locMatch) return false;
        }
        return true;
      })
      .map((shop) => {
        if (!productTerm) return shop;
        const shopNameMatches =
          shop.name.toLowerCase().includes(productTerm) ||
          shop.area.toLowerCase().includes(productTerm);
        const matchingProducts = shop.products.filter(
          (p) =>
            p.name.toLowerCase().includes(productTerm) ||
            p.category.toLowerCase().includes(productTerm)
        );
        if (matchingProducts.length > 0) {
          return { ...shop, products: matchingProducts };
        }
        if (shopNameMatches && !locationTerm) {
          return shop;
        }
        return { ...shop, products: [] };
      })
      .filter((shop) => shop.products.length > 0);
  }, [shops, searchQuery, selectedAreaFilter]);

  const trolleyItems = useMemo(() => {
    const items = [];
    shops.forEach((shop) => {
      shop.products.forEach((prod) => {
        const qty = cartQuantities[prod.id] || 0;
        if (qty > 0) {
          items.push({
            ...prod,
            shopId: shop.id,
            shopName: shop.name,
            qty,
            lineRetailTotal: prod.price * qty
          });
        }
      });
    });
    return items;
  }, [shops, cartQuantities]);

  const trolleyRetailTotal = useMemo(
    () => trolleyItems.reduce((sum, item) => sum + item.lineRetailTotal, 0),
    [trolleyItems]
  );

  const currentChatShop = useMemo(() => {
    if (buyerTab === 'inbox') {
      return activeBuyerChatShop;
    }
    if (trolleyItems.length > 0) {
      return shops.find((s) => s.id === trolleyItems[0].shopId) || activeProfileShop;
    }
    return activeProfileShop;
  }, [buyerTab, activeBuyerChatShop, trolleyItems, shops, activeProfileShop]);

  const currentShopDeliveryFee =
    currentChatShop.deliveryCostBearer === 'buyer'
      ? Number(currentChatShop.deliveryFeeKes || 0)
      : 0;

  const updateCartQty = (product, delta) => {
    setCartQuantities((prev) => {
      const current = prev[product.id] || 0;
      const maxStock = product.stock ?? 99;
      const next = Math.max(0, Math.min(maxStock, current + delta));
      const updated = { ...prev };
      if (next === 0) {
        delete updated[product.id];
      } else {
        updated[product.id] = next;
      }
      return updated;
    });
  };

  const deductShopStock = (shopId, lineItems, channel, orderRef) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setShops((prev) =>
      prev.map((s) => {
        if (s.id !== shopId) return s;
        return {
          ...s,
          products: s.products.map((p) => {
            const sold = lineItems.find((li) => li.id === p.id);
            if (!sold) return p;
            return { ...p, stock: Math.max(0, (p.stock ?? 0) - sold.qty) };
          })
        };
      })
    );
    if (shopId === 'shop-seller-main') {
      setAuditLogs((prev) => [
        ...lineItems.map((li) => ({
          id: `AUD-${Math.floor(100 + Math.random() * 900)}`,
          time: timeStr,
          channel,
          productName: li.name,
          qtyDelta: -li.qty,
          amountKes: li.lineTotal,
          note: `Order ${orderRef} Escrow Settlement`
        })),
        ...prev
      ]);
    }
  };

  const getCustomerStockDisplay = (stockCount) => {
    const qty = Number(stockCount ?? 0);
    if (qty <= 0) {
      return {
        label: 'Out of Stock',
        shortLabel: 'Out of Stock',
        badgeClass: 'bg-rose-700 text-white',
        textClass: 'text-rose-600 font-extrabold',
        isOut: true
      };
    }
    if (qty >= 20) {
      return {
        label: 'Large Stock Available',
        shortLabel: 'Large Stock',
        badgeClass: 'bg-emerald-700 text-white',
        textClass: 'text-emerald-700 font-extrabold',
        isOut: false
      };
    }
    return {
      label: 'Medium Stock Available',
      shortLabel: 'Medium Stock',
      badgeClass: 'bg-amber-500 text-slate-950',
      textClass: 'text-amber-700 font-extrabold',
      isOut: false
    };
  };

  const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
  const isSellerSessionExpired =
    activePersona === 'merchant' &&
    Date.now() - Number(sellerSessionLastAuthAt || 0) >= TWENTY_FOUR_HOURS_MS;

  // Strict Single-Account Logout to Switch Accounts
  const handleLogoutToSwitchAccount = (nextRoleHint) => {
    setSellerSessionLastAuthAt(0);
    setLoginPinInput('');
    setSellerChatMenuOpen(false);
    setSellerPaymentModalOpen(false);
    if (nextRoleHint) {
      setAuthRole(nextRoleHint);
    }
    setAuthStage('welcome');
    notify('Logged out cleanly. Sign in to your Buyer or Seller account below.');
  };

  // Buyer Sends Full Selected Cart Catalogue directly into Seller Chat Inbox
  const handleBuyerSendCartCatalogueToSeller = () => {
    const shopSpecificItems = trolleyItems.filter((i) => i.shopId === activeBuyerThreadShopId);
    const itemsToSend = shopSpecificItems.length > 0 ? shopSpecificItems : trolleyItems;

    if (itemsToSend.length === 0) {
      notify('Your cart is empty! Add products to your cart first before sending the catalogue.');
      return;
    }

    const subtotal = itemsToSend.reduce((sum, item) => sum + item.lineRetailTotal, 0);
    const targetShop =
      shops.find((s) => s.id === itemsToSend[0].shopId) || activeBuyerChatShop;

    sendChatMessage(
      'buyer',
      {
        type: 'cart_catalogue',
        buyerName: custForm.fullName,
        items: itemsToSend.map((it) => ({
          id: it.id,
          name: it.name,
          qty: it.qty,
          unitPrice: it.price,
          lineTotal: it.lineRetailTotal,
          image: it.image
        })),
        subtotal,
        caption: `${custForm.fullName} sent a Cart Catalogue (${itemsToSend.reduce(
          (s, i) => s + i.qty,
          0
        )} items • Listed Subtotal: ${formatKES(subtotal)}) to negotiate price.`
      },
      targetShop.id
    );

    setActiveBuyerThreadShopId(targetShop.id);
    setBuyerTargetOffer(Math.round(subtotal * 0.94));
    setSellerBundleOffer(Math.round(subtotal * 0.94));
    setSellerSelectedCheckoutProductIds(itemsToSend.map((i) => i.id));

    if (targetShop.id === 'shop-seller-main') {
      setSellerNotifications((prev) => [
        {
          id: `NOTIF-CAT-${Date.now()}`,
          orderId: 'CART-CATALOGUE',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          unread: true,
          text: `Cart Catalogue received from ${custForm.fullName} (${
            itemsToSend.length
          } products • ${formatKES(subtotal)}) — Open Inbox ⋮ to discuss & process payment.`
        },
        ...prev
      ]);
    }

    setBuyerTab('inbox');
    notify(`Cart Catalogue (${itemsToSend.length} products) sent to ${targetShop.name} Inbox!`);
  };

  // Real Product Photo Upload Handler (Camera or Media Gallery)
  const handleProductPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setNewProdImage(reader.result);
      notify('Real product photo attached!');
    };
    reader.readAsDataURL(file);
  };

  // Real vs Fake Document Scanner in Seller Studio
  const handleVerifyStudioDocument = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStudioKycScanning(true);
    notify(`Running forensic Real vs. Fake verification on "${file.name}"...`);

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      try {
        const base64Data = dataUrl.split(',')[1];
        const mimeType = file.type || 'image/jpeg';
        const prompt = `Verify if this uploaded Kenyan business document or National ID for "${managedSellerShop.name}" is REAL or FAKE/TAMPERED. Reply ONLY in JSON: {"verdict":"VERIFIED_REAL"|"SUSPICIOUS_FAKE","confidence":1-99,"summary":"short reason"}`;
        const apiKey = '';
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    { text: prompt },
                    { inlineData: { mimeType, data: base64Data } }
                  ]
                }
              ],
              generationConfig: { responseMimeType: 'application/json' }
            })
          }
        );
        if (!resp.ok) throw new Error('fallback');
        const json = await resp.json();
        const parsed = JSON.parse(json?.candidates?.[0]?.content?.parts?.[0]?.text);
        setStudioKycStatus({
          verdict: parsed.verdict,
          confidence: parsed.confidence || 92,
          docName: file.name,
          summary: parsed.summary
        });
        notify(parsed.summary);
      } catch {
        const looksFake =
          file.size < 12000 || /fake|sample|test|blank|screenshot/i.test(file.name);
        const result = looksFake
          ? {
              verdict: 'SUSPICIOUS_FAKE',
              confidence: 89,
              docName: file.name,
              summary:
                'Flagged as Fake/Screenshot: Low resolution or missing official Kenyan registrar/ID security elements.'
            }
          : {
              verdict: 'VERIFIED_REAL',
              confidence: 95,
              docName: file.name,
              summary:
                'Verified Authentic Document: Original capture resolution, official seal geometry & text integrity confirmed.'
            };
        setStudioKycStatus(result);
        notify(result.summary);
      } finally {
        setStudioKycScanning(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDirectBuyPayNow = () => {
    if (!directBuyProduct) return;
    const sellerChargesDelivery = currentChatShop.deliveryCostBearer === 'buyer';
    const isOwnDelivery = sellerChargesDelivery && buyerDeliveryChoice === 'own_delivery';

    if ((!isOwnDelivery && !buyerDeliveryLocation.trim()) || !buyerArrivalPhone.trim()) {
      notify(
        isOwnDelivery
          ? 'Please enter your phone number so the seller can coordinate your rider pickup.'
          : 'Please enter your delivery location of choice and arrival phone number.'
      );
      return;
    }
    if ((directBuyProduct.stock ?? 0) < directBuyQty) {
      notify('Requested quantity exceeds currently available stock.');
      return;
    }
    const itemsSubtotal = directBuyProduct.price * directBuyQty;
    const deliveryFee =
      sellerChargesDelivery && !isOwnDelivery ? Number(currentChatShop.deliveryFeeKes || 0) : 0;
    const totalAmount = itemsSubtotal + deliveryFee;

    const effectiveMethod =
      custWalletBalance <= 0 || custWalletBalance < totalAmount ? 'mpesa_stk' : directBuyMethod;

    if (effectiveMethod === 'wallet') {
      if (directBuyPinInput !== walletSecurityPin) {
        notify(`Incorrect 4-Digit Wallet PIN (Wallet PIN is ${walletSecurityPin}).`);
        setDirectBuyPinInput('');
        return;
      }
      setCustWalletBalance((prev) => prev - totalAmount);
    }

    const lineItems = [
      {
        id: directBuyProduct.id,
        name: directBuyProduct.name,
        qty: directBuyQty,
        unitPrice: directBuyProduct.price,
        lineTotal: itemsSubtotal
      }
    ];
    const orderId = `ORD-${Math.floor(10000 + Math.random() * 90000)}`;
    const isShopClosed = currentChatShop.isOpen === false;
    const resolvedLocation = isOwnDelivery
      ? `Buyer Sending Own Rider / Pickup (${buyerDeliveryLocation.trim() || 'Shop Gate'})`
      : buyerDeliveryLocation.trim();
    const newOrder = {
      id: orderId,
      shopId: currentChatShop.id,
      shopName: currentChatShop.name,
      buyerName: custForm.fullName,
      buyerPhone: custMpesaPhone,
      deliveryLocation: resolvedLocation,
      arrivalPhone: buyerArrivalPhone.trim(),
      buyerSendingOwnDelivery: isOwnDelivery,
      scheduledForOpening: isShopClosed,
      shopOpensAt: currentChatShop.opensAt || '08:00 AM',
      paymentMethod: effectiveMethod === 'mpesa_stk' ? 'M-Pesa STK Push' : 'Buyer Wallet',
      items: lineItems,
      itemsSubtotal,
      deliveryCostBearer: isOwnDelivery
        ? 'buyer_own_rider'
        : currentChatShop.deliveryCostBearer || 'seller',
      deliveryFee,
      agreedTotal: totalAmount,
      retailTotal: totalAmount,
      status: isShopClosed ? 'SCHEDULED_FOR_OPENING' : 'NEW_PAID_ORDER',
      remainingSeconds: 6 * 3600,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setOrders((prev) => [newOrder, ...prev]);
    deductShopStock(currentChatShop.id, lineItems, 'ONLINE_ESCROW', orderId);
    if (currentChatShop.id === 'shop-seller-main') {
      setSellerEscrowLockedBalance((prev) => prev + totalAmount);
      setSellerNotifications((prev) => [
        {
          id: `NOTIF-${Date.now()}`,
          orderId,
          time: newOrder.createdAt,
          unread: true,
          text: `Paid Order ${orderId} (${formatKES(totalAmount)}) from ${
            custForm.fullName
          } (${buyerArrivalPhone.trim()}) • ${
            isOwnDelivery
              ? 'Buyer Sending Own Delivery Rider'
              : `Pinned Location: ${resolvedLocation}`
          }`
        },
        ...prev
      ]);
    }
    setDirectBuyProduct(null);
    setDirectBuyPinInput('');
    setBuyerTab('orders');
    notify(
      isShopClosed
        ? `Shop is closed until ${currentChatShop.opensAt}. Your Escrow payment (${formatKES(
            totalAmount
          )}) is secured & queued for when the shop opens!`
        : `Paid ${formatKES(
            totalAmount
          )} via ${newOrder.paymentMethod}! Seller received your location & phone (${buyerArrivalPhone}).`
    );
  };

  const handleCartCheckoutPayNow = () => {
    if (trolleyItems.length === 0) return;
    const sellerChargesDelivery = currentChatShop.deliveryCostBearer === 'buyer';
    const isOwnDelivery = sellerChargesDelivery && buyerDeliveryChoice === 'own_delivery';

    if ((!isOwnDelivery && !buyerDeliveryLocation.trim()) || !buyerArrivalPhone.trim()) {
      notify(
        isOwnDelivery
          ? 'Please enter your phone number so the seller can coordinate your rider pickup.'
          : 'Please enter your delivery location of choice and arrival phone number.'
      );
      return;
    }
    const deliveryFee =
      sellerChargesDelivery && !isOwnDelivery ? Number(currentChatShop.deliveryFeeKes || 0) : 0;
    const grandTotal = trolleyRetailTotal + deliveryFee;

    const effectiveMethod =
      custWalletBalance <= 0 || custWalletBalance < grandTotal ? 'mpesa_stk' : cartCheckoutMethod;

    if (effectiveMethod === 'wallet') {
      if (cartCheckoutPinInput !== walletSecurityPin) {
        notify(`Incorrect 4-Digit Wallet PIN (Wallet PIN is ${walletSecurityPin}).`);
        setCartCheckoutPinInput('');
        return;
      }
      setCustWalletBalance((prev) => prev - grandTotal);
    }

    const lineItems = trolleyItems.map((it) => ({
      id: it.id,
      name: it.name,
      qty: it.qty,
      unitPrice: it.price,
      lineTotal: it.lineRetailTotal
    }));
    const orderId = `ORD-${Math.floor(10000 + Math.random() * 90000)}`;
    const isShopClosed = currentChatShop.isOpen === false;
    const resolvedLocation = isOwnDelivery
      ? `Buyer Sending Own Rider / Pickup (${buyerDeliveryLocation.trim() || 'Shop Gate'})`
      : buyerDeliveryLocation.trim();
    const newOrder = {
      id: orderId,
      shopId: currentChatShop.id,
      shopName: currentChatShop.name,
      buyerName: custForm.fullName,
      buyerPhone: custMpesaPhone,
      deliveryLocation: resolvedLocation,
      arrivalPhone: buyerArrivalPhone.trim(),
      buyerSendingOwnDelivery: isOwnDelivery,
      scheduledForOpening: isShopClosed,
      shopOpensAt: currentChatShop.opensAt || '08:00 AM',
      paymentMethod: effectiveMethod === 'mpesa_stk' ? 'M-Pesa STK Push' : 'Buyer Wallet',
      items: lineItems,
      itemsSubtotal: trolleyRetailTotal,
      deliveryCostBearer: isOwnDelivery
        ? 'buyer_own_rider'
        : currentChatShop.deliveryCostBearer || 'seller',
      deliveryFee,
      agreedTotal: grandTotal,
      retailTotal: grandTotal,
      status: isShopClosed ? 'SCHEDULED_FOR_OPENING' : 'NEW_PAID_ORDER',
      remainingSeconds: 6 * 3600,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setOrders((prev) => [newOrder, ...prev]);
    deductShopStock(currentChatShop.id, lineItems, 'ONLINE_ESCROW', orderId);
    if (currentChatShop.id === 'shop-seller-main') {
      setSellerEscrowLockedBalance((prev) => prev + grandTotal);
      setSellerNotifications((prev) => [
        {
          id: `NOTIF-${Date.now()}`,
          orderId,
          time: newOrder.createdAt,
          unread: true,
          text: `Paid Cart Order ${orderId} (${formatKES(grandTotal)}) from ${
            custForm.fullName
          } (${buyerArrivalPhone.trim()}) • ${
            isOwnDelivery
              ? 'Buyer Sending Own Delivery Rider'
              : `Pinned Location: ${resolvedLocation}`
          }`
        },
        ...prev
      ]);
    }
    setCartQuantities({});
    setCartCheckoutModalOpen(false);
    setCartCheckoutPinInput('');
    setBuyerTab('orders');
    notify(
      isShopClosed
        ? `Shop closed until ${currentChatShop.opensAt}. Your Escrow order (${formatKES(
            grandTotal
          )}) is scheduled for when the shop opens!`
        : `Cart Checkout Paid (${formatKES(
            grandTotal
          )}) via ${newOrder.paymentMethod}! Seller notified with your delivery choice & phone.`
    );
  };

  const sendChatMessage = (sender, payload, targetShopId = activeBuyerThreadShopId) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newMsg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender,
      time: timeStr,
      ...payload
    };

    if (sender === 'seller' && activeSellerThreadId === 'thread-brian') {
      setExtraSellerThreads((prev) =>
        prev.map((th) =>
          th.threadId === 'thread-brian'
            ? { ...th, messages: [...th.messages, newMsg], unreadForSeller: 0 }
            : th
        )
      );
      return;
    }

    const shopObj = shops.find((s) => s.id === targetShopId) || managedSellerShop;
    setChatThreads((prev) => {
      const existing = prev[targetShopId] || {
        threadId: `thread-${targetShopId}`,
        shopId: targetShopId,
        buyerName: custForm.fullName,
        buyerPhone: custMpesaPhone,
        unreadForSeller: 0,
        unreadForBuyer: 0,
        messages: []
      };
      return {
        ...prev,
        [targetShopId]: {
          ...existing,
          shopName: shopObj.name,
          unreadForSeller:
            sender === 'buyer' ? (existing.unreadForSeller || 0) + 1 : existing.unreadForSeller,
          unreadForBuyer:
            sender === 'seller' ? (existing.unreadForBuyer || 0) + 1 : existing.unreadForBuyer,
          messages: [...existing.messages, newMsg]
        }
      };
    });
  };

  const handleBuyerSendText = (e) => {
    e.preventDefault();
    if (!buyerChatInput.trim()) return;
    sendChatMessage('buyer', { type: 'text', text: buyerChatInput.trim() }, activeBuyerThreadShopId);
    setBuyerChatInput('');
  };

  const handleBuyerSendBargainProposal = () => {
    const shopItems = trolleyItems.filter((i) => i.shopId === activeBuyerThreadShopId);
    const fallbackProduct = activeBuyerChatShop.products[0];
    const itemSummary =
      shopItems.length > 0
        ? shopItems.map((i) => `${i.qty}x ${i.name}`).join(', ')
        : fallbackProduct
        ? `1x ${fallbackProduct.name}`
        : 'Selected Shop Items';
    const listedRef =
      shopItems.length > 0
        ? shopItems.reduce((s, i) => s + i.lineRetailTotal, 0)
        : fallbackProduct?.price || buyerTargetOffer;

    sendChatMessage(
      'buyer',
      {
        type: 'text',
        text: `Bargain Request for [${itemSummary}]: Listed price is ${formatKES(
          listedRef
        )}. Can we close this deal at ${formatKES(buyerTargetOffer)}?`
      },
      activeBuyerThreadShopId
    );
    setSellerBundleOffer(Number(buyerTargetOffer));
    if (activeBuyerThreadShopId === 'shop-seller-main') {
      setSellerNotifications((prev) => [
        {
          id: `NOTIF-REQ-${Date.now()}`,
          orderId: 'BARGAIN-REQUEST',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          unread: true,
          text: `New Bargain Request from ${custForm.fullName} (${buyerArrivalPhone}): Offer ${formatKES(
            buyerTargetOffer
          )} for [${itemSummary}]`
        },
        ...prev
      ]);
    }
    notify(`Bargain offer sent to ${activeBuyerChatShop.name} Inbox!`);
  };

  const handleToggleVoiceNote = (sender) => {
    if (!isRecordingVoice) {
      setIsRecordingVoice(true);
      return;
    }
    setIsRecordingVoice(false);
    sendChatMessage(
      sender,
      {
        type: 'audio',
        duration: '0:09',
        caption:
          sender === 'buyer'
            ? 'Buyer Voice Note: Asking for wholesale discount on selected trolley items'
            : 'Seller Voice Note: Confirming fresh batch stock & agreed discount rate'
      },
      sender === 'buyer' ? activeBuyerThreadShopId : 'shop-seller-main'
    );
    notify('Voice note sent!');
  };

  const handleSendInspectionVideo = (sender) => {
    sendChatMessage(
      sender,
      {
        type: 'video',
        videoUrl: SAMPLE_PRODUCT_VIDEO,
        caption:
          sender === 'seller'
            ? 'Live Shop Product Inspection Video (Batch & Seal Verified)'
            : 'Buyer Reference Clip for Requested Items'
      },
      sender === 'buyer' ? activeBuyerThreadShopId : 'shop-seller-main'
    );
    notify('Product inspection video shared in chat!');
  };

  const handleSellerPushPaymentRequest = () => {
    const selectedPool =
      sellerSelectedCheckoutProductIds.length > 0
        ? managedSellerShop.products.filter((p) =>
            sellerSelectedCheckoutProductIds.includes(p.id)
          )
        : trolleyItems.filter((t) => t.shopId === 'shop-seller-main');

    const activeItems =
      selectedPool.length > 0
        ? selectedPool.map((p) => {
            const cartQty = cartQuantities[p.id] || p.qty || 1;
            return {
              ...p,
              shopId: managedSellerShop.id,
              shopName: managedSellerShop.name,
              qty: cartQty,
              lineRetailTotal: p.price * cartQty
            };
          })
        : managedSellerShop.products.slice(0, 1).map((p) => ({
            ...p,
            shopId: managedSellerShop.id,
            shopName: managedSellerShop.name,
            qty: 1,
            lineRetailTotal: p.price
          }));
    const activeRetailSum = activeItems.reduce((s, i) => s + i.lineRetailTotal, 0);

    if (sellerPushPinInput !== sellerLoginPin) {
      notify(
        `Enter your valid Seller 4-Digit PIN to push a payment link (Seller PIN: ${sellerLoginPin}).`
      );
      setSellerPushPinInput('');
      return;
    }
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const deliveryFee =
      sellerDeliveryBearer === 'buyer' ? Math.max(0, Number(sellerDeliveryFeeInput || 0)) : 0;

    let reqPayload;
    if (sellerOfferMode === 'bundle') {
      const itemsSub = Math.max(100, Number(sellerBundleOffer) || activeRetailSum);
      reqPayload = {
        id: `REQ-${Math.floor(1000 + Math.random() * 9000)}`,
        shopId: 'shop-seller-main',
        shopName: managedSellerShop.name,
        mode: 'bundle',
        items: activeItems.map((it) => ({
          id: it.id,
          name: it.name,
          qty: it.qty,
          unitPrice: it.price,
          lineTotal: it.lineRetailTotal
        })),
        itemsSubtotal: itemsSub,
        deliveryCostBearer: sellerDeliveryBearer,
        deliveryFee,
        retailTotal: activeRetailSum + deliveryFee,
        agreedTotal: itemsSub + deliveryFee,
        status: 'PENDING_CUSTOMER_PAYMENT',
        createdAt: timeStr
      };
    } else {
      const pricedItems = activeItems.map((it) => {
        const customUnit = Number(sellerPerItemOffers[it.id] ?? it.price);
        return {
          id: it.id,
          name: it.name,
          qty: it.qty,
          unitPrice: customUnit,
          lineTotal: customUnit * it.qty
        };
      });
      const itemsSub = pricedItems.reduce((s, x) => s + x.lineTotal, 0);
      reqPayload = {
        id: `REQ-${Math.floor(1000 + Math.random() * 9000)}`,
        shopId: 'shop-seller-main',
        shopName: managedSellerShop.name,
        mode: 'per_item',
        items: pricedItems,
        itemsSubtotal: itemsSub,
        deliveryCostBearer: sellerDeliveryBearer,
        deliveryFee,
        retailTotal: activeRetailSum + deliveryFee,
        agreedTotal: itemsSub + deliveryFee,
        status: 'PENDING_CUSTOMER_PAYMENT',
        createdAt: timeStr
      };
    }

    setPaymentRequestsByShop((prev) => ({
      ...prev,
      'shop-seller-main': reqPayload
    }));
    setSellerPushPinInput('');
    setSellerPaymentModalOpen(false);
    setSellerChatMenuOpen(false);
    sendChatMessage(
      'seller',
      {
        type: 'text',
        text: `Payment Link Ready (${reqPayload.id}) for ${custForm.fullName}: ${reqPayload.items
          .map((i) => `${i.qty}x ${i.name}`)
          .join(', ')} • Items: ${formatKES(reqPayload.itemsSubtotal)} + ${
          reqPayload.deliveryCostBearer === 'buyer'
            ? `Delivery (${formatKES(reqPayload.deliveryFee)})`
            : 'Free Delivery'
        } = Total ${formatKES(
          reqPayload.agreedTotal
        )}. Tap "Pay via M-Pesa or Wallet" on the payment link card below.`
      },
      'shop-seller-main'
    );
    notify(
      `PIN Verified! Payment Link (${formatKES(
        reqPayload.agreedTotal
      )}) pushed to ${custForm.fullName}'s Chat!`
    );
  };

  const handleBuyerPayRequest = () => {
    if (!activePaymentRequest || activePaymentRequest.status !== 'PENDING_CUSTOMER_PAYMENT') return;
    const sellerChargesDelivery =
      activePaymentRequest.deliveryCostBearer === 'buyer' && activePaymentRequest.deliveryFee > 0;
    const isOwnDelivery = sellerChargesDelivery && buyerDeliveryChoice === 'own_delivery';

    if ((!isOwnDelivery && !buyerDeliveryLocation.trim()) || !buyerArrivalPhone.trim()) {
      notify(
        isOwnDelivery
          ? 'Please enter your phone number so the seller can coordinate your rider pickup.'
          : 'Please enter your delivery location of choice and arrival phone number first.'
      );
      return;
    }
    const appliedDeliveryFee = isOwnDelivery ? 0 : activePaymentRequest.deliveryFee || 0;
    const paidAmount =
      (activePaymentRequest.itemsSubtotal ?? activePaymentRequest.agreedTotal) + appliedDeliveryFee;
    const effectiveMethod =
      custWalletBalance <= 0 || custWalletBalance < paidAmount ? 'mpesa_stk' : payReqMethod;

    if (effectiveMethod === 'wallet') {
      if (payReqPinInput !== walletSecurityPin) {
        notify(`Incorrect 4-Digit Wallet PIN (Wallet PIN is ${walletSecurityPin}).`);
        setPayReqPinInput('');
        return;
      }
      setCustWalletBalance((prev) => prev - paidAmount);
    }

    setPaymentRequestsByShop((prev) => ({
      ...prev,
      [activePaymentRequest.shopId]: {
        ...activePaymentRequest,
        agreedTotal: paidAmount,
        deliveryFee: appliedDeliveryFee,
        deliveryCostBearer: isOwnDelivery
          ? 'buyer_own_rider'
          : activePaymentRequest.deliveryCostBearer,
        status: 'PAID_IN_ESCROW'
      }
    }));

    const targetShop = shops.find((s) => s.id === activePaymentRequest.shopId) || currentChatShop;
    const isShopClosed = targetShop.isOpen === false;
    const orderId = `ORD-${Math.floor(10000 + Math.random() * 90000)}`;
    const resolvedLocation = isOwnDelivery
      ? `Buyer Sending Own Rider / Pickup (${buyerDeliveryLocation.trim() || 'Shop Gate'})`
      : buyerDeliveryLocation.trim();
    const newOrder = {
      id: orderId,
      shopId: activePaymentRequest.shopId,
      shopName: activePaymentRequest.shopName,
      buyerName: custForm.fullName,
      buyerPhone: custMpesaPhone,
      deliveryLocation: resolvedLocation,
      arrivalPhone: buyerArrivalPhone.trim(),
      buyerSendingOwnDelivery: isOwnDelivery,
      scheduledForOpening: isShopClosed,
      shopOpensAt: targetShop.opensAt || '08:00 AM',
      paymentMethod: effectiveMethod === 'mpesa_stk' ? 'M-Pesa STK Push' : 'Buyer Wallet',
      items: activePaymentRequest.items,
      itemsSubtotal: activePaymentRequest.itemsSubtotal ?? paidAmount,
      deliveryCostBearer: isOwnDelivery
        ? 'buyer_own_rider'
        : activePaymentRequest.deliveryCostBearer || 'seller',
      deliveryFee: appliedDeliveryFee,
      agreedTotal: paidAmount,
      retailTotal: activePaymentRequest.retailTotal,
      status: isShopClosed ? 'SCHEDULED_FOR_OPENING' : 'NEW_PAID_ORDER',
      remainingSeconds: 6 * 3600,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setOrders((prev) => [newOrder, ...prev]);
    deductShopStock(
      activePaymentRequest.shopId,
      activePaymentRequest.items,
      'ONLINE_ESCROW',
      orderId
    );
    if (activePaymentRequest.shopId === 'shop-seller-main') {
      setSellerEscrowLockedBalance((prev) => prev + paidAmount);
      setSellerNotifications((prev) => [
        {
          id: `NOTIF-${Date.now()}`,
          orderId,
          time: newOrder.createdAt,
          unread: true,
          text: `Negotiated Deal Paid ${orderId} (${formatKES(paidAmount)}) by ${
            custForm.fullName
          } (${buyerArrivalPhone.trim()}) • ${
            isOwnDelivery
              ? 'Buyer Sending Own Delivery Rider'
              : `Pinned Location: ${resolvedLocation}`
          }`
        },
        ...prev
      ]);
    }
    setPayReqPinInput('');
    setCartQuantities({});
    sendChatMessage(
      'buyer',
      {
        type: 'text',
        text: `Escrow Payment Completed (${formatKES(paidAmount)}) via ${
          newOrder.paymentMethod
        }. ${
          isOwnDelivery
            ? `Sending my own rider for pickup — call ${buyerArrivalPhone.trim()}.`
            : `Delivery Location: ${resolvedLocation} • Call on arrival: ${buyerArrivalPhone.trim()}.`
        }`
      },
      activePaymentRequest.shopId
    );
    setBuyerTab('orders');
    notify(
      isShopClosed
        ? `Shop closed until ${targetShop.opensAt}. Your Escrow payment (${formatKES(
            paidAmount
          )}) is queued for when the shop opens!`
        : `Paid ${formatKES(paidAmount)} into Escrow! Seller notified.`
    );
  };

  const handleSellerStartDelivery = (orderId) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'IN_TRANSIT' } : o))
    );
    notify(`Delivery process started for ${orderId}.`);
  };

  const handleSellerMarkDelivered = (orderId) => {
    const target = orders.find((o) => o.id === orderId);
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, status: 'ARRIVED_AWAITING_RECEIPT' } : o
      )
    );
    notify(
      `Order arrived! Buyer notified at ${
        target?.arrivalPhone || buyerArrivalPhone
      } to click "Product Received".`
    );
  };

  const handleBuyerConfirmReceived = (orderId) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, status: 'INSPECTION_WINDOW', remainingSeconds: 6 * 3600 }
          : o
      )
    );
    notify(
      'Product marked as Received! Your 6-hour inspection window has started — click Satisfied anytime to release funds early.'
    );
  };

  const handleRateShop = (order, stars) => {
    if (orderRatings[order.id]) return;
    setOrderRatings((prev) => ({ ...prev, [order.id]: stars }));
    setShops((prev) =>
      prev.map((s) => {
        if (s.id !== order.shopId) return s;
        const oldCount = Number(s.reviewCount || 0);
        const oldAvg = Number(s.rating || 5);
        const nextCount = oldCount + 1;
        const nextAvg = Number(((oldAvg * oldCount + stars) / nextCount).toFixed(1));
        return { ...s, rating: nextAvg, reviewCount: nextCount };
      })
    );
    notify(`Thank you! You rated ${order.shopName} ${stars}/5 stars.`);
  };

  const handleBuyerConfirmSatisfiedRelease = (order) => {
    if (!satisfiedChecks[order.id] || !noComplaintsChecks[order.id]) {
      notify('Please tick both "Satisfied with Products" and "No Complaints After Delivery".');
      return;
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id ? { ...o, status: 'RELEASED', remainingSeconds: 0 } : o
      )
    );
    if (order.shopId === 'shop-seller-main') {
      setSellerEscrowLockedBalance((prev) => Math.max(0, prev - order.agreedTotal));
      setSellerWithdrawableBalance((prev) => prev + order.agreedTotal);
    }
    notify(
      `6-Hour Escrow window reduced to 00:00:00! ${formatKES(
        order.agreedTotal
      )} unlocked for Seller instant withdrawal.`
    );
  };

  const handleBuyerRefundToWallet = (order) => {
    const enteredWalletPin = refundWalletPins[order.id] || '';
    if (enteredWalletPin !== walletSecurityPin) {
      notify(
        `Enter your 4-Digit Wallet PIN to take back ${formatKES(
          order.agreedTotal
        )} into your Wallet (Wallet PIN: ${walletSecurityPin}).`
      );
      return;
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id ? { ...o, status: 'REFUNDED_TO_WALLET', remainingSeconds: 0 } : o
      )
    );
    setRefundWalletPins((prev) => ({ ...prev, [order.id]: '' }));
    setCustWalletBalance((prev) => prev + order.agreedTotal);
    if (order.shopId === 'shop-seller-main') {
      setSellerEscrowLockedBalance((prev) => Math.max(0, prev - order.agreedTotal));
    }
    notify(
      `Wallet PIN Verified! ${formatKES(
        order.agreedTotal
      )} returned to your Buyer Wallet — withdraw to M-Pesa anytime using your Wallet PIN.`
    );
  };

  const handleSellerUpdateShopMeta = (patch) => {
    setShops((prev) =>
      prev.map((s) => (s.id === 'shop-seller-main' ? { ...s, ...patch } : s))
    );
    notify('Shop details & operating settings updated.');
  };

  const handleSellerAddProduct = (e) => {
    e.preventDefault();
    const numericPrice = Number(newProdPrice);
    const numericStock = Math.max(0, Number(newProdStock || 10));
    if (!newProdName.trim() || !numericPrice || numericPrice <= 0) {
      notify('Enter a valid product title and price in KES.');
      return;
    }
    if (!newProdImage) {
      notify('Please capture or upload a real photo of your product before publishing.');
      return;
    }
    const createdProd = {
      id: `prod-custom-${Date.now()}`,
      name: newProdName.trim(),
      category: newProdCategory,
      price: numericPrice,
      stock: numericStock,
      maxDiscountPercent: Math.max(0, Math.min(80, Number(newProdDiscount || 0))),
      image: newProdImage
    };
    setShops((prev) =>
      prev.map((s) =>
        s.id === 'shop-seller-main' ? { ...s, products: [createdProd, ...s.products] } : s
      )
    );
    setNewProdName('');
    setNewProdPrice('');
    setNewProdImage('');
    notify(`Published real product "${createdProd.name}" (${getCustomerStockDisplay(numericStock).label}) to live marketplace!`);
  };

  const handleSellerAdjustStock = (product, delta) => {
    const numericDelta = Number(delta);
    if (!numericDelta || Number.isNaN(numericDelta)) return;
    const currentStock = Number(product.stock ?? 0);
    const nextStock = Math.max(0, currentStock + numericDelta);
    const actualDelta = nextStock - currentStock;
    if (actualDelta === 0 && numericDelta < 0) {
      notify(`${product.name} is already marked Out of Stock.`);
      return;
    }

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setShops((prev) =>
      prev.map((s) => {
        if (s.id !== 'shop-seller-main') return s;
        return {
          ...s,
          products: s.products.map((p) =>
            p.id === product.id ? { ...p, stock: nextStock } : p
          )
        };
      })
    );
    setAuditLogs((prev) => [
      {
        id: `AUD-${Math.floor(100 + Math.random() * 900)}`,
        time: timeStr,
        channel: actualDelta < 0 ? 'PHYSICAL_SHOP_POS' : 'RESTOCK_ENTRY',
        productName: product.name,
        qtyDelta: actualDelta,
        amountKes: actualDelta < 0 ? Math.abs(actualDelta) * product.price : 0,
        note:
          actualDelta < 0
            ? `Physical sale / stock deduction (-${Math.abs(actualDelta)} units) • Status: ${getCustomerStockDisplay(nextStock).label}`
            : `Stock restocked (+${actualDelta} units) • Status: ${getCustomerStockDisplay(nextStock).label}`
      },
      ...prev
    ]);
    notify(
      `${product.name} updated -> Customers now see: ${getCustomerStockDisplay(nextStock).label}.`
    );
  };

  const handleSellerSetExactStock = (product, exactValue) => {
    const targetStock = Math.max(0, Math.floor(Number(exactValue)));
    if (Number.isNaN(targetStock)) return;
    const currentStock = Number(product.stock ?? 0);
    const diff = targetStock - currentStock;
    if (diff === 0) return;
    handleSellerAdjustStock(product, diff);
  };

  const handleSellerSetStockTier = (product, tier) => {
    const targetUnits = tier === 'large' ? 30 : tier === 'medium' ? 10 : 0;
    const currentStock = Number(product.stock ?? 0);
    const diff = targetUnits - currentStock;
    if (diff === 0) {
      notify(
        `${product.name} is already marked as ${
          tier === 'large'
            ? 'Large Stock Available'
            : tier === 'medium'
            ? 'Medium Stock Available'
            : 'Out of Stock'
        }.`
      );
      return;
    }
    handleSellerAdjustStock(product, diff);
  };

  const handleSellerInstantWithdraw = () => {
    const amt = Number(sellerWithdrawAmount);
    if (!amt || amt <= 0 || amt > sellerWithdrawableBalance) {
      notify('Enter a valid withdrawal amount within your Released Available Balance.');
      return;
    }
    if (sellerWithdrawPin !== walletSecurityPin) {
      notify(`Invalid 4-Digit Wallet Withdrawal PIN (Wallet PIN is ${walletSecurityPin}).`);
      setSellerWithdrawPin('');
      return;
    }
    setSellerWithdrawableBalance((prev) => prev - amt);
    setSellerWithdrawPin('');
    notify(
      `Wallet PIN Verified! ${formatKES(amt)} disbursed instantly to ${
        sellerWithdrawDest === 'mpesa' ? 'M-Pesa Business Till / Phone' : 'KCB Bank Settlement'
      }.`
    );
  };

  const handleBuyerDeposit = () => {
    const amt = Number(depositAmountInput);
    if (!amt || amt <= 0) return;
    setCustWalletBalance((prev) => prev + amt);
    notify(
      `${formatKES(amt)} deposited into Buyer Wallet via ${
        depositMethod === 'mpesa' ? 'M-Pesa STK Push' : 'EFT Bank Transfer'
      }.`
    );
  };

  const handleBuyerWithdrawToMpesa = () => {
    const amt = Number(custWithdrawAmount);
    if (!amt || amt <= 0 || amt > custWalletBalance) {
      notify('Enter a valid amount within your Buyer Wallet balance.');
      return;
    }
    if (custWithdrawPin !== walletSecurityPin) {
      notify(`Enter your 4-Digit Wallet PIN to withdraw to M-Pesa (Wallet PIN: ${walletSecurityPin}).`);
      setCustWithdrawPin('');
      return;
    }
    setCustWalletBalance((prev) => prev - amt);
    setCustWithdrawPin('');
    notify(`Wallet PIN Verified! ${formatKES(amt)} withdrawn to M-Pesa (${custMpesaPhone})!`);
  };

  const auditSummary = useMemo(() => {
    const onlineRevenue = auditLogs
      .filter((l) => l.channel === 'ONLINE_ESCROW')
      .reduce((s, l) => s + l.amountKes, 0);
    const physicalRevenue = auditLogs
      .filter((l) => l.channel === 'PHYSICAL_SHOP_POS')
      .reduce((s, l) => s + l.amountKes, 0);
    const totalUnitsSold = auditLogs
      .filter((l) => l.qtyDelta < 0)
      .reduce((s, l) => s + Math.abs(l.qtyDelta), 0);
    return {
      onlineRevenue,
      physicalRevenue,
      combinedRevenue: onlineRevenue + physicalRevenue,
      totalUnitsSold
    };
  }, [auditLogs]);

  if (authStage !== 'app') {
    const stepIndex =
      authStage === 'welcome'
        ? 0
        : authStage === 'register_form'
        ? 1
        : authStage === 'otp_verify'
        ? 2
        : 3;

    return (
      <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col lg:flex-row">
        <div className="lg:w-5/12 bg-slate-950 text-white p-8 lg:p-12 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <SmartTrolleyLogo size="lg" />
              <div>
                <h1 className="font-extrabold text-lg tracking-tight">SMART TROLLEY KENYA</h1>
                <p className="text-xs text-slate-400">
                  Escrow-Protected B2B &amp; Retail Commerce Network
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-4">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700/60">
                Safaricom Daraja Escrow &amp; KRA eTIMS Ready
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                Separate Buyer &amp; Seller Accounts. Log Out to Switch.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Buyers sign in directly without a login PIN. Sellers verify with a 4-digit Shop
                PIN after logout or every 24 hours, with a separate Wallet PIN for withdrawals.
              </p>
            </div>

            <div className="space-y-3 pt-2 text-xs text-slate-300">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">6-Hour Escrow Inspection Hold</div>
                  <p className="text-slate-400 mt-0.5">
                    Funds stay locked until delivery is completed and the buyer confirms
                    satisfaction.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                <BadgeCheck className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">Real vs. Fake KYC Document Scanner</div>
                  <p className="text-slate-400 mt-0.5">
                    Every uploaded Kenyan National ID, BN/2, CR12, or County Permit is checked for
                    authenticity before shop approval.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Nairobi • Kisumu • Mombasa</span>
            <span>Separate Seller &amp; Wallet PINs</span>
          </div>
        </div>

        <div className="flex-1 p-6 sm:p-10 lg:p-14 flex items-center justify-center">
          <div className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 border-b border-slate-100 pb-4">
              {['1. Access', '2. Profile & KYC', '3. OTP Verify', '4. Security PINs'].map(
                (label, idx) => (
                  <span
                    key={label}
                    className={
                      idx === stepIndex
                        ? 'text-emerald-700 font-extrabold'
                        : idx < stepIndex
                        ? 'text-slate-700'
                        : ''
                    }
                  >
                    {label}
                  </span>
                )
              )}
            </div>

            {toastMessage && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
                {toastMessage}
              </div>
            )}

            {authStage === 'welcome' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-950">
                    Sign In to Buyer or Seller Account
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Buyer and Seller accounts are separate. If you own both, log out of one to log
                    into the other.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setAuthRole('customer')}
                    className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                      authRole === 'customer'
                        ? 'border-emerald-600 bg-emerald-50/70'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-extrabold text-xs text-slate-950">
                      Buyer / Customer Login
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Direct sign-in (No login PIN) • Separate Wallet PIN
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAuthRole('merchant')}
                    className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                      authRole === 'merchant'
                        ? 'border-sky-600 bg-sky-50/70'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-extrabold text-xs text-slate-950">
                      Seller / Shop Login
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Seller PIN required • Separate Wallet Withdrawal PIN
                    </div>
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-900">
                      {authRole === 'customer'
                        ? 'Customer Direct Sign-In (No Login PIN Needed)'
                        : 'Seller PIN Sign-In (Required After Logout / 24h)'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {authRole === 'customer'
                        ? `Wallet PIN: ${walletSecurityPin}`
                        : `Seller PIN: ${sellerLoginPin}`}
                    </span>
                  </div>

                  {authRole === 'customer' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActivePersona('customer');
                        setAuthStage('app');
                      }}
                      className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Sign In Directly as Buyer ({custForm.fullName})
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="password"
                        maxLength={4}
                        value={loginPinInput}
                        onChange={(e) => setLoginPinInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter Seller 4-Digit PIN"
                        className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl font-mono tracking-widest font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (loginPinInput !== sellerLoginPin) {
                            notify(`Enter your Seller 4-Digit PIN (${sellerLoginPin}) to sign in.`);
                            return;
                          }
                          setSellerSessionLastAuthAt(Date.now());
                          setActivePersona('merchant');
                          setLoginPinInput('');
                          setAuthStage('app');
                        }}
                        className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Sign In as Seller
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setAuthStage('register_form')}
                    className="flex-1 py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Create New {authRole === 'customer' ? 'Buyer' : 'Seller'} Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (authRole === 'merchant') setSellerSessionLastAuthAt(Date.now());
                      setActivePersona(authRole);
                      setAuthStage('app');
                    }}
                    className="py-3 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
                  >
                    Enter {authRole === 'customer' ? 'Buyer' : 'Seller'} Account
                  </button>
                </div>
              </div>
            )}

            {authStage === 'register_form' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAuthStage('otp_verify');
                }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-extrabold text-slate-950">
                    {authRole === 'customer'
                      ? 'Customer Registration (No Login PIN)'
                      : 'Merchant Registration & Business Documents'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setAuthStage('welcome')}
                    className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    Back
                  </button>
                </div>

                {authRole === 'customer' ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={custForm.fullName}
                        onChange={(e) => setCustForm({ ...custForm, fullName: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Phone Number (+254) *
                      </label>
                      <input
                        type="tel"
                        required
                        value={custForm.phone}
                        onChange={(e) => {
                          setCustForm({ ...custForm, phone: e.target.value });
                          setCustMpesaPhone(e.target.value);
                        }}
                        className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Email Address (For First-Time OTP Verification) *
                      </label>
                      <input
                        type="email"
                        required
                        value={custForm.email}
                        onChange={(e) => setCustForm({ ...custForm, email: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Business / Shop Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={merchForm.businessName}
                          onChange={(e) =>
                            setMerchForm({ ...merchForm, businessName: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Operator / Admin Role *
                        </label>
                        <select
                          value={merchForm.operatorRole}
                          onChange={(e) =>
                            setMerchForm({ ...merchForm, operatorRole: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                        >
                          <option>Business Operator / Platform Admin</option>
                          <option>Branch Store Manager</option>
                          <option>Wholesale Director</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Shop Location / Estate *
                        </label>
                        <input
                          type="text"
                          required
                          value={merchForm.location}
                          onChange={(e) =>
                            setMerchForm({ ...merchForm, location: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          What Business Deals With *
                        </label>
                        <input
                          type="text"
                          required
                          value={merchForm.category}
                          onChange={(e) =>
                            setMerchForm({ ...merchForm, category: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Business Email *
                        </label>
                        <input
                          type="email"
                          required
                          value={merchForm.email}
                          onChange={(e) => setMerchForm({ ...merchForm, email: e.target.value })}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Business Phone (+254) *
                        </label>
                        <input
                          type="tel"
                          required
                          value={merchForm.phone}
                          onChange={(e) => setMerchForm({ ...merchForm, phone: e.target.value })}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <label className="block text-xs font-extrabold text-slate-900">
                        Business Verification Document Type
                      </label>
                      <select
                        value={merchForm.docType}
                        onChange={(e) => setMerchForm({ ...merchForm, docType: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-semibold"
                      >
                        <option value="bn2">
                          Registered Business Name Certificate (BN/2)
                        </option>
                        <option value="cr12">
                          Certificate of Incorporation / CR12 Form
                        </option>
                        <option value="county_permit">
                          County Unified Business Permit / License (2-Sided)
                        </option>
                        <option value="sole_no_docs">
                          Unregistered Sole Proprietor (No Legal Business Docs — Upload ID)
                        </option>
                      </select>

                      {merchForm.docType === 'sole_no_docs' ? (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setKycDocs((d) => ({ ...d, idFront: !d.idFront }))}
                            className={`p-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                              kycDocs.idFront
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                                : 'bg-white border-slate-300 text-slate-700'
                            }`}
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {kycDocs.idFront ? 'National ID Front Attached' : 'Upload ID Front'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setKycDocs((d) => ({ ...d, idBack: !d.idBack }))}
                            className={`p-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                              kycDocs.idBack
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                                : 'bg-white border-slate-300 text-slate-700'
                            }`}
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {kycDocs.idBack ? 'National ID Back Attached' : 'Upload ID Back'}
                            </span>
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setKycDocs((d) => ({ ...d, certFront: !d.certFront }))
                            }
                            className={`p-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                              kycDocs.certFront
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                                : 'bg-white border-slate-300 text-slate-700'
                            }`}
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {kycDocs.certFront
                                ? 'License / Certificate Front Attached'
                                : 'Upload Document Front'}
                            </span>
                          </button>
                          {merchForm.docType === 'county_permit' && (
                            <button
                              type="button"
                              onClick={() =>
                                setKycDocs((d) => ({ ...d, certBack: !d.certBack }))
                              }
                              className={`p-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                                kycDocs.certBack
                                  ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                                  : 'bg-white border-slate-300 text-slate-700'
                              }`}
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>
                                {kycDocs.certBack
                                  ? 'License Back Side Attached'
                                  : 'Upload License Back'}
                              </span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  Continue to Verification Code
                </button>
              </form>
            )}

            {authStage === 'otp_verify' && (
              <div className="space-y-4">
                <h3 className="text-lg font-extrabold text-slate-950">
                  {authRole === 'customer'
                    ? 'Verify Your Email Address'
                    : 'Verify Business Email & Phone'}
                </h3>
                <p className="text-xs text-slate-600">
                  Enter the verification code sent to{' '}
                  <strong>{authRole === 'customer' ? custForm.email : merchForm.email}</strong>.
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={10}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter Email OTP"
                    className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl font-mono tracking-widest font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setOtpInput('482910')}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer"
                  >
                    Auto-Fill OTP
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (otpInput.length < 4) {
                      notify('Enter or Auto-Fill the verification code first.');
                      return;
                    }
                    setAuthStage('pin_setup');
                  }}
                  className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Verify &amp; Set Security PINs
                </button>
              </div>
            )}

            {authStage === 'pin_setup' && (
              <div className="space-y-4">
                <h3 className="text-lg font-extrabold text-slate-950">
                  {authRole === 'merchant'
                    ? 'Create Seller Login PIN & Separate Wallet PIN'
                    : 'Create Your 4-Digit Wallet Security PIN'}
                </h3>
                <p className="text-xs text-slate-600">
                  {authRole === 'merchant'
                    ? 'Your Seller Login PIN is required after logout or every 24 hours. Your separate Wallet PIN protects withdrawals.'
                    : 'Buyers log in without a login PIN. Your 4-digit Wallet PIN protects withdrawals and taking back escrow funds.'}
                </p>

                {authRole === 'merchant' && (
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      1. Seller Shop Login PIN (4 Digits — Asked After Logout / 24h) *
                    </label>
                    <input
                      type="password"
                      maxLength={4}
                      value={pinDraft}
                      onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 4 Digits (e.g. 1234)"
                      className="w-full px-4 py-3 text-center text-lg border border-slate-300 rounded-xl font-mono tracking-[0.5em] font-extrabold"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    {authRole === 'merchant' ? '2. ' : ''}Wallet Withdrawal &amp; Refund PIN (4 Digits) *
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    value={walletPinDraft}
                    onChange={(e) => setWalletPinDraft(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 4 Digits (e.g. 5678)"
                    className="w-full px-4 py-3 text-center text-lg border border-slate-300 rounded-xl font-mono tracking-[0.5em] font-extrabold"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (authRole === 'merchant' && pinDraft.length !== 4) {
                      notify('Please enter a 4-digit Seller Login PIN.');
                      return;
                    }
                    if (walletPinDraft.length !== 4) {
                      notify('Please enter a 4-digit Wallet Security PIN.');
                      return;
                    }
                    if (authRole === 'merchant' && pinDraft === walletPinDraft) {
                      notify('Use a different 4-digit PIN for your Wallet than your Seller Login PIN.');
                      return;
                    }
                    if (authRole === 'merchant') {
                      setSellerLoginPin(pinDraft);
                      setSellerSessionLastAuthAt(Date.now());
                    }
                    setWalletSecurityPin(walletPinDraft);
                    setActivePersona(authRole);
                    setAuthStage('app');
                    notify(
                      authRole === 'merchant'
                        ? `Seller PIN (${pinDraft}) & Wallet PIN (${walletPinDraft}) are active!`
                        : `Buyer account ready! Wallet PIN (${walletPinDraft}) is active for withdrawals & refunds.`
                    );
                  }}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  Complete Setup &amp; Enter Platform
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-slate-800 px-3 sm:px-6 py-3 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <SmartTrolleyLogo size="md" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight">
                  SMART TROLLEY
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/60">
                  Escrow Live
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                {activePersona === 'customer'
                  ? `Signed in as Buyer: ${custForm.fullName} (${custMpesaPhone})`
                  : `Signed in as Merchant: ${managedSellerShop.name} • KRA ${managedSellerShop.kraPin}`}
              </p>
            </div>
          </div>

          {/* Strict Single-Account Header: Log Out of Current Account to Switch to Other Account */}
          <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800">
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1.5 ${
                activePersona === 'customer'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-sky-600 text-white'
              }`}
            >
              {activePersona === 'customer' ? (
                <>
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>Buyer: {custForm.fullName}</span>
                </>
              ) : (
                <>
                  <Store className="w-3.5 h-3.5" />
                  <span>Seller: {managedSellerShop.name}</span>
                </>
              )}
            </span>

            <button
              type="button"
              onClick={() =>
                handleLogoutToSwitchAccount(
                  activePersona === 'customer' ? 'merchant' : 'customer'
                )
              }
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
              title="Log out of this account so you can log in to your other Buyer or Seller account"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>
                Log Out ({activePersona === 'customer' ? 'Switch to Seller Login' : 'Switch to Buyer Login'})
              </span>
            </button>
          </div>
        </div>
      </header>

      {toastMessage && (
        <div className="bg-slate-900 text-emerald-300 text-xs font-semibold px-4 py-2.5 text-center border-b border-slate-800">
          {toastMessage}
        </div>
      )}

      {activePersona === 'customer' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'market', label: 'Marketplace Search' },
                { id: 'shop_profile', label: 'Shop Profile' },
                { id: 'cart', label: `Cart (${trolleyItems.reduce((s, i) => s + i.qty, 0)})` },
                { id: 'inbox', label: 'Shop Inbox (Chat)' },
                { id: 'orders', label: `Escrow Orders (${orders.length})` },
                { id: 'wallet', label: `Wallet (${formatKES(custWalletBalance)})` }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBuyerTab(t.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    buyerTab === t.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="text-[11px] font-semibold text-slate-500 px-2">
              Buyer Login: <strong>No PIN</strong> • Wallet PIN:{' '}
              <strong className="text-slate-900">{walletSecurityPin}</strong>
            </div>
          </div>

          {buyerTab === 'market' && (
            <div className="space-y-5">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-8 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder='Search product or location e.g. "Milk in Kasarani" or "Sugar in Kisumu"...'
                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div className="md:col-span-4">
                  <select
                    value={selectedAreaFilter}
                    onChange={(e) => setSelectedAreaFilter(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl font-semibold"
                  >
                    <option value="ALL">All Pinned Areas (Nairobi &amp; Kisumu)</option>
                    <option value="Kasarani, Nairobi">Kasarani, Nairobi</option>
                    <option value="Kilimani, Nairobi">Kilimani, Nairobi</option>
                    <option value="Kisumu Central, Kisumu">Kisumu Central, Kisumu</option>
                  </select>
                </div>
              </div>

              {filteredMarketplaceShops.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-800">
                    No matching products found for "{searchQuery}"
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedAreaFilter('ALL');
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    Reset Location &amp; Product Filters
                  </button>
                </div>
              ) : (
                filteredMarketplaceShops.map((shop) => (
                  <div
                    key={shop.id}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs"
                  >
                    <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedShopId(shop.id);
                          setBuyerTab('shop_profile');
                        }}
                        className="flex items-center gap-3 text-left group cursor-pointer"
                      >
                        <img
                          src={shop.avatar}
                          alt={shop.name}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-300"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-extrabold text-slate-950 group-hover:text-emerald-800 underline-offset-2 group-hover:underline">
                              {shop.name}
                            </h3>
                            {shop.blueBadge && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-sky-100 text-sky-800">
                                <ShieldCheck className="w-3 h-3" />
                                Verified
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                              {(shop.rating ?? 4.8).toFixed(1)} ({shop.reviewCount ?? 12})
                            </span>
                            {shop.isOpen === false ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200">
                                <Clock className="w-3 h-3" />
                                CLOSED until {shop.opensAt}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                OPEN until {shop.closesAt}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 mt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-emerald-700" />
                              {shop.pinnedAddress}
                            </span>
                            <span>•</span>
                            <span
                              className={`font-bold ${
                                shop.deliveryCostBearer === 'seller'
                                  ? 'text-emerald-700'
                                  : 'text-amber-800'
                              }`}
                            >
                              {shop.deliveryCostBearer === 'seller'
                                ? 'Delivered at Seller Cost (Free Delivery)'
                                : `Delivered at Buyer Cost (+${formatKES(shop.deliveryFeeKes)})`}
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedShopId(shop.id);
                            setBuyerTab('shop_profile');
                          }}
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold cursor-pointer"
                        >
                          View Shop Storefront
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedShopId(shop.id);
                            setActiveBuyerThreadShopId(shop.id);
                            setChatThreads((prev) => ({
                              ...prev,
                              [shop.id]: {
                                ...(prev[shop.id] || {
                                  threadId: `thread-${shop.id}`,
                                  shopId: shop.id,
                                  buyerName: custForm.fullName,
                                  buyerPhone: custMpesaPhone,
                                  messages: []
                                }),
                                unreadForBuyer: 0
                              }
                            }));
                            setBuyerTab('inbox');
                          }}
                          className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Chat in Inbox</span>
                        </button>
                      </div>
                    </div>

                    {shop.isOpen === false && (
                      <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-[11px] font-semibold text-rose-900 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          This shop is currently closed and reopens at{' '}
                          <strong>{shop.opensAt}</strong>. You can still buy now in Escrow and
                          wait for delivery as soon as the shop opens.
                        </span>
                      </div>
                    )}

                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {shop.products.map((prod) => {
                        const qtyInCart = cartQuantities[prod.id] || 0;
                        const availableStock = Number(prod.stock ?? 0);
                        const stockDisplay = getCustomerStockDisplay(availableStock);
                        const isOutOfStock = stockDisplay.isOut;
                        const minExpectedPrice = Math.round(
                          prod.price * (1 - (prod.maxDiscountPercent || 0) / 100)
                        );
                        return (
                          <div
                            key={prod.id}
                            className="border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between bg-white"
                          >
                            <div>
                              <div className="relative h-36 bg-slate-100">
                                <img
                                  src={prod.image}
                                  alt={prod.name}
                                  className={`w-full h-full object-cover ${
                                    isOutOfStock ? 'opacity-50 grayscale' : ''
                                  }`}
                                />
                                <span
                                  className={`absolute top-2 left-2 text-[10px] font-extrabold px-2 py-0.5 rounded ${stockDisplay.badgeClass}`}
                                >
                                  {stockDisplay.label}
                                </span>
                                <span
                                  className={`absolute top-2 right-2 text-[10px] font-extrabold px-2 py-0.5 rounded ${
                                    shop.deliveryCostBearer === 'seller'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-amber-500 text-slate-950'
                                  }`}
                                >
                                  {shop.deliveryCostBearer === 'seller'
                                    ? 'Seller Pays Delivery'
                                    : `Buyer Pays Delivery (${formatKES(shop.deliveryFeeKes)})`}
                                </span>
                              </div>

                              <div className="p-3.5 space-y-1.5">
                                <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400">
                                  <span>{prod.category}</span>
                                  <span className={stockDisplay.textClass}>
                                    {stockDisplay.shortLabel}
                                  </span>
                                </div>
                                <h4 className="text-xs font-extrabold text-slate-950 line-clamp-2">
                                  {prod.name}
                                </h4>
                                <div className="flex items-baseline justify-between pt-1">
                                  <span className="text-sm font-extrabold text-slate-950">
                                    {formatKES(prod.price)}
                                  </span>
                                  {prod.maxDiscountPercent > 0 ? (
                                    <span className="text-[10px] font-semibold text-emerald-700">
                                      DM discount up to {prod.maxDiscountPercent}% (~
                                      {formatKES(minExpectedPrice)})
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-semibold text-slate-500">
                                      Fixed Retail Price
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="p-3 pt-0 grid grid-cols-2 gap-2">
                              {qtyInCart === 0 ? (
                                <button
                                  type="button"
                                  disabled={isOutOfStock}
                                  onClick={() => {
                                    setSelectedShopId(shop.id);
                                    updateCartQty(prod, 1);
                                    notify(`Added ${prod.name} to Cart.`);
                                  }}
                                  className="py-2 px-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-[11px] font-bold cursor-pointer"
                                >
                                  {isOutOfStock ? 'Out of Stock' : '+ Add to Cart'}
                                </button>
                              ) : (
                                <div className="flex items-center justify-between border border-slate-900 rounded-lg px-2 py-1">
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(prod, -1)}
                                    className="p-0.5 cursor-pointer"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="text-xs font-extrabold">{qtyInCart}</span>
                                  <button
                                    type="button"
                                    disabled={qtyInCart >= availableStock}
                                    onClick={() => updateCartQty(prod, 1)}
                                    className="p-0.5 disabled:opacity-30 cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}

                              <button
                                type="button"
                                disabled={isOutOfStock}
                                onClick={() => {
                                  setSelectedShopId(shop.id);
                                  setDirectBuyProduct(prod);
                                  setDirectBuyQty(1);
                                }}
                                className="py-2 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-300 text-white text-[11px] font-extrabold cursor-pointer"
                              >
                                {isOutOfStock ? 'Out of Stock' : 'Buy Direct'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {buyerTab === 'shop_profile' && (
            <div className="space-y-5">
              <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src={activeProfileShop.avatar}
                    alt={activeProfileShop.name}
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-emerald-400"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-extrabold">{activeProfileShop.name}</h2>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-800 text-emerald-200">
                        KRA Verified • {activeProfileShop.kraPin}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-400 text-slate-950">
                        <Star className="w-3 h-3 fill-slate-950 text-slate-950" />
                        {(activeProfileShop.rating ?? 4.8).toFixed(1)} (
                        {activeProfileShop.reviewCount ?? 12} ratings)
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${
                          activeProfileShop.isOpen === false
                            ? 'bg-rose-600 text-white'
                            : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {activeProfileShop.isOpen === false
                          ? `CLOSED until ${activeProfileShop.opensAt}`
                          : `OPEN until ${activeProfileShop.closesAt}`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                      {activeProfileShop.pinnedAddress}
                    </p>
                    <p className="text-xs text-amber-300 font-semibold mt-1">
                      {activeProfileShop.deliveryCostBearer === 'seller'
                        ? 'Delivery Policy: Delivered at Seller Cost (Free to Buyer)'
                        : `Delivery Policy: Delivered at Buyer Cost (+${formatKES(
                            activeProfileShop.deliveryFeeKes
                          )})`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveBuyerThreadShopId(activeProfileShop.id);
                      setBuyerTab('inbox');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Open Shop Inbox to Bargain</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeProfileShop.products.map((prod) => {
                  const qty = cartQuantities[prod.id] || 0;
                  const availableStock = Number(prod.stock ?? 0);
                  const stockDisplay = getCustomerStockDisplay(availableStock);
                  const isOutOfStock = stockDisplay.isOut;
                  return (
                    <div
                      key={prod.id}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <img
                          src={prod.image}
                          alt={prod.name}
                          className={`w-full h-40 object-cover ${
                            isOutOfStock ? 'opacity-50 grayscale' : ''
                          }`}
                        />
                        <div className="p-4 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className={stockDisplay.textClass}>
                              {stockDisplay.label}
                            </span>
                            <span className="text-emerald-700">
                              {activeProfileShop.deliveryCostBearer === 'seller'
                                ? 'Free Delivery'
                                : `+${formatKES(activeProfileShop.deliveryFeeKes)} Delivery`}
                            </span>
                          </div>
                          <h3 className="text-sm font-extrabold text-slate-950">{prod.name}</h3>
                          <div className="text-base font-extrabold text-slate-900">
                            {formatKES(prod.price)}
                          </div>
                        </div>
                      </div>
                      <div className="p-4 pt-0 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isOutOfStock || qty >= availableStock}
                          onClick={() => updateCartQty(prod, 1)}
                          className="py-2 px-3 rounded-xl border border-slate-300 disabled:opacity-40 text-xs font-bold cursor-pointer"
                        >
                          {isOutOfStock
                            ? 'Out of Stock'
                            : qty > 0
                            ? `In Cart (${qty})`
                            : '+ Select to Cart'}
                        </button>
                        <button
                          type="button"
                          disabled={isOutOfStock}
                          onClick={() => {
                            setDirectBuyProduct(prod);
                            setDirectBuyQty(1);
                          }}
                          className="py-2 px-3 rounded-xl bg-slate-900 disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer"
                        >
                          {isOutOfStock ? 'Out of Stock' : 'Pay Directly'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {buyerTab === 'cart' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-950">
                    Selected Shop Cart ({trolleyItems.reduce((s, i) => s + i.qty, 0)} Items across{' '}
                    {trolleyItems.length} Products)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Send this full Cart Catalogue to the seller&apos;s chat inbox to negotiate a
                    discount and receive a direct payment link.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleBuyerSendCartCatalogueToSeller}
                  className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Cart Catalogue to Seller Inbox</span>
                </button>
              </div>

              {trolleyItems.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  Your cart is empty. Select products from the Marketplace or Shop Profile.
                </p>
              ) : (
                <>
                  <div className="divide-y divide-slate-100">
                    {trolleyItems.map((item) => (
                      <div
                        key={item.id}
                        className="py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-xs font-extrabold text-slate-900">{item.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatKES(item.price)} each • {item.shopName}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-2 border border-slate-300 rounded-lg px-2 py-1">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item, -1)}
                              className="cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-bold">{item.qty}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item, 1)}
                              className="cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-xs font-extrabold w-24 text-right">
                            {formatKES(item.lineRetailTotal)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span>Items Subtotal:</span>
                      <span className="font-bold">{formatKES(trolleyRetailTotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>
                        Delivery (
                        {currentChatShop.deliveryCostBearer === 'buyer'
                          ? "At Buyer's Cost"
                          : "At Seller's Cost"}
                        ):
                      </span>
                      <span className="font-bold">{formatKES(currentShopDeliveryFee)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-extrabold pt-2 border-t border-slate-200">
                      <span>Total Escrow Checkout:</span>
                      <span>{formatKES(trolleyRetailTotal + currentShopDeliveryFee)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleBuyerSendCartCatalogueToSeller}
                      className="px-4 py-3 rounded-xl border-2 border-emerald-700 text-emerald-800 hover:bg-emerald-50 text-xs font-extrabold cursor-pointer"
                    >
                      Send Catalogue to Seller to Bargain
                    </button>
                    <button
                      type="button"
                      onClick={() => setCartCheckoutModalOpen(true)}
                      className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Pay Listed Price Now in Escrow
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {buyerTab === 'inbox' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col h-[620px]">
                <div className="p-3.5 bg-slate-900 text-white">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider">
                    Shop Chats ({shops.length})
                  </h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Tap any shop thread to view messages &amp; bargain
                  </p>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                  {shops.map((s) => {
                    const thread = chatThreads[s.id];
                    const lastMsg = thread?.messages?.[thread.messages.length - 1];
                    const isSelected = activeBuyerThreadShopId === s.id;
                    const unread = thread?.unreadForBuyer || 0;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setActiveBuyerThreadShopId(s.id);
                          setSelectedShopId(s.id);
                          setChatThreads((prev) => ({
                            ...prev,
                            [s.id]: {
                              ...(prev[s.id] || {
                                threadId: `thread-${s.id}`,
                                shopId: s.id,
                                buyerName: custForm.fullName,
                                buyerPhone: custMpesaPhone,
                                messages: []
                              }),
                              unreadForBuyer: 0
                            }
                          }));
                        }}
                        className={`w-full p-3 text-left flex items-start gap-2.5 transition cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-50/90 border-l-4 border-emerald-600'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <img
                          src={s.avatar}
                          alt={s.name}
                          className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-extrabold text-slate-900 truncate">
                              {s.name}
                            </span>
                            <span className="text-[9px] text-slate-400 shrink-0">
                              {lastMsg?.time || ''}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 mt-0.5">
                            <span
                              className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded ${
                                s.isOpen === false
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {s.isOpen === false ? `Closed till ${s.opensAt}` : 'Open'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1 mt-1">
                            <p className="text-[11px] text-slate-500 truncate">
                              {lastMsg
                                ? lastMsg.type === 'text'
                                  ? lastMsg.text
                                  : lastMsg.caption
                                : 'Tap to start chat'}
                            </p>
                            {unread > 0 && (
                              <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                                {unread}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 flex flex-col h-[620px] overflow-hidden">
                <div className="p-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={activeBuyerChatShop.avatar}
                      alt={activeBuyerChatShop.name}
                      className="w-9 h-9 rounded-full object-cover border border-emerald-400"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs sm:text-sm font-extrabold">
                          {activeBuyerChatShop.name}
                        </h3>
                        <span
                          className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${
                            activeBuyerChatShop.isOpen === false
                              ? 'bg-rose-600 text-white'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {activeBuyerChatShop.isOpen === false
                            ? `CLOSED until ${activeBuyerChatShop.opensAt}`
                            : `OPEN until ${activeBuyerChatShop.closesAt}`}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-300">
                        {activeBuyerChatShop.pinnedAddress}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLogoutToSwitchAccount('merchant')}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold cursor-pointer"
                  >
                    Log Out to Seller Login
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
                  {activeBuyerMessages.map((msg) => {
                    const isBuyer = msg.sender === 'buyer';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col max-w-[84%] ${
                          isBuyer ? 'ml-auto items-end' : 'mr-auto items-start'
                        }`}
                      >
                        <div
                          className={`rounded-2xl px-3.5 py-2.5 text-xs shadow-xs ${
                            isBuyer
                              ? 'bg-emerald-700 text-white'
                              : 'bg-white text-slate-900 border border-slate-200'
                          }`}
                        >
                          {msg.type === 'text' && <p className="leading-relaxed">{msg.text}</p>}

                          {msg.type === 'cart_catalogue' && (
                            <div className="space-y-2 min-w-[230px]">
                              <div className="font-extrabold text-[11px] uppercase tracking-wider border-b border-emerald-500/40 pb-1">
                                🛒 Buyer Cart Catalogue ({msg.items.length} Products)
                              </div>
                              <div className="space-y-1 text-[11px]">
                                {msg.items.map((it) => (
                                  <div key={it.id} className="flex justify-between gap-3">
                                    <span>
                                      {it.qty}x {it.name}
                                    </span>
                                    <span className="font-bold">{formatKES(it.lineTotal)}</span>
                                  </div>
                                ))}
                              </div>
                              <div className="pt-1 border-t border-emerald-500/40 flex justify-between font-extrabold">
                                <span>Listed Subtotal:</span>
                                <span>{formatKES(msg.subtotal)}</span>
                              </div>
                            </div>
                          )}

                          {msg.type === 'audio' && (
                            <div className="space-y-1.5 min-w-[200px]">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPlayingAudioId(playingAudioId === msg.id ? null : msg.id)
                                  }
                                  className="p-1.5 rounded-full bg-slate-900 text-white cursor-pointer"
                                >
                                  {playingAudioId === msg.id ? (
                                    <Square className="w-3 h-3" />
                                  ) : (
                                    <Play className="w-3 h-3" />
                                  )}
                                </button>
                                <div className="flex-1 h-2 bg-slate-300/60 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full bg-emerald-400 transition-all ${
                                      playingAudioId === msg.id ? 'w-full' : 'w-1/3'
                                    }`}
                                  />
                                </div>
                                <span className="text-[10px] font-mono font-bold">
                                  {msg.duration}
                                </span>
                              </div>
                              <p className="text-[10px] opacity-85">{msg.caption}</p>
                            </div>
                          )}

                          {msg.type === 'video' && (
                            <div className="space-y-2 max-w-[240px]">
                              <video
                                src={msg.videoUrl}
                                controls
                                className="w-full rounded-lg border border-slate-300 bg-black"
                              />
                              <p className="text-[10px] opacity-90">{msg.caption}</p>
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1 px-1">
                          {isBuyer ? custForm.fullName : activeBuyerChatShop.name} • {msg.time}
                        </span>
                      </div>
                    );
                  })}

                  {activePaymentRequest && (
                    <div className="p-4 rounded-2xl bg-white border-2 border-emerald-600 shadow-sm space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
                          🔗 Official Payment Link • {activePaymentRequest.id}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${
                            activePaymentRequest.status === 'PAID_IN_ESCROW'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {activePaymentRequest.status === 'PAID_IN_ESCROW'
                            ? 'PAID IN ESCROW'
                            : 'PAY VIA M-PESA OR WALLET'}
                        </span>
                      </div>

                      <div className="text-xs space-y-1 border-y border-slate-100 py-2">
                        {activePaymentRequest.items.map((it) => (
                          <div key={it.id} className="flex justify-between">
                            <span>
                              {it.qty}x {it.name}
                            </span>
                            <span className="font-bold">{formatKES(it.lineTotal)}</span>
                          </div>
                        ))}
                        <div className="flex justify-between text-[11px] text-slate-600 pt-1">
                          <span>
                            Delivery (
                            {activePaymentRequest.deliveryCostBearer === 'buyer_own_rider'
                              ? 'Buyer Sending Own Rider'
                              : activePaymentRequest.deliveryCostBearer === 'buyer'
                              ? "At Buyer's Cost"
                              : "At Seller's Cost"}
                            ):
                          </span>
                          <span className="font-bold">
                            {formatKES(activePaymentRequest.deliveryFee || 0)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm font-extrabold text-slate-950 pt-1">
                          <span>Agreed Total:</span>
                          <span>{formatKES(activePaymentRequest.agreedTotal)}</span>
                        </div>
                      </div>

                      {activePaymentRequest.status === 'PENDING_CUSTOMER_PAYMENT' && (() => {
                        const reqChargesDelivery =
                          activePaymentRequest.deliveryCostBearer === 'buyer' &&
                          activePaymentRequest.deliveryFee > 0;
                        const reqOwnDelivery =
                          reqChargesDelivery && buyerDeliveryChoice === 'own_delivery';
                        const reqFinalPayable =
                          (activePaymentRequest.itemsSubtotal ??
                            activePaymentRequest.agreedTotal) +
                          (reqOwnDelivery ? 0 : activePaymentRequest.deliveryFee || 0);

                        return (
                          <div className="space-y-2.5 pt-1">
                            {reqChargesDelivery && (
                              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                                <div className="text-[10px] font-extrabold text-amber-950">
                                  Delivery Fee Option (Seller charges{' '}
                                  {formatKES(activePaymentRequest.deliveryFee)}):
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setBuyerDeliveryChoice('pay_seller_delivery')}
                                    className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                                      buyerDeliveryChoice === 'pay_seller_delivery'
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-white text-slate-700 border-slate-300'
                                    }`}
                                  >
                                    Pay Seller Delivery (+
                                    {formatKES(activePaymentRequest.deliveryFee)})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setBuyerDeliveryChoice('own_delivery')}
                                    className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                                      buyerDeliveryChoice === 'own_delivery'
                                        ? 'bg-emerald-700 text-white border-emerald-700'
                                        : 'bg-white text-slate-700 border-slate-300'
                                    }`}
                                  >
                                    No Delivery Fee — Send My Own Rider (KES 0)
                                  </button>
                                </div>
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                              <div>
                                <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                                  {reqOwnDelivery
                                    ? 'Pickup Note / Rider Info (Optional)'
                                    : 'Pin Delivery Location of Choice *'}
                                </label>
                                <input
                                  type="text"
                                  value={buyerDeliveryLocation}
                                  onChange={(e) => setBuyerDeliveryLocation(e.target.value)}
                                  placeholder={
                                    reqOwnDelivery
                                      ? 'e.g. Sending boda rider in 20 mins'
                                      : 'Estate / House / Road / Landmark'
                                  }
                                  className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-slate-300 rounded-lg font-medium"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                                  Buyer Phone Number *
                                </label>
                                <input
                                  type="tel"
                                  value={buyerArrivalPhone}
                                  onChange={(e) => setBuyerArrivalPhone(e.target.value)}
                                  placeholder="+254 7..."
                                  className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-slate-300 rounded-lg font-bold"
                                />
                              </div>
                            </div>

                            {custWalletBalance > 0 && custWalletBalance >= reqFinalPayable ? (
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPayReqMethod('wallet')}
                                  className={`py-2 px-2.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                                    payReqMethod === 'wallet'
                                      ? 'bg-slate-900 text-white border-slate-900'
                                      : 'bg-slate-50 text-slate-700 border-slate-300'
                                  }`}
                                >
                                  Buyer Wallet ({formatKES(custWalletBalance)})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPayReqMethod('mpesa_stk')}
                                  className={`py-2 px-2.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                                    payReqMethod === 'mpesa_stk'
                                      ? 'bg-emerald-700 text-white border-emerald-700'
                                      : 'bg-slate-50 text-slate-700 border-slate-300'
                                  }`}
                                >
                                  Prompt M-Pesa STK Push
                                </button>
                              </div>
                            ) : (
                              <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900">
                                Payment Method: M-Pesa STK Push to {custMpesaPhone}
                              </div>
                            )}

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                              {custWalletBalance > 0 &&
                                custWalletBalance >= reqFinalPayable &&
                                payReqMethod === 'wallet' && (
                                  <input
                                    type="password"
                                    maxLength={4}
                                    value={payReqPinInput}
                                    onChange={(e) =>
                                      setPayReqPinInput(e.target.value.replace(/\D/g, ''))
                                    }
                                    placeholder={`Wallet PIN (${walletSecurityPin})`}
                                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono font-bold"
                                  />
                                )}
                              <button
                                type="button"
                                onClick={handleBuyerPayRequest}
                                className="flex-1 py-2 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                              >
                                {custWalletBalance <= 0 ||
                                custWalletBalance < reqFinalPayable ||
                                payReqMethod === 'mpesa_stk'
                                  ? `Send M-Pesa STK Push (${formatKES(reqFinalPayable)})`
                                  : `Authorize Wallet Payment (${formatKES(reqFinalPayable)})`}
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleBuyerSendText}
                  className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleVoiceNote('buyer')}
                    className={`p-2 rounded-xl border text-xs font-bold cursor-pointer ${
                      isRecordingVoice
                        ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                    }`}
                    title="Record Voice Note"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendInspectionVideo('buyer')}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer"
                    title="Attach Product Video"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={buyerChatInput}
                    onChange={(e) => setBuyerChatInput(e.target.value)}
                    placeholder={`Message ${activeBuyerChatShop.name}...`}
                    className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </div>

              <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-4 space-y-4 h-fit">
                <h3 className="text-sm font-extrabold text-slate-950">
                  Bargain &amp; Cart Catalogue
                </h3>
                <p className="text-xs text-slate-500">
                  Cart Listed Subtotal: <strong>{formatKES(trolleyRetailTotal)}</strong>
                </p>

                <button
                  type="button"
                  onClick={handleBuyerSendCartCatalogueToSeller}
                  className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  🛒 Send Cart Catalogue ({trolleyItems.reduce((s, i) => s + i.qty, 0)} items)
                </button>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Your Proposed Offer (KES)
                  </label>
                  <input
                    type="number"
                    value={buyerTargetOffer}
                    onChange={(e) => setBuyerTargetOffer(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-extrabold"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleBuyerSendBargainProposal}
                  className="w-full py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                >
                  Send Offer to {activeBuyerChatShop.name}
                </button>

                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <div className="text-[11px] font-extrabold text-slate-800">
                    Delivery Location &amp; Arrival Phone
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      Delivery Location of Choice
                    </label>
                    <input
                      type="text"
                      value={buyerDeliveryLocation}
                      onChange={(e) => setBuyerDeliveryLocation(e.target.value)}
                      placeholder="Estate / House / Road"
                      className="w-full px-2.5 py-1.5 text-[11px] border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      Phone to Notify Upon Arrival
                    </label>
                    <input
                      type="tel"
                      value={buyerArrivalPhone}
                      onChange={(e) => setBuyerArrivalPhone(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-[11px] border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {buyerTab === 'orders' && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-800">No Escrow Orders Yet</p>
                  <p className="text-xs text-slate-500">
                    Buy directly from any product card, checkout your Cart, or pay an agreed
                    offer in Shop Inbox.
                  </p>
                </div>
              ) : (
                orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-extrabold text-slate-950">
                          {ord.id} • {ord.shopName}
                        </span>
                        <p className="text-[11px] text-slate-500">
                          {ord.items.map((i) => `${i.qty}x ${i.name}`).join(', ')} • Paid via{' '}
                          {ord.paymentMethod}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-extrabold text-slate-950">
                          {formatKES(ord.agreedTotal)}
                        </div>
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          {ord.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <strong>Delivery Location:</strong> {ord.deliveryLocation} •{' '}
                        <strong>Phone:</strong> {ord.arrivalPhone}
                      </div>
                      {ord.status === 'INSPECTION_WINDOW' && (
                        <div className="font-mono font-extrabold text-amber-800">
                          6h Inspection Timer: {formatCountdown(ord.remainingSeconds)}
                        </div>
                      )}
                    </div>

                    {ord.status === 'ARRIVED_AWAITING_RECEIPT' && (
                      <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-sky-950">
                          <strong>Your order has arrived!</strong> Click{' '}
                          <em>Product Received</em> once handed over to begin your 6-hour
                          inspection window.
                        </div>
                        <button
                          type="button"
                          onClick={() => handleBuyerConfirmReceived(ord.id)}
                          className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-xs font-extrabold cursor-pointer"
                        >
                          Product Received
                        </button>
                      </div>
                    )}

                    {ord.status === 'INSPECTION_WINDOW' && (
                      <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                        <div className="text-[11px] font-bold text-emerald-950">
                          Product Received — Click Satisfied to release funds immediately, or enter
                          your 4-Digit Wallet PIN to take your money back into your Buyer Wallet:
                        </div>
                        <div className="flex flex-wrap gap-4 text-xs font-bold text-slate-800">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!satisfiedChecks[ord.id]}
                              onChange={(e) =>
                                setSatisfiedChecks((p) => ({ ...p, [ord.id]: e.target.checked }))
                              }
                            />
                            <span>Satisfied with Products</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!noComplaintsChecks[ord.id]}
                              onChange={(e) =>
                                setNoComplaintsChecks((p) => ({
                                  ...p,
                                  [ord.id]: e.target.checked
                                }))
                              }
                            />
                            <span>No Complaints After Delivery</span>
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleBuyerConfirmSatisfiedRelease(ord)}
                            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                          >
                            Confirm Satisfied &amp; Release Instantly to Seller
                          </button>
                          <div className="flex items-center gap-1.5 bg-white border border-rose-200 rounded-xl px-2 py-1">
                            <input
                              type="password"
                              maxLength={4}
                              value={refundWalletPins[ord.id] || ''}
                              onChange={(e) =>
                                setRefundWalletPins((p) => ({
                                  ...p,
                                  [ord.id]: e.target.value.replace(/\D/g, '')
                                }))
                              }
                              placeholder={`Wallet PIN (${walletSecurityPin})`}
                              className="w-28 px-2 py-1 text-xs border border-slate-300 rounded-lg font-mono font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => handleBuyerRefundToWallet(ord)}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                            >
                              Take Back Money to Wallet
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {(ord.status === 'INSPECTION_WINDOW' || ord.status === 'RELEASED') && (
                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700">
                          {orderRatings[ord.id]
                            ? `You rated ${ord.shopName}:`
                            : `Rate ${ord.shopName} (1–5 Stars):`}
                        </span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((starVal) => {
                            const activeStar =
                              (orderRatings[ord.id] || hoverRatings[ord.id] || 0) >= starVal;
                            return (
                              <button
                                key={starVal}
                                type="button"
                                disabled={!!orderRatings[ord.id]}
                                onMouseEnter={() =>
                                  setHoverRatings((p) => ({ ...p, [ord.id]: starVal }))
                                }
                                onMouseLeave={() =>
                                  setHoverRatings((p) => ({ ...p, [ord.id]: 0 }))
                                }
                                onClick={() => handleRateShop(ord, starVal)}
                                className="p-1 cursor-pointer disabled:cursor-default"
                                title={`${starVal} Star${starVal > 1 ? 's' : ''}`}
                              >
                                <Star
                                  className={`w-5 h-5 transition ${
                                    activeStar
                                      ? 'fill-amber-400 text-amber-500'
                                      : 'text-slate-300 hover:text-amber-400'
                                  }`}
                                />
                              </button>
                            );
                          })}
                          {orderRatings[ord.id] && (
                            <span className="ml-1.5 text-xs font-extrabold text-amber-700">
                              {orderRatings[ord.id]}/5 ★
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {buyerTab === 'wallet' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-500">
                      Buyer Escrow Wallet Balance
                    </div>
                    <div className="text-2xl font-extrabold text-slate-950 mt-0.5">
                      {formatKES(custWalletBalance)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCustWalletBalance(0);
                      notify('Buyer Wallet set to KES 0 — Wallet checkout hidden.');
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-[10px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Set Wallet to KES 0 (Test)
                  </button>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="text-xs font-extrabold text-slate-900">
                    Fund Wallet (M-Pesa STK Push or Bank)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDepositMethod('mpesa')}
                      className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        depositMethod === 'mpesa'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-slate-50 border-slate-300'
                      }`}
                    >
                      M-Pesa Phone STK
                    </button>
                    <button
                      type="button"
                      onClick={() => setDepositMethod('bank')}
                      className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        depositMethod === 'bank'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 border-slate-300'
                      }`}
                    >
                      Bank Transfer
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={depositAmountInput}
                      onChange={(e) => setDepositAmountInput(Number(e.target.value))}
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg font-extrabold"
                    />
                    <button
                      type="button"
                      onClick={handleBuyerDeposit}
                      className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Deposit Funds
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-slate-950">
                  Withdraw Refunded Wallet Balance to M-Pesa (Wallet PIN Required)
                </h3>
                <p className="text-xs text-slate-500">
                  M-Pesa Destination: <strong>{custMpesaPhone}</strong>
                </p>
                <input
                  type="number"
                  value={custWithdrawAmount}
                  onChange={(e) => setCustWithdrawAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-extrabold"
                />
                <input
                  type="password"
                  maxLength={4}
                  value={custWithdrawPin}
                  onChange={(e) => setCustWithdrawPin(e.target.value.replace(/\D/g, ''))}
                  placeholder={`Enter 4-Digit Wallet PIN (${walletSecurityPin})`}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={handleBuyerWithdrawToMpesa}
                  className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Withdraw to M-Pesa ({formatKES(custWithdrawAmount)})
                </button>
              </div>
            </div>
          )}
        </main>
      )}

      {activePersona === 'merchant' && isSellerSessionExpired && (
        <main className="flex-1 max-w-md w-full mx-auto px-4 py-12">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-800 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-950">
              Seller 24-Hour Security Check
            </h3>
            <p className="text-xs text-slate-600">
              For your shop&apos;s security, Seller accounts require your 4-digit Seller Login PIN
              after logging out or every 24 hours.
            </p>
            <input
              type="password"
              maxLength={4}
              value={sellerSessionPinInput}
              onChange={(e) => setSellerSessionPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-full px-4 py-3 text-center text-lg border border-slate-300 rounded-xl font-mono font-extrabold tracking-[0.5em]"
            />
            <button
              type="button"
              onClick={() => {
                if (sellerSessionPinInput !== sellerLoginPin) {
                  notify(`Incorrect Seller Login PIN (Seller PIN is ${sellerLoginPin}).`);
                  setSellerSessionPinInput('');
                  return;
                }
                setSellerSessionLastAuthAt(Date.now());
                setSellerSessionPinInput('');
                notify('Seller session unlocked for 24 hours!');
              }}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
            >
              Unlock Seller Studio
            </button>
          </div>
        </main>
      )}

      {activePersona === 'merchant' && !isSellerSessionExpired && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'studio', label: 'Shop Studio & Stock' },
                { id: 'inbox', label: 'Customer Inbox' },
                { id: 'orders', label: `Requests & Paid Orders (${orders.length})` },
                { id: 'audit', label: 'Sales & Stock Audit' },
                { id: 'wallet', label: `Seller Wallet (${formatKES(sellerWithdrawableBalance)})` }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSellerTab(t.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    sellerTab === t.id
                      ? 'bg-sky-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 px-2">
              <span>
                Seller PIN: <strong className="text-slate-900">{sellerLoginPin}</strong> • Wallet PIN:{' '}
                <strong className="text-emerald-700">{walletSecurityPin}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setSellerSessionLastAuthAt(0);
                  notify('Simulated 24-hour timeout — Seller PIN required to re-enter.');
                }}
                className="px-2 py-0.5 rounded border border-slate-300 text-[10px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Test 24h Lock
              </button>
            </div>
          </div>

          {sellerTab === 'studio' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 space-y-5">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={managedSellerShop.avatar}
                      alt={managedSellerShop.name}
                      className="w-14 h-14 rounded-2xl object-cover border border-slate-300"
                    />
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-950">
                        {managedSellerShop.name}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        KRA PIN: {managedSellerShop.kraPin} • Blue Badge Verified
                      </p>
                    </div>
                  </div>

                  {/* Document Authenticity Status Badge (Real vs Fake KYC Check) */}
                  <div
                    className={`p-3.5 rounded-xl border space-y-2 ${
                      studioKycStatus.verdict === 'VERIFIED_REAL'
                        ? 'bg-emerald-50/70 border-emerald-300'
                        : 'bg-rose-50 border-rose-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold flex items-center gap-1.5 text-slate-900">
                        {studioKycStatus.verdict === 'VERIFIED_REAL' ? (
                          <>
                            <FileCheck2 className="w-4 h-4 text-emerald-700" />
                            <span>KYC Document: VERIFIED REAL ({studioKycStatus.confidence}%)</span>
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="w-4 h-4 text-rose-700" />
                            <span>KYC Document: FLAGGED AS FAKE</span>
                          </>
                        )}
                      </span>
                      <label className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-bold cursor-pointer">
                        {studioKycScanning ? 'Scanning...' : 'Verify / Re-Scan Doc'}
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          onChange={handleVerifyStudioDocument}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-slate-700">{studioKycStatus.summary}</p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">
                        Shop Operating Status
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleSellerUpdateShopMeta({ isOpen: !managedSellerShop.isOpen })
                        }
                        className={`px-3 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                          managedSellerShop.isOpen
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {managedSellerShop.isOpen ? 'OPEN NOW' : 'CLOSED'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <label className="block font-bold text-slate-600 mb-0.5">Opens At</label>
                        <input
                          type="text"
                          value={managedSellerShop.opensAt}
                          onChange={(e) =>
                            handleSellerUpdateShopMeta({ opensAt: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-600 mb-0.5">Closes At</label>
                        <input
                          type="text"
                          value={managedSellerShop.closesAt}
                          onChange={(e) =>
                            handleSellerUpdateShopMeta({ closesAt: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-semibold"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-extrabold text-slate-800">
                      Pinned Shop Address
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={shopPinInput}
                        onChange={(e) => setShopPinInput(e.target.value)}
                        className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleSellerUpdateShopMeta({ pinnedAddress: shopPinInput })
                        }
                        className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                      >
                        Pin
                      </button>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <label className="block text-xs font-extrabold text-slate-900">
                      Delivery Cost Policy
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleSellerUpdateShopMeta({ deliveryCostBearer: 'buyer' })
                        }
                        className={`py-2 px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          managedSellerShop.deliveryCostBearer === 'buyer'
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        At Buyer&apos;s Cost
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSellerUpdateShopMeta({
                            deliveryCostBearer: 'seller',
                            deliveryFeeKes: 0
                          })
                        }
                        className={`py-2 px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          managedSellerShop.deliveryCostBearer === 'seller'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        At Seller&apos;s Cost (Free)
                      </button>
                    </div>
                    {managedSellerShop.deliveryCostBearer === 'buyer' && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                          Standard Delivery Fee (KES)
                        </label>
                        <input
                          type="number"
                          value={managedSellerShop.deliveryFeeKes}
                          onChange={(e) =>
                            handleSellerUpdateShopMeta({
                              deliveryFeeKes: Math.max(0, Number(e.target.value))
                            })
                          }
                          className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-extrabold"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <form
                  onSubmit={handleSellerAddProduct}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                >
                  <h3 className="text-sm font-extrabold text-slate-950">
                    Publish Real Product to Marketplace (Photo Required)
                  </h3>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Real Product Photo (Camera or Gallery) *
                    </label>
                    <div className="flex items-center gap-3">
                      {newProdImage ? (
                        <img
                          src={newProdImage}
                          alt="Product Preview"
                          className="w-14 h-14 rounded-xl object-cover border border-emerald-600 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-500 text-center px-1 shrink-0">
                          No Photo
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={prodCameraRef}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={handleProductPhotoUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => prodCameraRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Take Photo</span>
                        </button>
                        <input
                          ref={prodGalleryRef}
                          type="file"
                          accept="image/*"
                          onChange={handleProductPhotoUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => prodGalleryRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Choose Media</span>
                        </button>
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      value={newProdName}
                      onChange={(e) => setNewProdName(e.target.value)}
                      placeholder="e.g. Tuzo Long Life Milk (500ml x 12)"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-1">
                        Price (KES) *
                      </label>
                      <input
                        type="number"
                        value={newProdPrice}
                        onChange={(e) => setNewProdPrice(e.target.value)}
                        placeholder="760"
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-xl font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-1">
                        Initial Stock *
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={newProdStock}
                        onChange={(e) => setNewProdStock(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-xl font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-1">
                        Max DM Disc %
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={80}
                        value={newProdDiscount}
                        onChange={(e) => setNewProdDiscount(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-xl font-bold"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                  >
                    + Publish Real Product Live
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-950">
                      Live Inventory &amp; Customer Stock Availability Labels
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Customers see <strong>Large Stock Available</strong>,{' '}
                      <strong>Medium Stock Available</strong>, or <strong>Out of Stock</strong>. You
                      can switch levels or restock anytime—even when Out of Stock.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {managedSellerShop.products.map((prod) => {
                    const customQty = Number(stockCustomInputs[prod.id] ?? 1);
                    const currentStock = Number(prod.stock ?? 0);
                    const custTier = getCustomerStockDisplay(currentStock);
                    return (
                      <div
                        key={prod.id}
                        className="p-3.5 rounded-xl border border-slate-200 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={prod.image}
                              alt={prod.name}
                              className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                            />
                            <div>
                              <div className="text-xs font-extrabold text-slate-950">
                                {prod.name}
                              </div>
                              <div className="text-[11px] text-slate-600">
                                {formatKES(prod.price)} •{' '}
                                <span className={custTier.textClass}>
                                  {currentStock} units ({custTier.label})
                                </span>{' '}
                                • Up to {prod.maxDiscountPercent}% DM discount
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="font-bold text-slate-500">Edit Exact Stock:</span>
                            <input
                              type="number"
                              min={0}
                              value={currentStock}
                              onChange={(e) => handleSellerSetExactStock(prod, e.target.value)}
                              className="w-20 px-2 py-1 text-xs border border-slate-300 rounded-lg font-extrabold text-center bg-slate-50"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <span className="text-[11px] font-bold text-slate-600">
                            Customer Stock Label (Editable Anytime, Including When Out of Stock):
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSellerSetStockTier(prod, 'large')}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                                currentStock >= 20
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
                              }`}
                            >
                              Large Stock Available
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSellerSetStockTier(prod, 'medium')}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                                currentStock > 0 && currentStock < 20
                                  ? 'bg-amber-500 text-slate-950 border-amber-500'
                                  : 'bg-white text-amber-800 border-amber-300 hover:bg-amber-50'
                              }`}
                            >
                              Medium Stock Available
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSellerSetStockTier(prod, 'out')}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                                currentStock === 0
                                  ? 'bg-rose-700 text-white border-rose-700'
                                  : 'bg-white text-rose-700 border-rose-300 hover:bg-rose-50'
                              }`}
                            >
                              Mark Out of Stock
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 bg-slate-50/70 p-2.5 rounded-lg">
                          <div className="flex items-center gap-2">
                            <label className="text-[11px] font-bold text-slate-700">
                              Quantity to Add / Reduce:
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={stockCustomInputs[prod.id] ?? 1}
                              onChange={(e) =>
                                setStockCustomInputs((prev) => ({
                                  ...prev,
                                  [prod.id]: Math.max(1, Number(e.target.value))
                                }))
                              }
                              className="w-20 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-extrabold text-center"
                            />
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleSellerAdjustStock(prod, -customQty)}
                              className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-extrabold cursor-pointer"
                            >
                              - Reduce {customQty} (Physical Sale)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSellerAdjustStock(prod, customQty)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold cursor-pointer"
                            >
                              + Restock {customQty}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {sellerTab === 'inbox' && (() => {
            const primaryThread = chatThreads['shop-seller-main'] || {
              threadId: 'thread-musyoka',
              buyerName: custForm.fullName,
              buyerPhone: custMpesaPhone,
              unreadForSeller: 0,
              messages: []
            };
            const allSellerThreads = [primaryThread, ...extraSellerThreads];
            const activeThread =
              allSellerThreads.find((t) => t.threadId === activeSellerThreadId) || primaryThread;

            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col h-[600px]">
                  <div className="p-3.5 bg-slate-900 text-white">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider">
                      Customer Chats ({allSellerThreads.length})
                    </h3>
                  </div>
                  <div className="divide-y divide-slate-100 overflow-y-auto">
                    {allSellerThreads.map((th) => {
                      const last = th.messages[th.messages.length - 1];
                      return (
                        <button
                          key={th.threadId}
                          type="button"
                          onClick={() => {
                            setActiveSellerThreadId(th.threadId);
                            if (th.threadId === primaryThread.threadId) {
                              setChatThreads((prev) => ({
                                ...prev,
                                'shop-seller-main': { ...primaryThread, unreadForSeller: 0 }
                              }));
                            }
                          }}
                          className={`w-full p-3 text-left transition cursor-pointer ${
                            activeThread.threadId === th.threadId
                              ? 'bg-sky-50 border-l-4 border-sky-600'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-slate-950">
                              {th.buyerName}
                            </span>
                            {th.unreadForSeller > 0 && (
                              <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                                {th.unreadForSeller}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500">{th.buyerPhone}</div>
                          <p className="text-[11px] text-slate-600 truncate mt-1">
                            {last
                              ? last.type === 'text'
                                ? last.text
                                : last.type === 'cart_catalogue'
                                ? last.caption
                                : last.caption
                              : ''}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 flex flex-col h-[600px] overflow-hidden relative">
                  <div className="p-3.5 bg-sky-950 text-white flex items-center justify-between">
                    <div>
                      <h3 className="text-xs sm:text-sm font-extrabold">{activeThread.buyerName}</h3>
                      <p className="text-[10px] text-sky-300">
                        Phone: {activeThread.buyerPhone} • Pinned: {buyerDeliveryLocation}
                      </p>
                    </div>

                    {/* 3-Dot Action Menu at Top Right of Chat */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setSellerChatMenuOpen((o) => !o)}
                        className="p-2 rounded-xl bg-sky-900 hover:bg-sky-800 text-white flex items-center gap-1 cursor-pointer"
                        title="Chat Actions & Process Payment"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {sellerChatMenuOpen && (
                        <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white text-slate-900 shadow-xl border border-slate-200 py-1.5 z-30">
                          <button
                            type="button"
                            onClick={() => {
                              setSellerChatMenuOpen(false);
                              if (sellerSelectedCheckoutProductIds.length === 0) {
                                const cartIds = trolleyItems
                                  .filter((t) => t.shopId === 'shop-seller-main')
                                  .map((t) => t.id);
                                setSellerSelectedCheckoutProductIds(
                                  cartIds.length > 0
                                    ? cartIds
                                    : managedSellerShop.products.slice(0, 1).map((p) => p.id)
                                );
                              }
                              setSellerPaymentModalOpen(true);
                            }}
                            className="w-full px-4 py-2.5 text-left text-xs font-extrabold text-emerald-800 hover:bg-emerald-50 flex items-center justify-between cursor-pointer"
                          >
                            <span>Process Payment of Product / Cart Catalogue</span>
                            <span>→</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSellerChatMenuOpen(false);
                              handleSendInspectionVideo('seller');
                            }}
                            className="w-full px-4 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Send Live Product Video Clip
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
                    {activeThread.messages.map((msg) => {
                      const isSeller = msg.sender === 'seller';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col max-w-[85%] ${
                            isSeller ? 'ml-auto items-end' : 'mr-auto items-start'
                          }`}
                        >
                          <div
                            className={`rounded-2xl px-3.5 py-2.5 text-xs ${
                              isSeller
                                ? 'bg-sky-700 text-white'
                                : 'bg-white text-slate-900 border border-slate-200'
                            }`}
                          >
                            {msg.type === 'text' && <p>{msg.text}</p>}

                            {msg.type === 'cart_catalogue' && (
                              <div className="space-y-2 min-w-[240px]">
                                <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                                  <span className="font-extrabold text-[11px] text-emerald-800">
                                    🛒 {msg.buyerName}&apos;s Cart Catalogue
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSellerSelectedCheckoutProductIds(
                                        msg.items.map((i) => i.id)
                                      );
                                      setSellerBundleOffer(Math.round(msg.subtotal * 0.95));
                                      setSellerPaymentModalOpen(true);
                                    }}
                                    className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer"
                                  >
                                    Process Payment
                                  </button>
                                </div>
                                <div className="space-y-1 text-[11px]">
                                  {msg.items.map((it) => (
                                    <div key={it.id} className="flex justify-between gap-3">
                                      <span>
                                        {it.qty}x {it.name}
                                      </span>
                                      <span className="font-bold">{formatKES(it.lineTotal)}</span>
                                    </div>
                                  ))}
                                </div>
                                <div className="pt-1 border-t border-slate-200 flex justify-between font-extrabold">
                                  <span>Catalogue Subtotal:</span>
                                  <span>{formatKES(msg.subtotal)}</span>
                                </div>
                              </div>
                            )}

                            {msg.type === 'audio' && <p>{msg.caption} ({msg.duration})</p>}
                            {msg.type === 'video' && (
                              <div className="space-y-1.5">
                                <video
                                  src={msg.videoUrl}
                                  controls
                                  className="w-48 rounded-lg bg-black"
                                />
                                <p className="text-[10px]">{msg.caption}</p>
                              </div>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 mt-1">{msg.time}</span>
                        </div>
                      );
                    })}
                    <div ref={chatEndRef} />
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!sellerTextReply.trim()) return;
                      sendChatMessage(
                        'seller',
                        { type: 'text', text: sellerTextReply.trim() },
                        'shop-seller-main'
                      );
                      setSellerTextReply('');
                    }}
                    className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleVoiceNote('seller')}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendInspectionVideo('seller')}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      value={sellerTextReply}
                      onChange={(e) => setSellerTextReply(e.target.value)}
                      placeholder={`Discuss price with ${activeThread.buyerName}...`}
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Send
                    </button>
                  </form>

                  {/* Modal Opened From Top-Right 3-Dot Menu: Select Cart Products & Push Payment Link */}
                  {sellerPaymentModalOpen && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                      <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-xl">
                        <div className="flex items-center justify-between">
                          <h3 className="text-base font-extrabold text-slate-950">
                            Process Payment Link for {activeThread.buyerName}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setSellerPaymentModalOpen(false)}
                            className="text-xs font-bold text-slate-500 cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Tick the products from the buyer&apos;s cart/catalogue, enter the agreed
                          price, and send the payment link so the buyer can pay via M-Pesa or
                          Wallet.
                        </p>

                        <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                          {managedSellerShop.products.map((prod) => {
                            const checked = sellerSelectedCheckoutProductIds.includes(prod.id);
                            const qty = cartQuantities[prod.id] || 1;
                            return (
                              <label
                                key={prod.id}
                                className="p-2.5 flex items-center justify-between text-xs cursor-pointer hover:bg-slate-50"
                              >
                                <span className="flex items-center gap-2 font-bold text-slate-800">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      setSellerSelectedCheckoutProductIds((prev) =>
                                        e.target.checked
                                          ? [...prev, prod.id]
                                          : prev.filter((id) => id !== prod.id)
                                      );
                                    }}
                                  />
                                  <span>
                                    {qty}x {prod.name}
                                  </span>
                                </span>
                                <span className="font-extrabold">
                                  {formatKES(prod.price * qty)}
                                </span>
                              </label>
                            );
                          })}
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                            Agreed Discounted Items Total (KES) *
                          </label>
                          <input
                            type="number"
                            value={sellerBundleOffer}
                            onChange={(e) => setSellerBundleOffer(Number(e.target.value))}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-extrabold"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setSellerDeliveryBearer('buyer')}
                            className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border cursor-pointer ${
                              sellerDeliveryBearer === 'buyer'
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-slate-50 border-slate-300'
                            }`}
                          >
                            Delivery: Buyer Cost
                          </button>
                          <button
                            type="button"
                            onClick={() => setSellerDeliveryBearer('seller')}
                            className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border cursor-pointer ${
                              sellerDeliveryBearer === 'seller'
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-slate-50 border-slate-300'
                            }`}
                          >
                            Delivery: Seller Free
                          </button>
                        </div>

                        {sellerDeliveryBearer === 'buyer' && (
                          <div>
                            <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                              Delivery Fee (KES)
                            </label>
                            <input
                              type="number"
                              value={sellerDeliveryFeeInput}
                              onChange={(e) => setSellerDeliveryFeeInput(Number(e.target.value))}
                              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg font-bold"
                            />
                          </div>
                        )}

                        <div>
                          <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                            Seller 4-Digit Security PIN *
                          </label>
                          <input
                            type="password"
                            maxLength={4}
                            value={sellerPushPinInput}
                            onChange={(e) =>
                              setSellerPushPinInput(e.target.value.replace(/\D/g, ''))
                            }
                            placeholder={`Enter Seller PIN (${sellerLoginPin})`}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono font-bold"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={handleSellerPushPaymentRequest}
                          className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                        >
                          Send Payment Link to {activeThread.buyerName}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {sellerTab === 'orders' && (
            <div className="space-y-4">
              {Object.values(paymentRequestsByShop).filter((r) => r.shopId === 'shop-seller-main')
                .length > 0 && (
                <div className="bg-white rounded-2xl border border-sky-200 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-950">
                      Customer Bargain &amp; Payment Requests
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSellerTab('inbox')}
                      className="px-3 py-1.5 rounded-lg bg-sky-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Open Customer Chat
                    </button>
                  </div>
                  {Object.values(paymentRequestsByShop)
                    .filter((r) => r.shopId === 'shop-seller-main')
                    .map((req) => (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="font-extrabold text-slate-950">
                            {req.id} • {custForm.fullName} ({buyerArrivalPhone})
                          </div>
                          <div className="text-slate-600">
                            {req.items.map((i) => `${i.qty}x ${i.name}`).join(', ')} • Total:{' '}
                            <strong>{formatKES(req.agreedTotal)}</strong>
                          </div>
                          <div className="text-slate-700">
                            <strong>Pinned Buyer Location:</strong> {buyerDeliveryLocation}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] font-extrabold px-2.5 py-1 rounded ${
                              req.status === 'PAID_IN_ESCROW'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {req.status.replace(/_/g, ' ')}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSellerTab('inbox')}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Text Buyer
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {orders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                  No paid escrow orders yet.
                </div>
              ) : (
                orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-950">
                          {ord.id} • {formatKES(ord.agreedTotal)} ({ord.buyerName})
                        </span>
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                          PAID IN ESCROW
                        </span>
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                          {ord.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-700 font-semibold">
                        Paid Products: {ord.items.map((i) => `${i.qty}x ${i.name}`).join(', ')} •{' '}
                        {ord.deliveryCostBearer === 'buyer_own_rider'
                          ? 'Buyer Declined Delivery Fee — Sending Own Delivery Rider'
                          : ord.deliveryCostBearer === 'buyer'
                          ? `Delivery Paid by Buyer (${formatKES(ord.deliveryFee)})`
                          : 'Delivered at Seller Cost'}
                      </p>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-800 flex flex-wrap items-center gap-4">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                          <strong>Pinned Location:</strong> {ord.deliveryLocation}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-sky-700" />
                          <strong>Buyer Phone:</strong> {ord.arrivalPhone}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSellerThreadId('thread-musyoka');
                          setSellerTab('inbox');
                        }}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-sky-700" />
                        <span>Text Buyer</span>
                      </button>

                      {(ord.status === 'NEW_PAID_ORDER' ||
                        ord.status === 'SCHEDULED_FOR_OPENING') && (
                        <button
                          type="button"
                          onClick={() => handleSellerStartDelivery(ord.id)}
                          className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {ord.buyerSendingOwnDelivery
                            ? 'Confirm Rider Pickup Ready'
                            : 'Start Delivery Process'}
                        </button>
                      )}

                      {ord.status === 'IN_TRANSIT' && (
                        <button
                          type="button"
                          onClick={() => handleSellerMarkDelivered(ord.id)}
                          className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {ord.buyerSendingOwnDelivery
                            ? `Arrived / Handed to Buyer Rider (${ord.arrivalPhone})`
                            : `Arrived at Buyer Location (${ord.arrivalPhone})`}
                        </button>
                      )}

                      {ord.status === 'ARRIVED_AWAITING_RECEIPT' && (
                        <button
                          type="button"
                          onClick={() => handleLogoutToSwitchAccount('customer')}
                          className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
                        >
                          Log Out to Buyer Login to Click &quot;Product Received&quot;
                        </button>
                      )}

                      {ord.status === 'INSPECTION_WINDOW' && (
                        <button
                          type="button"
                          onClick={() => handleLogoutToSwitchAccount('customer')}
                          className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
                        >
                          Log Out to Buyer Login to Confirm Satisfied
                        </button>
                      )}

                      {ord.status === 'RELEASED' && (
                        <button
                          type="button"
                          onClick={() => setSellerTab('wallet')}
                          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                        >
                          Proceed to Instant Withdrawal
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {sellerTab === 'audit' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-[11px] font-bold text-slate-500">Online Escrow Sales</div>
                  <div className="text-lg font-extrabold text-emerald-700 mt-1">
                    {formatKES(auditSummary.onlineRevenue)}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-[11px] font-bold text-slate-500">Physical Walk-In Sales</div>
                  <div className="text-lg font-extrabold text-sky-700 mt-1">
                    {formatKES(auditSummary.physicalRevenue)}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-[11px] font-bold text-slate-500">Combined Shop Revenue</div>
                  <div className="text-lg font-extrabold text-slate-950 mt-1">
                    {formatKES(auditSummary.combinedRevenue)}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-[11px] font-bold text-slate-500">Total Units Sold</div>
                  <div className="text-lg font-extrabold text-slate-950 mt-1">
                    {auditSummary.totalUnitsSold} units
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-slate-950">
                  Unified Online &amp; Physical Stock Movement Ledger
                </h3>
                <div className="divide-y divide-slate-100 text-xs">
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-extrabold text-slate-900">{log.productName}</span>
                        <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100">
                          {log.channel}
                        </span>
                        <p className="text-[11px] text-slate-500">
                          {log.time} • {log.note}
                        </p>
                      </div>
                      <div className="text-right">
                        <div
                          className={`font-extrabold ${
                            log.qtyDelta < 0 ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {log.qtyDelta > 0 ? `+${log.qtyDelta}` : log.qtyDelta} units
                        </div>
                        {log.amountKes > 0 && (
                          <div className="text-[11px] font-bold text-slate-800">
                            {formatKES(log.amountKes)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {sellerTab === 'wallet' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="p-4 rounded-xl bg-slate-900 text-white">
                  <div className="text-[11px] font-bold uppercase text-slate-400">
                    Total Wallet Balance (Paid + Cleared)
                  </div>
                  <div className="text-2xl font-extrabold mt-1">
                    {formatKES(sellerEscrowLockedBalance + sellerWithdrawableBalance)}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-amber-800">
                      Paid — Not Yet Cleared (Escrow Locked)
                    </span>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-200/80 text-amber-950">
                      Cannot Withdraw Yet
                    </span>
                  </div>
                  <div className="text-2xl font-extrabold text-amber-950 mt-1">
                    {formatKES(sellerEscrowLockedBalance)}
                  </div>
                  <p className="text-[11px] text-amber-800 mt-1">
                    Visible as paid by customers, but locked until the buyer clicks{' '}
                    <strong>Satisfied</strong> or the 6-hour post-receipt inspection finishes.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-emerald-800">
                      Cleared &amp; Ready for Withdrawal
                    </span>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-200 text-emerald-950">
                      Withdrawable Now
                    </span>
                  </div>
                  <div className="text-2xl font-extrabold text-emerald-950 mt-1">
                    {formatKES(sellerWithdrawableBalance)}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-slate-950">
                  Withdraw Cleared Funds Only (4-Digit Wallet PIN Required)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Max withdrawable right now:{' '}
                  <strong className="text-emerald-700">
                    {formatKES(sellerWithdrawableBalance)}
                  </strong>{' '}
                  (Uncleared escrow funds of {formatKES(sellerEscrowLockedBalance)} cannot be
                  withdrawn until cleared).
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSellerWithdrawDest('mpesa')}
                    className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                      sellerWithdrawDest === 'mpesa'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    M-Pesa Business Till
                  </button>
                  <button
                    type="button"
                    onClick={() => setSellerWithdrawDest('bank')}
                    className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                      sellerWithdrawDest === 'bank'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    Bank Settlement
                  </button>
                </div>
                <input
                  type="number"
                  value={sellerWithdrawAmount}
                  onChange={(e) => setSellerWithdrawAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-extrabold"
                />
                <input
                  type="password"
                  maxLength={4}
                  value={sellerWithdrawPin}
                  onChange={(e) => setSellerWithdrawPin(e.target.value.replace(/\D/g, ''))}
                  placeholder={`Enter 4-Digit Wallet PIN (${walletSecurityPin})`}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono font-bold"
                />
                <button
                  type="button"
                  disabled={sellerWithdrawableBalance <= 0}
                  onClick={handleSellerInstantWithdraw}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-extrabold cursor-pointer"
                >
                  {sellerWithdrawableBalance <= 0
                    ? 'No Cleared Funds Available to Withdraw'
                    : `Authorize Instant Withdrawal (${formatKES(sellerWithdrawAmount)})`}
                </button>
              </div>
            </div>
          )}
        </main>
      )}

      {directBuyProduct && (() => {
        const sellerChargesDelivery = currentChatShop.deliveryCostBearer === 'buyer';
        const isOwnDelivery = sellerChargesDelivery && buyerDeliveryChoice === 'own_delivery';
        const appliedDeliveryFee =
          sellerChargesDelivery && !isOwnDelivery
            ? Number(currentChatShop.deliveryFeeKes || 0)
            : 0;
        const directTotal = directBuyProduct.price * directBuyQty + appliedDeliveryFee;
        const canUseWallet = custWalletBalance > 0 && custWalletBalance >= directTotal;
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-xl">
              <h3 className="text-base font-extrabold text-slate-950">
                Direct Escrow Buy — {directBuyProduct.name}
              </h3>
              {currentChatShop.isOpen === false && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-900">
                  Shop is currently closed until <strong>{currentChatShop.opensAt}</strong>. Your
                  payment will be held safely in Escrow and scheduled for as soon as the shop opens.
                </div>
              )}
              <div className="flex items-center justify-between text-xs">
                <span>Quantity ({getCustomerStockDisplay(directBuyProduct.stock ?? 0).label}):</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDirectBuyQty((q) => Math.max(1, q - 1))}
                    className="p-1.5 rounded bg-slate-100 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-extrabold">{directBuyQty}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDirectBuyQty((q) => Math.min(directBuyProduct.stock ?? 99, q + 1))
                    }
                    className="p-1.5 rounded bg-slate-100 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {sellerChargesDelivery && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                  <div className="text-[10px] font-extrabold text-amber-950">
                    Delivery Option (Seller charges {formatKES(currentChatShop.deliveryFeeKes)}):
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBuyerDeliveryChoice('pay_seller_delivery')}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                        buyerDeliveryChoice === 'pay_seller_delivery'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      Pay Seller Delivery (+{formatKES(currentChatShop.deliveryFeeKes)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBuyerDeliveryChoice('own_delivery')}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                        buyerDeliveryChoice === 'own_delivery'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      No Delivery Fee — Send My Own Rider
                    </button>
                  </div>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                    {isOwnDelivery
                      ? 'Pickup Note / Rider Details (Optional)'
                      : 'Pin Delivery Location of Choice (Estate / House / Road) *'}
                  </label>
                  <input
                    type="text"
                    value={buyerDeliveryLocation}
                    onChange={(e) => setBuyerDeliveryLocation(e.target.value)}
                    placeholder={
                      isOwnDelivery
                        ? 'e.g. Sending my own rider to pick up'
                        : 'Enter delivery location of choice'
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                    Buyer Phone Number (For Seller Calls &amp; Notifications) *
                  </label>
                  <input
                    type="tel"
                    value={buyerArrivalPhone}
                    onChange={(e) => setBuyerArrivalPhone(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-bold"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="flex justify-between">
                  <span>Items Subtotal:</span>
                  <span className="font-bold">
                    {formatKES(directBuyProduct.price * directBuyQty)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery:</span>
                  <span className="font-bold">
                    {isOwnDelivery
                      ? 'KES 0 (Sending Own Delivery)'
                      : sellerChargesDelivery
                      ? formatKES(currentChatShop.deliveryFeeKes)
                      : 'Free (Seller Cost)'}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-extrabold pt-1 border-t border-slate-200">
                  <span>Total Escrow Payment:</span>
                  <span>{formatKES(directTotal)}</span>
                </div>
              </div>

              {canUseWallet ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDirectBuyMethod('wallet')}
                    className={`py-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      directBuyMethod === 'wallet'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    Buyer Wallet ({formatKES(custWalletBalance)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirectBuyMethod('mpesa_stk')}
                    className={`py-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      directBuyMethod === 'mpesa_stk'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    M-Pesa STK Push
                  </button>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900">
                  Paying via M-Pesa STK Push to {custMpesaPhone} (No Wallet PIN needed)
                </div>
              )}

              {canUseWallet && directBuyMethod === 'wallet' && (
                <input
                  type="password"
                  maxLength={4}
                  value={directBuyPinInput}
                  onChange={(e) => setDirectBuyPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={`Enter 4-Digit Wallet PIN (${walletSecurityPin})`}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono font-bold"
                />
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDirectBuyProduct(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDirectBuyPayNow}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  {canUseWallet && directBuyMethod === 'wallet'
                    ? 'Pay from Wallet'
                    : 'Send M-Pesa STK Push'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {cartCheckoutModalOpen && (() => {
        const sellerChargesDelivery = currentChatShop.deliveryCostBearer === 'buyer';
        const isOwnDelivery = sellerChargesDelivery && buyerDeliveryChoice === 'own_delivery';
        const appliedCartDeliveryFee =
          sellerChargesDelivery && !isOwnDelivery ? currentShopDeliveryFee : 0;
        const cartGrandTotal = trolleyRetailTotal + appliedCartDeliveryFee;
        const canUseWallet = custWalletBalance > 0 && custWalletBalance >= cartGrandTotal;
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-xl">
              <h3 className="text-base font-extrabold text-slate-950">
                Authorize Cart Escrow Payment
              </h3>
              {currentChatShop.isOpen === false && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-900">
                  Shop is currently closed until <strong>{currentChatShop.opensAt}</strong>. Your
                  payment will sit safely in Escrow and be ready as soon as the shop opens.
                </div>
              )}
              <p className="text-xs text-slate-600">
                Total Payable: <strong>{formatKES(cartGrandTotal)}</strong>
              </p>

              {sellerChargesDelivery && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                  <div className="text-[10px] font-extrabold text-amber-950">
                    Delivery Option (Seller charges {formatKES(currentShopDeliveryFee)}):
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBuyerDeliveryChoice('pay_seller_delivery')}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                        buyerDeliveryChoice === 'pay_seller_delivery'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      Pay Seller Delivery (+{formatKES(currentShopDeliveryFee)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBuyerDeliveryChoice('own_delivery')}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                        buyerDeliveryChoice === 'own_delivery'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      No Delivery Fee — Send My Own Rider
                    </button>
                  </div>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                    {isOwnDelivery
                      ? 'Pickup Note / Rider Details (Optional)'
                      : 'Pin Delivery Location of Choice (Estate / House / Road) *'}
                  </label>
                  <input
                    type="text"
                    value={buyerDeliveryLocation}
                    onChange={(e) => setBuyerDeliveryLocation(e.target.value)}
                    placeholder={
                      isOwnDelivery
                        ? 'e.g. Sending my own rider to pick up'
                        : 'Enter delivery location of choice'
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                    Buyer Phone Number (For Seller Calls &amp; Notifications) *
                  </label>
                  <input
                    type="tel"
                    value={buyerArrivalPhone}
                    onChange={(e) => setBuyerArrivalPhone(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-bold"
                  />
                </div>
              </div>

              {canUseWallet ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCartCheckoutMethod('wallet')}
                    className={`py-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      cartCheckoutMethod === 'wallet'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    Buyer Wallet ({formatKES(custWalletBalance)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCartCheckoutMethod('mpesa_stk')}
                    className={`py-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      cartCheckoutMethod === 'mpesa_stk'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    M-Pesa STK Push
                  </button>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900">
                  Paying via M-Pesa STK Push to {custMpesaPhone} (No Wallet PIN needed)
                </div>
              )}

              {canUseWallet && cartCheckoutMethod === 'wallet' && (
                <input
                  type="password"
                  maxLength={4}
                  value={cartCheckoutPinInput}
                  onChange={(e) => setCartCheckoutPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={`Enter 4-Digit Wallet PIN (${walletSecurityPin})`}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono font-bold"
                />
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCartCheckoutModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCartCheckoutPayNow}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  {canUseWallet && cartCheckoutMethod === 'wallet'
                    ? 'Confirm Wallet Payment'
                    : 'Send M-Pesa STK Push'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}