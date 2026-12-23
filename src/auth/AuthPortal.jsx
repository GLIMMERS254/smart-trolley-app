import React, { useState, useRef, useEffect } from 'react';
import BrandLogo from '../components/BrandLogo.jsx';
import {
  sendRealEmailOtp,
  verifyRealEmailOtp,
  sendSmsVerificationOtp,
  fetchCloudAccountsByEmail,
  isSupabaseConfigured
} from '../lib/supabaseClient.js';
import { hashPin, verifyPin } from '../lib/securityStorage.js';

export function getPortalMode() {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('portal') === 'seller' || params.get('portal') === 'shop') return 'seller';
    if (params.get('portal') === 'buyer') return 'buyer';
  }
  const envMode =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_APP_PORTAL
      : '';
  return envMode === 'seller' || envMode === 'shop' ? 'seller' : 'buyer';
}

export default function AuthPortal({
  accounts = [],
  activeEmail = '',
  onRegisterAccount,
  onResetPinForEmail,
  onLoginSuccess
}) {
  const portalMode = getPortalMode();
  const isShopWeb = portalMode === 'seller';

  const [stage, setStage] = useState('login');
  const [authPurpose, setAuthPurpose] = useState('register');

  // Login state
  const [loginEmail, setLoginEmail] = useState(activeEmail || '');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [loginSellerPin, setLoginSellerPin] = useState('');

  // Registration & Optional KYC state
  const [regEmail, setRegEmail] = useState(activeEmail || '');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regLocation, setRegLocation] = useState('');
  const [regCategory, setRegCategory] = useState('');
  const [regDescription, setRegDescription] = useState('');
  const [regBusinessType, setRegBusinessType] = useState('shop'); // 'shop' | 'service_provider'
  const [regAvatar, setRegAvatar] = useState('');
  const [regDocType, setRegDocType] = useState('bn2');
  const [regDocFront, setRegDocFront] = useState('');
  const [kycScanResult, setKycScanResult] = useState(null);
  const [scanningKyc, setScanningKyc] = useState(false);

  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const kycCameraRef = useRef(null);
  const kycGalleryRef = useRef(null);

  // OTP & PIN setup state
  const [verifyChannel, setVerifyChannel] = useState('email');
  const [otpCode, setOtpCode] = useState('');
  const [expectedSmsOtp, setExpectedSmsOtp] = useState('');
  const [fallbackOtpHint, setFallbackOtpHint] = useState('');
  const [sellerLoginPin, setSellerLoginPin] = useState('');
  const [walletPin, setWalletPin] = useState('');
  const [confirmWalletPin, setConfirmWalletPin] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [cloudMatchingAccounts, setCloudMatchingAccounts] = useState([]);
  const [lookingUpCloud, setLookingUpCloud] = useState(false);

  const normalizedLoginEmail = String(loginEmail || '').trim().toLowerCase();
  const normalizedLoginDigits = normalizedLoginEmail.replace(/\D/g, '');

  const accountMatchesIdentifier = (acc) => {
    if (isShopWeb && acc?.role !== 'merchant') return false;
    if (!isShopWeb && acc?.role !== 'customer') return false;

    const accEmail = String(acc?.email || '').trim().toLowerCase();
    const accPhoneDigits = String(acc?.phone || '').replace(/\D/g, '');
    if (normalizedLoginEmail && accEmail === normalizedLoginEmail) return true;
    if (normalizedLoginDigits.length >= 7 && accPhoneDigits.includes(normalizedLoginDigits)) {
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (!normalizedLoginEmail) {
      setCloudMatchingAccounts([]);
      return;
    }
    let cancelled = false;
    setLookingUpCloud(true);
    const timer = setTimeout(async () => {
      try {
        const cloudList = await fetchCloudAccountsByEmail(normalizedLoginEmail);
        if (!cancelled) {
          setCloudMatchingAccounts(Array.isArray(cloudList) ? cloudList : []);
        }
      } catch {
        if (!cancelled) {
          setCloudMatchingAccounts([]);
        }
      } finally {
        if (!cancelled) {
          setLookingUpCloud(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [normalizedLoginEmail]);

  const matchingEmailAccounts = (() => {
    let backupAccounts = [];
    try {
      backupAccounts = JSON.parse(
        localStorage.getItem('smart_trolley_accounts_registry_v1') || '[]'
      );
    } catch {
      backupAccounts = [];
    }

    const map = new Map();
    [...(Array.isArray(backupAccounts) ? backupAccounts : []), ...(accounts || [])]
      .filter(accountMatchesIdentifier)
      .forEach((a) => {
        if (a?.id) map.set(a.id, a);
      });
    (cloudMatchingAccounts || []).filter(accountMatchesIdentifier).forEach((a) => {
      if (a?.id) map.set(a.id, a);
    });
    return Array.from(map.values());
  })();

  const activeSelectedAccount =
    matchingEmailAccounts.find((a) => a.id === selectedAccountId) ||
    matchingEmailAccounts[0] ||
    null;

  const handleShopLogoSelected = (e) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRegAvatar(String(reader.result || ''));
      setStatusMsg('Business profile photo / logo attached.');
    };
    reader.readAsDataURL(file);
  };

  const runKycDocumentVerification = async (file) => {
    if (!file) return;
    setScanningKyc(true);
    setKycScanResult(null);
    setStatusMsg('Scanning document authenticity...');
    try {
      const dataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (!dataUrl) return;
      setRegDocFront(dataUrl);

      const res = await fetch('/api/ai/verify-kyc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: dataUrl, docType: regDocType })
      });
      const result = await res.json();
      if (result?.ok) {
        setKycScanResult(result);
        setStatusMsg(
          result.verdict === 'VERIFIED_REAL'
            ? `✅ Verified (${result.issuingCountyOrAuthority || 'Kenya Authority'}): ${result.summary}`
            : `❌ Flagged: ${result.summary} (You can still register as an Unverified Seller.)`
        );
      }
    } catch {
      setStatusMsg('Could not scan document. You can skip for now and register as Unverified Seller.');
    } finally {
      setScanningKyc(false);
    }
  };

  const handleStartOtpVerification = async (e, purpose, chosenChannel = verifyChannel) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    setStatusMsg('');
    setFallbackOtpHint('');
    setExpectedSmsOtp('');
    setVerifyChannel(chosenChannel);

    const roleToRegister = isShopWeb ? 'merchant' : 'customer';
    let targetPhone = String(regPhone || '').trim();

    if (purpose === 'register') {
      if (!regName.trim() || !regPhone.trim()) {
        setStatusMsg('Please enter your full name / business name and phone number.');
        return;
      }
      if (chosenChannel === 'email' && (!regEmail.trim() || !regEmail.includes('@'))) {
        setStatusMsg('Please enter a valid email address or verify with SMS instead.');
        return;
      }
      if (isShopWeb && !regLocation.trim()) {
        setStatusMsg('Please enter your shop or service location.');
        return;
      }
      if (isShopWeb && !regCategory.trim()) {
        setStatusMsg('Please enter your shop or service category.');
        return;
      }
    } else {
      const targetEmail = String(loginEmail || '').trim().toLowerCase();
      if (!targetEmail) {
        setStatusMsg('Please enter your registered email or phone number first.');
        return;
      }
      let matchedAcc = (accounts || []).find(accountMatchesIdentifier);
      if (!matchedAcc && targetEmail.includes('@')) {
        const cloudMatches = await fetchCloudAccountsByEmail(targetEmail);
        matchedAcc = (cloudMatches || []).find(accountMatchesIdentifier);
      }
      if (!matchedAcc) {
        setStatusMsg(
          isShopWeb
            ? 'No Shop / Service Provider account found under this identifier. Register below.'
            : 'No Buyer account found under this identifier. Register as a buyer below.'
        );
        return;
      }
      targetPhone = matchedAcc.phone || targetPhone;
      if (matchedAcc.email) setLoginEmail(matchedAcc.email);
    }

    const targetEmail =
      purpose === 'register'
        ? String(regEmail || '').trim().toLowerCase()
        : String(loginEmail || '').trim().toLowerCase();

    setLoading(true);
    try {
      if (chosenChannel === 'sms') {
        const smsRes = await sendSmsVerificationOtp(targetPhone, {
          purpose,
          role: roleToRegister
        });
        setAuthPurpose(purpose);
        setOtpCode('');
        setExpectedSmsOtp(smsRes.otpCode);
        setStatusMsg(
          `Real SMS sent from "${smsRes.senderName}" to ${smsRes.phone}. Check your phone messages!`
        );
        setStage('otp_verify');
      } else {
        const res = await sendRealEmailOtp(targetEmail, { purpose, role: roleToRegister });
        setAuthPurpose(purpose);
        setOtpCode('');
        if (res?.instantCode) {
          setFallbackOtpHint(res.instantCode);
          setStatusMsg(`Email verification code ready for ${targetEmail}: ${res.instantCode}`);
        } else {
          setStatusMsg(`Verification code sent to ${targetEmail}. Check your email inbox.`);
        }
        setStage('otp_verify');
      }
    } catch (err) {
      setStatusMsg(err.message || 'Failed to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmOtp = async () => {
    const cleanOtp = String(otpCode || '').trim();
    if (cleanOtp.length < 4) {
      setStatusMsg('Enter the 6-digit verification code.');
      return;
    }
    const targetEmail =
      authPurpose === 'register'
        ? String(regEmail || '').trim().toLowerCase()
        : String(loginEmail || '').trim().toLowerCase();

    setLoading(true);
    setStatusMsg('');
    try {
      if (verifyChannel === 'sms') {
        if (!expectedSmsOtp || cleanOtp !== expectedSmsOtp) {
          throw new Error('Incorrect 6-digit SMS verification code.');
        }
      } else if (fallbackOtpHint && cleanOtp === fallbackOtpHint) {
        // Verified via instant fallback code
      } else {
        await verifyRealEmailOtp(targetEmail, cleanOtp);
      }
      setSellerLoginPin('');
      setWalletPin('');
      setConfirmWalletPin('');
      setStage('pin_setup');
    } catch (err) {
      setStatusMsg(err.message || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePinsAndFinish = async () => {
    if (isShopWeb && !/^\d{4}$/.test(sellerLoginPin)) {
      setStatusMsg('Seller / Provider Login PIN must be 4 digits.');
      return;
    }
    if (!/^\d{4}$/.test(walletPin)) {
      setStatusMsg('Wallet Withdrawal & Refund PIN must be 4 digits.');
      return;
    }
    if (walletPin !== confirmWalletPin) {
      setStatusMsg('The two 4-digit Wallet PINs do not match.');
      return;
    }
    if (isShopWeb && sellerLoginPin === walletPin) {
      setStatusMsg('Use a different 4-digit PIN for your Wallet than your Login PIN.');
      return;
    }

    setLoading(true);
    try {
      if (authPurpose === 'reset_pin') {
        const targetEmail = String(loginEmail || '').trim().toLowerCase();
        const hashedSellerPin = isShopWeb ? await hashPin(sellerLoginPin, targetEmail) : '';
        const hashedWalletPin = await hashPin(walletPin, targetEmail);
        if (typeof onResetPinForEmail === 'function') {
          await onResetPinForEmail(targetEmail, {
            sellerPin: hashedSellerPin,
            walletPin: hashedWalletPin
          });
        }
        setStatusMsg(`Encrypted PINs updated for ${targetEmail}. Sign in now.`);
        setStage('login');
        return;
      }

      const resolvedEmail = String(regEmail || '').trim().toLowerCase();
      const hashedSellerPin = isShopWeb ? await hashPin(sellerLoginPin, resolvedEmail) : '';
      const hashedWalletPin = await hashPin(walletPin, resolvedEmail);

      const isKycVerified = isShopWeb
        ? Boolean(regDocFront && kycScanResult?.verdict === 'VERIFIED_REAL')
        : true;

      const createdAccount = {
        id: `acc-${Date.now()}`,
        email: resolvedEmail,
        role: isShopWeb ? 'merchant' : 'customer',
        businessType: isShopWeb ? regBusinessType : 'buyer',
        displayName: regName.trim(),
        phone: regPhone.trim(),
        location: isShopWeb ? regLocation.trim() : '',
        category: isShopWeb ? regCategory.trim() : '',
        description: isShopWeb ? regDescription.trim() : '',
        avatar: isShopWeb ? regAvatar : '',
        docType: isShopWeb && regDocFront ? regDocType : '',
        docFront: isShopWeb ? regDocFront : '',
        kycVerified: isKycVerified,
        kycScanResult: isShopWeb ? kycScanResult : null,
        pin: hashedSellerPin,
        walletPin: hashedWalletPin,
        lastAuthenticatedAt: Date.now(),
        emailVerified: true
      };

      if (typeof onRegisterAccount === 'function') {
        onRegisterAccount(createdAccount);
      }
      setLoginEmail(resolvedEmail);
      setCloudMatchingAccounts((prev) => [
        createdAccount,
        ...(prev || []).filter((a) => a.id !== createdAccount.id)
      ]);
      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess(createdAccount);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    setStatusMsg('');
    let picked = activeSelectedAccount;

    if (!picked && normalizedLoginEmail) {
      setLoading(true);
      try {
        const fresh = await fetchCloudAccountsByEmail(normalizedLoginEmail);
        const matchedFresh = (Array.isArray(fresh) ? fresh : []).filter(accountMatchesIdentifier);
        if (matchedFresh.length > 0) {
          setCloudMatchingAccounts(matchedFresh);
          picked = matchedFresh[0];
        }
      } finally {
        setLoading(false);
      }
    }

    if (!picked) {
      setStatusMsg(
        isShopWeb
          ? 'No Shop / Service Provider account found under this email. Register below.'
          : 'No Buyer account found under this email. Register as a Buyer below.'
      );
      return;
    }

    if (!isShopWeb) {
      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess({ ...picked, lastAuthenticatedAt: Date.now() });
      }
      return;
    }

    if (!/^\d{4}$/.test(loginSellerPin)) {
      setStatusMsg('Enter your 4-Digit Seller / Provider Login PIN.');
      return;
    }

    const isPinValid = await verifyPin(loginSellerPin, picked.pin, picked.email);
    if (!isPinValid) {
      setStatusMsg('Incorrect 4-Digit Login PIN.');
      return;
    }

    if (typeof onLoginSuccess === 'function') {
      onLoginSuccess({ ...picked, lastAuthenticatedAt: Date.now() });
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col lg:flex-row">
      <div className="lg:w-5/12 bg-[#1b4d3e] text-white p-8 lg:p-12 flex flex-col justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <BrandLogo size="lg" />
            <div>
              <h1 className="font-extrabold text-lg">
                {isShopWeb ? 'SMART TROLLEY SELLER & SERVICES' : 'SMART TROLLEY KENYA'}
              </h1>
              <p className="text-xs text-emerald-100">
                {isShopWeb
                  ? 'Shops, Hotels, Restaurants & Service Providers'
                  : 'Connected Buyer Escrow Marketplace'}
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4">
            <span className="inline-block text-[11px] font-bold uppercase px-3 py-1 rounded-full bg-white/15 text-emerald-100 border border-white/20">
              {isSupabaseConfigured ? 'Real-Time Cloud Sync Active' : 'Encrypted Storage Ready'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              {isShopWeb
                ? 'Open Your Shop or List Your Services — Start With or Without Documents.'
                : 'Browse Shops & Services. Bargain Live. Pay Safely in Escrow.'}
            </h2>
            <p className="text-sm text-emerald-100 leading-relaxed">
              {isShopWeb
                ? 'Sellers & Service Providers can start immediately as an Unverified Seller and earn the Pro Verified badge anytime by uploading documents.'
                : 'Chat cleanly like WhatsApp, ask for discounts, send photos, and receive instant notification bar alerts on orders & links.'}
            </p>
          </div>
        </div>

        <div className="pt-6 border-t border-white/20 text-[11px] text-emerald-100 flex items-center justify-between">
          <span>Nairobi • Kisumu • Mombasa</span>
          <a
            href={isShopWeb ? '?portal=buyer' : '?portal=seller'}
            className="underline font-bold text-white hover:text-emerald-200"
          >
            {isShopWeb ? 'Switch to Buyer Portal →' : 'Seller / Service Provider Login →'}
          </a>
        </div>
      </div>

      <div className="flex-1 p-6 sm:p-10 flex items-center justify-center bg-emerald-50/40">
        <div className="w-full max-w-lg bg-white rounded-2xl border border-emerald-900/15 shadow-sm p-6 sm:p-8 space-y-5">
          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-950">
              {statusMsg}
            </div>
          )}

          {stage === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h3 className="text-xl font-extrabold text-[#1b4d3e]">
                  {isShopWeb ? 'Shop & Service Provider Sign In' : 'Buyer Sign In'}
                </h3>
                <p className="text-xs text-emerald-900/70 mt-1">
                  {isShopWeb
                    ? 'Enter your email/phone and 4-digit PIN to manage products, services, and chats.'
                    : 'Enter your registered Buyer email to start shopping.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-emerald-950 mb-1">
                  Registered Email Address * {lookingUpCloud ? '(Checking Cloud...)' : ''}
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    setSelectedAccountId('');
                    setLoginSellerPin('');
                    setStatusMsg('');
                  }}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-xs border border-emerald-200 rounded-xl font-medium"
                />
              </div>

              {matchingEmailAccounts.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-emerald-950">
                    Select Account ({matchingEmailAccounts.length})
                  </label>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {matchingEmailAccounts.map((acc) => {
                      const isPicked = activeSelectedAccount?.id === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => {
                            setSelectedAccountId(acc.id);
                            setLoginSellerPin('');
                            setStatusMsg('');
                          }}
                          className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                            isPicked
                              ? 'border-[#1b4d3e] bg-emerald-50'
                              : 'border-emerald-100 hover:bg-emerald-50/40'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-extrabold text-emerald-950">
                              {acc.displayName}
                            </div>
                            <div className="text-[10px] text-emerald-800/70">
                              {isShopWeb
                                ? acc.kycVerified
                                  ? 'Pro Verified Seller'
                                  : 'Unverified Seller'
                                : 'Buyer Account'}{' '}
                              • {acc.phone}
                            </div>
                          </div>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-[#1b4d3e] text-white">
                            {isShopWeb
                              ? acc.businessType === 'service_provider'
                                ? 'SERVICE'
                                : 'SHOP'
                              : 'BUYER'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {isShopWeb && (
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-bold text-emerald-950">
                      4-Digit Login PIN *
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => handleStartOtpVerification(e, 'reset_pin', 'email')}
                        className="text-[11px] font-extrabold text-[#1b4d3e] hover:underline cursor-pointer"
                      >
                        Reset via Email
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleStartOtpVerification(e, 'reset_pin', 'sms')}
                        className="text-[11px] font-extrabold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Reset via SMS
                      </button>
                    </div>
                  </div>
                  <input
                    type="password"
                    maxLength={4}
                    required
                    value={loginSellerPin}
                    onChange={(e) => setLoginSellerPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full px-3.5 py-2.5 text-sm border border-emerald-200 rounded-xl font-mono font-extrabold tracking-[0.4em]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#1b4d3e] hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {loading
                  ? 'Verifying...'
                  : isShopWeb
                  ? 'Enter Seller & Service Studio'
                  : 'Enter Buyer Marketplace'}
              </button>

              <div className="pt-3 border-t border-emerald-100">
                <button
                  type="button"
                  onClick={() => {
                    setStatusMsg('');
                    setStage('register');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#1b4d3e] border border-[#1b4d3e] text-xs font-extrabold cursor-pointer"
                >
                  {isShopWeb
                    ? '+ Register New Shop or Service Provider'
                    : '+ Register New Buyer Account'}
                </button>
              </div>
            </form>
          )}

          {stage === 'register' && (
            <form
              onSubmit={(e) => handleStartOtpVerification(e, 'register')}
              className="space-y-3 max-h-[84vh] overflow-y-auto pr-1"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-extrabold text-[#1b4d3e]">
                  {isShopWeb ? 'Register Shop / Service Provider' : 'Register New Buyer'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setStatusMsg('');
                    setStage('login');
                  }}
                  className="text-xs font-bold text-emerald-800 cursor-pointer"
                >
                  Back to Login
                </button>
              </div>

              {isShopWeb && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRegBusinessType('shop')}
                    className={`py-2 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                      regBusinessType === 'shop'
                        ? 'bg-[#1b4d3e] text-white border-[#1b4d3e]'
                        : 'bg-white text-emerald-950 border-emerald-200'
                    }`}
                  >
                    Product Shop
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegBusinessType('service_provider')}
                    className={`py-2 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                      regBusinessType === 'service_provider'
                        ? 'bg-[#1b4d3e] text-white border-[#1b4d3e]'
                        : 'bg-white text-emerald-950 border-emerald-200'
                    }`}
                  >
                    Service / Hotel / Salon
                  </button>
                </div>
              )}

              {isShopWeb && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200">
                  {regAvatar ? (
                    <img
                      src={regAvatar}
                      alt="Business Logo"
                      className="w-14 h-14 rounded-xl object-cover border-2 border-[#1b4d3e] shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-emerald-100 flex items-center justify-center text-[10px] font-bold text-[#1b4d3e] text-center px-1 shrink-0">
                      Logo
                    </div>
                  )}
                  <div className="space-y-1.5 flex-1">
                    <label className="block text-xs font-extrabold text-emerald-950">
                      Business Profile Photo / Logo (Optional)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={cameraInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleShopLogoSelected}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-[#1b4d3e] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Take Photo
                      </button>
                      <input
                        ref={galleryInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleShopLogoSelected}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-[#1b4d3e] text-[11px] font-bold cursor-pointer"
                      >
                        Choose Media
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <input
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder={
                  isShopWeb
                    ? regBusinessType === 'service_provider'
                      ? 'Business / Hotel / Salon Name *'
                      : 'Shop / Business Name *'
                    : 'Your Full Name *'
                }
                className="w-full px-3.5 py-2 text-xs border border-emerald-200 rounded-xl font-bold"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="Email Address *"
                  className="px-3 py-2 text-xs border border-emerald-200 rounded-xl font-medium"
                />
                <input
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="Phone Number (+254...) *"
                  className="px-3 py-2 text-xs border border-emerald-200 rounded-xl font-bold"
                />
              </div>

              {isShopWeb && (
                <>
                  <input
                    required
                    value={regLocation}
                    onChange={(e) => setRegLocation(e.target.value)}
                    placeholder="Location / Area *"
                    className="w-full px-3.5 py-2 text-xs border border-emerald-200 rounded-xl font-medium"
                  />
                  <input
                    required
                    value={regCategory}
                    onChange={(e) => setRegCategory(e.target.value)}
                    placeholder={
                      regBusinessType === 'service_provider'
                        ? 'Category (e.g. Hotel, Restaurant, Salon, Plumber) *'
                        : 'Category (e.g. Wholesale, Electronics, Fashion) *'
                    }
                    className="w-full px-3.5 py-2 text-xs border border-emerald-200 rounded-xl font-medium"
                  />
                  <textarea
                    rows={2}
                    value={regDescription}
                    onChange={(e) => setRegDescription(e.target.value)}
                    placeholder="Short description (optional)"
                    className="w-full px-3.5 py-2 text-xs border border-emerald-200 rounded-xl font-medium"
                  />

                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                    <label className="block text-xs font-extrabold text-emerald-950">
                      KYC Document Verification (Optional — Skip to Start as Unverified Seller)
                    </label>
                    <p className="text-[10px] text-emerald-800">
                      You can register right now without uploading documents. Buyers will see a small{' '}
                      <strong>&ldquo;Unverified Seller&rdquo;</strong> label until you verify later.
                    </p>
                    <select
                      value={regDocType}
                      onChange={(e) => setRegDocType(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-emerald-300 rounded-xl bg-white font-bold"
                    >
                      <option value="bn2">Business Registration Certificate (BN/2)</option>
                      <option value="cr12">Certificate of Incorporation / CR12</option>
                      <option value="sbp">County Single Business Permit (SBP)</option>
                      <option value="kra">KRA PIN Certificate</option>
                      <option value="national_id">Kenyan National ID</option>
                    </select>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        ref={kycCameraRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => runKycDocumentVerification(e.target.files?.[0])}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={scanningKyc}
                        onClick={() => kycCameraRef.current?.click()}
                        className="px-3.5 py-2 rounded-xl bg-[#1b4d3e] text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        {scanningKyc ? 'Scanning...' : 'Scan With Camera'}
                      </button>

                      <input
                        ref={kycGalleryRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => runKycDocumentVerification(e.target.files?.[0])}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={scanningKyc}
                        onClick={() => kycGalleryRef.current?.click()}
                        className="px-3.5 py-2 rounded-xl bg-white border border-[#1b4d3e] text-[#1b4d3e] text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        {scanningKyc ? 'Verifying...' : 'Upload Document'}
                      </button>

                      {regDocFront && (
                        <img
                          src={regDocFront}
                          alt="KYC Preview"
                          className="w-12 h-12 rounded-lg object-cover border border-emerald-400"
                        />
                      )}
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setVerifyChannel('email')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                    verifyChannel === 'email'
                      ? 'bg-[#1b4d3e] text-white border-[#1b4d3e]'
                      : 'bg-white text-emerald-950 border-emerald-200'
                  }`}
                >
                  Get Code in Email
                </button>
                <button
                  type="button"
                  onClick={() => setVerifyChannel('sms')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                    verifyChannel === 'sms'
                      ? 'bg-[#1b4d3e] text-white border-[#1b4d3e]'
                      : 'bg-white text-emerald-950 border-emerald-200'
                  }`}
                >
                  Get Code on SMS
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || scanningKyc}
                className="w-full py-3 rounded-xl bg-[#1b4d3e] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {loading
                  ? 'Sending Verification Code...'
                  : `Send Verification Code to ${verifyChannel === 'sms' ? regPhone || 'Phone' : regEmail || 'Email'}`}
              </button>
            </form>
          )}

          {stage === 'otp_verify' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-extrabold text-[#1b4d3e]">
                  Enter 6-Digit Verification Code
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setStatusMsg('');
                    setStage(authPurpose === 'register' ? 'register' : 'login');
                  }}
                  className="text-xs font-bold text-emerald-800 cursor-pointer"
                >
                  Back
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  maxLength={10}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-Digit Code"
                  className="flex-1 px-3.5 py-2.5 text-sm border border-emerald-300 rounded-xl font-mono font-bold tracking-widest"
                />
                {verifyChannel === 'email' && fallbackOtpHint && (
                  <button
                    type="button"
                    onClick={() => setOtpCode(fallbackOtpHint)}
                    className="px-3 py-2 rounded-xl bg-emerald-50 text-[#1b4d3e] text-xs font-bold cursor-pointer"
                  >
                    Fill ({fallbackOtpHint})
                  </button>
                )}
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleConfirmOtp}
                className="w-full py-3 rounded-xl bg-[#1b4d3e] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Verifying...' : 'Confirm Verification Code'}
              </button>
            </div>
          )}

          {stage === 'pin_setup' && (
            <div className="space-y-4">
              <h3 className="text-lg font-extrabold text-[#1b4d3e]">
                Set Encrypted 4-Digit PINs
              </h3>

              {isShopWeb && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                  <label className="block text-xs font-extrabold text-emerald-950">
                    1. Seller / Provider Login PIN (4 Digits) *
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    value={sellerLoginPin}
                    onChange={(e) => setSellerLoginPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full px-4 py-2.5 text-center text-lg bg-white border border-emerald-300 rounded-xl font-mono font-extrabold tracking-[0.5em]"
                  />
                </div>
              )}

              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                <label className="block text-xs font-extrabold text-emerald-950">
                  {isShopWeb ? '2. ' : ''}Wallet Withdrawal &amp; Refund PIN (4 Digits) *
                </label>
                <input
                  type="password"
                  maxLength={4}
                  value={walletPin}
                  onChange={(e) => setWalletPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 4-Digit Wallet PIN"
                  className="w-full px-4 py-2.5 text-center text-lg bg-white border border-emerald-300 rounded-xl font-mono font-extrabold tracking-[0.5em]"
                />
                <input
                  type="password"
                  maxLength={4}
                  value={confirmWalletPin}
                  onChange={(e) => setConfirmWalletPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Confirm 4-Digit Wallet PIN"
                  className="w-full px-4 py-2.5 text-center text-lg bg-white border border-emerald-300 rounded-xl font-mono font-extrabold tracking-[0.5em]"
                />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleSavePinsAndFinish}
                className="w-full py-3 rounded-xl bg-[#1b4d3e] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Saving...' : 'Encrypt PINs & Enter Account'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}