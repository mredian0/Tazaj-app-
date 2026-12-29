import React, { useState } from 'react';
import { ShieldCheck, Store, User } from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { SUDAN_CITIES, TAZAJ_IMAGES } from '../data/seed';
import { AccountRole } from '../types';
import { SafeImage } from './SafeImage';

export const WelcomeAuthScreen: React.FC = () => {
  const { login, registerCustomer, registerMerchant, quickSwitchRole } =
    useTazaj();

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [registerType, setRegisterType] = useState<'customer' | 'merchant'>(
    'customer'
  );
  const [error, setError] = useState<string | null>(null);

  // Login fields
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');

  // Customer registration fields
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
  const [licenseNumber, setLicenseNumber] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = login({ emailOrPhone, password });
    if (!res.ok) {
      setError(res.error ?? 'تعذر تسجيل الدخول');
    }
  };

  const handleRegisterCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (
      !custName.trim() ||
      !custPhone.trim() ||
      !custEmail.trim() ||
      custPassword.length < 4
    ) {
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
    }
  };

  const handleRegisterMerchant = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (
      !shopName.trim() ||
      !merchOwnerName.trim() ||
      !merchPhone.trim() ||
      !merchEmail.trim() ||
      merchPassword.length < 4
    ) {
      setError('يرجى تعبئة بيانات محل الدجاج وصاحب المتجر بالكامل.');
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
    }
  };

  const quickRoles: {
    role: AccountRole;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      role: 'customer',
      label: 'دخول كعميل',
      icon: <User className="w-4 h-4" />,
    },
    {
      role: 'merchant',
      label: 'دخول كتاجر',
      icon: <Store className="w-4 h-4" />,
    },
    {
      role: 'admin',
      label: 'إدارة طازج',
      icon: <ShieldCheck className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-5xl bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Brand Visual Showcase */}
        <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-[600px] bg-emerald-950 text-white flex flex-col justify-between p-6 sm:p-8 overflow-hidden">
          <SafeImage
            src={TAZAJ_IMAGES.hero}
            alt="طازج — نقرب الجودة إليك"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-emerald-950 via-emerald-950/70 to-emerald-950/45"
          />

          <div className="relative z-10">
            <div className="text-2xl font-bold tracking-tight text-white">
              طازج
            </div>
            <div className="text-xs text-emerald-200 mt-1">
              نقرب الجودة إليك
            </div>
          </div>

          <div className="relative z-10 space-y-3 pt-8">
            <h2 className="text-xl sm:text-2xl font-bold leading-snug [text-wrap:balance]">
              منصة تجمع محلات الدجاج الطازج والمستهلكين في تجربة واحدة
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed">
              سجل دخولك كعميل للطلب والدفع الفوري، أو أنشئ حساب متجر لعرض منتجاتك وإدارة طلباتك.
            </p>
          </div>
        </div>

        {/* Auth Form Panel */}
        <div className="lg:col-span-7 p-5 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {authTab === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  {authTab === 'login'
                    ? 'ادخل إلى حسابك كعميل أو تاجر دجاج أو إدارة طازج'
                    : 'اختر نوع الحساب وأكمل البيانات للبدء فوراً'}
                </p>
              </div>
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
                    البريد الإلكتروني أو رقم الجوال
                  </label>
                  <input
                    type="text"
                    required
                    value={emailOrPhone}
                    onChange={(e) => setEmailOrPhone(e.target.value)}
                    placeholder="customer@tazaj.sa أو alreef@tazaj.sa"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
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
                    placeholder="••••••"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
                >
                  دخول
                </button>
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
                    <span>تسجيل محل دجاج</span>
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
                      إنشاء حساب العميل والدخول
                    </button>
                  </form>
                ) : (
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
                          السجل التجاري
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
            )}
          </div>

          {/* Quick Demo Access for the 3 Roles */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="text-xs text-slate-500">
              أو جرب الحسابات الجاهزة مباشرة (كلمة المرور للجميع: 123456)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {quickRoles.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => quickSwitchRole(item.role)}
                  className="min-h-[44px] px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-700/40 text-xs font-medium text-slate-800 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
