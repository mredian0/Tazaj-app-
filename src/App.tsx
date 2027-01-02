import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  ClipboardList,
  Images,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  Wallet,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TazajProvider, useTazaj } from './context/TazajContext';
import { CustomerMarketplace } from './components/CustomerMarketplace';
import { MerchantPortal } from './components/MerchantPortal';
import { AdminPortal } from './components/AdminPortal';
import { AuthSheet } from './components/AuthSheet';
import { CartCheckoutSheet } from './components/CartCheckoutSheet';
import { NotificationCenterSheet } from './components/NotificationCenterSheet';
import { WalletSheet } from './components/WalletSheet';
import { SplashScreen } from './components/SplashScreen';
import { WelcomeAuthScreen } from './components/WelcomeAuthScreen';
import { GoogleMapsProvider } from './components/GoogleMapsView';
import { AppNotification, ProductCategory } from './types';
import { formatSDG } from './utils/pricing';
import { TAZAJ_IMAGES } from './data/seed';
import { SafeImage } from './components/SafeImage';

function TazajAppShell() {
  const {
    authReady,
    currentUser,
    walletBalance,
    walletTopups,
    isDemoSession,
    cart,
    notifications,
    toastMessage,
  } = useTazaj();

  const [customerSection, setCustomerSection] = useState<
    'market' | 'shops' | 'orders'
  >('market');
  const [merchantTab, setMerchantTab] = useState<'products' | 'orders'>(
    'products'
  );
  const [adminTab, setAdminTab] = useState<
    'shops' | 'products' | 'orders' | 'topups' | 'banners'
  >('shops');

  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<
    'account' | 'login' | 'register_customer' | 'register_merchant'
  >('account');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [notificationAction, setNotificationAction] = useState<{
    key: number;
    category?: ProductCategory;
    orderId?: string;
  } | null>(null);

  const [showSplash, setShowSplash] = useState(true);
  const handleSplashComplete = useCallback(() => setShowSplash(false), []);

  const role = currentUser?.role ?? 'customer';
  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const unreadNotificationsCount = useMemo(
    () =>
      notifications.filter(
        (n) => !n.isRead && (!n.userId || n.userId === currentUser?.id)
      ).length,
    [notifications, currentUser?.id]
  );

  const pendingTopupsCount = useMemo(
    () => walletTopups.filter((t) => t.status === 'pending').length,
    [walletTopups]
  );

  const handleSelectNotification = (notif: AppNotification) => {
    if (notif.targetSection) {
      setCustomerSection(notif.targetSection);
    } else if (notif.orderId) {
      setCustomerSection('orders');
    } else if (notif.targetCategory) {
      setCustomerSection('market');
    }

    if (notif.targetCategory || notif.orderId) {
      setNotificationAction({
        key: Date.now(),
        category: notif.targetCategory,
        orderId: notif.orderId,
      });
    }
  };

  const openAuth = (
    mode: 'account' | 'login' | 'register_customer' | 'register_merchant' = 'account'
  ) => {
    setAuthInitialMode(mode);
    setIsAuthOpen(true);
  };

  return (
    <>
      <AnimatePresence>
        {showSplash && (
          <motion.div
            key="tazaj-splash"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="fixed inset-0 z-50"
          >
            <SplashScreen onComplete={handleSplashComplete} durationMs={3000} />
          </motion.div>
        )}
      </AnimatePresence>

      {!showSplash && !authReady && (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="text-center space-y-2">
            <div className="w-8 h-8 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto" />
            <div className="text-xs font-medium text-slate-600">
              جاري التحقق من الحساب...
            </div>
          </div>
        </div>
      )}

      {!showSplash && authReady && !currentUser && <WelcomeAuthScreen />}

      {!showSplash && authReady && currentUser && (
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Desktop 3-Zone Top Bar */}
      <header className="hidden md:flex sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-6 lg:px-10 items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (role === 'customer') setCustomerSection('market');
              if (role === 'merchant') setMerchantTab('products');
              if (role === 'admin') setAdminTab('shops');
            }}
            className="inline-flex items-center gap-2 text-xl font-bold tracking-tight text-emerald-800 whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-xl bg-white border border-emerald-200/80 shadow-xs overflow-hidden flex items-center justify-center p-0.5 shrink-0">
              <SafeImage
                src={TAZAJ_IMAGES.logo}
                alt="شعار طازج"
                className="w-full h-full object-contain"
              />
            </span>
            <span>طازج</span>
          </button>
          {isDemoSession && (
            <button
              type="button"
              onClick={() => openAuth('account')}
              className="px-2 py-0.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-semibold whitespace-nowrap shrink-0"
            >
              وضع التجربة
            </button>
          )}
        </div>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
          {role === 'customer' && (
            <>
              <button
                type="button"
                onClick={() => setCustomerSection('market')}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  customerSection === 'market'
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                السوق
              </button>
              <button
                type="button"
                onClick={() => setCustomerSection('shops')}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  customerSection === 'shops'
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                المتاجر
              </button>
              <button
                type="button"
                onClick={() => setCustomerSection('orders')}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  customerSection === 'orders'
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                طلباتي
              </button>
            </>
          )}

          {role === 'merchant' && (
            <>
              <button
                type="button"
                onClick={() => setMerchantTab('products')}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  merchantTab === 'products'
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                المنتجات
              </button>
              <button
                type="button"
                onClick={() => setMerchantTab('orders')}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  merchantTab === 'orders'
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                الطلبات
              </button>
            </>
          )}

          {role === 'admin' && (
            <>
              <button
                type="button"
                onClick={() => setAdminTab('shops')}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  adminTab === 'shops'
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                المحلات
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('products')}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  adminTab === 'products'
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                المنتجات
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('orders')}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  adminTab === 'orders'
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                الطلبات
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('topups')}
                className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  adminTab === 'topups'
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                <span>شحن المحافظ</span>
                {pendingTopupsCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                    {pendingTopupsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('banners')}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  adminTab === 'banners'
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                البانر الإعلاني
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => openAuth('account')}
            className="whitespace-nowrap shrink-0 hover:text-slate-900 transition-colors"
          >
            الحسابات
          </button>
        </nav>

        {/* Zone 3: Wallet + Notification Bell + Primary Cart Action */}
        <div className="shrink-0 flex items-center gap-2">
          {role === 'customer' ? (
            <>
              <button
                type="button"
                onClick={() => setIsWalletOpen(true)}
                aria-label="شحن المحفظة"
                className="min-h-[42px] px-3 rounded-xl border border-emerald-700/30 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Wallet className="w-4 h-4 text-emerald-700" />
                <span>المحفظة:</span>
                <span className="tabular-nums">{formatSDG(walletBalance)}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsNotificationsOpen(true)}
                aria-label="مركز الإشعارات"
                className="relative min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Bell className="w-4 h-4" />
                <span>الإشعارات</span>
                {unreadNotificationsCount > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>السلة</span>
                <span className="tabular-nums">({totalCartItems})</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openAuth('account')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <User className="w-4 h-4" />
              <span>تبديل الحساب</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile Compact App Bar (<= 52px) */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] pt-safe bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => openAuth('account')}
          aria-label="إدارة الحسابات"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700"
        >
          <User className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-white border border-emerald-200/80 shadow-xs overflow-hidden flex items-center justify-center p-0.5 shrink-0">
            <SafeImage
              src={TAZAJ_IMAGES.logo}
              alt="شعار طازج"
              className="w-full h-full object-contain"
            />
          </span>
          <span className="text-base font-bold text-emerald-800 truncate">
            طازج
          </span>
          {isDemoSession && (
            <button
              type="button"
              onClick={() => openAuth('account')}
              className="px-1.5 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold whitespace-nowrap shrink-0"
            >
              تجريبي
            </button>
          )}
        </div>

        {role === 'customer' ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsWalletOpen(true)}
              aria-label="شحن المحفظة"
              className="min-h-[38px] px-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold inline-flex items-center gap-1 tabular-nums"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>شحن المحفظة</span>
            </button>
            <button
              type="button"
              onClick={() => setIsNotificationsOpen(true)}
              aria-label="مركز الإشعارات"
              className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700"
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1.5 left-1.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-700 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="فتح سلة المشتريات"
              className="min-h-[44px] px-2.5 flex items-center justify-center gap-1 rounded-xl text-emerald-800 font-semibold text-xs tabular-nums"
            >
              <ShoppingBag className="w-5 h-5" />
              <span>{totalCartItems}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openAuth('account')}
            className="min-h-[44px] px-2 text-xs font-semibold text-slate-700 whitespace-nowrap"
          >
            {role === 'merchant' ? 'التاجر' : 'الإدارة'}
          </button>
        )}
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-5 sm:py-8 pb-24 md:pb-12">
        {role === 'customer' && (
          <CustomerMarketplace
            activeSection={customerSection}
            onSectionChange={setCustomerSection}
            onOpenCart={() => setIsCartOpen(true)}
            onRequireLogin={() => openAuth('login')}
            notificationAction={notificationAction}
          />
        )}
        {role === 'merchant' && (
          <MerchantPortal
            activeTab={merchantTab}
            onTabChange={setMerchantTab}
          />
        )}
        {role === 'admin' && (
          <AdminPortal activeTab={adminTab} onTabChange={setAdminTab} />
        )}
      </main>

      {/* Clean Quiet Footer (Desktop) */}
      <footer className="hidden md:block border-t border-slate-200/80 bg-white py-5 px-6 lg:px-10">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-slate-500">
          <span>طازج — نجمع المحلات … نقرب الخيارات</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => openAuth('register_merchant')}
              className="hover:text-slate-900 transition-colors"
            >
              سجل محل الفراخ الخاص بك
            </button>
            <button
              type="button"
              onClick={() => openAuth('account')}
              className="hover:text-slate-900 transition-colors"
            >
              تبديل نوع الحساب
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Tab Bar (60px, fits well inside 15% mobile sticky cap) */}
      <nav
        aria-label="التنقل الرئيسي"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        {role === 'customer' && (
          <div className="grid grid-cols-4 h-[60px] items-center">
            <button
              type="button"
              onClick={() => setCustomerSection('market')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                customerSection === 'market'
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <ShoppingBag className="w-5 h-5" />
              <span className="text-[11px]">السوق</span>
            </button>
            <button
              type="button"
              onClick={() => setCustomerSection('shops')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                customerSection === 'shops'
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <Store className="w-5 h-5" />
              <span className="text-[11px]">المتاجر</span>
            </button>
            <button
              type="button"
              onClick={() => setCustomerSection('orders')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                customerSection === 'orders'
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <ClipboardList className="w-5 h-5" />
              <span className="text-[11px]">طلباتي</span>
            </button>
            <button
              type="button"
              onClick={() => openAuth('account')}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-slate-500"
            >
              <User className="w-5 h-5" />
              <span className="text-[11px]">حسابي</span>
            </button>
          </div>
        )}

        {role === 'merchant' && (
          <div className="grid grid-cols-3 h-[60px] items-center">
            <button
              type="button"
              onClick={() => setMerchantTab('products')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                merchantTab === 'products'
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <Package className="w-5 h-5" />
              <span className="text-[11px]">المنتجات</span>
            </button>
            <button
              type="button"
              onClick={() => setMerchantTab('orders')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                merchantTab === 'orders'
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <ClipboardList className="w-5 h-5" />
              <span className="text-[11px]">الطلبات</span>
            </button>
            <button
              type="button"
              onClick={() => openAuth('account')}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-slate-500"
            >
              <User className="w-5 h-5" />
              <span className="text-[11px]">الحسابات</span>
            </button>
          </div>
        )}

        {role === 'admin' && (
          <div className="grid grid-cols-6 h-[60px] items-center">
            <button
              type="button"
              onClick={() => setAdminTab('shops')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                adminTab === 'shops'
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <Store className="w-5 h-5" />
              <span className="text-[10px]">المحلات</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('products')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                adminTab === 'products'
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <Package className="w-5 h-5" />
              <span className="text-[10px]">المنتجات</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('orders')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                adminTab === 'orders'
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
              <span className="text-[10px]">الطلبات</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('topups')}
              className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                adminTab === 'topups'
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <Wallet className="w-5 h-5" />
              <span className="text-[10px]">المحافظ</span>
              {pendingTopupsCount > 0 && (
                <span className="absolute top-1 left-1 min-w-[16px] h-4 px-1 rounded-md bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {pendingTopupsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('banners')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                adminTab === 'banners'
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <Images className="w-5 h-5" />
              <span className="text-[10px]">البانر</span>
            </button>
            <button
              type="button"
              onClick={() => openAuth('account')}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-slate-500"
            >
              <User className="w-5 h-5" />
              <span className="text-[10px]">الحساب</span>
            </button>
          </div>
        )}
      </nav>

      {/* Modals / Sheets */}
      <AuthSheet
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        initialMode={authInitialMode}
        onOpenWallet={() => setIsWalletOpen(true)}
      />

      <CartCheckoutSheet
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onRequireLogin={() => {
          setIsCartOpen(false);
          openAuth('login');
        }}
        onOrderCompleted={() => setCustomerSection('orders')}
        onOpenWallet={() => {
          setIsCartOpen(false);
          setIsWalletOpen(true);
        }}
      />

      <NotificationCenterSheet
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        onSelectNotification={handleSelectNotification}
      />

      <WalletSheet
        isOpen={isWalletOpen}
        onClose={() => setIsWalletOpen(false)}
      />
        </div>
      )}

      {/* Ephemeral Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  return (
    <GoogleMapsProvider>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <TazajProvider>
        <TazajAppShell />
      </TazajProvider>
    </GoogleMapsProvider>
  );
}
