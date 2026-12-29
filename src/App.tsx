import React, { useCallback, useMemo, useState } from 'react';
import {
  Bell,
  ClipboardList,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TazajProvider, useTazaj } from './context/TazajContext';
import { CustomerMarketplace } from './components/CustomerMarketplace';
import { MerchantPortal } from './components/MerchantPortal';
import { AdminPortal } from './components/AdminPortal';
import { AuthSheet } from './components/AuthSheet';
import { CartCheckoutSheet } from './components/CartCheckoutSheet';
import { NotificationCenterSheet } from './components/NotificationCenterSheet';
import { SplashScreen } from './components/SplashScreen';
import { WelcomeAuthScreen } from './components/WelcomeAuthScreen';
import { AppNotification, ProductCategory } from './types';

function TazajAppShell() {
  const { currentUser, cart, notifications, toastMessage } = useTazaj();

  const [customerSection, setCustomerSection] = useState<
    'market' | 'shops' | 'orders'
  >('market');
  const [merchantTab, setMerchantTab] = useState<'products' | 'orders'>(
    'products'
  );
  const [adminTab, setAdminTab] = useState<'shops' | 'products' | 'orders'>(
    'shops'
  );

  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<
    'switch' | 'login' | 'register_customer' | 'register_merchant'
  >('switch');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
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
    mode: 'switch' | 'login' | 'register_customer' | 'register_merchant' = 'switch'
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

      {!showSplash && !currentUser && <WelcomeAuthScreen />}

      {!showSplash && currentUser && (
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Desktop 3-Zone Top Bar */}
      <header className="hidden md:flex sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-6 lg:px-10 items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            if (role === 'customer') setCustomerSection('market');
            if (role === 'merchant') setMerchantTab('products');
            if (role === 'admin') setAdminTab('shops');
          }}
          className="text-xl font-bold tracking-tight text-emerald-800 whitespace-nowrap shrink-0"
        >
          طازج
        </button>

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
            </>
          )}

          <button
            type="button"
            onClick={() => openAuth('switch')}
            className="whitespace-nowrap shrink-0 hover:text-slate-900 transition-colors"
          >
            الحسابات
          </button>
        </nav>

        {/* Zone 3: Notification Bell + Primary Cart Action */}
        <div className="shrink-0 flex items-center gap-2">
          {role === 'customer' ? (
            <>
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
              onClick={() => openAuth('switch')}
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
          onClick={() => openAuth('switch')}
          aria-label="إدارة الحسابات"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700"
        >
          <User className="w-5 h-5" />
        </button>

        <span className="text-base font-bold text-emerald-800 truncate">
          طازج
        </span>

        {role === 'customer' ? (
          <div className="flex items-center gap-1">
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
            onClick={() => openAuth('switch')}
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
          <span>طازج — نقرب الجودة إليك</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => openAuth('register_merchant')}
              className="hover:text-slate-900 transition-colors"
            >
              سجل محل الدجاج الخاص بك
            </button>
            <button
              type="button"
              onClick={() => openAuth('switch')}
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
              onClick={() => openAuth('switch')}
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
              onClick={() => openAuth('switch')}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-slate-500"
            >
              <User className="w-5 h-5" />
              <span className="text-[11px]">الحسابات</span>
            </button>
          </div>
        )}

        {role === 'admin' && (
          <div className="grid grid-cols-4 h-[60px] items-center">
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
              <span className="text-[11px]">المحلات</span>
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
              <span className="text-[11px]">المنتجات</span>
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
              <span className="text-[11px]">الطلبات</span>
            </button>
            <button
              type="button"
              onClick={() => openAuth('switch')}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-slate-500"
            >
              <User className="w-5 h-5" />
              <span className="text-[11px]">الحسابات</span>
            </button>
          </div>
        )}
      </nav>

      {/* Modals / Sheets */}
      <AuthSheet
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        initialMode={authInitialMode}
      />

      <CartCheckoutSheet
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onRequireLogin={() => {
          setIsCartOpen(false);
          openAuth('login');
        }}
        onOrderCompleted={() => setCustomerSection('orders')}
      />

      <NotificationCenterSheet
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        onSelectNotification={handleSelectNotification}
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
  return (
    <TazajProvider>
      <TazajAppShell />
    </TazajProvider>
  );
}
