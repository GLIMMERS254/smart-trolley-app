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

  // Registration & KYC state
  const [regEmail, setRegEmail] = useState(activeEmail || '');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regLocation, setRegLocation] = useState('');
  const [regCategory, setRegCategory] = useState('');
  const [regDescription, setRegDescription] = useState('');
  const [regAvatar, setRegAvatar] = useState('');
  const [regDocType, setRegDocType] = useState('bn2');
  const [regDocFront, setRegDocFront] = useState('');
  const [regDocBack, setRegDocBack] = useState('');
  const [kycScanResult, setKycScanResult] = useState(null);
  const [scanningKyc, setScanningKyc] = useState(false);

  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const kycCameraRef = useRef(null);
  const kycGalleryRef = useRef(null);

  // OTP & PIN setup state
  const [verifyChannel, setVerifyChannel] = useState('email'); // 'email' | 'sms'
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
            : `❌ Rejected: ${result.summary}`
        );
      }
    } catch {
      setStatusMsg('Could not scan document. Please upload a clear original photo.');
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
        setStatusMsg('Please enter your full name and phone number.');
        return;
      }
      if (chosenChannel === 'email' && (!regEmail.trim() || !regEmail.includes('@'))) {
        setStatusMsg('Please enter a valid email address or verify with SMS instead.');
        return;
      }
      if (isShopWeb && !regLocation.trim()) {
        setStatusMsg('Please enter your shop location.');
        return;
      }
      if (isShopWeb) {
        if (!regCategory.trim()) {
          setStatusMsg('Please enter your shop category.');
          return;
        }
        if (!regDocFront) {
          setStatusMsg('Please upload your Shop KYC document so we can verify it.');
          return;
        }
        if (kycScanResult && kycScanResult.verdict === 'SUSPICIOUS_FAKE') {
          setStatusMsg('Document flagged as invalid. Upload a real original document.');
          return;
        }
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
            ? 'No Shop account found under this identifier. Register your shop below.'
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
      setStatusMsg('Seller Shop Login PIN must be 4 digits.');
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
      setStatusMsg('Use a different 4-digit PIN for your Wallet than your Seller Login PIN.');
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

      const createdAccount = {
        id: `acc-${Date.now()}`,
        email: resolvedEmail,
        role: isShopWeb ? 'merchant' : 'customer',
        displayName: regName.trim(),
        phone: regPhone.trim(),
        location: isShopWeb ? regLocation.trim() : '',
        category: isShopWeb ? regCategory.trim() : '',
        description: isShopWeb ? regDescription.trim() : '',
        avatar: isShopWeb ? regAvatar : '',
        docType: isShopWeb ? regDocType : '',
        docFront: isShopWeb ? regDocFront : '',
        docBack: isShopWeb ? regDocBack : '',
        kycVerified: isShopWeb ? kycScanResult?.verdict === 'VERIFIED_REAL' : true,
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
          ? 'No Shop account found under this email. Register your Shop below.'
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
      setStatusMsg('Enter your 4-Digit Seller Login PIN.');
      return;
    }

    const isPinValid = await verifyPin(loginSellerPin, picked.pin, picked.email);
    if (!isPinValid) {
      setStatusMsg('Incorrect Seller 4-Digit Login PIN.');
      return;
    }

    if (typeof onLoginSuccess === 'function') {
      onLoginSuccess({ ...picked, lastAuthenticatedAt: Date.now() });
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col lg:flex-row">
      <div
        className={`lg:w-5/12 text-white p-8 lg:p-12 flex flex-col justify-between ${
          isShopWeb ? 'bg-sky-950' : 'bg-slate-950'
        }`}
      >
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <BrandLogo size="lg" />
            <div>
              <h1 className="font-extrabold text-lg">
                {isShopWeb ? 'SMART TROLLEY SELLER STUDIO' : 'SMART TROLLEY KENYA'}
              </h1>
              <p className="text-xs text-slate-300">
                {isShopWeb
                  ? 'Connected Shop & Merchant Portal'
                  : 'Connected Buyer Escrow Marketplace'}
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4">
            <span className="inline-block text-[11px] font-bold uppercase px-3 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700/60">
              {isSupabaseConfigured ? 'SHA-256 Encrypted Cloud Sync Active' : 'Encrypted Storage Ready'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              {isShopWeb
                ? 'List Your Shop. Negotiate Live. Get Paid Safely in Escrow.'
                : 'Browse Local Shops. Bargain Live. Pay Safely in Escrow.'}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {isShopWeb
                ? 'Dedicated Shop Portal protected with SHA-256 encrypted PINs, verifiable transaction codes, and real-time buyer escrow sync.'
                : 'Dedicated Buyer Portal protected with 6-hour escrow, unique transaction reference codes, and SHA-256 encrypted Wallet PINs.'}
            </p>
          </div>
        </div>

        <div className="pt-6 border-t border-white/15 text-[11px] text-slate-300 flex items-center justify-between">
          <span>Nairobi • Kisumu • Mombasa</span>
          <a
            href={isShopWeb ? '?portal=buyer' : '?portal=seller'}
            className="underline font-bold text-emerald-300 hover:text-white"
          >
            {isShopWeb ? 'Switch to Buyer Portal →' : 'Switch to Shop Portal →'}
          </a>
        </div>
      </div>

      <div className="flex-1 p-6 sm:p-10 flex items-center justify-center">
        <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          {statusMsg && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
              {statusMsg}
            </div>
          )}

          {stage === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h3 className="text-xl font-extrabold text-slate-950">
                  {isShopWeb ? 'Shop / Seller Sign In' : 'Buyer Sign In'}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {isShopWeb
                    ? 'Enter your Shop email and 4-digit Seller Login PIN.'
                    : 'Enter your registered Buyer email to start shopping (no login PIN required).'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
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
                  className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl font-medium"
                />
              </div>

              {matchingEmailAccounts.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Select {isShopWeb ? 'Shop' : 'Buyer'} Account ({matchingEmailAccounts.length})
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
                              ? 'border-emerald-600 bg-emerald-50/70'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-extrabold text-slate-900">
                              {acc.displayName}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {isShopWeb
                                ? 'Seller / Shop (Encrypted PIN)'
                                : 'Buyer Account (Encrypted Wallet PIN)'}{' '}
                              • {acc.phone}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded text-white ${
                              isShopWeb ? 'bg-sky-700' : 'bg-emerald-700'
                            }`}
                          >
                            {isShopWeb ? 'SHOP' : 'BUYER'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {isShopWeb ? (
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-bold text-slate-700">
                      Seller 4-Digit Login PIN *
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => handleStartOtpVerification(e, 'reset_pin', 'email')}
                        className="text-[11px] font-extrabold text-sky-700 hover:underline cursor-pointer"
                      >
                        Reset via Email
                      </button>
                      <span className="text-slate-300">|</span>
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
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl font-mono font-extrabold tracking-[0.4em]"
                  />
                </div>
              ) : (
                activeSelectedAccount && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-emerald-900">
                      SHA-256 Wallet PIN active for withdrawals.
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => handleStartOtpVerification(e, 'reset_pin', 'email')}
                        className="text-[11px] font-extrabold text-emerald-800 underline cursor-pointer"
                      >
                        Reset via Email
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleStartOtpVerification(e, 'reset_pin', 'sms')}
                        className="text-[11px] font-extrabold text-sky-800 underline cursor-pointer"
                      >
                        Reset via SMS
                      </button>
                    </div>
                  </div>
                )
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {loading
                  ? 'Verifying...'
                  : isShopWeb
                  ? 'Verify Seller PIN & Enter Shop Studio'
                  : 'Enter Buyer Marketplace'}
              </button>

              <div className="pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setStatusMsg('');
                    setStage('register');
                  }}
                  className={`w-full py-2.5 px-4 rounded-xl text-white text-xs font-extrabold cursor-pointer ${
                    isShopWeb
                      ? 'bg-sky-700 hover:bg-sky-600'
                      : 'bg-emerald-700 hover:bg-emerald-600'
                  }`}
                >
                  {isShopWeb
                    ? '+ Register New Shop / Seller Account'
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
                <h3 className="text-lg font-extrabold">
                  {isShopWeb ? 'Register New Shop' : 'Register New Buyer'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setStatusMsg('');
                    setStage('login');
                  }}
                  className="text-xs font-bold text-slate-500 cursor-pointer"
                >
                  Back to Login
                </button>
              </div>

              {isShopWeb && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  {regAvatar ? (
                    <img
                      src={regAvatar}
                      alt="Shop Logo"
                      className="w-14 h-14 rounded-xl object-cover border-2 border-sky-600 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-500 text-center px-1 shrink-0">
                      Shop Photo
                    </div>
                  )}
                  <div className="space-y-1.5 flex-1">
                    <label className="block text-xs font-extrabold text-slate-800">
                      Business Profile Photo / Logo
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
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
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
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-[11px] font-bold cursor-pointer"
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
                placeholder={isShopWeb ? 'Shop / Business Name *' : 'Your Full Name *'}
                className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl font-bold"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="Email Address *"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-medium"
                />
                <input
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="Phone Number (+254...) *"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold"
                />
              </div>

              {isShopWeb && (
                <>
                  <input
                    required
                    value={regLocation}
                    onChange={(e) => setRegLocation(e.target.value)}
                    placeholder="Shop Location / Area *"
                    className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl font-medium"
                  />
                  <input
                    required
                    value={regCategory}
                    onChange={(e) => setRegCategory(e.target.value)}
                    placeholder="Shop Category (e.g. Wholesale, Electronics, Fashion) *"
                    className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl font-medium"
                  />
                  <textarea
                    rows={2}
                    value={regDescription}
                    onChange={(e) => setRegDescription(e.target.value)}
                    placeholder="Short description of your shop (optional)"
                    className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl font-medium"
                  />

                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
                    <label className="block text-xs font-extrabold text-sky-950">
                      Shop KYC Document Verification *
                    </label>
                    <select
                      value={regDocType}
                      onChange={(e) => setRegDocType(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-sky-300 rounded-xl bg-white font-bold"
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
                        className="px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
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
                        className="px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        {scanningKyc ? 'Verifying...' : 'Upload Document'}
                      </button>

                      {regDocFront && (
                        <img
                          src={regDocFront}
                          alt="KYC Preview"
                          className="w-12 h-12 rounded-lg object-cover border border-sky-400"
                        />
                      )}
                    </div>

                    {kycScanResult && (
                      <div
                        className={`p-2.5 rounded-xl border text-[11px] space-y-1 ${
                          kycScanResult.verdict === 'VERIFIED_REAL'
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                            : 'bg-rose-50 border-rose-300 text-rose-950'
                        }`}
                      >
                        <div className="font-extrabold">
                          {kycScanResult.verdict === 'VERIFIED_REAL'
                            ? '✅ Authentic Document Verified'
                            : '❌ Document Rejected'}
                        </div>
                        <div>
                          <strong>County / Authority:</strong>{' '}
                          {kycScanResult.issuingCountyOrAuthority || 'Not Detected'}
                        </div>
                        <div>
                          <strong>Seal Check:</strong>{' '}
                          {kycScanResult.sealValid ? 'Valid Official Seal' : 'Missing / Invalid Seal'}{' '}
                          • <strong>Layout:</strong>{' '}
                          {kycScanResult.layoutMatchesStandard ? 'Matches Standard' : 'Mismatch'}
                        </div>
                        <div className="text-[10px] opacity-90">{kycScanResult.summary}</div>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="space-y-2 pt-1">
                <label className="block text-xs font-extrabold text-slate-700">
                  Where do you want to receive your 6-digit verification code?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setVerifyChannel('email')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                      verifyChannel === 'email'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Get Code in Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setVerifyChannel('sms')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                      verifyChannel === 'sms'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Get Code on Phone (SMS)
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || scanningKyc}
                className="w-full py-3 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {loading
                  ? 'Sending Verification Code...'
                  : verifyChannel === 'sms'
                  ? `Send Real SMS Code to ${regPhone || 'Phone Number'}`
                  : `Send Verification Code to ${regEmail || 'Email'}`}
              </button>
            </form>
          )}

          {stage === 'otp_verify' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-extrabold">
                  {verifyChannel === 'sms'
                    ? 'Enter SMS Code Sent to Your Phone'
                    : 'Enter Code Sent to Your Email'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setStatusMsg('');
                    setStage(authPurpose === 'register' ? 'register' : 'login');
                  }}
                  className="text-xs font-bold text-slate-500 cursor-pointer"
                >
                  Back
                </button>
              </div>
              <p className="text-xs text-slate-600">
                {verifyChannel === 'sms' ? (
                  <>
                    Enter the 6-digit SMS code sent from <strong>Smart Trolley</strong> to{' '}
                    <strong>{regPhone || loginEmail}</strong>.
                  </>
                ) : (
                  <>
                    Enter the 6-digit code sent to{' '}
                    <strong>{authPurpose === 'register' ? regEmail : loginEmail}</strong>.
                  </>
                )}
              </p>
              <div className="flex gap-2">
                <input
                  maxLength={10}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder={verifyChannel === 'sms' ? '6-Digit SMS Code' : '6-Digit Email Code'}
                  className="flex-1 px-3.5 py-2.5 text-sm border rounded-xl font-mono font-bold tracking-widest"
                />
                {verifyChannel === 'email' && fallbackOtpHint && (
                  <button
                    type="button"
                    onClick={() => setOtpCode(fallbackOtpHint)}
                    className="px-3 py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer"
                  >
                    Fill Code ({fallbackOtpHint})
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={(e) =>
                    handleStartOtpVerification(
                      e,
                      authPurpose,
                      verifyChannel === 'sms' ? 'email' : 'sms'
                    )
                  }
                  className="font-extrabold text-sky-700 hover:underline cursor-pointer"
                >
                  {verifyChannel === 'sms'
                    ? 'Did not get SMS? Get code in Email instead →'
                    : 'Did not get Email? Get code on Phone (SMS) instead →'}
                </button>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleConfirmOtp}
                className="w-full py-3 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Verifying...' : 'Confirm Verification Code'}
              </button>
            </div>
          )}

          {stage === 'pin_setup' && (
            <div className="space-y-4">
              <h3 className="text-lg font-extrabold">
                {isShopWeb
                  ? 'Set Encrypted Seller Login & Wallet PINs'
                  : 'Create Your Encrypted 4-Digit Wallet PIN'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Your PINs are hashed with SHA-256 before storage so nobody can ever view them in
                plain text.
              </p>

              {isShopWeb && (
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-1.5">
                  <label className="block text-xs font-extrabold text-sky-950">
                    1. Seller Login PIN (4 Digits — Asked After Logout / 24h) *
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    value={sellerLoginPin}
                    onChange={(e) => setSellerLoginPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full px-4 py-2.5 text-center text-lg bg-white border border-sky-300 rounded-xl font-mono font-extrabold tracking-[0.5em]"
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
                className="w-full py-3 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Encrypting & Saving...' : 'Encrypt PINs & Enter Account'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}