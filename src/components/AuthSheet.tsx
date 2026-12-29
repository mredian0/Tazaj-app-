import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  LogOut,
  ShieldCheck,
  Store,
  User,
  X,
} from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { SUDAN_CITIES } from '../data/seed';
import { AccountRole } from '../types';

interface AuthSheetProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'switch' | 'login' | 'register_customer' | 'register_merchant';
}

export const AuthSheet: React.FC<AuthSheetProps> = ({
  isOpen,
  onClose,
  initialMode = 'switch',
}) => {
  const {
    currentUser,
    currentShop,
    login,
    quickSwitchRole,
    logout,
    registerCustomer,
    registerMerchant,
    resetDemoData,
  } = useTazaj();

  const [mode, setMode] = useState<
    'switch' | 'login' | 'register_customer' | 'register_merchant'
  >(initialMode);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
    }
  }, [isOpen, initialMode]);

  // Login fields
  const [emailOrPhone, setEmailOrPhone] = useState('');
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
  const [licenseNumber, setLicenseNumber] = useState('');

  if (!isOpen) return null;

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = login({ emailOrPhone, password });
    if (!res.ok) {
      setError(res.error ?? 'تعذر تسجيل الدخول');
      return;
    }
    onClose();
  };

  const handleRegisterCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!custName.trim() || !custPhone.trim() || !custEmail.trim() || custPassword.length < 4) {
      setError('يرجى تعبئة كافة الحقول المطلوبة (كلمة المرور 4 أحرف فأكثر).');
      return;
    }
    const res = registerCustomer({
      name: custName,
      email: custEmail,
      phone: custPhone,
      password: custPassword,
      city: custCity,
      address: custAddress,
    });
    if (!res.ok) {
      setError(res.error ?? 'تعذر إنشاء الحساب');
      return;
    }
    onClose();
  };

  const handleRegisterMerchant = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!merchOwnerName.trim() || !shopName.trim() || !merchPhone.trim() || !merchEmail.trim() || merchPassword.length < 4) {
      setError('يرجى تعبئة بيانات المحل وصاحب المتجر بشكل كامل.');
      return;
    }
    const res = registerMerchant({
      ownerName: merchOwnerName,
      shopName,
      email: merchEmail,
      phone: merchPhone,
      password: merchPassword,
      city: merchCity,
      district: merchDistrict || 'وسط المدينة',
      licenseNumber,
    });
    if (!res.ok) {
      setError(res.error ?? 'تعذر تسجيل المتجر');
      return;
    }
    onClose();
  };

  const roleCards: {
    role: AccountRole;
    title: string;
    subtitle: string;
    creds: string;
    icon: React.ReactNode;
  }[] = [
    {
      role: 'customer',
      title: 'حساب العميل',
      subtitle: 'تصفح محلات الدجاج، أضف للسلة، وادفع بسهولة',
      creds: 'customer@tazaj.sa · 123456',
      icon: <User className="w-5 h-5" />,
    },
    {
      role: 'merchant',
      title: 'حساب التاجر (محل الدجاج)',
      subtitle: 'إدارة منتجات الدجاج والأسعار واستقبال الطلبات',
      creds: 'alreef@tazaj.sa · 123456',
      icon: <Store className="w-5 h-5" />,
    },
    {
      role: 'admin',
      title: 'حساب إدارة طازج',
      subtitle: 'اعتماد المحلات، مراقبة الأسعار، ومتابعة الطلبات',
      creds: 'admin@tazaj.sa · 123456',
      icon: <ShieldCheck className="w-5 h-5" />,
    },
  ];

  const roleLabel: Record<AccountRole, string> = {
    customer: 'عميل',
    merchant: 'تاجر دجاج',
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
            <h2 className="text-lg font-bold text-slate-900">حسابات منصة طازج</h2>
            <p className="text-xs text-slate-500">نقرب الجودة إليك</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3 pb-2 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => {
              setMode('switch');
              setError(null);
            }}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'switch'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            التبديل السريع
          </button>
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
            تسجيل دخول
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
            تسجيل محل دجاج
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {currentUser && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {currentUser.name}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>{roleLabel[currentUser.role]}</span>
                  {currentShop && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{currentShop.name}</span>
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed">
              {error}
            </div>
          )}

          {mode === 'switch' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                اختر نوع الحساب لتجربة رحلة العميل أو التاجر أو إدارة طازج مباشرة، أو انتقل لتسجيل حساب جديد.
              </p>
              <div className="space-y-2.5">
                {roleCards.map((item) => {
                  const isActive = currentUser?.role === item.role;
                  return (
                    <button
                      key={item.role}
                      type="button"
                      onClick={() => {
                        quickSwitchRole(item.role);
                        onClose();
                      }}
                      className={`w-full text-right p-4 rounded-xl border transition-all flex items-center justify-between gap-3 min-h-[68px] ${
                        isActive
                          ? 'border-emerald-700 bg-emerald-50/60'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isActive
                              ? 'bg-emerald-700 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {item.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">
                            {item.title}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                            {item.subtitle}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1 tabular-nums" dir="ltr">
                            {item.creds}
                          </div>
                        </div>
                      </div>
                      {isActive && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">إعادة ضبط بيانات التجربة</span>
                <button
                  type="button"
                  onClick={() => {
                    resetDemoData();
                    onClose();
                  }}
                  className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 underline"
                >
                  استعادة البيانات الافتراضية
                </button>
              </div>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  البريد الإلكتروني أو رقم الجوال
                </label>
                <input
                  type="text"
                  required
                  value={emailOrPhone}
                  onChange={(e) => setEmailOrPhone(e.target.value)}
                  placeholder="مثال: customer@tazaj.sa أو alreef@tazaj.sa"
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
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="كلمة المرور الافتراضية: 123456"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
              >
                دخول إلى الحساب
              </button>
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
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="محمد السبيعي"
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
                    البريد الإلكتروني
                  </label>
                  <input
                    type="email"
                    required
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    كلمة المرور
                  </label>
                  <input
                    type="password"
                    required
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
                    value={custAddress}
                    onChange={(e) => setCustAddress(e.target.value)}
                    placeholder="الحي، الشارع (مثال: العمارات، شارع 15)"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
              >
                تسجيل حساب عميل
              </button>
            </form>
          )}

          {mode === 'register_merchant' && (
            <form onSubmit={handleRegisterMerchant} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    اسم محل الدجاج
                  </label>
                  <input
                    type="text"
                    required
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
                    value={merchOwnerName}
                    onChange={(e) => setMerchOwnerName(e.target.value)}
                    placeholder="عبدالله الشمري"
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
                    placeholder="0912345678"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    رقم السجل التجاري / الترخيص
                  </label>
                  <input
                    type="text"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    placeholder="CR-1010554433"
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
                    value={merchEmail}
                    onChange={(e) => setMerchEmail(e.target.value)}
                    placeholder="shop@example.com"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    كلمة المرور
                  </label>
                  <input
                    type="password"
                    required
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
                    value={merchDistrict}
                    onChange={(e) => setMerchDistrict(e.target.value)}
                    placeholder="العمارات / كافوري / المهندسين"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
              >
                تسجيل محل الدجاج وإرساله للاعتماد
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
