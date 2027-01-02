import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Camera,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  ExternalLink,
  FileImage,
  ImagePlus,
  Images,
  Loader2,
  MapPin,
  Package,
  Store,
  Trash2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { CATEGORY_LABELS, TAZAJ_IMAGES } from '../data/seed';
import { Order, OrderStatus, ProductCategory, PromoBanner, WalletTopup } from '../types';
import { SafeImage } from './SafeImage';
import { SalesAnalyticsChart } from './SalesAnalyticsChart';
import { formatSDG, getCustomerPrice } from '../utils/pricing';
import { OrderLocationModal } from './GoogleMapsView';
import { buildGoogleMapsPlaceUrl, isValidCoordinatePair } from '../utils/geo';
import { compressImageFile } from '../utils/imageCompression';

interface AdminPortalProps {
  activeTab: 'shops' | 'products' | 'orders' | 'topups' | 'banners';
  onTabChange: (tab: 'shops' | 'products' | 'orders' | 'topups' | 'banners') => void;
}

const ORDER_STATUS_TEXT: Record<OrderStatus, string> = {
  pending: 'بانتظار القبول',
  preparing: 'قيد التجهيز',
  on_the_way: 'في التوصيل',
  delivered: 'مكتمل',
  cancelled: 'ملغي',
};

export const AdminPortal: React.FC<AdminPortalProps> = ({
  activeTab,
  onTabChange,
}) => {
  const {
    shops,
    products,
    orders,
    walletTopups,
    banners,
    updateShopStatus,
    toggleProductAdminApproval,
    verifyOrderPayment,
    reviewWalletTopup,
    addBanner,
    updateBanner,
    deleteBanner,
    seedDefaultBanners,
  } = useTazaj();

  const [previewReceiptOrder, setPreviewReceiptOrder] = useState<Order | null>(null);
  const [previewTopup, setPreviewTopup] = useState<WalletTopup | null>(null);
  const [locationOrder, setLocationOrder] = useState<Order | null>(null);

  // Promotional banner management state
  const [newBannerImage, setNewBannerImage] = useState<string>('');
  const [newBannerSizeKb, setNewBannerSizeKb] = useState<number | null>(null);
  const [newBannerTitle, setNewBannerTitle] = useState<string>('');
  const [newBannerDest, setNewBannerDest] = useState<
    'none' | 'shops' | 'whole' | 'breast' | 'wings' | 'marinated'
  >('none');
  const [isCompressingBanner, setIsCompressingBanner] = useState(false);
  const [isSavingBanner, setIsSavingBanner] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const bannerGalleryRef = useRef<HTMLInputElement>(null);
  const bannerCameraRef = useRef<HTMLInputElement>(null);
  const replaceBannerInputRef = useRef<HTMLInputElement>(null);
  const replacingBannerIdRef = useRef<string | null>(null);

  const pendingTopupsCount = walletTopups.filter(
    (t) => t.status === 'pending'
  ).length;

  const handleBannerFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBannerError(null);
    setIsCompressingBanner(true);
    try {
      const res = await compressImageFile(file, {
        maxDimension: 1200,
        maxChars: 220000,
        initialQuality: 0.8,
      });
      setNewBannerImage(res.dataUrl);
      setNewBannerSizeKb(res.approxKb);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'تعذر معالجة صورة البانر المختارة.'
      );
    } finally {
      setIsCompressingBanner(false);
    }
  };

  const handleReplaceBannerImageSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetId = replacingBannerIdRef.current;
    replacingBannerIdRef.current = null;
    if (!file || !targetId) return;

    setBannerError(null);
    setIsCompressingBanner(true);
    try {
      const res = await compressImageFile(file, {
        maxDimension: 1200,
        maxChars: 220000,
        initialQuality: 0.8,
      });
      const updated = await updateBanner(targetId, { imageUrl: res.dataUrl });
      if (!updated.ok && updated.error) {
        setBannerError(updated.error);
      }
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'تعذر تحديث صورة البانر.'
      );
    } finally {
      setIsCompressingBanner(false);
    }
  };

  const handleAddBannerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);
    if (!newBannerImage) {
      setBannerError('يرجى اختيار أو رفع صورة للبانر الإعلاني أولاً.');
      return;
    }

    const targetSection: 'market' | 'shops' =
      newBannerDest === 'shops' ? 'shops' : 'market';
    const targetCategory: ProductCategory =
      newBannerDest === 'none' || newBannerDest === 'shops'
        ? 'all'
        : newBannerDest;

    setIsSavingBanner(true);
    const res = await addBanner({
      imageUrl: newBannerImage,
      title: newBannerTitle,
      targetSection,
      targetCategory,
      isActive: true,
    });
    setIsSavingBanner(false);

    if (!res.ok) {
      setBannerError(res.error ?? 'تعذر إضافة صورة البانر.');
      return;
    }

    setNewBannerImage('');
    setNewBannerSizeKb(null);
    setNewBannerTitle('');
    setNewBannerDest('none');
  };

  const handleMoveBanner = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= banners.length) return;
    const current = banners[index];
    const neighbor = banners[targetIndex];
    const currentOrder = current.displayOrder ?? index;
    const neighborOrder = neighbor.displayOrder ?? targetIndex;
    const nextOrderA = currentOrder === neighborOrder ? targetIndex : neighborOrder;
    const nextOrderB = currentOrder === neighborOrder ? index : currentOrder;
    await Promise.all([
      updateBanner(current.id, { displayOrder: nextOrderA }),
      updateBanner(neighbor.id, { displayOrder: nextOrderB }),
    ]);
  };

  const getBannerLinkLabel = (banner: PromoBanner): string => {
    if (banner.targetSection === 'shops') return 'توجيه: صفحة المتاجر';
    if (banner.targetCategory && banner.targetCategory !== 'all') {
      return `توجيه: ${CATEGORY_LABELS[banner.targetCategory] ?? banner.targetCategory}`;
    }
    return 'عرض صورة فقط (بدون توجيه)';
  };

  const totalSales = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);

  const totalCommission = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.platformCommission, 0);

  const approvedCount = shops.filter((s) => s.status === 'approved').length;
  const pendingCount = shops.filter((s) => s.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border border-emerald-200/80 p-1 flex items-center justify-center shrink-0 overflow-hidden">
            <SafeImage
              src={TAZAJ_IMAGES.logo}
              alt="شعار طازج"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              لوحة تحكم إدارة طازج
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              اعتماد محلات الدواجن، مراقبة جودة المنتجات والأسعار، ومتابعة طلبات
            </p>
          </div>
        </div>
      </div>

      {/* 4-column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">حجم مبيعات السوق</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatSDG(totalSales)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">رسوم طازج (3,000 ج.س/منتج)</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {formatSDG(totalCommission)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">المحلات المعتمدة / المعلقة</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {approvedCount} / {pendingCount}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">إجمالي الطلبات</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {orders.length}
          </div>
        </div>
      </div>

      {/* Interactive Marketplace Analytics Chart */}
      <SalesAnalyticsChart
        orders={orders}
        mode="admin"
        title="إحصائيات مبيعات وطلبات السوق"
        subtitle="أداء جميع محلات طازج على المستوى اليومي والأسبوعي مع الرسوم الثابتة"
      />

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto no-scrollbar w-fit max-w-full">
        <button
          type="button"
          onClick={() => onTabChange('shops')}
          className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'shops'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          محلات الفراخ ({shops.length})
        </button>
        <button
          type="button"
          onClick={() => onTabChange('products')}
          className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'products'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          مراقبة المنتجات ({products.length})
        </button>
        <button
          type="button"
          onClick={() => onTabChange('orders')}
          className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'orders'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          سجل الطلبات ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => onTabChange('topups')}
          className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
            activeTab === 'topups'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>شحن المحافظ ({walletTopups.length})</span>
          {pendingTopupsCount > 0 && (
            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-600 text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
              {pendingTopupsCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => onTabChange('banners')}
          className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'banners'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          البانر الإعلاني ({banners.length})
        </button>
      </div>

      {activeTab === 'shops' && (
        shops.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-2.5">
            <Store className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-base font-bold text-slate-900">
              لا توجد محلات مسجلة بعد
            </div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              ستظهر هنا طلبات انضمام محلات الفراخ الجديدة فور تسجيل التجار للموافقة عليها واعتمادها.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {shops.map((shop) => (
              <div
                key={shop.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700 shrink-0">
                      <Store className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-base font-bold text-slate-900 truncate">
                        {shop.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {shop.city} - {shop.district}
                        {shop.licenseNumber ? ` · ${shop.licenseNumber}` : ''}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      shop.status === 'approved'
                        ? 'text-emerald-700'
                        : shop.status === 'pending'
                        ? 'text-amber-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {shop.status === 'approved' && 'معتمد'}
                    {shop.status === 'pending' && 'بانتظار الاعتماد'}
                    {shop.status === 'suspended' && 'موقوف'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span>جوال: {shop.businessPhone}</span>
                    {isValidCoordinatePair(shop.lat, shop.lng) ? (
                      <a
                        href={buildGoogleMapsPlaceUrl(shop.lat!, shop.lng!)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-semibold"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>موقع المحل</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-amber-700">
                        (لم يحدد GPS بعد)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {shop.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => updateShopStatus(shop.id, 'approved')}
                        className="min-h-[40px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>اعتماد المحل</span>
                      </button>
                    )}
                    {shop.status !== 'suspended' && (
                      <button
                        type="button"
                        onClick={() => updateShopStatus(shop.id, 'suspended')}
                        className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 hover:bg-rose-50 text-rose-700 text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>تعليق</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'products' && (
        products.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-2.5">
            <Package className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-base font-bold text-slate-900">
              لا توجد منتجات مضافة بعد
            </div>
            <p className="text-xs text-slate-500">
              عند قيام التجار بإضافة منتجات الفراخ ستظهر هنا للمراجعة والاعتماد.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
            {products.map((prod) => {
              const shop = shops.find((s) => s.id === prod.shopId);
              return (
                <div
                  key={prod.id}
                  className="p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-12 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                      <SafeImage
                        src={prod.imageUrl}
                        alt={prod.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {prod.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{shop?.name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[prod.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums font-semibold text-slate-800">
                          التاجر: {formatSDG(prod.price)} · العميل: {formatSDG(getCustomerPrice(prod.price))}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleProductAdminApproval(prod.id)}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      prod.isApprovedByAdmin
                        ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        : 'border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800'
                    }`}
                  >
                    {prod.isApprovedByAdmin ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>إخفاء من السوق</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>إعادة تفعيل</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )
      )}

      {activeTab === 'orders' && (
        orders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-2.5">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-base font-bold text-slate-900">
              لا توجد طلبات مسجلة حتى الآن
            </div>
            <p className="text-xs text-slate-500">
              ستظهر هنا جميع طلبات العملاء مع أرقام عمليات التحويل البنكي لتأكيدها.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
            {orders.map((order) => (
              <div
                key={order.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900 tabular-nums">
                    طلب #{order.orderNumber} · {order.shopName}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span>العميل: {order.customerName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ORDER_STATUS_TEXT[order.status]}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        order.paymentStatus === 'pending_verification'
                          ? 'text-amber-700 font-semibold'
                          : 'text-emerald-700 font-medium'
                      }
                    >
                      {order.paymentMethod === 'wallet'
                        ? 'محفظة طازج (مدفوع)'
                        : order.paymentMethod === 'bank_khartoum'
                        ? order.paymentStatus === 'paid'
                          ? 'بنك الخرطوم (مؤكد)'
                          : 'بنك الخرطوم (بانتظار المراجعة)'
                        : order.paymentMethod === 'bank_omdurman'
                        ? order.paymentStatus === 'paid'
                          ? 'بنك أم درمان أوكاش (مؤكد)'
                          : 'بنك أم درمان أوكاش (بانتظار المراجعة)'
                        : order.paymentStatus === 'paid'
                        ? 'مدفوع ومؤكد'
                        : 'عند الاستلام'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                  <div>
                    <span className="text-slate-500">الإجمالي: </span>
                    <span className="font-bold text-slate-900">{formatSDG(order.total)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">صافي التاجر: </span>
                    <span className="font-bold text-slate-800">{formatSDG(order.subtotal)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">رسوم طازج: </span>
                    <span className="font-bold text-emerald-700">
                      {formatSDG(order.platformCommission)}
                    </span>
                  </div>
                  {order.transferReference && (
                    <div>
                      <span className="text-slate-500">رقم العملية: </span>
                      <span className="font-bold text-slate-900 tracking-wider">
                        {order.transferReference}
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setLocationOrder(order)}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                    <span>موقع العميل والمحل</span>
                  </button>
                  {order.receiptImageUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewReceiptOrder(order)}
                      className="min-h-[38px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <FileImage className="w-3.5 h-3.5 text-emerald-700" />
                      <span>معاينة الإشعار</span>
                    </button>
                  )}
                  {order.paymentStatus === 'pending_verification' && (
                    <button
                      type="button"
                      onClick={() => void verifyOrderPayment(order.id)}
                      className="min-h-[38px] px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تأكيد التحويل</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'topups' && (
        walletTopups.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-2.5">
            <Wallet className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-base font-bold text-slate-900">
              لا توجد طلبات شحن محفظة حالياً
            </div>
            <p className="text-xs text-slate-500">
              عند قيام العملاء بإرسال طلبات شحن المحفظة ستظهر هنا للمراجعة وإضافة الرصيد.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
            {walletTopups.map((topup) => (
              <div
                key={topup.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {topup.customerName}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      ({topup.customerPhone})
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-emerald-700 tabular-nums">
                      {formatSDG(topup.amount)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {topup.bankMethod === 'bank_omdurman'
                        ? 'بنك أم درمان (أوكاش)'
                        : 'بنك الخرطوم (بنكك)'}
                    </span>
                    {topup.transferReference && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          رقم العملية: {topup.transferReference}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        topup.status === 'approved'
                          ? 'text-emerald-700'
                          : topup.status === 'rejected'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {topup.status === 'approved'
                        ? 'معتمد ومضاف للرصيد'
                        : topup.status === 'rejected'
                        ? 'مرفوض'
                        : 'بانتظار الاعتماد'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {topup.receiptImageUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewTopup(topup)}
                      className="min-h-[38px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <FileImage className="w-3.5 h-3.5 text-emerald-700" />
                      <span>معاينة الإشعار</span>
                    </button>
                  )}
                  {topup.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void reviewWalletTopup(topup.id, 'approved')}
                        className="min-h-[38px] px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>اعتماد وإضافة الرصيد</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void reviewWalletTopup(topup.id, 'rejected')}
                        className="min-h-[38px] px-3 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>رفض</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'banners' && (
        <div className="space-y-5">
          <input
            ref={replaceBannerInputRef}
            type="file"
            accept="image/*"
            onChange={handleReplaceBannerImageSelected}
            className="hidden"
          />

          {/* Add New Promotional Banner Card */}
          <form
            onSubmit={handleAddBannerSubmit}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  التحكم في صور البانر الإعلاني للعملاء
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ارفع صور إعلانات جديدة أو قم بتغيير الصور الحالية وإخفائها أو إعادة ترتيبها، وستظهر مباشرة في حساب العميل.
                </p>
              </div>
              {banners.length === 0 && (
                <button
                  type="button"
                  onClick={() => void seedDefaultBanners()}
                  className="min-h-[38px] px-3.5 rounded-xl border border-emerald-700/30 bg-emerald-50 hover:bg-emerald-100/70 text-emerald-900 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  إضافة الصور الافتراضية (3 صور)
                </button>
              )}
            </div>

            {bannerError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {bannerError}
              </div>
            )}

            <input
              ref={bannerGalleryRef}
              type="file"
              accept="image/*"
              onChange={handleBannerFileSelected}
              className="hidden"
            />
            <input
              ref={bannerCameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleBannerFileSelected}
              className="hidden"
            />

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-slate-700">
                  صورة البانر الإعلاني *
                </label>
                {newBannerSizeKb !== null && (
                  <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                    جاهزة للرفع (~{newBannerSizeKb} كيلوبايت)
                  </span>
                )}
              </div>

              {newBannerImage ? (
                <div className="p-3 rounded-xl bg-slate-50 border border-emerald-200 space-y-2.5">
                  <div className="relative rounded-xl overflow-hidden bg-slate-100 h-40 sm:h-48">
                    <SafeImage
                      src={newBannerImage}
                      alt="معاينة صورة البانر"
                      className="w-full h-full object-cover"
                    />
                    {isCompressingBanner && (
                      <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center text-white">
                        <Loader2 className="w-5 h-5 animate-spin" />
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isCompressingBanner}
                      onClick={() => bannerGalleryRef.current?.click()}
                      className="flex-1 min-h-[38px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                    >
                      تغيير الصورة
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewBannerImage('');
                        setNewBannerSizeKb(null);
                      }}
                      className="min-h-[38px] px-3 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-xs font-medium text-rose-700"
                    >
                      إزالة
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isCompressingBanner}
                    onClick={() => bannerGalleryRef.current?.click()}
                    className="min-h-[52px] px-4 rounded-xl border border-dashed border-emerald-700/40 bg-emerald-50/40 hover:bg-emerald-50 text-emerald-900 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {isCompressingBanner ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ImagePlus className="w-4 h-4" />
                    )}
                    <span>رفع صورة بانر من الجهاز</span>
                  </button>
                  <button
                    type="button"
                    disabled={isCompressingBanner}
                    onClick={() => bannerCameraRef.current?.click()}
                    className="min-h-[52px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                    <span>التقاط صورة بالكاميرا</span>
                  </button>
                </div>
              )}

              {/* Quick preset samples */}
              <div className="pt-1">
                <div className="text-[11px] text-slate-500 mb-1.5">
                  أو اختر صورة جاهزة من مكتبة طازج:
                </div>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { label: 'صورة السوق', url: TAZAJ_IMAGES.hero },
                    { label: 'متبل وشيش', url: TAZAJ_IMAGES.marinated },
                    { label: 'فراخ كاملة', url: TAZAJ_IMAGES.whole },
                    { label: 'صدور وفيليه', url: TAZAJ_IMAGES.breast },
                    { label: 'أوراك وأجنحة', url: TAZAJ_IMAGES.wings },
                  ].map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setNewBannerImage(preset.url);
                        setNewBannerSizeKb(null);
                        setBannerError(null);
                      }}
                      className={`shrink-0 rounded-xl border p-1 flex items-center gap-2 text-[11px] font-medium transition-colors ${
                        newBannerImage === preset.url
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <SafeImage
                        src={preset.url}
                        alt={preset.label}
                        className="w-10 h-7 rounded-lg object-cover"
                      />
                      <span className="pl-1.5">{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  عنوان توضيحي للإدارة (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={newBannerTitle}
                  onChange={(e) => setNewBannerTitle(e.target.value)}
                  placeholder="مثال: عرض الجمعة الطازجة"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  عند ضغط العميل على الصورة (اختياري)
                </label>
                <select
                  value={newBannerDest}
                  onChange={(e) =>
                    setNewBannerDest(
                      e.target.value as
                        | 'none'
                        | 'shops'
                        | 'whole'
                        | 'breast'
                        | 'wings'
                        | 'marinated'
                    )
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                >
                  <option value="none">صورة عرض فقط (بدون توجيه)</option>
                  <option value="shops">فتح صفحة المتاجر المعتمدة</option>
                  <option value="whole">فتح فئة: فراخ كاملة</option>
                  <option value="breast">فتح فئة: صدور وفيليه</option>
                  <option value="wings">فتح فئة: أوراك وأجنحة</option>
                  <option value="marinated">فتح فئة: متبل وجاهز</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingBanner || isCompressingBanner || !newBannerImage}
              className="w-full sm:w-auto min-h-[44px] px-6 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {isSavingBanner ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Images className="w-4 h-4" />
              )}
              <span>إضافة الصورة للبانر الإعلاني</span>
            </button>
          </form>

          {/* Existing Banners List */}
          {banners.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-3">
              <Images className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-base font-bold text-slate-900">
                لا توجد صور مضافة في البانر الإعلاني حالياً
              </div>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                أضف صورة من الأعلى أو اضغط الزر التالي لإضافة الصور الافتراضية فوراً للعملاء.
              </p>
              <button
                type="button"
                onClick={() => void seedDefaultBanners()}
                className="min-h-[42px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Images className="w-4 h-4" />
                <span>إضافة الصور الافتراضية</span>
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
              {banners.map((banner, idx) => (
                <div
                  key={banner.id}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 min-w-0">
                    <div className="w-full sm:w-52 h-28 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                      <SafeImage
                        src={banner.imageUrl}
                        alt={banner.title || `صورة بانر ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 tabular-nums">
                          صورة #{idx + 1}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            banner.isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {banner.isActive ? 'ظاهرة للعملاء' : 'مخفية'}
                        </span>
                      </div>
                      {banner.title && (
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {banner.title}
                        </div>
                      )}
                      <div className="text-xs text-slate-500">
                        {getBannerLinkLabel(banner)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isCompressingBanner}
                      onClick={() => {
                        replacingBannerIdRef.current = banner.id;
                        replaceBannerInputRef.current?.click();
                      }}
                      className="min-h-[38px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-emerald-700" />
                      <span>تغيير الصورة</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void updateBanner(banner.id, { isActive: !banner.isActive })
                      }
                      className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 ${
                        banner.isActive
                          ? 'border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 text-amber-800'
                          : 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800'
                      }`}
                    >
                      {banner.isActive ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>إخفاء</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>إظهار</span>
                        </>
                      )}
                    </button>

                    {banners.length > 1 && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void handleMoveBanner(idx, -1)}
                          aria-label="تقديم الصورة"
                          className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 flex items-center justify-center"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === banners.length - 1}
                          onClick={() => void handleMoveBanner(idx, 1)}
                          aria-label="تأخير الصورة"
                          className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 flex items-center justify-center"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void deleteBanner(banner.id)}
                      aria-label="حذف صورة البانر"
                      className="min-h-[38px] px-3 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bank Transfer Receipt Inspection Modal */}
      {previewReceiptOrder && previewReceiptOrder.receiptImageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="مراجعة إشعار التحويل البنكي"
          onClick={() => setPreviewReceiptOrder(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900 tabular-nums">
                  إشعار تحويل الطلب #{previewReceiptOrder.orderNumber}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {previewReceiptOrder.customerName} · {previewReceiptOrder.customerPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewReceiptOrder(null)}
                aria-label="إغلاق المعاينة"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 bg-slate-50">
              <div className="bg-white rounded-xl border border-slate-200 p-3 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500">المتجر: </span>
                  <span className="font-semibold text-slate-900">
                    {previewReceiptOrder.shopName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">المبلغ: </span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {formatSDG(previewReceiptOrder.total)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">البنك: </span>
                  <span className="font-semibold text-slate-900">
                    {previewReceiptOrder.paymentMethod === 'bank_omdurman'
                      ? 'بنك أم درمان أوكاش'
                      : 'بنك الخرطوم بنكك'}
                  </span>
                </div>
                {previewReceiptOrder.transferReference && (
                  <div>
                    <span className="text-slate-500">رقم العملية: </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {previewReceiptOrder.transferReference}
                    </span>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-center">
                <SafeImage
                  src={previewReceiptOrder.receiptImageUrl}
                  alt={`إشعار تحويل الطلب ${previewReceiptOrder.orderNumber}`}
                  className="max-h-[55vh] w-full object-contain rounded-lg"
                />
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-white flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setPreviewReceiptOrder(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                إغلاق
              </button>
              {previewReceiptOrder.paymentStatus === 'pending_verification' ? (
                <button
                  type="button"
                  onClick={async () => {
                    const targetId = previewReceiptOrder.id;
                    setPreviewReceiptOrder(null);
                    await verifyOrderPayment(targetId);
                  }}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>اعتماد وتأكيد صحة التحويل</span>
                </button>
              ) : (
                <div className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تم تأكيد هذا التحويل مسبقاً</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {previewTopup && previewTopup.receiptImageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="مراجعة إشعار شحن المحفظة"
          onClick={() => setPreviewTopup(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  إشعار شحن محفظة — {previewTopup.customerName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {formatSDG(previewTopup.amount)} · {previewTopup.customerPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTopup(null)}
                aria-label="إغلاق المعاينة"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto bg-slate-50">
              <div className="rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-center">
                <SafeImage
                  src={previewTopup.receiptImageUrl}
                  alt={`إشعار شحن محفظة ${previewTopup.customerName}`}
                  className="max-h-[55vh] w-full object-contain rounded-lg"
                />
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-white flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setPreviewTopup(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                إغلاق
              </button>
              {previewTopup.status === 'pending' && (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      const targetId = previewTopup.id;
                      setPreviewTopup(null);
                      await reviewWalletTopup(targetId, 'rejected');
                    }}
                    className="min-h-[44px] px-4 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold"
                  >
                    رفض
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const targetId = previewTopup.id;
                      setPreviewTopup(null);
                      await reviewWalletTopup(targetId, 'approved');
                    }}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>اعتماد وإضافة الرصيد</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <OrderLocationModal
        order={locationOrder}
        shop={
          locationOrder
            ? shops.find((s) => s.id === locationOrder.shopId) ?? null
            : null
        }
        onClose={() => setLocationOrder(null)}
      />
    </div>
  );
};
