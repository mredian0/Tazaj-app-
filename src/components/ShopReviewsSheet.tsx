import React, { useMemo } from 'react';
import { Clock, MapPin, ShieldCheck, Store, X } from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { MerchantShop } from '../types';
import { ReviewsSection } from './ReviewsSection';
import { SafeImage } from './SafeImage';

interface ShopReviewsSheetProps {
  shop: MerchantShop | null;
  defaultOpenForm?: boolean;
  onClose: () => void;
  onBrowseShopProducts?: (shopId: string) => void;
  onRequireLogin?: () => void;
}

export const ShopReviewsSheet: React.FC<ShopReviewsSheetProps> = ({
  shop,
  defaultOpenForm = false,
  onClose,
  onBrowseShopProducts,
  onRequireLogin,
}) => {
  const { reviews } = useTazaj();

  const shopReviews = useMemo(
    () => (shop ? reviews.filter((r) => r.shopId === shop.id) : []),
    [reviews, shop]
  );

  if (!shop) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`تقييمات ${shop.name}`}
    >
      <div className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="md:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 shrink-0">
              <SafeImage
                src={shop.avatarUrl}
                alt={shop.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {shop.name}
              </h2>
              <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                <MapPin className="w-3 h-3 text-slate-400" />
                <span>
                  {shop.city} - {shop.district}
                </span>
                <span aria-hidden="true">·</span>
                <Clock className="w-3 h-3 text-slate-400" />
                <span className="tabular-nums">{shop.deliveryMinutes} دقيقة</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق تقييمات المحل"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/70 rounded-xl px-3.5 py-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              متجر مرخص ومعتمد في سوق طازج
              {shop.licenseNumber ? ` · ترخيص ${shop.licenseNumber}` : ''}
            </span>
          </div>

          <ReviewsSection
            reviews={shopReviews}
            targetType="shop"
            targetId={shop.id}
            shopId={shop.id}
            defaultOpenForm={defaultOpenForm}
            onRequireLogin={onRequireLogin}
          />
        </div>

        {/* Footer CTA */}
        {onBrowseShopProducts && (
          <div className="p-4 border-t border-slate-100 bg-white flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-xs font-medium text-slate-700"
            >
              إغلاق
            </button>
            <button
              type="button"
              onClick={() => {
                onBrowseShopProducts(shop.id);
                onClose();
              }}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Store className="w-4 h-4" />
              <span>تصفح منتجات {shop.name}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
