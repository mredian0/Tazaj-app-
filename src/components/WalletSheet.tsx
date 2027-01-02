import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  ImagePlus,
  Landmark,
  Loader2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { WalletTopupBank, WalletTopupStatus } from '../types';
import { formatSDG } from '../utils/pricing';
import { compressImageFile } from '../utils/imageCompression';
import { SafeImage } from './SafeImage';

interface WalletSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRESET_AMOUNTS = [10000, 25000, 50000, 100000];

const STATUS_META: Record<
  WalletTopupStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'بانتظار مراجعة الإدارة',
    className: 'text-amber-700 bg-amber-50 border-amber-200',
  },
  approved: {
    label: 'تم الشحن بنجاح',
    className: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  rejected: {
    label: 'مرفوض',
    className: 'text-rose-700 bg-rose-50 border-rose-200',
  },
};

export const WalletSheet: React.FC<WalletSheetProps> = ({ isOpen, onClose }) => {
  const {
    walletBalance,
    walletTopups,
    currentUser,
    requestWalletTopup,
    showToast,
  } = useTazaj();

  const [amountInput, setAmountInput] = useState<string>('25000');
  const [bankMethod, setBankMethod] = useState<WalletTopupBank>('bank_khartoum');
  const [transferReference, setTransferReference] = useState('');
  const [receiptImageUrl, setReceiptImageUrl] = useState('');
  const [receiptSizeKb, setReceiptSizeKb] = useState<number | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState(false);

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen || currentUser?.role !== 'customer') return null;

  const myTopups = walletTopups.filter((t) => t.userId === currentUser.id);
  const parsedAmount = Number(amountInput) || 0;

  const activeBankInfo =
    bankMethod === 'bank_omdurman'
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

  const normalizeDigits = (raw: string) =>
    raw
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/\D/g, '');

  const handleAmountChange = (raw: string) => {
    setSuccessNotice(false);
    setAmountInput(normalizeDigits(raw).slice(0, 8));
  };

  const handleTransferRefChange = (raw: string) => {
    setTransferReference(normalizeDigits(raw).slice(0, 4));
  };

  const handleCopyAccount = (accountNumber: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(accountNumber).catch(() => {});
    }
    showToast(`تم نسخ رقم الحساب ${accountNumber}`);
  };

  const handleReceiptSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setIsCompressing(true);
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
      setIsCompressing(false);
    }
  };

  const handleSubmitTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessNotice(false);

    if (parsedAmount < 1000 || parsedAmount > 10000000) {
      setError('يرجى إدخال مبلغ شحن يبدأ من 1,000 ج.س.');
      return;
    }
    if (!receiptImageUrl) {
      setError(
        `يرجى إرفاق صورة إشعار التحويل عبر ${activeBankInfo.appHint} لتأكيد شحن المحفظة.`
      );
      return;
    }
    if (transferReference && !/^\d{4}$/.test(transferReference)) {
      setError('في حال كتابة رقم العملية، يرجى إدخال آخر 4 أرقام فقط.');
      return;
    }

    setIsSubmitting(true);
    const res = await requestWalletTopup({
      amount: parsedAmount,
      bankMethod,
      transferReference: transferReference || undefined,
      receiptImageUrl,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? 'تعذر إرسال طلب الشحن');
      return;
    }

    setTransferReference('');
    setReceiptImageUrl('');
    setReceiptSizeKb(null);
    setSuccessNotice(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="محفظة طازج وشحن الرصيد"
    >
      <div className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="md:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                محفظة طازج وشحن الرصيد
              </h2>
              <p className="text-[11px] text-slate-500">
                اشحن محفظتك مسبقاً وادفع طلباتك بضغطة واحدة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المحفظة"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {/* Wallet Balance Summary Card */}
          <div className="rounded-2xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900 text-white p-5 space-y-2 shadow-sm">
            <div className="text-xs text-emerald-100/85">
              الرصيد المتاح في محفظتك
            </div>
            <div className="text-3xl font-bold tabular-nums tracking-tight">
              {formatSDG(walletBalance)}
            </div>
            <p className="text-[11px] text-emerald-100/80 leading-relaxed">
              يمكنك استخدام رصيد المحفظة للدفع الفوري عند إتمام أي طلب دون الحاجة لرفع إشعار مع كل عملية شراء.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed">
              {error}
            </div>
          )}

          {successNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold">تم استلام طلب شحن المحفظة</div>
                <p className="text-emerald-800/90 leading-relaxed">
                  تقوم الإدارة بمراجعة إشعار التحويل الآن، وسيُضاف المبلغ إلى رصيد محفظتك تلقائياً فور الاعتماد.
                </p>
              </div>
            </div>
          )}

          {/* Top-up Form */}
          <form onSubmit={handleSubmitTopup} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                اختر أو أدخل مبلغ الشحن (ج.س)
              </label>
              <div className="grid grid-cols-4 gap-2">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setSuccessNotice(false);
                      setAmountInput(String(amt));
                    }}
                    className={`min-h-[40px] px-2 rounded-xl border text-xs font-bold tabular-nums transition-colors ${
                      parsedAmount === amt
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {amt.toLocaleString('en-US')}
                  </button>
                ))}
              </div>
              <input
                type="text"
                inputMode="numeric"
                required
                dir="ltr"
                value={amountInput}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="مثال: 25000"
                className="w-full min-h-[46px] px-4 rounded-xl border border-slate-200 text-base font-bold text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                الحساب البنكي المحول إليه
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBankMethod('bank_khartoum')}
                  className={`min-h-[48px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    bankMethod === 'bank_khartoum'
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <Landmark className="w-4 h-4 shrink-0" />
                  <span>بنك الخرطوم (بنكك)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBankMethod('bank_omdurman')}
                  className={`min-h-[48px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    bankMethod === 'bank_omdurman'
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <Landmark className="w-4 h-4 shrink-0" />
                  <span>بنك أم درمان (أوكاش)</span>
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-[11px] font-semibold text-slate-500">
                بيانات التحويل — {activeBankInfo.bankName}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">اسم الحساب</span>
                <span className="font-bold text-slate-900">
                  {activeBankInfo.accountName}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">رقم الحساب</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-emerald-700 text-sm tabular-nums">
                    {activeBankInfo.accountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyAccount(activeBankInfo.accountNumber)}
                    className="min-h-[30px] px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-medium inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>نسخ</span>
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200/70">
                <span className="text-slate-600">المبلغ المطلوب تحويله</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatSDG(parsedAmount)}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-800">
                  صورة إشعار التحويل البنكي *
                </label>
                {receiptSizeKb !== null && (
                  <span className="text-[11px] font-medium text-emerald-700 tabular-nums">
                    مرفقة (~{receiptSizeKb} كيلوبايت)
                  </span>
                )}
              </div>

              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleReceiptSelected}
                className="hidden"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleReceiptSelected}
                className="hidden"
              />

              {receiptImageUrl ? (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-emerald-200 space-y-2.5">
                  <div className="relative rounded-lg overflow-hidden bg-white max-h-48 flex items-center justify-center">
                    <SafeImage
                      src={receiptImageUrl}
                      alt="معاينة إشعار شحن المحفظة"
                      className="w-full max-h-48 object-contain"
                    />
                    {isCompressing && (
                      <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center text-white">
                        <Loader2 className="w-5 h-5 animate-spin" />
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isCompressing}
                      onClick={() => galleryInputRef.current?.click()}
                      className="flex-1 min-h-[38px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      تغيير الصورة
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptImageUrl('');
                        setReceiptSizeKb(null);
                      }}
                      className="min-h-[38px] px-3 rounded-lg border border-rose-200 bg-white text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isCompressing}
                    onClick={() => galleryInputRef.current?.click()}
                    className="min-h-[48px] px-3 rounded-xl border border-dashed border-emerald-700/40 bg-white hover:bg-emerald-50/60 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {isCompressing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ImagePlus className="w-4 h-4" />
                    )}
                    <span>إرفاق صورة الإشعار</span>
                  </button>
                  <button
                    type="button"
                    disabled={isCompressing}
                    onClick={() => cameraInputRef.current?.click()}
                    className="min-h-[48px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                    <span>تصوير الإشعار</span>
                  </button>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-slate-700">
                  آخر 4 أرقام من رقم العملية (اختياري)
                </label>
                {transferReference.length > 0 && (
                  <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                    {transferReference.length} / 4
                  </span>
                )}
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                dir="ltr"
                value={transferReference}
                onChange={(e) => handleTransferRefChange(e.target.value)}
                placeholder="مثال: 4829"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold tracking-[0.25em] text-center tabular-nums"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isCompressing}
              className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wallet className="w-4 h-4" />
              )}
              <span>إرسال طلب شحن المحفظة</span>
            </button>
          </form>

          {/* Customer Top-Up History */}
          {myTopups.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="text-xs font-bold text-slate-800">
                سجل طلبات شحن المحفظة
              </div>
              <div className="space-y-2">
                {myTopups.map((item) => {
                  const meta = STATUS_META[item.status];
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatSDG(item.amount)}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {item.bankMethod === 'bank_omdurman'
                            ? 'بنك أم درمان (أوكاش)'
                            : 'بنك الخرطوم (بنكك)'}
                          {item.transferReference
                            ? ` · عملية ${item.transferReference}`
                            : ''}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 ${meta.className}`}
                      >
                        {item.status === 'approved' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : item.status === 'rejected' ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        <span>{meta.label}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
