import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronLeft,
  Percent,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { AppNotification } from '../types';

interface NotificationCenterSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectNotification: (notif: AppNotification) => void;
}

type FilterTab = 'all' | 'orders' | 'promo';

function formatNotificationTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'حديثاً';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'الآن';
  if (diffMin < 60) return `منذ ${diffMin} دقيقة`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `منذ ${diffHours} ساعة`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'أمس';
  if (diffDays < 7) return `منذ ${diffDays} أيام`;
  return new Date(iso).toLocaleDateString('ar-SD', {
    month: 'short',
    day: 'numeric',
  });
}

export const NotificationCenterSheet: React.FC<NotificationCenterSheetProps> = ({
  isOpen,
  onClose,
  onSelectNotification,
}) => {
  const {
    notifications,
    currentUser,
    markNotificationRead,
    markAllNotificationsRead,
    clearReadNotifications,
  } = useTazaj();

  const [filterTab, setFilterTab] = useState<FilterTab>('all');

  const userNotifications = useMemo(
    () =>
      notifications.filter(
        (n) => !n.userId || n.userId === currentUser?.id
      ),
    [notifications, currentUser?.id]
  );

  const unreadCount = useMemo(
    () => userNotifications.filter((n) => !n.isRead).length,
    [userNotifications]
  );

  const hasReadItems = useMemo(
    () => userNotifications.some((n) => n.isRead),
    [userNotifications]
  );

  const filteredList = useMemo(() => {
    if (filterTab === 'orders') {
      return userNotifications.filter(
        (n) => n.kind === 'order_status' || n.kind === 'payment'
      );
    }
    if (filterTab === 'promo') {
      return userNotifications.filter((n) => n.kind === 'promo');
    }
    return userNotifications;
  }, [userNotifications, filterTab]);

  if (!isOpen) return null;

  const renderKindIcon = (notif: AppNotification) => {
    if (notif.kind === 'promo') {
      return (
        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
          <Percent className="w-5 h-5" />
        </div>
      );
    }
    if (notif.kind === 'payment') {
      return (
        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
        <Truck className="w-5 h-5" />
      </div>
    );
  };

  const handleClickItem = (notif: AppNotification) => {
    if (!notif.isRead) {
      markNotificationRead(notif.id);
    }
    onSelectNotification(notif);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="مركز الإشعارات"
    >
      <div className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-2xl shadow-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="md:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">مركز الإشعارات</h2>
            <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {unreadCount > 0
                ? `لديك ${unreadCount} ${unreadCount === 1 ? 'إشعار غير مقروء' : 'إشعارات غير مقروءة'}`
                : 'جميع الإشعارات مقروءة'}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق مركز الإشعارات"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Tabs & Bulk Actions */}
        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
          <div
            role="group"
            aria-label="تصفية الإشعارات"
            className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl"
          >
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filterTab === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              الكل ({userNotifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('orders')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filterTab === 'orders'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              الطلبات
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('promo')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filterTab === 'promo'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              العروض والخصومات
            </button>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold text-emerald-700 hover:bg-emerald-50 inline-flex items-center gap-1 transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>قراءة الكل</span>
              </button>
            )}
            {hasReadItems && (
              <button
                type="button"
                onClick={clearReadNotifications}
                aria-label="مسح الإشعارات المقروءة"
                className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>مسح المقروء</span>
              </button>
            )}
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto">
          {filteredList.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Bell className="w-6 h-6" />
              </div>
              <div className="text-sm font-bold text-slate-900">
                لا توجد إشعارات حالياً
              </div>
              <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                ستظهر هنا تنبيهات تحديث حالة طلباتك وتأكيد التحويلات البنكية وأحدث عروض الفراخ الطازجة.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredList.map((notif) => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => handleClickItem(notif)}
                  className={`w-full text-right p-4 sm:px-5 flex items-start gap-3.5 transition-colors hover:bg-slate-50 ${
                    !notif.isRead ? 'bg-emerald-50/45' : 'bg-white'
                  }`}
                >
                  {renderKindIcon(notif)}

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`text-sm leading-snug ${
                          !notif.isRead
                            ? 'font-bold text-slate-900'
                            : 'font-semibold text-slate-800'
                        }`}
                      >
                        {notif.title}
                      </span>
                      <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                        {formatNotificationTime(notif.createdAt)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {notif.message}
                    </p>

                    <div className="pt-1 flex items-center justify-between gap-2 text-xs">
                      {notif.actionLabel ? (
                        <span className="font-semibold text-emerald-700 inline-flex items-center gap-0.5">
                          <span>{notif.actionLabel}</span>
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <span />
                      )}
                      {!notif.isRead && (
                        <span className="text-[11px] font-semibold text-emerald-700">
                          جديد
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
