import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Banknote,
  Camera,
  CheckCircle2,
  Copy,
  Crosshair,
  ImagePlus,
  Landmark,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { Order, PaymentMethod } from '../types';
import { SafeImage } from './SafeImage';
import { formatSDG, getCustomerPrice } from '../utils/pricing';
import { compressImageFile } from '../utils/imageCompression';
import { LocationPickerMap } from './GoogleMapsView';
import {
  LatLngPoint,
  formatCoordinates,
  requestCurrentPosition,
} from '../utils/geo';

interface CartCheckoutSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onRequireLogin: () => void;
  onOrderCompleted: () => void;
  onOpenWallet?: () => void;
}

export const CartCheckoutSheet: React.FC<CartCheckoutSheetProps> = ({
  isOpen,
  onClose,
  onRequireLogin,
  onOrderCompleted,
  onOpenWallet,
}) => {
  const {
    cart,
    products,
    shops,
    currentUser,
    walletBalance,
    updateCartQuantity,
    removeFromCart,
    placeOrder,
    showToast,
  } = useTazaj();

  const [step, setStep] = useState<'cart' | 'checkout' | 'receipt'>('cart');
  const [customerName, setCustomerName] = useState(currentUser?.name ?? '');
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone ?? '');
  const [deliveryAddress, setDeliveryAddress] = useState(
    currentUser?.address ?? 'الخرطوم، العمارات، شارع 15'
  );
  const [deliveryCoords, setDeliveryCoords] = useState<LatLngPoint | null>(null);
  const [autoLocating, setAutoLocating] = useState(false);
  const [autoGeoError, setAutoGeoError] = useState<string | null>(null);
  const [showManualMap, setShowManualMap] = useState(false);
  const autoRequestedRef = useRef(false);
  const locatingInFlightRef = useRef(false);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('bank_khartoum');
  const [transferReference, setTransferReference] = useState<string>('');
  const [receiptImageUrl, setReceiptImageUrl] = useState<string>('');
  const [receiptSizeKb, setReceiptSizeKb] = useState<number | null>(null);
  const [isCompressingReceipt, setIsCompressingReceipt] = useState(false);
  const receiptGalleryRef = useRef<HTMLInputElement>(null);
  const receiptCameraRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrders, setConfirmedOrders] = useState<Order[]>([]);

  const triggerAutoLocation = useCallback(async () => {
    if (locatingInFlightRef.current) return;
    locatingInFlightRef.current = true;
    autoRequestedRef.current = true;
    setAutoGeoError(null);
    setAutoLocating(true);
    try {
      const coords = await requestCurrentPosition();
      setDeliveryCoords(coords);
      setAutoGeoError(null);
    } catch (err) {
      setAutoGeoError(
        err instanceof Error
          ? err.message
          : 'تعذر تحديد موقعك تلقائياً. يرجى السماح بالوصول للموقع والمحاولة مرة أخرى.'
      );
    } finally {
      setAutoLocating(false);
      locatingInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (
      isOpen &&
      step === 'checkout' &&
      !deliveryCoords &&
      !autoRequestedRef.current
    ) {
      void triggerAutoLocation();
    }
  }, [isOpen, step, deliveryCoords, triggerAutoLocation]);

  useEffect(() => {
    setStep('cart');
    setConfirmedOrders([]);
    setError(null);
    setDeliveryCoords(null);
    setAutoGeoError(null);
    setShowManualMap(false);
    setReceiptImageUrl('');
    setReceiptSizeKb(null);
    setTransferReference('');
    autoRequestedRef.current = false;
  }, [currentUser?.id]);

  if (!isOpen) return null;

  const resolvedItems = cart
    .map((ci) => {
      const product = products.find((p) => p.id === ci.productId);
      const shop = shops.find((s) => s.id === ci.shopId);
      if (!product) return null;
      return { ...ci, product, shop };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotal = resolvedItems.reduce(
    (sum, item) => sum + getCustomerPrice(item.product.price) * item.quantity,
    0
  );
  const deliveryFee = 0;
  const total = subtotal + deliveryFee;

  const handleProceedToCheckout = () => {
    if (!currentUser || currentUser.role !== 'customer') {
      onRequireLogin();
      return;
    }
    setCustomerName(currentUser.name);
    setCustomerPhone(currentUser.phone);
    if (currentUser.address) setDeliveryAddress(currentUser.address);
    setError(null);
    setStep('checkout');
    if (!deliveryCoords) {
      void triggerAutoLocation();
    }
  };

  const isBankTransfer =
    paymentMethod === 'bank_khartoum' || paymentMethod === 'bank_omdurman';

  const activeBankInfo =
    paymentMethod === 'bank_omdurman'
      ? {
          bankName: 'بنك أم درمان (أوكاش)',
          accountName: 'طازج لتوصيل الطلبات',
          accountNumber: '1851869',
          appHint: 'أوكاش',
        }
      : {
          bankName: 'بنك الخرطوم (بنكك)',
          accountName: 'طازج لتوصيل الطلبات',
          accountNumber: '1960696',
          appHint: 'بنكك',
        };

  const handleCopyAccountNumber = (accountNumber: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(accountNumber).catch(() => {});
    }
    showToast(`تم نسخ رقم الحساب ${accountNumber}`);
  };

  const handleTransferRefChange = (raw: string) => {
    const normalized = raw
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/\D/g, '')
      .slice(0, 4);
    setTransferReference(normalized);
  };

  const handleReceiptFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setIsCompressingReceipt(true);
    try {
      const result = await compressImageFile(file, {
        maxDimension: 1000,
        maxChars: 220000,
        initialQuality: 0.78,
      });
      setReceiptImageUrl(result.dataUrl);
      setReceiptSizeKb(result.approxKb);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر قراءة صورة إشعار التحويل.'
      );
    } finally {
      setIsCompressingReceipt(false);
    }
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!customerName.trim() || !customerPhone.trim() || deliveryAddress.trim().length < 3) {
      setError('يرجى التحقق من الاسم ورقم الجوال وعنوان التوصيل.');
      return;
    }
    if (isBankTransfer && !receiptImageUrl) {
      setError(
        `يرجى إرفاق صورة إشعار التحويل عبر ${activeBankInfo.appHint} حتى نتمكن من التحقق من صحته.`
      );
      return;
    }
    if (isBankTransfer && transferReference && !/^\d{4}$/.test(transferReference)) {
      setError('في حال كتابة رقم العملية، يرجى إدخال آخر 4 أرقام فقط.');
      return;
    }
    if (paymentMethod === 'wallet' && walletBalance < total) {
      setError('رصيد المحفظة غير كافٍ لإتمام هذا الطلب. يرجى شحن المحفظة أولاً أو اختيار وسيلة دفع أخرى.');
      return;
    }

    setIsSubmitting(true);
    const res = await placeOrder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      deliveryAddress: deliveryAddress.trim(),
      deliveryLat: deliveryCoords?.lat,
      deliveryLng: deliveryCoords?.lng,
      paymentMethod,
      transferReference: isBankTransfer && transferReference ? transferReference : undefined,
      receiptImageUrl: isBankTransfer ? receiptImageUrl : undefined,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? 'تعذر إتمام الطلب');
      return;
    }

    setConfirmedOrders(res.createdOrders ?? []);
    setTransferReference('');
    setReceiptImageUrl('');
    setReceiptSizeKb(null);
    setDeliveryCoords(null);
    setAutoGeoError(null);
    setShowManualMap(false);
    autoRequestedRef.current = false;
    setStep('receipt');
  };

  const handleCloseAll = () => {
    setStep('cart');
    setConfirmedOrders([]);
    setError(null);
    setDeliveryCoords(null);
    setAutoGeoError(null);
    setShowManualMap(false);
    autoRequestedRef.current = false;
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="سلة المشتريات والدفع"
    >
      <div className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="md:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900">
            {step === 'cart' && 'سلة المشتريات'}
            {step === 'checkout' && 'تأكيد الطلب والدفع'}
            {step === 'receipt' && 'تم تأكيد الطلب'}
          </h2>
          <button
            type="button"
            onClick={handleCloseAll}
            aria-label="إغلاق السلة"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {step === 'cart' && (
            <>
              {resolvedItems.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <div className="text-base font-semibold text-slate-900">
                    سلتك فارغة حالياً
                  </div>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                    تصفح منتجات الفراخ الطازجة من المحلات المعتمدة وأضف ما يناسبك.
                  </p>
                </div>
              ) : (
                <>
                  <div className="divide-y divide-slate-100">
                    {resolvedItems.map((item) => (
                      <div
                        key={`${item.productId}-${item.selectedCut}`}
                        className="py-3.5 flex items-center gap-3"
                      >
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                          <SafeImage
                            src={item.product.imageUrl}
                            alt={item.product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {item.product.name}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 truncate">
                            {item.shop?.name} · {item.selectedCut}
                          </div>
                          <div className="text-sm font-bold text-emerald-700 tabular-nums mt-1">
                            {formatSDG(getCustomerPrice(item.product.price) * item.quantity)}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              removeFromCart(item.productId, item.selectedCut)
                            }
                            aria-label="حذف المنتج"
                            className="text-slate-400 hover:text-rose-600 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQuantity(item.productId, item.selectedCut, -1)
                              }
                              aria-label="إنقاص"
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-700"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQuantity(item.productId, item.selectedCut, 1)
                              }
                              aria-label="زيادة"
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-700"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleConfirmPayment} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                  {error}
                </div>
              )}

              <div className="space-y-3">
                <div className="text-sm font-semibold text-slate-900">
                  بيانات التوصيل
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      اسم المستلم
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      رقم الجوال للتواصل
                    </label>
                    <input
                      type="tel"
                      required
                      minLength={6}
                      maxLength={30}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    العنوان التفصيلي
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={250}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="المدينة، الحي، اسم الشارع، رقم المنزل"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div className="pt-1 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-emerald-700" />
                      <span>تحديد موقعك الفعلي للتوصيل (تلقائي عبر GPS)</span>
                    </span>
                  </div>

                  {autoLocating ? (
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-start gap-3">
                      <Loader2 className="w-4 h-4 text-emerald-700 animate-spin shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-emerald-950">
                          جاري طلب إذن الموقع وتحديد موقعك الفعلي تلقائياً...
                        </div>
                        <p className="text-[11px] text-emerald-800 leading-relaxed">
                          يرجى الضغط على &quot;سماح / Allow&quot; في نافذة الإذن ليتم التقاط موقعك بدقة على خرائط قوقل قبل الدفع دون الحاجة للضغط على الخريطة.
                        </p>
                      </div>
                    </div>
                  ) : deliveryCoords ? (
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <div className="text-xs font-bold text-emerald-950">
                              تم تحديد موقعك الفعلي تلقائياً بنجاح
                            </div>
                            <p className="text-[11px] text-emerald-800">
                              سيظهر موقعك الدقيق للمحل والمندوب على خرائط قوقل دون الحاجة للنقر على الخريطة.
                            </p>
                          </div>
                        </div>
                        <span
                          dir="ltr"
                          className="shrink-0 text-[11px] font-semibold text-emerald-800 bg-white border border-emerald-200 px-2 py-0.5 rounded-lg tabular-nums"
                        >
                          {formatCoordinates(deliveryCoords.lat, deliveryCoords.lng)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void triggerAutoLocation()}
                          className="min-h-[34px] px-3 rounded-lg bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-800 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>تحديث الموقع تلقائياً</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowManualMap((v) => !v)}
                          className="min-h-[34px] px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>
                            {showManualMap
                              ? 'إخفاء الخريطة'
                              : 'عرض / تعديل الموقع على الخريطة (اختياري)'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 space-y-2.5">
                      <div className="text-xs font-bold text-amber-950">
                        {autoGeoError
                          ? 'لم يتم السماح بالوصول للموقع بعد'
                          : 'إذن الموقع قبل إتمام الدفع'}
                      </div>
                      <p className="text-[11px] text-amber-900 leading-relaxed">
                        {autoGeoError ??
                          'امنح التطبيق إذن الوصول للموقع ليتم تحديد مكان التوصيل تلقائياً بدقة قبل دفع الرسوم.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void triggerAutoLocation()}
                          className="min-h-[38px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          <span>منح إذن الموقع وتحديد موقعي تلقائياً</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowManualMap((v) => !v)}
                          className="min-h-[38px] px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>
                            {showManualMap ? 'إخفاء الخريطة' : 'تحديد يدوي على الخريطة'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {showManualMap && (
                    <div className="pt-1">
                      <LocationPickerMap
                        value={deliveryCoords}
                        onChange={(coords) => {
                          setDeliveryCoords(coords);
                          setAutoGeoError(null);
                        }}
                        defaultCity={currentUser?.city}
                        pinVariant="customer"
                        label="معاينة أو تعديل الموقع على خرائط قوقل"
                        helperText="تم ضبط الدبوس حسب موقعك؛ يمكنك تحريكه بالضغط على الخريطة عند الحاجة."
                        heightClassName="h-48 sm:h-52"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-sm font-semibold text-slate-900">
                  وسيلة الدفع
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <div
                    className={`rounded-xl border transition-colors ${
                      paymentMethod === 'wallet'
                        ? 'border-emerald-700 bg-emerald-50/70'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('wallet')}
                      className="w-full min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <Wallet className="w-5 h-5 text-emerald-700" />
                        <div className="text-right">
                          <div className="text-sm font-semibold text-slate-900">
                            الدفع من محفظة طازج
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            الرصيد المتاح: {formatSDG(walletBalance)}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          walletBalance >= total ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {walletBalance >= total ? 'رصيد كافٍ' : 'رصيد غير كافٍ'}
                      </span>
                    </button>
                    {paymentMethod === 'wallet' && walletBalance < total && (
                      <div className="px-4 pb-3 pt-1 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-amber-800">
                          يلزمك شحن {formatSDG(total - walletBalance)} إضافية للدفع من المحفظة.
                        </span>
                        {onOpenWallet && (
                          <button
                            type="button"
                            onClick={onOpenWallet}
                            className="min-h-[34px] px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                          >
                            شحن المحفظة
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('bank_khartoum')}
                    className={`min-h-[52px] px-4 py-2.5 rounded-xl border flex items-center justify-between transition-colors ${
                      paymentMethod === 'bank_khartoum'
                        ? 'border-emerald-700 bg-emerald-50/70'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Landmark className="w-5 h-5 text-slate-900" />
                      <span className="text-sm font-semibold text-slate-900">
                        حساب بنك الخرطوم (1960696)
                      </span>
                    </div>
                    <span className="text-xs text-emerald-700 font-medium">بنكك</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('bank_omdurman')}
                    className={`min-h-[52px] px-4 py-2.5 rounded-xl border flex items-center justify-between transition-colors ${
                      paymentMethod === 'bank_omdurman'
                        ? 'border-emerald-700 bg-emerald-50/70'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Landmark className="w-5 h-5 text-slate-900" />
                      <span className="text-sm font-semibold text-slate-900">
                        حساب بنك أم درمان أوكاش (1851869)
                      </span>
                    </div>
                    <span className="text-xs text-emerald-700 font-medium">أوكاش</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`min-h-[52px] px-4 py-2.5 rounded-xl border flex items-center justify-between transition-colors ${
                      paymentMethod === 'cod'
                        ? 'border-emerald-700 bg-emerald-50/70'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Banknote className="w-5 h-5 text-slate-900" />
                      <span className="text-sm font-semibold text-slate-900">
                        الدفع عند الاستلام
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">نقداً</span>
                  </button>
                </div>

                {isBankTransfer && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3.5">
                    <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2">
                      <div className="text-xs font-semibold text-slate-500">
                        بيانات التحويل — {activeBankInfo.bankName}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-600">اسم الحساب</span>
                        <span className="font-bold text-slate-900">
                          {activeBankInfo.accountName}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-600">رقم الحساب</span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-emerald-700 text-sm tabular-nums">
                            {activeBankInfo.accountNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyAccountNumber(activeBankInfo.accountNumber)
                            }
                            aria-label="نسخ رقم الحساب"
                            className="min-h-[32px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            <span>نسخ</span>
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-slate-100">
                        <span className="text-slate-600">المبلغ المطلوب تحويله</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {formatSDG(total)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-medium text-slate-700">
                          صورة إشعار التحويل البنكي *
                        </label>
                        {receiptSizeKb !== null && (
                          <span className="text-[11px] font-medium text-emerald-700 tabular-nums">
                            مرفقة (~{receiptSizeKb} كيلوبايت)
                          </span>
                        )}
                      </div>

                      <input
                        ref={receiptGalleryRef}
                        type="file"
                        accept="image/*"
                        onChange={handleReceiptFileSelected}
                        className="hidden"
                      />
                      <input
                        ref={receiptCameraRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleReceiptFileSelected}
                        className="hidden"
                      />

                      {receiptImageUrl ? (
                        <div className="p-2.5 rounded-xl bg-white border border-emerald-200 space-y-2.5">
                          <div className="relative rounded-lg overflow-hidden bg-slate-100 max-h-52 flex items-center justify-center">
                            <SafeImage
                              src={receiptImageUrl}
                              alt="معاينة إشعار التحويل"
                              className="w-full max-h-52 object-contain"
                            />
                            {isCompressingReceipt && (
                              <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center text-white">
                                <Loader2 className="w-5 h-5 animate-spin" />
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isCompressingReceipt}
                              onClick={() => receiptGalleryRef.current?.click()}
                              className="flex-1 min-h-[38px] px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              تغيير الصورة
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReceiptImageUrl('');
                                setReceiptSizeKb(null);
                              }}
                              className="min-h-[38px] px-3 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50"
                            >
                              حذف
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={isCompressingReceipt}
                            onClick={() => receiptGalleryRef.current?.click()}
                            className="min-h-[48px] px-3 rounded-xl border border-dashed border-emerald-700/40 bg-white hover:bg-emerald-50/60 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                          >
                            {isCompressingReceipt ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <ImagePlus className="w-4 h-4" />
                            )}
                            <span>إرفاق صورة الإشعار</span>
                          </button>
                          <button
                            type="button"
                            disabled={isCompressingReceipt}
                            onClick={() => receiptCameraRef.current?.click()}
                            className="min-h-[48px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Camera className="w-4 h-4" />
                            <span>تصوير الإشعار</span>
                          </button>
                        </div>
                      )}

                      <p className="text-[11px] text-slate-500">
                        أرفق لقطة شاشة أو صورة لإشعار {activeBankInfo.appHint} ليتم التحقق من صحة التحويل وتأكيد طلبك.
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="block text-xs font-medium text-slate-700">
                          آخر 4 أرقام من رقم العملية (اختياري)
                        </label>
                        {transferReference.length > 0 && (
                          <span
                            className={`text-[11px] font-semibold tabular-nums ${
                              transferReference.length === 4
                                ? 'text-emerald-700'
                                : 'text-slate-400'
                            }`}
                          >
                            {transferReference.length} / 4
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={transferReference}
                        onChange={(e) => handleTransferRefChange(e.target.value)}
                        placeholder="مثال: 4829"
                        dir="ltr"
                        className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 bg-white text-sm font-bold tracking-[0.25em] text-center tabular-nums"
                      />
                    </div>
                  </div>
                )}
              </div>
            </form>
          )}

          {step === 'receipt' && (
            <div className="py-4 space-y-4">
              <div className="text-center space-y-2">
                <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  تم استلام طلبك بنجاح!
                </h3>
                <p className="text-xs text-slate-500">
                  يتم الآن مراجعة طلبك وتجهيز الفراخ الطازجة وتغليفها مبردة في المحل.
                </p>
              </div>

              <div className="space-y-3">
                {confirmedOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        طلب #{ord.orderNumber}
                      </span>
                      <span className="text-xs font-medium text-emerald-700">
                        {ord.paymentStatus === 'paid'
                          ? ord.paymentMethod === 'wallet'
                            ? 'مدفوع من المحفظة'
                            : 'مدفوع ومؤكد'
                          : ord.paymentStatus === 'pending_verification'
                          ? ord.paymentMethod === 'bank_omdurman'
                            ? 'تحويل بنك أم درمان أوكاش (بانتظار التأكيد)'
                            : 'تحويل بنك الخرطوم (بانتظار التأكيد)'
                          : 'الدفع عند الاستلام'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">{ord.shopName}</div>
                    {ord.transferReference && (
                      <div className="text-xs text-slate-600 flex items-center justify-between">
                        <span>رقم العملية (آخر 4 أرقام):</span>
                        <span className="font-bold text-slate-900 tabular-nums tracking-wider">
                          {ord.transferReference}
                        </span>
                      </div>
                    )}
                    {ord.receiptImageUrl && (
                      <div className="text-xs text-emerald-700 font-medium">
                        تم إرفاق صورة إشعار التحويل البنكي بنجاح
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm font-bold text-slate-900 tabular-nums">
                      <span>الإجمالي</span>
                      <span>{formatSDG(ord.total)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {step === 'cart' && resolvedItems.length > 0 && (
          <div className="p-4 border-t border-slate-100 bg-white space-y-3">
            <div className="space-y-1 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>المجموع الفرعي</span>
                <span className="tabular-nums font-medium text-slate-900">
                  {formatSDG(subtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>رسوم التوصيل المبرد</span>
                <span className="tabular-nums font-medium text-emerald-700">
                  مجاني
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-1">
                <span>الإجمالي</span>
                <span className="tabular-nums text-emerald-700">{formatSDG(total)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleProceedToCheckout}
              className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
            >
              إتمام الطلب والدفع
            </button>
          </div>
        )}

        {step === 'checkout' && (
          <div className="p-4 border-t border-slate-100 bg-white flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setStep('cart')}
              className="min-h-[48px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              رجوع
            </button>
            <button
              type="submit"
              form="checkout-form"
              disabled={isSubmitting || isCompressingReceipt}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-between transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>تأكيد والدفع الآن</span>
              </span>
              <span className="tabular-nums">{formatSDG(total)}</span>
            </button>
          </div>
        )}

        {step === 'receipt' && (
          <div className="p-4 border-t border-slate-100 bg-white">
            <button
              type="button"
              onClick={() => {
                handleCloseAll();
                onOrderCompleted();
              }}
              className="w-full min-h-[48px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
            >
              متابعة حالة الطلب
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
