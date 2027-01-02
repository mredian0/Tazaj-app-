import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FastForward,
  MapPin,
  PackageCheck,
  Phone,
  Store,
  ThermometerSnowflake,
  Truck,
  X,
} from 'lucide-react';
import { Order, OrderStatus } from '../types';
import { useTazaj } from '../context/TazajContext';
import { formatSDG, getCustomerPrice } from '../utils/pricing';
import { DeliveryRouteMap } from './GoogleMapsView';
import {
  calculateDistanceKm,
  resolveOrderDeliveryCoordinates,
  resolveShopCoordinates,
} from '../utils/geo';

interface OrderTrackingSheetProps {
  order: Order | null;
  onClose: () => void;
}

const STEPS: {
  key: Exclude<OrderStatus, 'cancelled'>;
  title: string;
  subtitle: string;
}[] = [
  {
    key: 'pending',
    title: 'تم استلام الطلب',
    subtitle: 'وصل طلبك إلى المحل وبانتظار التأكيد',
  },
  {
    key: 'preparing',
    title: 'جاري التجهيز والتقطيع',
    subtitle: 'يتم تقطيع الفراخ وتغليفها مبردة حسب اختيارك',
  },
  {
    key: 'on_the_way',
    title: 'في الطريق إليك',
    subtitle: 'مندوب التوصيل المبرد متجه إلى عنوانك الآن',
  },
  {
    key: 'delivered',
    title: 'تم التوصيل بنجاح',
    subtitle: 'نتمنى لك وجبة طازجة وشهية',
  },
];

function getStepIndex(status: OrderStatus): number {
  if (status === 'pending') return 0;
  if (status === 'preparing') return 1;
  if (status === 'on_the_way') return 2;
  if (status === 'delivered') return 3;
  return 0;
}

export const OrderTrackingSheet: React.FC<OrderTrackingSheetProps> = ({
  order,
  onClose,
}) => {
  const { shops, currentUser, updateOrderStatus } = useTazaj();

  const [liveProgress, setLiveProgress] = useState(0);
  const [selectedPin, setSelectedPin] = useState<'shop' | 'courier' | 'home'>(
    'courier'
  );

  // Reset or advance live courier position based on order status
  useEffect(() => {
    if (!order) return;
    if (order.status === 'pending') {
      setLiveProgress(0);
      setSelectedPin('shop');
    } else if (order.status === 'preparing') {
      setLiveProgress(0.08);
      setSelectedPin('shop');
    } else if (order.status === 'on_the_way') {
      setLiveProgress(0.35);
      setSelectedPin('courier');
    } else if (order.status === 'delivered') {
      setLiveProgress(1);
      setSelectedPin('home');
    }
  }, [order?.id, order?.status]);

  // Smooth real-time vehicle movement while status is 'on_the_way'
  useEffect(() => {
    if (!order || order.status !== 'on_the_way') return;
    const interval = window.setInterval(() => {
      setLiveProgress((prev) => {
        if (prev >= 0.94) return 0.94;
        return Number((prev + 0.025).toFixed(3));
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [order]);

  if (!order) return null;

  const shop = shops.find((s) => s.id === order.shopId);
  const currentStepIdx = getStepIndex(order.status);
  const shopCoords = resolveShopCoordinates(shop);
  const customerCoords = resolveOrderDeliveryCoordinates(order, shop?.city);
  const totalDistanceKm = Math.max(0.5, calculateDistanceKm(shopCoords, customerCoords));

  const baseEta = shop?.deliveryMinutes ?? 35;
  const etaMinutes =
    order.status === 'delivered'
      ? 0
      : order.status === 'on_the_way'
      ? Math.max(2, Math.round((1 - liveProgress) * 18))
      : order.status === 'preparing'
      ? Math.max(15, Math.round(baseEta * 0.65))
      : baseEta;

  const remainingKm =
    order.status === 'delivered'
      ? '0.0'
      : order.status === 'on_the_way'
      ? Math.max(0.3, (1 - liveProgress) * totalDistanceKm).toFixed(1)
      : totalDistanceKm.toFixed(1);

  const nextStatusMap: Partial<Record<OrderStatus, OrderStatus>> = {
    pending: 'preparing',
    preparing: 'on_the_way',
    on_the_way: 'delivered',
  };
  const nextStatus = nextStatusMap[order.status];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`تتبع الطلب ${order.orderNumber}`}
    >
      <div className="w-full md:max-w-2xl bg-white rounded-t-3xl md:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="md:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tabular-nums">
              تتبع الطلب #{order.orderNumber}
            </h2>
            <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
              <span>{order.shopName}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-semibold tabular-nums">
                {order.status === 'delivered'
                  ? 'تم التسليم'
                  : `الوصول المتوقع خلال ${etaMinutes} دقيقة`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق التتبع"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Real Google Maps Delivery Route View */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden">
            <div className="p-3 sm:p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 font-semibold text-slate-800 inline-flex items-center gap-1.5 tabular-nums">
                  <ThermometerSnowflake className="w-3.5 h-3.5 text-emerald-700" />
                  <span>حفظ مبرد 3°م</span>
                </div>
                <div className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 font-semibold text-slate-800 tabular-nums">
                  المتبقي {remainingKm} كم
                </div>
              </div>

              <DeliveryRouteMap
                order={order}
                shop={shop}
                courierProgress={liveProgress}
                selectedPin={selectedPin}
                onSelectPin={setSelectedPin}
                heightClassName="h-56 sm:h-64"
              />
            </div>

            {/* Interactive Pin Inspector Strip */}
            <div className="p-3.5 bg-white border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  {selectedPin === 'shop' && <Store className="w-4 h-4" />}
                  {selectedPin === 'courier' && <Truck className="w-4 h-4" />}
                  {selectedPin === 'home' && <MapPin className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">
                    {selectedPin === 'shop' && order.shopName}
                    {selectedPin === 'courier' &&
                      (order.status === 'on_the_way'
                        ? 'الكابتن فهد المطيري · في الطريق إليك'
                        : order.status === 'delivered'
                        ? 'تم التسليم عبر الكابتن فهد المطيري'
                        : 'بانتظار استلام المندوب من المحل')}
                    {selectedPin === 'home' && 'عنوان التوصيل المسجل'}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {selectedPin === 'shop' &&
                      `${shop?.city ?? ''} - ${shop?.district ?? 'جاري التحضير'}`}
                    {selectedPin === 'courier' &&
                      `مركبة مبردة · المسافة المتبقية ${remainingKm} كم`}
                    {selectedPin === 'home' && order.deliveryAddress}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedPin('shop')}
                  className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-medium transition-colors ${
                    selectedPin === 'shop'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  المحل
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPin('courier')}
                  className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-medium transition-colors ${
                    selectedPin === 'courier'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  المندوب
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPin('home')}
                  className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-medium transition-colors ${
                    selectedPin === 'home'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  المنزل
                </button>
              </div>
            </div>
          </div>

          {/* Step-by-Step Timeline */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                مراحل تنفيذ وتوصيل الطلب
              </h3>
              {nextStatus &&
                (currentUser?.role === 'merchant' ||
                  currentUser?.role === 'admin') && (
                  <button
                    type="button"
                    onClick={() => updateOrderStatus(order.id, nextStatus)}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-700/40 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <FastForward className="w-3.5 h-3.5 text-emerald-700" />
                    <span>تحديث للمرحلة التالية</span>
                  </button>
                )}
            </div>

            <div className="space-y-2.5">
              {STEPS.map((step, idx) => {
                const isDone = idx < currentStepIdx || order.status === 'delivered';
                const isCurrent =
                  idx === currentStepIdx && order.status !== 'delivered';

                return (
                  <div
                    key={step.key}
                    className={`p-3.5 rounded-xl border flex items-start gap-3 transition-colors ${
                      isCurrent
                        ? 'border-emerald-700 bg-emerald-50/60'
                        : isDone
                        ? 'border-slate-200 bg-white'
                        : 'border-slate-200/70 bg-slate-50/70 opacity-65'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isDone
                          ? 'bg-emerald-700 text-white'
                          : isCurrent
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {idx === 0 && <Clock className="w-4 h-4" />}
                      {idx === 1 && <PackageCheck className="w-4 h-4" />}
                      {idx === 2 && <Truck className="w-4 h-4" />}
                      {idx === 3 && <CheckCircle2 className="w-4 h-4" />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-bold text-slate-900">
                          {step.title}
                        </div>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            isDone
                              ? 'text-emerald-700'
                              : isCurrent
                              ? 'text-emerald-800'
                              : 'text-slate-400'
                          }`}
                        >
                          {isDone
                            ? 'مكتمل'
                            : isCurrent
                            ? 'جاري الآن'
                            : 'قادم'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {step.subtitle}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Order Items & Shop Contact */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
              <span>ملخص المنتجات ({order.items.length})</span>
              <span className="tabular-nums text-emerald-700">
                الإجمالي {formatSDG(order.total)}
              </span>
            </div>
            <div className="divide-y divide-slate-200/70">
              {order.items.map((item, idx) => (
                <div
                  key={`${order.id}-track-${idx}`}
                  className="py-1.5 flex items-center justify-between text-xs text-slate-600"
                >
                  <span>
                    <span className="tabular-nums font-semibold text-slate-800">
                      {item.quantity}×
                    </span>{' '}
                    {item.productName} ({item.selectedCut})
                  </span>
                  <span className="tabular-nums font-medium text-slate-900">
                    {formatSDG(getCustomerPrice(item.price) * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            {shop && (
              <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs text-slate-500">
                <span>للتواصل مع المحل: {shop.name}</span>
                <span className="inline-flex items-center gap-1 font-medium text-slate-800 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-emerald-700" />
                  {shop.businessPhone}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
