import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import {
  DEMO_ACCOUNTS,
  DemoRoleKey,
  SUDAN_CITIES,
  TAZAJ_IMAGES,
} from '../data/seed';
import { SafeImage } from './SafeImage';
import { LocationPickerMap } from './GoogleMapsView';
import { LatLngPoint } from '../utils/geo';

export const WelcomeAuthScreen: React.FC = () => {
  const {
    firebaseUser,
    needsEmailVerification,
    needsProfileSetup,
    pendingOtp,
    login,
    loginDemoAccount,
    logout,
    registerCustomer,
    registerMerchant,
    verifyOtpAndCompleteRegistration,
    resendOtpCode,
    cancelOtpStep,
    completeUserProfile,
    resendVerificationEmail,
    refreshVerificationStatus,
  } = useTazaj();

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [registerType, setRegisterType] = useState<'customer' | 'merchant'>(
    'customer'
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Customer / complete profile fields
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPassword, setCustPassword] = useState('');
  const [custCity, setCustCity] = useState('الخرطوم');
  const [custAddress, setCustAddress] = useState('');

  // Merchant registration fields
  const [shopName, setShopName] = useState('');
  const [merchOwnerName, setMerchOwnerName] = useState('');
  const [merchPhone, setMerchPhone] = useState('');
  const [merchEmail, setMerchEmail] = useState('');
  const [merchPassword, setMerchPassword] = useState('');
  const [merchCity, setMerchCity] = useState('الخرطوم');
  const [merchDistrict, setMerchDistrict] = useState('');
  const [merchCoords, setMerchCoords] = useState<LatLngPoint | null>(null);

  useEffect(() => {
    if (needsProfileSetup && firebaseUser?.displayName) {
      setCustName((prev) => prev || firebaseUser.displayName || '');
      setMerchOwnerName((prev) => prev || firebaseUser.displayName || '');
    }
  }, [needsProfileSetup, firebaseUser?.displayName]);

  const refreshStatusRef = React.useRef(refreshVerificationStatus);
  refreshStatusRef.current = refreshVerificationStatus;

  useEffect(() => {
    if (!needsEmailVerification || !firebaseUser) return;

    const silentCheck = () => {
      if (document.visibilityState === 'visible') {
        void refreshStatusRef.current();
      }
    };

    window.addEventListener('focus', silentCheck);
    document.addEventListener('visibilitychange', silentCheck);
    const intervalId = window.setInterval(silentCheck, 5000);

    return () => {
      window.removeEventListener('focus', silentCheck);
      document.removeEventListener('visibilitychange', silentCheck);
      window.clearInterval(intervalId);
    };
  }, [needsEmailVerification, firebaseUser]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (pendingOtp) {
      setOtpCode('');
      setResendCooldown(45);
    }
  }, [pendingOtp?.email]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const res = await login({ email, password });
    setIsSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'تعذر تسجيل الدخول');
    }
  };

  const handleDemoLogin = async (roleKey: DemoRoleKey) => {
    setError(null);
    setIsSubmitting(true);
    await loginDemoAccount(roleKey);
    setIsSubmitting(false);
  };

  const handleRegisterCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (
      custName.trim().length < 2 ||
      custPhone.trim().length < 6 ||
      !custEmail.trim() ||
      custPassword.length < 6
    ) {
      setError(
        'يرجى تعبئة كافة الحقول المطلوبة (الاسم حرفين فأكثر، كلمة المرور 6 أحرف فأكثر).'
      );
      return;
    }
    setIsSubmitting(true);
    const res = await registerCustomer({
      name: custName,
      email: custEmail,
      phone: custPhone,
      password: custPassword,
      city: custCity,
      address: custAddress,
    });
    setIsSubmitting(false);
    if (!res.ok || res.error) {
      setError(res.error ?? 'تعذر إنشاء الحساب');
    }
  };

  const handleRegisterMerchant = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (
      shopName.trim().length < 2 ||
      merchOwnerName.trim().length < 2 ||
      merchPhone.trim().length < 6 ||
      !merchEmail.trim() ||
      merchPassword.length < 6
    ) {
      setError(
        'يرجى تعبئة بيانات محل الفراخ وصاحب المتجر بالكامل (كلمة المرور 6 أحرف فأكثر).'
      );
      return;
    }
    setIsSubmitting(true);
    const res = await registerMerchant({
      ownerName: merchOwnerName,
      shopName,
      email: merchEmail,
      phone: merchPhone,
      password: merchPassword,
      city: merchCity,
      district: merchDistrict || 'وسط المدينة',
      lat: merchCoords?.lat,
      lng: merchCoords?.lng,
    });
    setIsSubmitting(false);
    if (!res.ok || res.error) {
      setError(res.error ?? 'تعذر تسجيل المتجر');
    }
  };

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (registerType === 'customer') {
      if (custName.trim().length < 2 || custPhone.trim().length < 6) {
        setError('يرجى إدخال الاسم الكامل ورقم الجوال.');
        return;
      }
      setIsSubmitting(true);
      const res = await completeUserProfile({
        role: 'customer',
        name: custName,
        phone: custPhone,
        city: custCity,
        address: custAddress,
      });
      setIsSubmitting(false);
      if (!res.ok) setError(res.error ?? 'تعذر حفظ البيانات');
    } else {
      if (
        shopName.trim().length < 2 ||
        merchOwnerName.trim().length < 2 ||
        merchPhone.trim().length < 6
      ) {
        setError('يرجى إدخال بيانات محل الفراخ وصاحب المتجر.');
        return;
      }
      setIsSubmitting(true);
      const res = await completeUserProfile({
        role: 'merchant',
        name: merchOwnerName,
        shopName,
        phone: merchPhone,
        city: merchCity,
        district: merchDistrict || 'وسط المدينة',
        lat: merchCoords?.lat,
        lng: merchCoords?.lng,
      });
      setIsSubmitting(false);
      if (!res.ok) setError(res.error ?? 'تعذر حفظ بيانات المتجر');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const res = await verifyOtpAndCompleteRegistration(otpCode);
    setIsSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'رمز التحقق غير صحيح');
    }
  };

  const handleResendOtp = async () => {
    setError(null);
    setIsSubmitting(true);
    const res = await resendOtpCode();
    setIsSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'تعذر إعادة إرسال الرمز');
    } else {
      setResendCooldown(45);
    }
  };

  if (pendingOtp) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <KeyRound className="w-7 h-7" />
          </div>

          <div className="space-y-1.5 text-center">
            <h1 className="text-xl font-bold text-slate-900">
              أدخل رمز التحقق (OTP)
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              أرسلنا كود تحقق مكون من 6 أرقام إلى بريدك{' '}
              <span className="font-bold text-slate-900" dir="ltr">
                {pendingOtp.email}
              </span>
              . أدخل الرمز لتأكيد البريد وإتمام إنشاء الحساب.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed text-right">
              {error}
            </div>
          )}

          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5 text-center">
                رمز التحقق المكون من 6 أرقام
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                autoFocus
                dir="ltr"
                value={otpCode}
                onChange={(e) =>
                  setOtpCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
                }
                placeholder="000000"
                className="w-full min-h-[54px] px-4 rounded-xl border border-slate-200 text-center text-2xl font-bold tracking-[0.45em] tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || otpCode.length !== 6}
              className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>تأكيد الرمز وإنشاء الحساب</span>
            </button>
          </form>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={isSubmitting || resendCooldown > 0}
              onClick={() => void handleResendOtp()}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {resendCooldown > 0
                  ? `إعادة إرسال الرمز بعد ${resendCooldown} ثانية`
                  : 'إعادة إرسال الرمز'}
              </span>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setError(null);
                cancelOtpStep();
              }}
              className="w-full min-h-[44px] rounded-xl text-slate-500 hover:text-slate-800 text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>تعديل البريد الإلكتروني أو البيانات</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (needsEmailVerification && firebaseUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <MailCheck className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900">
              تأكيد البريد الإلكتروني للحساب الجديد
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              أرسلنا رسالة تفعيل إلى بريدك{' '}
              <span className="font-bold text-slate-900" dir="ltr">
                {firebaseUser.email}
              </span>
              . يرجى فتح الرسالة (تحقق أيضاً من مجلد الرسائل غير المرغوب فيها Spam) والضغط على رابط التأكيد ثم العودة للمتابعة.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed text-right">
              {error}
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={async () => {
                setError(null);
                setIsSubmitting(true);
                const res = await refreshVerificationStatus();
                setIsSubmitting(false);
                if (!res.ok && res.error) setError(res.error);
              }}
              className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>لقد فعّلت بريدي — متابعة الدخول</span>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={async () => {
                setError(null);
                setIsSubmitting(true);
                const res = await resendVerificationEmail();
                setIsSubmitting(false);
                if (!res.ok && res.error) setError(res.error);
              }}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة إرسال رابط التفعيل</span>
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="w-full min-h-[44px] rounded-xl text-slate-500 hover:text-slate-800 text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج أو استخدام بريد آخر</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (needsProfileSetup && firebaseUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                استكمال بيانات الحساب
              </h1>
              <p className="text-xs text-slate-500 mt-1" dir="ltr">
                {firebaseUser.email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setRegisterType('customer');
                setError(null);
              }}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                registerType === 'customer'
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <User className="w-4 h-4" />
              <span>حساب عميل</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRegisterType('merchant');
                setError(null);
              }}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                registerType === 'merchant'
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>تسجيل محل دواجن</span>
            </button>
          </div>

          <form onSubmit={handleCompleteProfile} className="space-y-3">
            {registerType === 'customer' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      الاسم الكامل
                    </label>
                    <input
                      type="text"
                      required
                      value={custName}
                      onChange={(e) => setCustName(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      رقم الجوال
                    </label>
                    <input
                      type="tel"
                      required
                      value={custPhone}
                      onChange={(e) => setCustPhone(e.target.value)}
                      placeholder="0912345678"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      المدينة
                    </label>
                    <select
                      value={custCity}
                      onChange={(e) => setCustCity(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      {SUDAN_CITIES.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      عنوان التوصيل
                    </label>
                    <input
                      type="text"
                      value={custAddress}
                      onChange={(e) => setCustAddress(e.target.value)}
                      placeholder="الحي، الشارع"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      اسم محل الفراخ
                    </label>
                    <input
                      type="text"
                      required
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      اسم المسؤول
                    </label>
                    <input
                      type="text"
                      required
                      value={merchOwnerName}
                      onChange={(e) => setMerchOwnerName(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      رقم الجوال
                    </label>
                    <input
                      type="tel"
                      required
                      value={merchPhone}
                      onChange={(e) => setMerchPhone(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      المدينة
                    </label>
                    <select
                      value={merchCity}
                      onChange={(e) => setMerchCity(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      {SUDAN_CITIES.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    الحي
                  </label>
                  <input
                    type="text"
                    required
                    value={merchDistrict}
                    onChange={(e) => setMerchDistrict(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <LocationPickerMap
                  value={merchCoords}
                  onChange={setMerchCoords}
                  defaultCity={merchCity}
                  pinVariant="shop"
                  label="موقع محل الدواجن على خرائط قوقل"
                  helperText="حدد موقع المحل بدقة ليظهر للعملاء والمندوبين."
                  heightClassName="h-44 sm:h-48"
                />
              </>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>حفظ والمتابعة</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-5xl bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Brand Visual Showcase */}
        <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-[600px] bg-emerald-950 text-white flex flex-col justify-between p-6 sm:p-8 overflow-hidden">
          <SafeImage
            src={TAZAJ_IMAGES.hero}
            alt="طازج — نجمع المحلات … نقرب الخيارات"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-emerald-950 via-emerald-950/70 to-emerald-950/45"
          />

          <div className="relative z-10 flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white shadow-sm border border-white/20 overflow-hidden flex items-center justify-center p-1 shrink-0">
              <SafeImage
                src={TAZAJ_IMAGES.logo}
                alt="شعار طازج"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="text-2xl font-bold tracking-tight text-white leading-none">
                طازج
              </div>
              <div className="text-xs text-emerald-200 mt-1">
                نجمع المحلات … نقرب الخيارات
              </div>
            </div>
          </div>

          <div className="relative z-10 space-y-3 pt-8">
            <h2 className="text-xl sm:text-2xl font-bold leading-snug [text-wrap:balance]">
              منصة تجمع محلات الدواجن والمستهلكين في تجربة واحدة
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed">
              سجل دخولك بالبريد الإلكتروني وكلمة المرور للطلب الفوري، أو أنشئ حساب متجر لعرض منتجاتك واستقبال الطلبات.
            </p>
          </div>
        </div>

        {/* Auth Form Panel */}
        <div className="lg:col-span-7 p-5 sm:p-8 lg:p-10 flex flex-col justify-center gap-6">
          <div className="space-y-5">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {authTab === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {authTab === 'login'
                  ? 'سجل دخول ببريدك الإلكتروني وكلمة المرور كعميل أو محل دواجن'
                  : 'اختر نوع الحساب وأكمل البيانات للانضمام إلى منصة طازج'}
              </p>
            </div>

            {/* Primary Switch: Login vs Register */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setError(null);
                }}
                className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                  authTab === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('register');
                  setError(null);
                }}
                className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                  authTab === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                تسجيل جديد
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed">
                {error}
              </div>
            )}

            {authTab === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    البريد الإلكتروني
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    dir="ltr"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 text-sm text-right focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    كلمة المرور
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>دخول</span>
                </button>

                <div className="pt-4 border-t border-slate-200 space-y-2.5">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900">
                      الدخول السريع بالحسابات التجريبية
                    </div>
                    <p className="text-[11px] text-slate-500">
                      اختر أي دور للدخول الفوري ببيانات جاهزة ومعاينة كل الميزات والأخطاء وإصلاحها:
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {Object.values(DEMO_ACCOUNTS).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handleDemoLogin(item.key)}
                        className="w-full min-h-[54px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-emerald-50/70 hover:border-emerald-700/40 disabled:opacity-60 flex items-center gap-3 text-right transition-colors"
                      >
                        <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-emerald-700 flex items-center justify-center shrink-0">
                          {item.key === 'customer' ? (
                            <User className="w-4 h-4" />
                          ) : item.key === 'merchant' ? (
                            <Store className="w-4 h-4" />
                          ) : (
                            <ShieldCheck className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {item.subtitle}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </form>
            )}

            {authTab === 'register' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRegisterType('customer');
                      setError(null);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                      registerType === 'customer'
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <User className="w-4 h-4" />
                    <span>حساب عميل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegisterType('merchant');
                      setError(null);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                      registerType === 'merchant'
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <Store className="w-4 h-4" />
                    <span>تسجيل محل دواجن</span>
                  </button>
                </div>

                {registerType === 'customer' ? (
                  <form onSubmit={handleRegisterCustomer} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          الاسم الكامل
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          value={custName}
                          onChange={(e) => setCustName(e.target.value)}
                          placeholder="أحمد محمد"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          رقم الجوال
                        </label>
                        <input
                          type="tel"
                          required
                          minLength={6}
                          maxLength={30}
                          value={custPhone}
                          onChange={(e) => setCustPhone(e.target.value)}
                          placeholder="0912345678"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          البريد الإلكتروني
                        </label>
                        <input
                          type="email"
                          required
                          maxLength={150}
                          value={custEmail}
                          onChange={(e) => setCustEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          كلمة المرور (6 أحرف فأكثر)
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={custPassword}
                          onChange={(e) => setCustPassword(e.target.value)}
                          placeholder="••••••"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          المدينة
                        </label>
                        <select
                          required
                          value={custCity}
                          onChange={(e) => setCustCity(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        >
                          {SUDAN_CITIES.map((city) => (
                            <option key={city} value={city}>
                              {city}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          عنوان التوصيل
                        </label>
                        <input
                          type="text"
                          maxLength={250}
                          value={custAddress}
                          onChange={(e) => setCustAddress(e.target.value)}
                          placeholder="الحي، الشارع (مثال: العمارات، شارع 15)"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>إنشاء حساب العميل</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegisterMerchant} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          اسم محل الفراخ
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={100}
                          value={shopName}
                          onChange={(e) => setShopName(e.target.value)}
                          placeholder="دواجن البركة"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          اسم المسؤول
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          value={merchOwnerName}
                          onChange={(e) => setMerchOwnerName(e.target.value)}
                          placeholder="عبدالله محمد"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        رقم الجوال
                      </label>
                      <input
                        type="tel"
                        required
                        minLength={6}
                        maxLength={30}
                        value={merchPhone}
                        onChange={(e) => setMerchPhone(e.target.value)}
                        placeholder="0912345678"
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          البريد الإلكتروني
                        </label>
                        <input
                          type="email"
                          required
                          maxLength={150}
                          value={merchEmail}
                          onChange={(e) => setMerchEmail(e.target.value)}
                          placeholder="shop@example.com"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          كلمة المرور (6 أحرف فأكثر)
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={merchPassword}
                          onChange={(e) => setMerchPassword(e.target.value)}
                          placeholder="••••••"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          المدينة
                        </label>
                        <select
                          required
                          value={merchCity}
                          onChange={(e) => setMerchCity(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                        >
                          {SUDAN_CITIES.map((city) => (
                            <option key={city} value={city}>
                              {city}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          الحي
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          value={merchDistrict}
                          onChange={(e) => setMerchDistrict(e.target.value)}
                          placeholder="العمارات / كافوري / المهندسين"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                    </div>
                    <LocationPickerMap
                      value={merchCoords}
                      onChange={setMerchCoords}
                      defaultCity={merchCity}
                      pinVariant="shop"
                      label="موقع محل الدواجن على خرائط قوقل"
                      helperText="اضغط تحديد موقعي أو انقر على الخريطة لتثبيت موقع المحل."
                      heightClassName="h-44 sm:h-48"
                    />
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>تسجيل محل الدواجن وإرساله للاعتماد</span>
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
