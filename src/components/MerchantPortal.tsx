import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  MapPin,
  PackagePlus,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { CATEGORY_LABELS, TAZAJ_IMAGES } from '../data/seed';
import { ChickenProduct, Order, OrderStatus, ProductCategory } from '../types';
import { SafeImage } from './SafeImage';
import { SalesAnalyticsChart } from './SalesAnalyticsChart';
import { formatSDG, getCustomerPrice, TAZAJ_SERVICE_FEE } from '../utils/pricing';
import { compressImageFile } from '../utils/imageCompression';
import { LocationPickerMap, OrderLocationModal } from './GoogleMapsView';
import {
  LatLngPoint,
  isValidCoordinatePair,
  resolveShopCoordinates,
} from '../utils/geo';

interface MerchantPortalProps {
  activeTab: 'products' | 'orders';
  onTabChange: (tab: 'products' | 'orders') => void;
}

const IMAGE_CHOICES: { label: string; url: string }[] = [
  { label: 'فراخ كاملة طازجة', url: TAZAJ_IMAGES.whole },
  { label: 'صدور وفيليه صافي', url: TAZAJ_IMAGES.breast },
  { label: 'أجنحة ودبابيس', url: TAZAJ_IMAGES.wings },
  { label: 'شيش متبل جاهز', url: TAZAJ_IMAGES.marinated },
];

const ORDER_STATUS_TEXT: Record<OrderStatus, string> = {
  pending: 'طلب جديد',
  preparing: 'قيد التجهيز',
  on_the_way: 'في التوصيل',
  delivered: 'مكتمل',
  cancelled: 'ملغي',
};

export const MerchantPortal: React.FC<MerchantPortalProps> = ({
  activeTab,
  onTabChange,
}) => {
  const {
    currentShop,
    products,
    orders,
    addProduct,
    updateProduct,
    deleteProduct,
    updateOrderStatus,
    updateShopLocation,
  } = useTazaj();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ChickenProduct | null>(null);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [shopPinDraft, setShopPinDraft] = useState<LatLngPoint | null>(null);
  const [isSavingLocation, setIsSavingLocation] = useState(false);
  const [locationOrder, setLocationOrder] = useState<Order | null>(null);

  // Form state for add/edit
  const [name, setName] = useState('');
  const [category, setCategory] =
    useState<Exclude<ProductCategory, 'all'>>('whole');
  const [weightLabel, setWeightLabel] = useState('1000 جم');
  const [price, setPrice] = useState('40000');
  const [description, setDescription] = useState('');
  const [cutText, setCutText] = useState('كاملة بدون تقطيع، تقطيع 4 قطع، تقطيع 8 قطع');
  const [imageUrl, setImageUrl] = useState<string>(TAZAJ_IMAGES.whole);
  const [isCompressingImage, setIsCompressingImage] = useState(false);
  const [imageSizeKb, setImageSizeKb] = useState<number | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const shopProducts = useMemo(
    () =>
      currentShop ? products.filter((p) => p.shopId === currentShop.id) : [],
    [products, currentShop]
  );

  const shopOrders = useMemo(
    () =>
      currentShop ? orders.filter((o) => o.shopId === currentShop.id) : [],
    [orders, currentShop]
  );

  const totalRevenue = useMemo(
    () =>
      shopOrders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.subtotal, 0),
    [shopOrders]
  );

  const activeOrdersCount = useMemo(
    () =>
      shopOrders.filter(
        (o) =>
          o.status === 'pending' ||
          o.status === 'preparing' ||
          o.status === 'on_the_way'
      ).length,
    [shopOrders]
  );

  if (!currentShop) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
        <p className="text-sm text-slate-600">
          لا يوجد متجر مرتبط بهذا الحساب حالياً.
        </p>
      </div>
    );
  }

  const openCreateModal = () => {
    setEditingProduct(null);
    setName('');
    setCategory('whole');
    setWeightLabel('1100 جم');
    setPrice('40000');
    setDescription('فراخ طازجة مبردة منظفة وجاهزة للطبخ.');
    setCutText('كاملة بدون تقطيع، تقطيع 4 قطع، تقطيع 8 قطع');
    setImageUrl(TAZAJ_IMAGES.whole);
    setImageSizeKb(null);
    setImageError(null);
    setIsAddOpen(true);
  };

  const openEditModal = (prod: ChickenProduct) => {
    setEditingProduct(prod);
    setName(prod.name);
    setCategory(prod.category);
    setWeightLabel(prod.weightLabel);
    setPrice(String(prod.price));
    setDescription(prod.description);
    setCutText(prod.cutOptions.join('، '));
    setImageUrl(prod.imageUrl);
    setImageSizeKb(null);
    setImageError(null);
    setIsAddOpen(true);
  };

  const handleProductPhotoSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImageError(null);
    setIsCompressingImage(true);
    try {
      const result = await compressImageFile(file, {
        maxDimension: 720,
        maxChars: 200000,
        initialQuality: 0.76,
      });
      setImageUrl(result.dataUrl);
      setImageSizeKb(result.approxKb);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'تعذر معالجة صورة المنتج.'
      );
    } finally {
      setIsCompressingImage(false);
    }
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Math.max(1, Number(price) || 1);
    const cuts = cutText
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingProduct) {
      updateProduct(editingProduct.id, {
        name: name.trim(),
        category,
        weightLabel: weightLabel.trim(),
        price: numericPrice,
        description: description.trim(),
        cutOptions: cuts.length > 0 ? cuts : ['تجهيز قياسي'],
        imageUrl,
      });
    } else {
      addProduct(currentShop.id, {
        name: name.trim(),
        category,
        weightLabel: weightLabel.trim(),
        price: numericPrice,
        stock: 999,
        isAvailable: true,
        freshnessLabel: 'طازج يومياً',
        description: description.trim(),
        cutOptions: cuts.length > 0 ? cuts : ['تجهيز قياسي'],
        imageUrl,
      });
    }
    setIsAddOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Shop Header & Status */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {currentShop.name}
            </h1>
            <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
              <span>{currentShop.city} - {currentShop.district}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  currentShop.status === 'approved'
                    ? 'text-emerald-700 font-semibold'
                    : currentShop.status === 'pending'
                    ? 'text-amber-700 font-semibold'
                    : 'text-rose-700 font-semibold'
                }
              >
                {currentShop.status === 'approved' && 'متجر معتمد ونشط'}
                {currentShop.status === 'pending' && 'قيد مراجعة إدارة طازج'}
                {currentShop.status === 'suspended' && 'الحساب معلق من الإدارة'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const resolved = resolveShopCoordinates(currentShop);
              setShopPinDraft({ lat: resolved.lat, lng: resolved.lng });
              setIsLocationModalOpen(true);
            }}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              isValidCoordinatePair(currentShop.lat, currentShop.lng)
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/70'
                : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100/70'
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span>
              {isValidCoordinatePair(currentShop.lat, currentShop.lng)
                ? 'تعديل موقع المحل'
                : 'تحديد موقع المحل على الخريطة'}
            </span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <PackagePlus className="w-4 h-4" />
            <span>إضافة منتج فراخ</span>
          </button>
        </div>
      </div>

      {/* 4-column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">إجمالي المبيعات</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatSDG(totalRevenue)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">الطلبات النشطة</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {activeOrdersCount}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">المنتجات المعروضة</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {shopProducts.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">
            تقييم العملاء ({currentShop.reviewCount})
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {currentShop.rating > 0 ? `${currentShop.rating} / 5` : 'جديد'}
          </div>
        </div>
      </div>

      {/* Interactive Sales & Orders Chart */}
      <SalesAnalyticsChart
        orders={shopOrders}
        mode="merchant"
        title="إحصائيات مبيعات وطلبات المتجر"
        subtitle="متابعة الإيرادات اليومية والأسبوعية وعدد الطلبات الواردة"
      />

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => onTabChange('products')}
          className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'products'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          المنتجات والأسعار ({shopProducts.length})
        </button>
        <button
          type="button"
          onClick={() => onTabChange('orders')}
          className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'orders'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          الطلبات الواردة ({shopOrders.length})
        </button>
      </div>

      {activeTab === 'products' && (
        shopProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-3">
            <Store className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-base font-bold text-slate-900">
              لم تقم بإضافة أي منتجات بعد
            </div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              أضف منتجات الفراخ الطازجة الخاصة بمتجرك الآن ليتمكن العملاء من تصفحها وطلبها فور اعتماد المتجر.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <PackagePlus className="w-4 h-4" />
              <span>إضافة أول منتج</span>
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {shopProducts.map((prod) => (
            <div
              key={prod.id}
              className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                <SafeImage
                  src={prod.imageUrl}
                  alt={prod.name}
                  className={`w-full h-full object-cover ${
                    !prod.isAvailable ? 'opacity-50 grayscale' : ''
                  }`}
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <span>{CATEGORY_LABELS[prod.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{prod.weightLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        prod.isAvailable ? 'text-emerald-700 font-medium' : 'text-rose-600 font-medium'
                      }
                    >
                      {prod.isAvailable ? 'متوفر' : 'مخفي'}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-1">
                    {prod.name}
                  </h3>
                  <div className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
                    {formatSDG(prod.price)}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    سعر العرض للعميل: {formatSDG(getCustomerPrice(prod.price))}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openEditModal(prod)}
                    className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center justify-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل السعر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateProduct(prod.id, { isAvailable: !prod.isAvailable })
                    }
                    aria-label={prod.isAvailable ? 'إخفاء المنتج' : 'إظهار المنتج'}
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center"
                  >
                    {prod.isAvailable ? (
                      <Eye className="w-4 h-4" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-slate-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProduct(prod.id)}
                    aria-label="حذف المنتج"
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white hover:bg-rose-50 text-rose-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        )
      )}

      {activeTab === 'orders' && (
        <div className="space-y-4">
          {shopOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-sm text-slate-500">
              لا توجد طلبات واردة لمتجرك حتى الآن.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {shopOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-slate-900 tabular-nums">
                        طلب #{order.orderNumber}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>العميل: {order.customerName} · {order.customerPhone}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            order.paymentStatus === 'paid'
                              ? 'text-emerald-700 font-semibold'
                              : order.paymentStatus === 'pending_verification'
                              ? 'text-amber-700 font-semibold'
                              : 'text-slate-600'
                          }
                        >
                          {order.paymentStatus === 'paid'
                            ? 'تم تأكيد الدفع'
                            : order.paymentStatus === 'pending_verification'
                            ? 'تحويل بنكي (قيد مراجعة الإدارة)'
                            : 'الدفع عند الاستلام'}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-emerald-700">
                      {ORDER_STATUS_TEXT[order.status]}
                    </span>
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
                        <span className="tabular-nums font-medium">
                          {formatSDG(item.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="text-xs text-slate-600 flex items-center justify-between gap-2 bg-slate-50 rounded-xl px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span className="truncate">{order.deliveryAddress}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setLocationOrder(order)}
                      className="text-emerald-800 hover:text-emerald-950 font-semibold whitespace-nowrap shrink-0 underline underline-offset-4"
                    >
                      {isValidCoordinatePair(order.deliveryLat, order.deliveryLng)
                        ? 'موقع العميل (GPS)'
                        : 'عرض على الخريطة'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="text-sm font-bold text-slate-900 tabular-nums">
                      صافي المتجر: {formatSDG(order.subtotal)}
                    </div>
                    <div className="flex items-center gap-2">
                      {order.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order.id, 'preparing')}
                          className="min-h-[40px] px-3.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>قبول وتجهيز</span>
                        </button>
                      )}
                      {order.status === 'preparing' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order.id, 'on_the_way')}
                          className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>إرسال للتوصيل</span>
                        </button>
                      )}
                      {order.status === 'on_the_way' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order.id, 'delivered')}
                          className="min-h-[40px] px-3.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تأكيد التسليم</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Product Sheet */}
      {isAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="إدارة منتج الفراخ"
        >
          <div className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="md:hidden pt-3 pb-1">
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">
                {editingProduct ? 'تعديل منتج الفراخ' : 'إضافة منتج فراخ جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                aria-label="إغلاق"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              id="merchant-product-form"
              onSubmit={handleSaveProduct}
              className="p-5 overflow-y-auto space-y-3.5"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  اسم المنتج
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: فرخة مبردة 1000 جم"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    التصنيف
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(
                        e.target.value as Exclude<ProductCategory, 'all'>
                      )
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                  >
                    <option value="whole">فراخ كاملة</option>
                    <option value="breast">صدور وفيليه</option>
                    <option value="wings">أوراك وأجنحة</option>
                    <option value="marinated">متبل وجاهز</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    الوزن
                  </label>
                  <input
                    type="text"
                    required
                    value={weightLabel}
                    onChange={(e) => setWeightLabel(e.target.value)}
                    placeholder="1100 جم"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  السعر الصافي للتاجر (ج.س)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
                <p className="text-[11px] text-emerald-700 mt-1.5 leading-relaxed tabular-nums">
                  سيظهر للعميل بسعر{' '}
                  <span className="font-bold">
                    {formatSDG(getCustomerPrice(Math.max(0, Number(price) || 0)))}
                  </span>{' '}
                  (بدون عمولة على التاجر — يُضاف {formatSDG(TAZAJ_SERVICE_FEE)} رسوم طازج تلقائياً).
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    صورة المنتج الحقيقية
                  </label>
                  {imageSizeKb !== null && (
                    <span className="text-[11px] font-medium text-emerald-700 tabular-nums">
                      تم الضغط تلقائياً (~{imageSizeKb} كيلوبايت)
                    </span>
                  )}
                </div>

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleProductPhotoSelected}
                  className="hidden"
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleProductPhotoSelected}
                  className="hidden"
                />

                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-24 h-20 rounded-xl overflow-hidden bg-white border border-slate-200 shrink-0 relative">
                      <SafeImage
                        src={imageUrl}
                        alt={name || 'معاينة صورة المنتج'}
                        className="w-full h-full object-cover"
                      />
                      {isCompressingImage && (
                        <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center text-white">
                          <Loader2 className="w-5 h-5 animate-spin" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 flex flex-col gap-2">
                      <button
                        type="button"
                        disabled={isCompressingImage}
                        onClick={() => cameraInputRef.current?.click()}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <Camera className="w-4 h-4" />
                        <span>التقاط صورة بالكاميرا</span>
                      </button>
                      <button
                        type="button"
                        disabled={isCompressingImage}
                        onClick={() => galleryInputRef.current?.click()}
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <ImagePlus className="w-4 h-4" />
                        <span>اختيار صورة من المعرض</span>
                      </button>
                    </div>
                  </div>

                  {imageError && (
                    <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                      {imageError}
                    </div>
                  )}

                  <div>
                    <div className="text-[11px] text-slate-500 mb-1.5">
                      أو اختر صورة جاهزة سريعة:
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {IMAGE_CHOICES.map((img) => {
                        const active = imageUrl === img.url;
                        return (
                          <button
                            key={img.url}
                            type="button"
                            onClick={() => {
                              setImageUrl(img.url);
                              setImageSizeKb(null);
                              setImageError(null);
                            }}
                            className={`p-1 rounded-lg border text-center transition-colors ${
                              active
                                ? 'border-emerald-700 bg-emerald-50'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="aspect-[4/3] rounded overflow-hidden">
                              <SafeImage
                                src={img.url}
                                alt={img.label}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  خيارات التقطيع (افصل بينها بفاصلة)
                </label>
                <input
                  type="text"
                  value={cutText}
                  onChange={(e) => setCutText(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  وصف المنتج
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </form>

            <div className="p-4 border-t border-slate-100 bg-white flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="min-h-[48px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
              >
                إلغاء
              </button>
              <button
                type="submit"
                form="merchant-product-form"
                disabled={isCompressingImage}
                className="flex-1 min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold"
              >
                {editingProduct ? 'حفظ التعديلات' : 'نشر المنتج في طازج'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shop Google Maps Location Modal */}
      {isLocationModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="تحديد موقع محل الدواجن على خريطة قوقل"
        >
          <div className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="md:hidden pt-3 pb-1">
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  موقع محل الدواجن على خرائط قوقل
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {currentShop.name} · {currentShop.city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsLocationModalOpen(false)}
                aria-label="إغلاق"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <LocationPickerMap
                value={shopPinDraft}
                onChange={setShopPinDraft}
                defaultCity={currentShop.city}
                pinVariant="shop"
                label="حدد الموقع الفعلي لمحل الدواجن"
                helperText="اضغط تحديد موقعي الحالي أو انقر على الخريطة لوضع علامة المحل."
                heightClassName="h-60 sm:h-72"
              />
            </div>

            <div className="p-4 border-t border-slate-100 bg-white flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsLocationModalOpen(false)}
                className="min-h-[46px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={!shopPinDraft || isSavingLocation}
                onClick={async () => {
                  if (!shopPinDraft) return;
                  setIsSavingLocation(true);
                  await updateShopLocation(
                    currentShop.id,
                    shopPinDraft.lat,
                    shopPinDraft.lng
                  );
                  setIsSavingLocation(false);
                  setIsLocationModalOpen(false);
                }}
                className="flex-1 min-h-[46px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                {isSavingLocation && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>حفظ موقع المحل</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <OrderLocationModal
        order={locationOrder}
        shop={currentShop}
        onClose={() => setLocationOrder(null)}
      />
    </div>
  );
};
