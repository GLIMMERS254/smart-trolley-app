import React, { useState, useRef } from 'react';
import BrandLogo from '../components/BrandLogo.jsx';
import { sendRealEmailOtp, verifyRealEmailOtp, isSupabaseConfigured } from '../lib/supabaseClient.js';

export default function AuthPortal({
  accounts,
  activeEmail,
  onRegisterAccount,
  onResetPinForEmail,
  onLoginSuccess
}) {
  // 'login' | 'register' | 'otp_verify' | 'pin_setup'
  const [stage, setStage] = useState('login');
  const [otpPurpose, setOtpPurpose] = useState('register'); // 'register' | 'reset_pin'

  // Login State
  const [loginEmail, setLoginEmail] = useState(activeEmail || '');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [loginPin, setLoginPin] = useState('');

  // Registration Draft State
  const [regRole, setRegRole] = useState('customer'); // 'customer' | 'merchant'
  const [regEmail, setRegEmail] = useState(activeEmail || '');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regLocation, setRegLocation] = useState('');
  const [regCategory, setRegCategory] = useState('');
  const [regAvatar, setRegAvatar] = useState(''); // Only used for Merchant/Shop Logo
  const [regDocType, setRegDocType] = useState('bn2');
  const [regDocFront, setRegDocFront] = useState('');
  const [regDocBack, setRegDocBack] = useState('');

  // Refs for direct Camera Capture vs Media Gallery Upload
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  // OTP & PIN Setup State
  const [otpCode, setOtpCode] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const normalizedLoginEmail = loginEmail.trim().toLowerCase();
  const matchingEmailAccounts = accounts.filter(
    (a) => a.email.toLowerCase() === normalizedLoginEmail
  );

  const activeSelectedAccount =
    matchingEmailAccounts.find((a) => a.id === selectedAccountId) ||
    matchingEmailAccounts[0] ||
    null;

  // Handles both Camera Capture and Media Library selection for Shop Logo/Photo
  const handleShopLogoSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRegAvatar(reader.result);
      setStatusMsg('Shop logo / photo attached!');
    };
    reader.readAsDataURL(file);
  };

  const handlePinGpsLocation = () => {
    if (!navigator.geolocation) {
      setStatusMsg('GPS not supported on this browser. Type your location manually.');
      return;
    }
    setStatusMsg('Detecting GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `GPS (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)})`;
        setRegLocation((prev) => (prev ? `${prev} • ${coords}` : coords));
        setStatusMsg('GPS coordinates pinned!');
      },
      () => setStatusMsg('Location permission denied. Type your street/estate manually.')
    );
  };

  const handleStartOtpVerification = async (e, purpose) => {
    e.preventDefault();
    const targetEmail = (purpose === 'register' ? regEmail : loginEmail).trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      setStatusMsg('Please enter a valid real email address.');
      return;
    }
    if (purpose === 'reset_pin') {
      const exists = accounts.some((a) => a.email.toLowerCase() === targetEmail);
      if (!exists) {
        setStatusMsg('No account found under that email address. Register first.');
        return;
      }
    }
    setLoading(true);
    setStatusMsg('');
    try {
      await sendRealEmailOtp(targetEmail, { purpose, role: regRole });
      setOtpPurpose(purpose);
      setOtpCode('');
      setStage('otp_verify');
      setStatusMsg(`Verification code sent to ${targetEmail}. Check your inbox.`);
    } catch (err) {
      setStatusMsg(err.message || 'Failed to send email verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmOtp = async () => {
    const cleanOtp = otpCode.trim();
    if (cleanOtp.length < 4) {
      setStatusMsg('Enter the full verification code sent to your email.');
      return;
    }
    const targetEmail = (otpPurpose === 'register' ? regEmail : loginEmail).trim().toLowerCase();
    setLoading(true);
    setStatusMsg('');
    try {
      await verifyRealEmailOtp(targetEmail, cleanOtp);
      setNewPin('');
      setConfirmPin('');
      setStage('pin_setup');
    } catch (err) {
      setStatusMsg(err.message || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePinAndFinish = () => {
    if (newPin.length !== 4 || !/^\d{4}$/.test(newPin)) {
      setStatusMsg('Your PIN must be exactly 4 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setStatusMsg('The two 4-digit PINs do not match.');
      return;
    }

    if (otpPurpose === 'reset_pin') {
      const targetEmail = loginEmail.trim().toLowerCase();
      onResetPinForEmail(targetEmail, newPin);
      setStatusMsg(`PIN updated for all accounts under ${targetEmail}! Sign in now.`);
      setStage('login');
      return;
    }

    const cleanEmail = regEmail.trim().toLowerCase();
    const createdAccount = {
      id: `acc-${Date.now()}`,
      email: cleanEmail,
      role: regRole, // 'customer' | 'merchant'
      displayName: regName.trim(),
      phone: regPhone.trim(),
      location: regLocation.trim(),
      category: regRole === 'merchant' ? regCategory.trim() : '',
      // Buyers do not use profile photos; only Seller/Shop accounts store shop logo/photo
      avatar: regRole === 'merchant' ? regAvatar : '',
      docType: regRole === 'merchant' ? regDocType : '',
      docFront: regRole === 'merchant' ? regDocFront : '',
      docBack: regRole === 'merchant' ? regDocBack : '',
      pin: newPin,
      emailVerified: true
    };
    onRegisterAccount(createdAccount);
    onLoginSuccess(createdAccount);
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    if (!activeSelectedAccount) {
      setStatusMsg('No account registered with this email yet. Click Register Account below.');
      return;
    }
    if (loginPin !== activeSelectedAccount.pin) {
      setStatusMsg('Incorrect 4-Digit PIN. Use "Forgot PIN? Recover via Email" if needed.');
      return;
    }
    onLoginSuccess(activeSelectedAccount);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col lg:flex-row">
      {/* Left Brand & Security Column */}
      <div className="lg:w-5/12 bg-slate-950 text-white p-8 lg:p-12 flex flex-col justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <BrandLogo size="lg" />
            <div>
              <h1 className="font-extrabold text-lg">SMART TROLLEY KENYA</h1>
              <p className="text-xs text-slate-400">
                Email-Verified Multi-Shop &amp; Buyer Escrow Platform
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4">
            <span className="inline-block text-[11px] font-bold uppercase px-3 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700/60">
              {isSupabaseConfigured ? 'Live SMTP Email OTP Active' : 'Real Auth Flow Ready'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              Create Multiple Shops &amp; Buyer Accounts Under Your Email.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Every account is bound to your verified email address. Switch safely only between
              the shops and buyer profiles registered to your own email, with instant email OTP PIN
              recovery so you never lose access.
            </p>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-800 text-[11px] text-slate-400">
          Nairobi • Kisumu • Mombasa • First 30 Days Free Trial for Every Shop
        </div>
      </div>

      {/* Right Auth Workspace */}
      <div className="flex-1 p-6 sm:p-10 flex items-center justify-center">
        <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          {statusMsg && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
              {statusMsg}
            </div>
          )}

          {/* STAGE 1: EMAIL + ACCOUNT SELECTOR + PIN LOGIN */}
          {stage === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h3 className="text-xl font-extrabold text-slate-950">Sign In to Your Account</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your registered email to load your linked Buyer &amp; Shop accounts.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Your Registered Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    setSelectedAccountId('');
                  }}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl font-medium"
                />
              </div>

              {matchingEmailAccounts.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Select Account Registered to This Email ({matchingEmailAccounts.length})
                  </label>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {matchingEmailAccounts.map((acc) => {
                      const isPicked = activeSelectedAccount?.id === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setSelectedAccountId(acc.id)}
                          className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                            isPicked
                              ? 'border-emerald-600 bg-emerald-50/70'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            {acc.role === 'merchant' && acc.avatar && (
                              <img
                                src={acc.avatar}
                                alt={acc.displayName}
                                className="w-8 h-8 rounded-lg object-cover border"
                              />
                            )}
                            <div>
                              <div className="text-xs font-extrabold text-slate-900">
                                {acc.displayName}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {acc.role === 'customer' ? 'Buyer Account' : 'Seller / Shop Account'}{' '}
                                • {acc.phone}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-slate-900 text-white">
                            {acc.role === 'customer' ? 'BUYER' : 'SHOP'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-bold text-slate-700">4-Digit Security PIN *</label>
                  <button
                    type="button"
                    onClick={(e) => handleStartOtpVerification(e, 'reset_pin')}
                    className="text-[11px] font-extrabold text-sky-700 hover:underline cursor-pointer"
                  >
                    Forgot PIN? Recover via Email OTP
                  </button>
                </div>
                <input
                  type="password"
                  maxLength={4}
                  required
                  value={loginPin}
                  onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl font-mono font-extrabold tracking-[0.4em]"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
              >
                Verify PIN &amp; Enter Account
              </button>

              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRegEmail(loginEmail);
                    setStatusMsg('');
                    setStage('register');
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  + Register New Buyer or Shop Account
                </button>
              </div>
            </form>
          )}

          {/* STAGE 2: REGISTER NEW BUYER OR SHOP UNDER EMAIL */}
          {stage === 'register' && (
            <form
              onSubmit={(e) => handleStartOtpVerification(e, 'register')}
              className="space-y-3 max-h-[84vh] overflow-y-auto pr-1"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-extrabold">Register New Account</h3>
                <button
                  type="button"
                  onClick={() => setStage('login')}
                  className="text-xs font-bold text-slate-500 cursor-pointer"
                >
                  Back to Login
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRegRole('customer')}
                  className={`py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                    regRole === 'customer' ? 'bg-emerald-700 text-white' : 'bg-slate-50'
                  }`}
                >
                  Buyer / Customer
                </button>
                <button
                  type="button"
                  onClick={() => setRegRole('merchant')}
                  className={`py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                    regRole === 'merchant' ? 'bg-sky-700 text-white' : 'bg-slate-50'
                  }`}
                >
                  Seller / Shop (Create Multiple)
                </button>
              </div>

              {/* Shop Logo / Photo Upload (Camera OR Media Library) — ONLY for Sellers/Shops */}
              {regRole === 'merchant' && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  {regAvatar ? (
                    <img
                      src={regAvatar}
                      alt="Shop Logo"
                      className="w-14 h-14 rounded-xl object-cover border-2 border-sky-600 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-500 text-center px-1 shrink-0">
                      Shop Logo
                    </div>
                  )}
                  <div className="space-y-1.5 flex-1">
                    <label className="block text-xs font-extrabold text-slate-800">
                      Shop Profile Photo / Logo
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {/* Direct Device Camera Capture */}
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
                        📷 Take Photo (Camera)
                      </button>

                      {/* Media Gallery / File Picker */}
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
                        🖼️ Choose From Media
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
                  regRole === 'customer' ? 'Your Full Name *' : 'Shop / Business Name *'
                }
                className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl font-bold"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="Phone (+254...) *"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold"
                />
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="Real Email (For OTP) *"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>

              {/* Location Write or Pin */}
              <div className="space-y-1">
                <div className="flex gap-1.5">
                  <input
                    required
                    value={regLocation}
                    onChange={(e) => setRegLocation(e.target.value)}
                    placeholder={
                      regRole === 'customer'
                        ? 'Your Default Delivery Area / Estate *'
                        : 'Shop Location / Street / Town *'
                    }
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={handlePinGpsLocation}
                    className="px-3 py-2 rounded-xl bg-slate-900 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    Pin GPS
                  </button>
                </div>
              </div>

              {regRole === 'merchant' && (
                <>
                  <input
                    required
                    value={regCategory}
                    onChange={(e) => setRegCategory(e.target.value)}
                    placeholder="What This Shop Sells (e.g. Groceries, Electronics, Hardware) *"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <label className="block text-xs font-extrabold">
                      Shop KYC Verification Document *
                    </label>
                    <select
                      value={regDocType}
                      onChange={(e) => setRegDocType(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-semibold"
                    >
                      <option value="bn2">Business Name Certificate (BN/2)</option>
                      <option value="cr12">Certificate of Incorporation / CR12</option>
                      <option value="county_permit">County Unified Business Permit</option>
                      <option value="sole_no_docs">
                        Unregistered Business (No Legal Docs — Upload National ID)
                      </option>
                    </select>
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <div>
                        <span className="block font-bold mb-0.5">
                          {regDocType === 'sole_no_docs' ? 'National ID Front *' : 'Document Front *'}
                        </span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          onChange={(e) => setRegDocFront(e.target.files?.[0]?.name || '')}
                        />
                      </div>
                      {regDocType === 'sole_no_docs' && (
                        <div>
                          <span className="block font-bold mb-0.5">National ID Back *</span>
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            onChange={(e) => setRegDocBack(e.target.files?.[0]?.name || '')}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
              >
                {loading
                  ? 'Sending Real Verification Email...'
                  : 'Verify Email Address & Create 4-Digit PIN'}
              </button>
            </form>
          )}

          {/* STAGE 3: REAL EMAIL OTP VERIFICATION (SUPPORTS 6 TO 10 DIGITS) */}
          {stage === 'otp_verify' && (
            <div className="space-y-4">
              <h3 className="text-lg font-extrabold">Verify Your Real Email Address</h3>
              <p className="text-xs text-slate-600">
                Enter the verification code sent to{' '}
                <strong>{otpPurpose === 'register' ? regEmail : loginEmail}</strong>.
              </p>
              <div className="flex gap-2">
                <input
                  maxLength={10}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter Email OTP Code"
                  className="flex-1 px-3.5 py-2.5 text-sm border rounded-xl font-mono font-bold tracking-widest"
                />
                {!isSupabaseConfigured && (
                  <button
                    type="button"
                    onClick={() => setOtpCode('482910')}
                    className="px-3 py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer"
                  >
                    Fill Test OTP
                  </button>
                )}
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleConfirmOtp}
                className="w-full py-3 rounded-xl bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
              >
                {loading ? 'Verifying...' : 'Confirm Email Code'}
              </button>
            </div>
          )}

          {/* STAGE 4: CREATE OR RESET 4-DIGIT PIN */}
          {stage === 'pin_setup' && (
            <div className="space-y-4">
              <h3 className="text-lg font-extrabold">
                {otpPurpose === 'reset_pin'
                  ? 'Set Your New 4-Digit Security PIN'
                  : 'Create Your Permanent 4-Digit PIN'}
              </h3>
              <p className="text-xs text-slate-600">
                This PIN protects your wallet and account. If you ever forget it, you can reset it
                anytime via your verified email.
              </p>
              <input
                type="password"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 4-Digit PIN"
                className="w-full px-4 py-3 text-center text-lg border rounded-xl font-mono font-extrabold tracking-[0.5em]"
              />
              <input
                type="password"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Confirm 4-Digit PIN"
                className="w-full px-4 py-3 text-center text-lg border rounded-xl font-mono font-extrabold tracking-[0.5em]"
              />
              <button
                type="button"
                onClick={handleSavePinAndFinish}
                className="w-full py-3 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
              >
                Save PIN &amp; Continue
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}