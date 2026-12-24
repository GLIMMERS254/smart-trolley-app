import React, { useState, useRef, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import BrandLogo from '../components/BrandLogo.jsx';
import {
  sendRealEmailOtp,
  verifyRealEmailOtp,
  sendSmsVerificationOtp,
  fetchCloudAccountsByEmail
} from '../lib/supabaseClient.js';
import { hashPin, verifyPin } from '../lib/securityStorage.js';

export function getPortalMode() {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('portal') === 'seller' || params.get('portal') === 'shop') return 'seller';
    if (params.get('portal') === 'buyer') return 'buyer';
  }
  return 'buyer';
}

export default function AuthPortal({
  accounts = [],
  activeEmail = '',
  onRegisterAccount,
  onResetPinForEmail,
  onLoginSuccess,
  onBack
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
  const [regBusinessType, setRegBusinessType] = useState('shop');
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
        if (!cancelled) setCloudMatchingAccounts([]);
      } finally {
        if (!cancelled) setLookingUpCloud(false);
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
      setStatusMsg('Business photo attached.');
    };
    reader.readAsDataURL(file);
  };

  const runKycDocumentVerification = async (file) => {
    if (!file) return;
    setScanningKyc(true);
    setKycScanResult(null);
    setStatusMsg('Scanning document...');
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
            ? `Verified: ${result.summary}`
            : `Flagged: ${result.summary} (You can still continue as Unverified Seller.)`
        );
      }
    } catch {
      setStatusMsg('Could not scan document. You can skip and register as Unverified Seller.');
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
        setStatusMsg('Please enter your name and phone number.');
        return;
      }
      if (chosenChannel === 'email' && (!regEmail.trim() || !regEmail.includes('@'))) {
        setStatusMsg('Please enter a valid email address or verify with SMS.');
        return;
      }
      if (isShopWeb && (!regLocation.trim() || !regCategory.trim())) {
        setStatusMsg('Please enter your location and category.');
        return;
      }
    } else {
      const targetEmail = String(loginEmail || '').trim().toLowerCase();
      if (!targetEmail) {
        setStatusMsg('Enter your registered email or phone number first.');
        return;
      }
      let matchedAcc = (accounts || []).find(accountMatchesIdentifier);
      if (!matchedAcc && targetEmail.includes('@')) {
        const cloudMatches = await fetchCloudAccountsByEmail(targetEmail);
        matchedAcc = (cloudMatches || []).find(accountMatchesIdentifier);
      }
      if (!matchedAcc) {
        setStatusMsg('No account found under this identifier.');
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
        setStatusMsg(`SMS code sent to ${smsRes.phone}.`);
        setStage('otp_verify');
      } else {
        const res = await sendRealEmailOtp(targetEmail, { purpose, role: roleToRegister });
        setAuthPurpose(purpose);
        setOtpCode('');
        if (res?.instantCode) {
          setFallbackOtpHint(res.instantCode);
          setStatusMsg(`Verification code ready: ${res.instantCode}`);
        } else {
          setStatusMsg(`Verification code sent to ${targetEmail}.`);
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
          throw new Error('Incorrect 6-digit SMS code.');
        }
      } else if (fallbackOtpHint && cleanOtp === fallbackOtpHint) {
        // ok
      } else {
        await verifyRealEmailOtp(targetEmail, cleanOtp);
      }
      setSellerLoginPin('');
      setWalletPin('');
      setConfirmWalletPin('');
      setStage('pin_setup');
    } catch (err) {
      setStatusMsg(err.message || 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePinsAndFinish = async () => {
    if (isShopWeb && !/^\d{4}$/.test(sellerLoginPin)) {
      setStatusMsg('Login PIN must be 4 digits.');
      return;
    }
    if (!/^\d{4}$/.test(walletPin)) {
      setStatusMsg('Wallet PIN must be 4 digits.');
      return;
    }
    if (walletPin !== confirmWalletPin) {
      setStatusMsg('Wallet PINs do not match.');
      return;
    }
    if (isShopWeb && sellerLoginPin === walletPin) {
      setStatusMsg('Use a different PIN for Wallet and Login.');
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
        setStatusMsg('PINs updated. Sign in now.');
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

      if (typeof onRegisterAccount === 'function') onRegisterAccount(createdAccount);
      setLoginEmail(resolvedEmail);
      setCloudMatchingAccounts((prev) => [
        createdAccount,
        ...(prev || []).filter((a) => a.id !== createdAccount.id)
      ]);
      if (typeof onLoginSuccess === 'function') onLoginSuccess(createdAccount);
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
      setStatusMsg('No account found under this email. Register below.');
      return;
    }

    if (!isShopWeb) {
      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess({ ...picked, lastAuthenticatedAt: Date.now() });
      }
      return;
    }

    if (!/^\d{4}$/.test(loginSellerPin)) {
      setStatusMsg('Enter your 4-Digit Login PIN.');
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
    <div className="min-h-screen bg-[#f5f8f1] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#4d8c32]/20 shadow-lg p-6 sm:p-8 space-y-5 relative">
        {/* Top Left Back Arrow + Portal Switch */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              if (stage !== 'login') {
                setStage('login');
                setStatusMsg('');
              } else if (onBack) {
                onBack();
              } else {
                window.location.href = '?portal=buyer';
              }
            }}
            className="w-9 h-9 rounded-full bg-[#edf5e6] hover:bg-[#dcebcf] text-[#4d8c32] flex items-center justify-center cursor-pointer transition"
            title="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <a
            href={isShopWeb ? '?portal=buyer' : '?portal=seller'}
            className="text-[11px] font-extrabold text-[#4d8c32] hover:underline"
          >
            {isShopWeb ? 'Switch to Buyer' : 'Switch to Seller'}
          </a>
        </div>

        {/* Centered Elegant Oval-Circle Logo */}
        <div className="flex flex-col items-center text-center space-y-2">
          <BrandLogo size="xl" />
          <h1 className="text-xl font-extrabold text-[#254a1c]">
            {stage === 'register'
              ? isShopWeb
                ? 'Seller & Service Registration'
                : 'Buyer Registration'
              : isShopWeb
              ? 'Seller & Service Sign In'
              : 'Buyer Sign In'}
          </h1>
        </div>

        {statusMsg && (
          <div className="p-3 rounded-xl bg-[#edf5e6] border border-[#4d8c32]/30 text-xs font-bold text-[#254a1c] text-center">
            {statusMsg}
          </div>
        )}

        {stage === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#254a1c] mb-1">
                Email Address {lookingUpCloud ? '(Checking...)' : ''}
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
                className="w-full px-3.5 py-2.5 text-xs border border-[#4d8c32]/30 rounded-xl font-medium focus:outline-none focus:border-[#4d8c32]"
              />
            </div>

            {matchingEmailAccounts.length > 0 && (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {matchingEmailAccounts.map((acc) => {
                  const isPicked = activeSelectedAccount?.id === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setSelectedAccountId(acc.id);
                        setLoginSellerPin('');
                      }}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                        isPicked
                          ? 'border-[#4d8c32] bg-[#edf5e6]'
                          : 'border-slate-200 hover:bg-[#f5f8f1]'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-extrabold text-slate-900">
                          {acc.displayName}
                        </div>
                        <div className="text-[10px] text-slate-600">
                          {isShopWeb
                            ? acc.kycVerified
                              ? 'Pro Verified Seller'
                              : 'Unverified Seller'
                            : acc.phone}
                        </div>
                      </div>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-[#4d8c32] text-white">
                        {isShopWeb ? 'SELLER' : 'BUYER'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {isShopWeb && (
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-bold text-[#254a1c]">4-Digit Login PIN</label>
                  <button
                    type="button"
                    onClick={(e) => handleStartOtpVerification(e, 'reset_pin', 'sms')}
                    className="text-[11px] font-extrabold text-[#4d8c32] hover:underline cursor-pointer"
                  >
                    Forgot PIN?
                  </button>
                </div>
                <input
                  type="password"
                  maxLength={4}
                  required
                  value={loginSellerPin}
                  onChange={(e) => setLoginSellerPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#4d8c32]/30 rounded-xl font-mono font-extrabold tracking-[0.4em] text-center focus:outline-none focus:border-[#4d8c32]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 transition"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusMsg('');
                setStage('register');
              }}
              className="w-full py-2.5 rounded-xl bg-[#edf5e6] hover:bg-[#dcebcf] text-[#254a1c] border border-[#4d8c32]/40 text-xs font-extrabold cursor-pointer transition"
            >
              Create New Account
            </button>
          </form>
        )}

        {stage === 'register' && (
          <form
            onSubmit={(e) => handleStartOtpVerification(e, 'register')}
            className="space-y-3 max-h-[62vh] overflow-y-auto pr-1"
          >
            {isShopWeb && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRegBusinessType('shop')}
                  className={`py-2 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                    regBusinessType === 'shop'
                      ? 'bg-[#4d8c32] text-white border-[#4d8c32]'
                      : 'bg-white text-[#254a1c] border-[#4d8c32]/30'
                  }`}
                >
                  Product Shop
                </button>
                <button
                  type="button"
                  onClick={() => setRegBusinessType('service_provider')}
                  className={`py-2 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                    regBusinessType === 'service_provider'
                      ? 'bg-[#4d8c32] text-white border-[#4d8c32]'
                      : 'bg-white text-[#254a1c] border-[#4d8c32]/30'
                  }`}
                >
                  Service / Hotel
                </button>
              </div>
            )}

            {isShopWeb && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#f5f8f1] border border-[#4d8c32]/20">
                {regAvatar ? (
                  <img
                    src={regAvatar}
                    alt="Logo"
                    className="w-12 h-12 rounded-xl object-cover border border-[#4d8c32] shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[#edf5e6] flex items-center justify-center text-[10px] font-bold text-[#4d8c32] shrink-0">
                    Logo
                  </div>
                )}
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
                    className="px-3 py-1.5 rounded-lg bg-[#4d8c32] text-white text-[11px] font-bold cursor-pointer"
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
                    className="px-3 py-1.5 rounded-lg border border-[#4d8c32]/40 bg-white text-[#254a1c] text-[11px] font-bold cursor-pointer"
                  >
                    Gallery
                  </button>
                </div>
              </div>
            )}

            <input
              required
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder={isShopWeb ? 'Business / Shop Name *' : 'Your Full Name *'}
              className="w-full px-3.5 py-2 text-xs border border-[#4d8c32]/30 rounded-xl font-bold"
            />
            <input
              type="email"
              required
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              placeholder="Email Address *"
              className="w-full px-3.5 py-2 text-xs border border-[#4d8c32]/30 rounded-xl"
            />
            <input
              required
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="Phone Number (+254...) *"
              className="w-full px-3.5 py-2 text-xs border border-[#4d8c32]/30 rounded-xl font-bold"
            />

            {isShopWeb && (
              <>
                <input
                  required
                  value={regLocation}
                  onChange={(e) => setRegLocation(e.target.value)}
                  placeholder="Location / Area *"
                  className="w-full px-3.5 py-2 text-xs border border-[#4d8c32]/30 rounded-xl"
                />
                <input
                  required
                  value={regCategory}
                  onChange={(e) => setRegCategory(e.target.value)}
                  placeholder="Category *"
                  className="w-full px-3.5 py-2 text-xs border border-[#4d8c32]/30 rounded-xl"
                />
                <div className="p-2.5 rounded-xl bg-[#f5f8f1] border border-[#4d8c32]/20 space-y-2">
                  <div className="text-[11px] font-extrabold text-[#254a1c]">
                    KYC Document (Optional — skip for Unverified Seller)
                  </div>
                  <select
                    value={regDocType}
                    onChange={(e) => setRegDocType(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-[#4d8c32]/30 rounded-lg bg-white font-bold"
                  >
                    <option value="bn2">Business Registration (BN/2)</option>
                    <option value="cr12">CR12 / Incorporation</option>
                    <option value="sbp">Single Business Permit</option>
                    <option value="kra">KRA PIN</option>
                    <option value="national_id">National ID</option>
                  </select>
                  <div className="flex gap-2">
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
                      className="px-3 py-1.5 rounded-lg bg-[#4d8c32] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Scan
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
                      className="px-3 py-1.5 rounded-lg bg-white border border-[#4d8c32] text-[#254a1c] text-[11px] font-bold cursor-pointer"
                    >
                      Upload
                    </button>
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setVerifyChannel('email')}
                className={`py-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                  verifyChannel === 'email'
                    ? 'bg-[#4d8c32] text-white border-[#4d8c32]'
                    : 'bg-white text-[#254a1c] border-[#4d8c32]/30'
                }`}
              >
                Email Code
              </button>
              <button
                type="button"
                onClick={() => setVerifyChannel('sms')}
                className={`py-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                  verifyChannel === 'sms'
                    ? 'bg-[#4d8c32] text-white border-[#4d8c32]'
                    : 'bg-white text-[#254a1c] border-[#4d8c32]/30'
                }`}
              >
                SMS Code
              </button>
            </div>

            <button
              type="submit"
              disabled={loading || scanningKyc}
              className="w-full py-3 rounded-xl bg-[#4d8c32] hover:bg-[#356e24] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Continue'}
            </button>
          </form>
        )}

        {stage === 'otp_verify' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <input
                maxLength={10}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="6-Digit Code"
                className="flex-1 px-3.5 py-2.5 text-sm border border-[#4d8c32]/40 rounded-xl font-mono font-bold tracking-widest text-center"
              />
              {verifyChannel === 'email' && fallbackOtpHint && (
                <button
                  type="button"
                  onClick={() => setOtpCode(fallbackOtpHint)}
                  className="px-3 py-2 rounded-xl bg-[#edf5e6] text-[#254a1c] text-xs font-bold cursor-pointer"
                >
                  Fill
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleConfirmOtp}
              className="w-full py-3 rounded-xl bg-[#4d8c32] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Confirm Code'}
            </button>
          </div>
        )}

        {stage === 'pin_setup' && (
          <div className="space-y-3">
            {isShopWeb && (
              <input
                type="password"
                maxLength={4}
                value={sellerLoginPin}
                onChange={(e) => setSellerLoginPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Login PIN (4 Digits)"
                className="w-full px-4 py-2.5 text-center text-sm bg-[#f5f8f1] border border-[#4d8c32]/40 rounded-xl font-mono font-extrabold tracking-[0.4em]"
              />
            )}
            <input
              type="password"
              maxLength={4}
              value={walletPin}
              onChange={(e) => setWalletPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Wallet PIN (4 Digits)"
              className="w-full px-4 py-2.5 text-center text-sm bg-[#f5f8f1] border border-[#4d8c32]/40 rounded-xl font-mono font-extrabold tracking-[0.4em]"
            />
            <input
              type="password"
              maxLength={4}
              value={confirmWalletPin}
              onChange={(e) => setConfirmWalletPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Confirm Wallet PIN"
              className="w-full px-4 py-2.5 text-center text-sm bg-[#f5f8f1] border border-[#4d8c32]/40 rounded-xl font-mono font-extrabold tracking-[0.4em]"
            />
            <button
              type="button"
              disabled={loading}
              onClick={handleSavePinsAndFinish}
              className="w-full py-3 rounded-xl bg-[#4d8c32] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Finish & Enter'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}