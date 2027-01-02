import React, { useMemo, useState } from 'react';
import { BadgeCheck, MessageSquarePlus, Star } from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { CustomerReview, ReviewTargetType } from '../types';

interface ReviewsSectionProps {
  reviews: CustomerReview[];
  targetType: ReviewTargetType;
  targetId: string;
  shopId: string;
  defaultOpenForm?: boolean;
  onRequireLogin?: () => void;
}

const RATING_TEXT: Record<number, string> = {
  5: 'ممتاز جداً',
  4: 'جيد جداً',
  3: 'جيد',
  2: 'مقبول',
  1: 'غير مرضٍ',
};

function formatRelativeDate(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'حديثاً';
  const diffDays = Math.floor((Date.now() - ts) / 86400000);
  if (diffDays <= 0) return 'اليوم';
  if (diffDays === 1) return 'أمس';
  if (diffDays < 7) return `منذ ${diffDays} أيام`;
  return new Date(iso).toLocaleDateString('ar-SA', {
    month: 'short',
    day: 'numeric',
  });
}

export const StarRow: React.FC<{
  rating: number;
  size?: 'sm' | 'md';
}> = ({ rating, size = 'sm' }) => {
  const dim = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const rounded = Math.round(rating);
  return (
    <div
      className="inline-flex items-center gap-0.5"
      aria-label={`تقييم ${rating} من 5 نجوم`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${dim} ${
            star <= rounded
              ? 'text-amber-500 fill-amber-500'
              : 'text-slate-200 fill-slate-200'
          }`}
        />
      ))}
    </div>
  );
};

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({
  reviews,
  targetType,
  targetId,
  shopId,
  defaultOpenForm = false,
  onRequireLogin,
}) => {
  const { currentUser, addReview, products } = useTazaj();

  const [isFormOpen, setIsFormOpen] = useState(defaultOpenForm);
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const count = reviews.length;
    const avg =
      count > 0
        ? Number(
            (reviews.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(1)
          )
        : 0;
    const distribution = [5, 4, 3, 2, 1].map((stars) => {
      const matched = reviews.filter((r) => Math.round(r.rating) === stars).length;
      return {
        stars,
        count: matched,
        percent: count > 0 ? Math.round((matched / count) * 100) : 0,
      };
    });
    return { count, avg, distribution };
  }, [reviews]);

  const handleToggleForm = () => {
    if (!currentUser && onRequireLogin) {
      onRequireLogin();
      return;
    }
    setFormError(null);
    setIsFormOpen((prev) => !prev);
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!currentUser) {
      if (onRequireLogin) onRequireLogin();
      else setFormError('يرجى تسجيل الدخول لإضافة تقييمك.');
      return;
    }
    setIsSubmitting(true);
    const res = await addReview({
      targetType,
      targetId,
      shopId,
      rating,
      comment,
    });
    setIsSubmitting(false);
    if (!res.ok) {
      setFormError(res.error ?? 'تعذر نشر التقييم');
      return;
    }
    setComment('');
    setRating(5);
    setIsFormOpen(false);
  };

  const activeStarPreview = hoverRating || rating;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            تقييمات ومراجعات العملاء
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            آراء حقيقية من مستهلكي طازج
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleForm}
          className="min-h-[40px] px-3.5 rounded-xl border border-emerald-700/30 bg-emerald-50 hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          <span>{isFormOpen ? 'إلغاء' : 'أضف تقييمك'}</span>
        </button>
      </div>

      {/* Rating Breakdown Summary */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
        <div className="sm:col-span-4 flex sm:flex-col items-center sm:items-start justify-between gap-2 sm:border-l sm:border-slate-200/80 sm:pl-4">
          <div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums leading-none">
              {stats.count > 0 ? stats.avg : '—'}
              <span className="text-xs font-medium text-slate-400 mr-1">/ 5</span>
            </div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              {stats.count === 0
                ? 'لا توجد تقييمات بعد'
                : `${stats.count} ${stats.count === 1 ? 'تقييم' : 'تقييمات'}`}
            </div>
          </div>
          <StarRow rating={stats.avg} size="md" />
        </div>

        <div className="sm:col-span-8 space-y-1.5">
          {stats.distribution.map((row) => (
            <div
              key={row.stars}
              className="flex items-center gap-2 text-[11px] tabular-nums"
            >
              <span className="w-6 text-slate-600 font-medium shrink-0">
                {row.stars} ★
              </span>
              <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  style={{ width: `${row.percent}%` }}
                  className="h-full rounded-full bg-amber-500 transition-all duration-300"
                />
              </div>
              <span className="w-7 text-left text-slate-500 shrink-0">
                {row.count}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Add Review Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="p-4 rounded-xl border border-emerald-700/30 bg-emerald-50/40 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              اختر تقييمك بالنجوم:
            </span>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= activeStarPreview;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      aria-label={`${star} نجوم`}
                      className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/70 transition-colors"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          active
                            ? 'text-amber-500 fill-amber-500'
                            : 'text-slate-300 fill-slate-100'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-semibold text-emerald-800">
                {RATING_TEXT[activeStarPreview]}
              </span>
            </div>
          </div>

          <div>
            <textarea
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="اكتب رأيك بصراحة حول الطزاجة، التغليف، التقطيع أو التوصيل..."
              className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
            />
          </div>

          {formError && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {formError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
            >
              {isSubmitting ? 'جاري النشر...' : 'نشر التقييم'}
            </button>
          </div>
        </form>
      )}

      {/* Reviews List */}
      {reviews.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500 border-t border-slate-100">
          لا توجد مراجعات مسجلة حتى الآن. كن أول من يشارك تجربته!
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {reviews.map((rev) => {
            const reviewedProduct =
              targetType === 'shop' && rev.targetType === 'product'
                ? products.find((p) => p.id === rev.targetId)
                : null;
            return (
              <article key={rev.id} className="py-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-wrap">
                    <span className="text-xs font-bold text-slate-900">
                      {rev.customerName}
                    </span>
                    {rev.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                        <BadgeCheck className="w-3.5 h-3.5" />
                        <span>شراء موثق</span>
                      </span>
                    )}
                    {reviewedProduct && (
                      <span className="text-[11px] text-slate-500 truncate">
                        · {reviewedProduct.name}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {formatRelativeDate(rev.createdAt)}
                  </span>
                </div>

                <StarRow rating={rev.rating} size="sm" />

                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {rev.comment}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
