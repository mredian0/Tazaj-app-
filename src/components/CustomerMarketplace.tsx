import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  FileImage,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { CATEGORY_LABELS, TAZAJ_IMAGES } from '../data/seed';
import {
  ChickenProduct,
  MerchantShop,
  Order,
  OrderStatus,
  ProductCategory,
} from '../types';
import { SafeImage } from './SafeImage';
import { formatSDG, getCustomerPrice } from '../utils/pricing';
import { ProductDetailSheet } from './ProductDetailSheet';
import { OrderTrackingSheet } from './OrderTrackingSheet';
import { ShopReviewsSheet } from './ShopReviewsSheet';
import { ShopsExplorerMap, hasGoogleMapsKey } from './GoogleMapsView';
import {
  LatLngPoint,
  buildGoogleMapsPlaceUrl,
  calculateDistanceKm,
  isValidCoordinatePair,
  requestCurrentPosition,
  resolveShopCoordinates,
} from '../utils/geo';

interface CustomerMarketplaceProps {
  activeSection: 'market' | 'shops' | 'orders';
  onSectionChange: (sec: 'market' | 'shops' | 'orders') => void;
  onOpenCart: () => void;
  onRequireLogin: () => void;
  notificationAction?: {
    key: number;
    category?: ProductCategory;
    orderId?: string;
  } | null;
}

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'بانتظار قبول المحل',
  preparing: 'جاري التجهيز والتقطيع',
  on_the_way: 'في الطريق إليك مبرداً',
  delivered: 'تم التوصيل',
  cancelled: 'ملغي',
};

export const CustomerMarketplace: React.FC<CustomerMarketplaceProps> = ({
  activeSection,
  onSectionChange,
  onOpenCart,
  onRequireLogin,
  notificationAction,
}) => {
  const { products, shops, orders, reviews, banners, currentUser, addToCart } =
    useTazaj();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>('all');
  const [selectedShopId, setSelectedShopId] = useState<string>('all');
  const [detailProduct, setDetailProduct] = useState<ChickenProduct | null>(null);
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [previewReceiptOrder, setPreviewReceiptOrder] = useState<Order | null>(null);
  const [reviewShopModal, setReviewShopModal] = useState<{
    shop: MerchantShop;
    openForm?: boolean;
  } | null>(null);
  const [adVisible, setAdVisible] = useState(true);
  const [activeAdIndex, setActiveAdIndex] = useState(0);
  const [shopsViewMode, setShopsViewMode] = useState<'list' | 'map'>('list');
  const [customerGps, setCustomerGps] = useState<LatLngPoint | null>(null);
  const [isLocatingCustomer, setIsLocatingCustomer] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  useEffect(() => {
    if (!notificationAction) return;
    if (notificationAction.category) {
      setSelectedCategory(notificationAction.category);
      setSelectedShopId('all');
    }
    if (notificationAction.orderId) {
      setTrackingOrderId(notificationAction.orderId);
    }
  }, [notificationAction]);

  const productRatingMap = useMemo(() => {
    const map: Record<string, { avg: number; count: number }> = {};
    for (const r of reviews) {
      if (r.targetType !== 'product') continue;
      const entry = map[r.targetId] ?? { avg: 0, count: 0 };
      entry.avg += r.rating;
      entry.count += 1;
      map[r.targetId] = entry;
    }
    for (const id of Object.keys(map)) {
      map[id].avg = Number((map[id].avg / map[id].count).toFixed(1));
    }
    return map;
  }, [reviews]);

  const activeBanners = useMemo(
    () => banners.filter((b) => b.isActive),
    [banners]
  );

  useEffect(() => {
    if (!adVisible || activeSection !== 'market' || activeBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveAdIndex((prev) => (prev + 1) % activeBanners.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [adVisible, activeSection, activeBanners.length]);

  const approvedShops = useMemo(
    () => shops.filter((s) => s.status === 'approved'),
    [shops]
  );

  const approvedShopIds = useMemo(
    () => new Set(approvedShops.map((s) => s.id)),
    [approvedShops]
  );

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.isApprovedByAdmin || !approvedShopIds.has(p.shopId)) return false;
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (selectedShopId !== 'all' && p.shopId !== selectedShopId) return false;
      if (q) {
        const shop = shops.find((s) => s.id === p.shopId);
        const hay = `${p.name} ${p.description} ${shop?.name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, approvedShopIds, selectedCategory, selectedShopId, searchQuery, shops]);

  const myOrders = useMemo(() => {
    if (!currentUser) return [];
    return orders.filter((o) => o.customerId === currentUser.id);
  }, [orders, currentUser]);

  const activeOrder = useMemo(
    () =>
      myOrders.find(
        (o) =>
          o.status === 'pending' ||
          o.status === 'preparing' ||
          o.status === 'on_the_way'
      ) ?? null,
    [myOrders]
  );

  const trackingOrder = useMemo(
    () => myOrders.find((o) => o.id === trackingOrderId) ?? null,
    [myOrders, trackingOrderId]
  );

  const getOrderStepNumber = (status: OrderStatus): number => {
    if (status === 'pending') return 1;
    if (status === 'preparing') return 2;
    if (status === 'on_the_way') return 3;
    if (status === 'delivered') return 4;
    return 1;
  };

  const categories: ProductCategory[] = [
    'all',
    'whole',
    'breast',
    'wings',
    'marinated',
  ];

  const handleQuickAdd = (
    e: React.MouseEvent,
    product: ChickenProduct
  ) => {
    e.stopPropagation();
    addToCart(product, product.cutOptions[0] ?? 'تجهيز قياسي', 1);
  };

  const handleLocateCustomerForShops = async () => {
    setGpsError(null);
    setIsLocatingCustomer(true);
    try {
      const coords = await requestCurrentPosition();
      setCustomerGps(coords);
    } catch (err) {
      setGpsError(
        err instanceof Error ? err.message : 'تعذر تحديد موقعك الحالي.'
      );
    } finally {
      setIsLocatingCustomer(false);
    }
  };

  if (activeSection === 'shops') {
    const sortedShops = customerGps
      ? [...approvedShops].sort((a, b) => {
          const distA = calculateDistanceKm(customerGps, resolveShopCoordinates(a));
          const distB = calculateDistanceKm(customerGps, resolveShopCoordinates(b));
          return distA - distB;
        })
      : approvedShops;

    return (
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              محلات الدواجن المعتمدة
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              متاجر مرخصة ومبردة بالكامل — حدد موقعك لمعرفة أقرب محل إليك
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isLocatingCustomer}
              onClick={() => void handleLocateCustomerForShops()}
              className="min-h-[44px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {isLocatingCustomer ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Crosshair className="w-4 h-4" />
              )}
              <span>{customerGps ? 'تحديث موقعي' : 'أقرب محل لموقعي'}</span>
            </button>
            {hasGoogleMapsKey() && approvedShops.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setShopsViewMode((m) => (m === 'map' ? 'list' : 'map'))
                }
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  shopsViewMode === 'map'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <MapIcon className="w-4 h-4" />
                <span>{shopsViewMode === 'map' ? 'عرض القائمة' : 'خريطة المحلات'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSectionChange('market')}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              العودة للمنتجات
            </button>
          </div>
        </div>

        {gpsError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
            {gpsError}
          </div>
        )}

        {shopsViewMode === 'map' && approvedShops.length > 0 && (
          <ShopsExplorerMap
            shops={sortedShops}
            customerPoint={customerGps}
            onBrowseShopProducts={(shopId) => {
              setSelectedShopId(shopId);
              onSectionChange('market');
            }}
          />
        )}

        {approvedShops.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-2.5">
            <Store className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-base font-bold text-slate-900">
              لا توجد محلات دواجن معتمدة حالياً
            </div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              سيتم عرض المحلات هنا فور تسجيل التجار واعتمادهم من الإدارة.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sortedShops.map((shop) => {
              const shopProductCount = products.filter(
                (p) => p.shopId === shop.id && p.isAvailable && p.isApprovedByAdmin
              ).length;
              const shopCoords = resolveShopCoordinates(shop);
              const distKm = customerGps
                ? calculateDistanceKm(customerGps, shopCoords)
                : null;
              const hasExactShopPin = isValidCoordinatePair(shop.lat, shop.lng);
              return (
                <div
                  key={shop.id}
                  className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                    <SafeImage
                      src={shop.avatarUrl}
                      alt={shop.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-slate-900 truncate">
                          {shop.name}
                        </h2>
                        <div className="flex items-center gap-1 text-xs font-semibold text-slate-800 tabular-nums shrink-0">
                          <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                          <span>{shop.rating > 0 ? shop.rating : 'جديد'}</span>
                          {shop.reviewCount > 0 && (
                            <span className="text-slate-500 font-normal">
                              ({shop.reviewCount})
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-xs text-slate-500 mt-1.5 flex items-center gap-1.5 flex-wrap">
                        <span>{shop.city} - {shop.district}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">التوصيل {shop.deliveryMinutes} دقيقة</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{shopProductCount} منتجات</span>
                        {distKm !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 font-semibold tabular-nums">
                              يبعد {distKm} كم
                            </span>
                          </>
                        )}
                      </div>
                      {hasExactShopPin && (
                        <a
                          href={buildGoogleMapsPlaceUrl(shop.lat!, shop.lng!)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>عرض موقع المحل على خرائط قوقل</span>
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedShopId(shop.id);
                          onSectionChange('market');
                        }}
                        className="flex-1 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                      >
                        عرض المنتجات
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewShopModal({ shop, openForm: false })}
                        className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        تقييمات العملاء
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <ShopReviewsSheet
          shop={reviewShopModal?.shop ?? null}
          defaultOpenForm={reviewShopModal?.openForm}
          onClose={() => setReviewShopModal(null)}
          onBrowseShopProducts={(shopId) => {
            setSelectedShopId(shopId);
            onSectionChange('market');
          }}
          onRequireLogin={onRequireLogin}
        />
      </section>
    );
  }

  if (activeSection === 'orders') {
    const miniSteps = ['تم الاستلام', 'التجهيز', 'في الطريق', 'تم التسليم'];
    return (
      <>
        <section className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">طلباتي</h1>
              <p className="text-sm text-slate-500 mt-1">
                تابع حالة تجهيز وتوصيل طلبات الفراخ الطازجة خطوة بخطوة
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSectionChange('market')}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              تسوق الآن
            </button>
          </div>

          {!currentUser ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center space-y-3">
              <p className="text-sm text-slate-600">
                يرجى تسجيل الدخول بحساب العميل لعرض سجل طلباتك.
              </p>
              <button
                type="button"
                onClick={onRequireLogin}
                className="min-h-[44px] px-5 rounded-xl bg-emerald-700 text-white text-sm font-semibold"
              >
                تسجيل الدخول
              </button>
            </div>
          ) : myOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-base font-semibold text-slate-900">
                لا توجد طلبات سابقة
              </div>
              <p className="text-xs text-slate-500">
                اطلب أول شحنة فراخ طازجة من محلات طازج المعتمدة.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {myOrders.map((order) => {
                const stepNum = getOrderStepNumber(order.status);
                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-slate-900 tabular-nums">
                          طلب #{order.orderNumber}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <Store className="w-3.5 h-3.5 text-slate-400" />
                          <span>{order.shopName}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        {order.status === 'delivered' ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : order.status === 'on_the_way' ? (
                          <Truck className="w-4 h-4" />
                        ) : (
                          <Clock className="w-4 h-4 text-amber-600" />
                        )}
                        <span
                          className={
                            order.status === 'pending' || order.status === 'preparing'
                              ? 'text-amber-700'
                              : ''
                          }
                        >
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      </div>
                    </div>

                    {/* 4-Step Visual Progress Indicator */}
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-4 gap-1.5">
                        {miniSteps.map((label, idx) => {
                          const completed = idx + 1 <= stepNum;
                          return (
                            <div key={label} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  completed ? 'bg-emerald-700' : 'bg-slate-200'
                                }`}
                              />
                              <div
                                className={`text-[10px] text-center truncate ${
                                  completed
                                    ? 'text-slate-900 font-semibold'
                                    : 'text-slate-400'
                                }`}
                              >
                                {label}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="border-t border-b border-slate-100 py-2.5 space-y-1.5">
                      {order.items.map((item, idx) => (
                        <div
                          key={`${order.id}-${idx}`}
                          className="flex items-center justify-between text-xs text-slate-700"
                        >
                          <span>
                            <span className="tabular-nums font-semibold">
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

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center justify-between sm:justify-start gap-3 min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{order.deliveryAddress}</span>
                        </div>
                        <div className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                          {formatSDG(order.total)}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {order.receiptImageUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewReceiptOrder(order)}
                            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                          >
                            <FileImage className="w-3.5 h-3.5 text-emerald-700" />
                            <span>إشعار التحويل</span>
                          </button>
                        )}
                        {order.status === 'delivered' && (
                          <button
                            type="button"
                            onClick={() => {
                              const targetShop = shops.find(
                                (s) => s.id === order.shopId
                              );
                              if (targetShop) {
                                setReviewShopModal({
                                  shop: targetShop,
                                  openForm: true,
                                });
                              }
                            }}
                            className="min-h-[44px] px-3.5 rounded-xl border border-emerald-700/30 bg-emerald-50 hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                          >
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                            <span>تقييم المحل</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setTrackingOrderId(order.id)}
                          className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>تتبع على الخريطة</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {previewReceiptOrder && previewReceiptOrder.receiptImageUrl && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-label="عرض إشعار التحويل البنكي"
            onClick={() => setPreviewReceiptOrder(null)}
          >
            <div
              className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 tabular-nums">
                    إشعار تحويل الطلب #{previewReceiptOrder.orderNumber}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {previewReceiptOrder.paymentStatus === 'paid'
                      ? 'تم تأكيد التحويل من الإدارة'
                      : 'قيد مراجعة التحويل من الإدارة'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewReceiptOrder(null)}
                  aria-label="إغلاق"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 bg-slate-50 flex items-center justify-center overflow-y-auto">
                <SafeImage
                  src={previewReceiptOrder.receiptImageUrl}
                  alt={`إشعار تحويل الطلب ${previewReceiptOrder.orderNumber}`}
                  className="max-h-[62vh] w-full object-contain rounded-xl"
                />
              </div>
            </div>
          </div>
        )}

        <OrderTrackingSheet
          order={trackingOrder}
          onClose={() => setTrackingOrderId(null)}
        />

        <ShopReviewsSheet
          shop={reviewShopModal?.shop ?? null}
          defaultOpenForm={reviewShopModal?.openForm}
          onClose={() => setReviewShopModal(null)}
          onBrowseShopProducts={(shopId) => {
            setSelectedShopId(shopId);
            onSectionChange('market');
          }}
          onRequireLogin={onRequireLogin}
        />
      </>
    );
  }

  const safeAdIndex =
    activeBanners.length > 0 ? activeAdIndex % activeBanners.length : 0;
  const currentAd = activeBanners[safeAdIndex] ?? null;

  const handleAdCta = (targetCategory: ProductCategory) => {
    setSelectedCategory(targetCategory);
    setSelectedShopId('all');
    const el = document.getElementById('catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const hasBannerDestination = Boolean(
    currentAd &&
      (currentAd.targetSection === 'shops' ||
        (currentAd.targetCategory && currentAd.targetCategory !== 'all'))
  );

  const handleBannerTap = () => {
    if (!currentAd || !hasBannerDestination) return;
    if (currentAd.targetSection === 'shops') {
      onSectionChange('shops');
    } else if (currentAd.targetCategory && currentAd.targetCategory !== 'all') {
      handleAdCta(currentAd.targetCategory);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Image Advertising Banner */}
      {adVisible && currentAd && (
        <section
          aria-label="إعلانات وعروض طازج"
          className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-slate-100 border border-slate-200/80 shadow-xs"
        >
          {hasBannerDestination ? (
            <button
              type="button"
              onClick={handleBannerTap}
              aria-label={currentAd.title || 'عرض إعلان طازج'}
              className="block w-full focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              <SafeImage
                src={currentAd.imageUrl}
                alt={currentAd.title || 'بانر طازج الإعلاني'}
                className="w-full h-44 sm:h-56 md:h-64 object-cover block"
              />
            </button>
          ) : (
            <SafeImage
              src={currentAd.imageUrl}
              alt={currentAd.title || 'بانر طازج الإعلاني'}
              className="w-full h-44 sm:h-56 md:h-64 object-cover block"
            />
          )}

          <button
            type="button"
            onClick={() => setAdVisible(false)}
            aria-label="إخفاء البانر الإعلاني"
            className="absolute top-2.5 left-2.5 z-10 min-h-[36px] min-w-[36px] rounded-xl bg-slate-900/50 hover:bg-slate-900/70 text-white flex items-center justify-center transition-colors backdrop-blur-xs"
          >
            <X className="w-4 h-4" />
          </button>

          {activeBanners.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setActiveAdIndex(
                    (prev) =>
                      (prev - 1 + activeBanners.length) % activeBanners.length
                  )
                }
                aria-label="الإعلان السابق"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 min-h-[38px] min-w-[38px] rounded-xl bg-slate-900/45 hover:bg-slate-900/65 text-white flex items-center justify-center transition-colors backdrop-blur-xs"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveAdIndex((prev) => (prev + 1) % activeBanners.length)
                }
                aria-label="الإعلان التالي"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 min-h-[38px] min-w-[38px] rounded-xl bg-slate-900/45 hover:bg-slate-900/65 text-white flex items-center justify-center transition-colors backdrop-blur-xs"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/40 backdrop-blur-xs">
                {activeBanners.map((ad, idx) => (
                  <button
                    key={ad.id}
                    type="button"
                    aria-label={`عرض الصورة ${idx + 1}`}
                    onClick={() => setActiveAdIndex(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === safeAdIndex
                        ? 'w-5 bg-white'
                        : 'w-1.5 bg-white/50 hover:bg-white/80'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* Active Order Live Tracking Strip on Home */}
      {activeOrder && (
        <section
          aria-label="متابعة الطلب النشط"
          className="bg-white rounded-2xl border border-emerald-700/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate tabular-nums">
                طلبك النشط #{activeOrder.orderNumber} · {ORDER_STATUS_LABELS[activeOrder.status]}
              </div>
              <div className="text-xs text-slate-500 truncate mt-0.5">
                {activeOrder.shopName} · المرحلة {getOrderStepNumber(activeOrder.status)} من 4
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTrackingOrderId(activeOrder.id)}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>تتبع التوصيل الآن</span>
          </button>
        </section>
      )}

      {/* Storefront Hero */}
      <section className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 p-5 sm:p-8 flex flex-col justify-center space-y-4">
          <div className="text-xs font-medium text-emerald-700">
            سوق طازج للدواجن · نجمع المحلات … نقرب الخيارات
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 leading-tight [text-wrap:balance]">
            فراخ طازجة من المزرعة والمحلات المعتمدة إلى باب بيتك
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
            قارن أسعار محلات الدواجن الموثوقة، اختر التقطيع المناسب لوجبتك، وادفع إلكترونياً أو عند الاستلام مع توصيل مبرد سريع.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#catalog"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap shrink-0"
            >
              تصفح المنتجات الآن
            </a>
            <button
              type="button"
              onClick={() => onSectionChange('shops')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              محلات الدواجن ({approvedShops.length})
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 min-h-[200px] sm:min-h-[260px] bg-slate-100">
          <SafeImage
            src={TAZAJ_IMAGES.hero}
            alt="تشكيلة فراخ طازجة مبردة من سوق طازج"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Search & Filters */}
      <section id="catalog" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن فراخ كاملة، صدور، شيش طاووق أو اسم المحل..."
              className="w-full min-h-[44px] pr-10 pl-4 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 md:pb-0">
            {selectedShopId !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedShopId('all')}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium whitespace-nowrap shrink-0"
              >
                كل المحلات ×
              </button>
            )}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {visibleProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-2">
            <div className="text-base font-semibold text-slate-900">
              {approvedShops.length === 0
                ? 'لا توجد منتجات معروضة حالياً'
                : 'لا توجد منتجات مطابقة لبحثك'}
            </div>
            <p className="text-xs text-slate-500">
              {approvedShops.length === 0
                ? 'عند اعتماد محلات الفراخ وإضافة منتجاتها ستظهر هنا مباشرة.'
                : 'جرب تغيير التصنيف أو مسح نص البحث لعرض جميع منتجات الفراخ الطازجة.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleProducts.map((product) => {
              const shop = shops.find((s) => s.id === product.shopId);
              const outOfStock = !product.isAvailable || product.stock <= 0;
              return (
                <article
                  key={product.id}
                  onClick={() => setDetailProduct(product)}
                  className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden cursor-pointer hover:-translate-y-0.5 hover:shadow-md transition-all flex flex-col"
                >
                  <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden relative">
                    <SafeImage
                      src={product.imageUrl}
                      alt={product.name}
                      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
                        outOfStock ? 'opacity-50 grayscale' : ''
                      }`}
                    />
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{shop?.name ?? 'متجر طازج'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0">{product.weightLabel}</span>
                        </div>
                        {productRatingMap[product.id] && (
                          <div className="flex items-center gap-1 text-slate-800 font-semibold tabular-nums shrink-0">
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                            <span>{productRatingMap[product.id].avg}</span>
                            <span className="text-slate-400 font-normal">
                              ({productRatingMap[product.id].count})
                            </span>
                          </div>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-slate-900 mt-1 line-clamp-1">
                        {product.name}
                      </h3>
                      <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
                        {product.freshnessLabel}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div>
                        <div className="text-base font-bold text-slate-900 tabular-nums">
                          {formatSDG(getCustomerPrice(product.price))}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {outOfStock ? 'نفذت الكمية مؤقتاً' : 'متاح للطلب'}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={(e) => handleQuickAdd(e, product)}
                        className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>أضف للسلة</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom Sticky Quick Cart Prompt on Mobile if items exist */}
      <ProductDetailSheet
        product={detailProduct}
        shop={
          detailProduct
            ? shops.find((s) => s.id === detailProduct.shopId) ?? null
            : null
        }
        onClose={() => setDetailProduct(null)}
        onAddToCart={(prod, cut, qty) => {
          addToCart(prod, cut, qty);
          onOpenCart();
        }}
        onOpenShopReviews={(targetShop) => {
          setDetailProduct(null);
          setReviewShopModal({ shop: targetShop, openForm: false });
        }}
        onRequireLogin={onRequireLogin}
      />

      <OrderTrackingSheet
        order={trackingOrder}
        onClose={() => setTrackingOrderId(null)}
      />

      <ShopReviewsSheet
        shop={reviewShopModal?.shop ?? null}
        defaultOpenForm={reviewShopModal?.openForm}
        onClose={() => setReviewShopModal(null)}
        onBrowseShopProducts={(shopId) => {
          setSelectedShopId(shopId);
          onSectionChange('market');
        }}
        onRequireLogin={onRequireLogin}
      />
    </div>
  );
};
