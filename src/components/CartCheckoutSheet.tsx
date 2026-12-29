import React, { useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Copy,
  Landmark,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { Order, PaymentMethod } from '../types';
import { SafeImage } from './SafeImage';

interface CartCheckoutSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onRequireLogin: () => void;
  onOrderCompleted: () => void;
}

export const CartCheckoutSheet: React.FC<CartCheckoutSheetProps> = ({
  isOpen,
  onClose,
  onRequireLogin,
  onOrderCompleted,
}) => {
  const {
    cart,
    products,
    shops,
    currentUser,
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
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('bank_khartoum');
  const [transferReceiptImage, setTransferReceiptImage] = useState<string>('');
  const [transferReceiptName, setTransferReceiptName] = useState<string>('');
  const [transferReference, setTransferReference] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrders, setConfirmedOrders] = useState<Order[]>([]);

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
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const uniqueShopCount = new Set(resolvedItems.map((i) => i.shopId)).size;
  const deliveryFee =
    resolvedItems.length === 0 ? 0 : subtotal >= 120 ? 0 : 10 * uniqueShopCount;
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
  };

  const handleReceiptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('يرجى اختيار ملف صورة صالح لإشعار التحويل.');
      return;
    }
    setError(null);
    setTransferReceiptName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxWidth = 900;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setTransferReceiptImage(canvas.toDataURL('image/jpeg', 0.78));
        } else {
          setTransferReceiptImage(rawUrl);
        }
      };
      img.onerror = () => {
        setTransferReceiptImage(rawUrl);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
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

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!customerName.trim() || !customerPhone.trim() || !deliveryAddress.trim()) {
      setError('يرجى التحقق من الاسم ورقم الجوال وعنوان التوصيل.');
      return;
    }
    if (isBankTransfer && !/^\d{4}$/.test(transferReference)) {
      setError(
        `يرجى إدخال آخر 4 أرقام فقط من رقم العملية في إشعار ${activeBankInfo.appHint}.`
      );
      return;
    }
    if (isBankTransfer && !transferReceiptImage) {
      setError(
        `يرجى إرفاق صورة إشعار التحويل لحساب ${activeBankInfo.bankName} قبل تأكيد الطلب.`
      );
      return;
    }

    const res = placeOrder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      deliveryAddress: deliveryAddress.trim(),
      paymentMethod,
      transferReceiptImage: isBankTransfer ? transferReceiptImage : undefined,
      transferReceiptName: isBankTransfer ? transferReceiptName : undefined,
      transferReference: isBankTransfer ? transferReference : undefined,
    });

    if (!res.ok) {
      setError(res.error ?? 'تعذر إتمام الطلب');
      return;
    }

    setConfirmedOrders(res.createdOrders ?? []);
    setTransferReceiptImage('');
    setTransferReceiptName('');
    setTransferReference('');
    setStep('receipt');
  };

  const handleCloseAll = () => {
    setStep('cart');
    setConfirmedOrders([]);
    setError(null);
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
                    تصفح منتجات الدجاج الطازج من المحلات المعتمدة وأضف ما يناسبك.
                  </p>
                </div>
              ) : (
                <>
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-xs text-emerald-900">
                    {subtotal >= 120
                      ? 'مبروك! حصلت على توصيل مجاني لطلبك.'
                      : `أضف منتجات بقيمة ${120 - subtotal} ج.س للحصول على توصيل مجاني.`}
                  </div>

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
                            {item.product.price * item.quantity} ج.س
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
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="المدينة، الحي، اسم الشارع، رقم المنزل"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-sm font-semibold text-slate-900">
                  وسيلة الدفع
                </div>
                <div className="grid grid-cols-1 gap-2">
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
                          {total} ج.س
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="block text-xs font-medium text-slate-700">
                          رقم العملية (آخر 4 أرقام فقط من الإشعار) *
                        </label>
                        <span
                          className={`text-[11px] font-semibold tabular-nums ${
                            transferReference.length === 4
                              ? 'text-emerald-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {transferReference.length} / 4
                        </span>
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        pattern="\d{4}"
                        value={transferReference}
                        onChange={(e) => handleTransferRefChange(e.target.value)}
                        placeholder="مثال: 4829"
                        dir="ltr"
                        className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 bg-white text-sm font-bold tracking-[0.25em] text-center tabular-nums"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        أدخل آخر 4 أرقام فقط من رقم العملية الظاهر في إشعار {activeBankInfo.appHint}.
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        إرفاق إشعار التحويل (صورة) *
                      </label>
                      {!transferReceiptImage ? (
                        <label className="min-h-[96px] rounded-xl border border-dashed border-emerald-700/50 bg-white hover:bg-emerald-50/40 flex flex-col items-center justify-center gap-1.5 p-4 cursor-pointer transition-colors text-center">
                          <Upload className="w-5 h-5 text-emerald-700" />
                          <span className="text-xs font-semibold text-slate-800">
                            اضغط لاختيار صورة إشعار التحويل
                          </span>
                          <span className="text-[11px] text-slate-500">
                            PNG أو JPG من جهازك أو تطبيق {activeBankInfo.appHint}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleReceiptFileChange}
                            className="sr-only"
                          />
                        </label>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-white border border-emerald-700/40 space-y-2">
                          <div className="relative rounded-lg overflow-hidden bg-slate-100 max-h-44">
                            <img
                              src={transferReceiptImage}
                              alt="معاينة إشعار التحويل"
                              className="w-full h-40 object-contain"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-slate-600 truncate">
                              {transferReceiptName || 'صورة إشعار التحويل'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setTransferReceiptImage('');
                                setTransferReceiptName('');
                              }}
                              className="min-h-[36px] px-2.5 rounded-lg text-rose-600 hover:bg-rose-50 font-medium shrink-0"
                            >
                              تغيير الصورة
                            </button>
                          </div>
                        </div>
                      )}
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
                  يتم الآن تجهيز الدجاج الطازج وتغليفه مبرداً في المحل.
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
                          ? 'مدفوع ومؤكد'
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
                    {ord.transferReceiptImage && (
                      <div className="pt-1">
                        <div className="text-[11px] text-slate-500 mb-1">
                          إشعار التحويل المرفق:
                        </div>
                        <img
                          src={ord.transferReceiptImage}
                          alt="إشعار التحويل المرفق"
                          className="h-24 rounded-lg border border-slate-200 object-contain bg-white"
                        />
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm font-bold text-slate-900 tabular-nums">
                      <span>الإجمالي</span>
                      <span>{ord.total} ج.س</span>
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
                  {subtotal} ج.س
                </span>
              </div>
              <div className="flex justify-between">
                <span>رسوم التوصيل المبرد</span>
                <span className="tabular-nums font-medium text-slate-900">
                  {deliveryFee === 0 ? 'مجاني' : `${deliveryFee} ج.س`}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-1">
                <span>الإجمالي</span>
                <span className="tabular-nums text-emerald-700">{total} ج.س</span>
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
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center justify-between transition-colors"
            >
              <span>تأكيد والدفع الآن</span>
              <span className="tabular-nums">{total} ج.س</span>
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
