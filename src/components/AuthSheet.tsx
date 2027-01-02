import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  MapPin,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Store,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { DEMO_ACCOUNTS, DemoRoleKey, SUDAN_CITIES } from '../data/seed';
import { AccountRole } from '../types';
import { LocationPickerMap } from './GoogleMapsView';
import { LatLngPoint } from '../utils/geo';
import { formatSDG } from '../utils/pricing';

interface AuthSheetProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'account' | 'login' | 'register_customer' | 'register_merchant';
  onOpenWallet?: () => void;
}

export const AuthSheet: React.FC<AuthSheetProps> = ({
  isOpen,
  onClose,
  initialMode = 'account',
  onOpenWallet,
}) => {
  const {
    currentUser,
    currentShop,
    walletBalance,
    isDemoSession,
    pendingOtp,
    login,
    loginDemoAccount,
    resetDemoData,
    logout,
    registerCustomer,
    registerMerchant,
    verifyOtpAndCompleteRegistration,
    resendOtpCode,
    cancelOtpStep,
  } = useTazaj();

  const [mode, setMode] = useState<
    'account' | 'login' | 'register_customer' | 'register_merchant'
  >(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setMode(currentUser?.role === 'customer' ? 'account' : initialMode);
      setError(null);
    }
  }, [isOpen, initialMode, currentUser?.role]);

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

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Customer registration fields
  const [custName, setCustName] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custPassword, setCustPassword] = useState('');
  const [custCity, setCustCity] = useState('الخرطوم');
  const [custAddress, setCustAddress] = useState('');

  // Merchant registration fields
  const [merchOwnerName, setMerchOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [merchEmail, setMerchEmail] = useState('');
  const [merchPhone, setMerchPhone] = useState('');
  const [merchPassword, setMerchPassword] = useState('');
  const [merchCity, setMerchCity] = useState('الخرطوم');
  const [merchDistrict, setMerchDistrict] = useState('');
  const [merchCoords, setMerchCoords] = useState<LatLngPoint | null>(null);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const res = await login({ email, password });
    setIsSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'تعذر تسجيل الدخول');
      return;
    }
    onClose();
  };

  const handleDemoSwitch = async (roleKey: DemoRoleKey) => {
    setError(null);
    setIsSubmitting(true);
    await loginDemoAccount(roleKey);
    setIsSubmitting(false);
    onClose();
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
        'يرجى تعبئة كافة الحقول المطلوبة (كلمة المرور 6 أحرف فأكثر).'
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
    if (!res.ok) {
      setError(res.error ?? 'تعذر إنشاء الحساب');
    }
  };

  const handleRegisterMerchant = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (
      merchOwnerName.trim().length < 2 ||
      shopName.trim().length < 2 ||
      merchPhone.trim().length < 6 ||
      !merchEmail.trim() ||
      merchPassword.length < 6
    ) {
      setError(
        'يرجى تعبئة بيانات المحل وصاحب المتجر بشكل كامل (كلمة المرور 6 أحرف فأكثر).'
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
    if (!res.ok) {
      setError(res.error ?? 'تعذر تسجيل المتجر');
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
      return;
    }
    onClose();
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

  const roleLabel: Record<AccountRole, string> = {
    customer: 'حساب عميل',
    merchant: 'تاجر فراخ',
    admin: 'إدارة طازج',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="إدارة الحساب وتسجيل الدخول"
    >
      <div className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="md:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">حسابي في طازج</h2>
            <p className="text-xs text-slate-500">نجمع المحلات … نقرب الخيارات</p>
          </div>
          <button
            type="button"
            onClick={() => {
              cancelOtpStep();
              onClose();
            }}
            aria-label="إغلاق"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!pendingOtp && currentUser?.role !== 'customer' && (
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {currentUser && (
            <button
              type="button"
              onClick={() => {
                setMode('account');
                setError(null);
              }}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                mode === 'account'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ملف الحساب
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'login'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            تبديل الحساب
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register_customer');
              setError(null);
            }}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'register_customer'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            عميل جديد
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register_merchant');
              setError(null);
            }}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'register_merchant'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            تسجيل محل دواجن
          </button>
        </div>
        )}

        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed">
              {error}
            </div>
          )}

          {pendingOtp ? (
            <div className="space-y-4 py-1">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                <KeyRound className="w-6 h-6" />
              </div>
              <div className="text-center space-y-1">
                <h3 className="text-base font-bold text-slate-900">
                  أدخل رمز التحقق (OTP)
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  أرسلنا رمزاً من 6 أرقام إلى{' '}
                  <span className="font-bold text-slate-900" dir="ltr">
                    {pendingOtp.email}
                  </span>
                </p>
              </div>
              <form onSubmit={handleVerifyOtp} className="space-y-3">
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
                  className="w-full min-h-[52px] px-4 rounded-xl border border-slate-200 text-center text-2xl font-bold tracking-[0.45em] tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                />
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
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isSubmitting || resendCooldown > 0}
                  onClick={() => void handleResendOtp()}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    {resendCooldown > 0
                      ? `إعادة الإرسال بعد ${resendCooldown} ثانية`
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
                  className="w-full min-h-[40px] rounded-xl text-slate-500 hover:text-slate-800 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>تعديل البريد الإلكتروني</span>
                </button>
              </div>
            </div>
          ) : (
          <>
          {mode === 'account' && currentUser && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    {currentUser.role === 'admin' ? (
                      <ShieldCheck className="w-5 h-5" />
                    ) : currentUser.role === 'merchant' ? (
                      <Store className="w-5 h-5" />
                    ) : (
                      <User className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-base font-bold text-slate-900 truncate">
                      {currentUser.name}
                    </div>
                    <div className="text-xs text-emerald-700 font-semibold mt-0.5">
                      {roleLabel[currentUser.role]}
                      {currentShop ? ` · ${currentShop.name}` : ''}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200/80 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center justify-between gap-2">
                    <span>البريد الإلكتروني</span>
                    <span className="font-medium text-slate-900" dir="ltr">
                      {currentUser.email}
                    </span>
                  </div>
                  {currentUser.phone && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        رقم الجوال
                      </span>
                      <span className="font-medium text-slate-900 tabular-nums">
                        {currentUser.phone}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      المدينة
                    </span>
                    <span className="font-medium text-slate-900">
                      {currentUser.city}
                    </span>
                  </div>
                  {currentUser.address && (
                    <div className="flex items-center justify-between gap-2">
                      <span>العنوان</span>
                      <span className="font-medium text-slate-900 truncate max-w-[60%]">
                        {currentUser.address}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {currentUser.role === 'customer' && onOpenWallet && (
                <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-emerald-800 font-medium">
                      رصيد محفظة طازج
                    </div>
                    <div className="text-lg font-bold text-emerald-950 tabular-nums mt-0.5">
                      {formatSDG(walletBalance)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenWallet();
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Wallet className="w-4 h-4" />
                    <span>شحن المحفظة</span>
                  </button>
                </div>
              )}

              {isDemoSession && (
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-amber-950">
                      وضع التجربة السريع — تبديل الحساب
                    </div>
                    <button
                      type="button"
                      onClick={() => resetDemoData()}
                      className="min-h-[32px] px-2.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100/70 text-amber-900 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>إعادة ضبط البيانات</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {Object.values(DEMO_ACCOUNTS).map((item) => {
                      const isActive = currentUser.role === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          disabled={isSubmitting || isActive}
                          onClick={() => void handleDemoSwitch(item.key)}
                          className={`w-full min-h-[48px] px-3 py-2 rounded-xl border text-right flex items-center justify-between gap-2 transition-colors ${
                            isActive
                              ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                              : 'border-amber-200/80 bg-white hover:bg-emerald-50/50 text-slate-900'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.key === 'customer' ? (
                              <User className="w-4 h-4 text-emerald-700 shrink-0" />
                            ) : item.key === 'merchant' ? (
                              <Store className="w-4 h-4 text-emerald-700 shrink-0" />
                            ) : (
                              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-700 shrink-0">
                            {isActive ? 'نشط الآن' : 'تبديل'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={async () => {
                  await logout();
                  onClose();
                }}
                className="w-full min-h-[46px] rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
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
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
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
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>دخول إلى الحساب</span>
              </button>

              <div className="pt-3.5 border-t border-slate-200 space-y-2">
                <div className="text-xs font-bold text-slate-900">
                  الدخول السريع بالحسابات التجريبية
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {Object.values(DEMO_ACCOUNTS).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleDemoSwitch(item.key)}
                      className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50/70 hover:border-emerald-700/40 flex items-center gap-2.5 text-right transition-colors"
                    >
                      {item.key === 'customer' ? (
                        <User className="w-4 h-4 text-emerald-700 shrink-0" />
                      ) : item.key === 'merchant' ? (
                        <Store className="w-4 h-4 text-emerald-700 shrink-0" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {item.subtitle}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}

          {mode === 'register_customer' && (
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
                <span>تسجيل حساب عميل</span>
              </button>
            </form>
          )}

          {mode === 'register_merchant' && (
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
                    placeholder="دواجن البركة الطازجة"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    اسم صاحب المحل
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
          </>
          )}
        </div>
      </div>
    </div>
  );
};
