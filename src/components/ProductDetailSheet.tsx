import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Star, Store, X } from 'lucide-react';
import { ChickenProduct, MerchantShop } from '../types';
import { SafeImage } from './SafeImage';
import { CATEGORY_LABELS } from '../data/seed';
import { useTazaj } from '../context/TazajContext';
import { ReviewsSection } from './ReviewsSection';
import { formatSDG, getCustomerPrice } from '../utils/pricing';

interface ProductDetailSheetProps {
  product: ChickenProduct | null;
  shop: MerchantShop | null;
  onClose: () => void;
  onAddToCart: (product: ChickenProduct, selectedCut: string, quantity: number) => void;
  onOpenShopReviews?: (shop: MerchantShop) => void;
  onRequireLogin?: () => void;
}

export const ProductDetailSheet: React.FC<ProductDetailSheetProps> = ({
  product,
  shop,
  onClose,
  onAddToCart,
  onOpenShopReviews,
  onRequireLogin,
}) => {
  const { reviews } = useTazaj();
  const [selectedCut, setSelectedCut] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product) {
      setSelectedCut(product.cutOptions[0] ?? 'تجهيز قياسي');
      setQuantity(1);
    }
  }, [product]);

  const productReviews = useMemo(
    () =>
      product
        ? reviews.filter(
            (r) => r.targetType === 'product' && r.targetId === product.id
          )
        : [],
    [reviews, product]
  );

  const productRating = useMemo(() => {
    if (productReviews.length === 0) return null;
    const avg =
      productReviews.reduce((sum, r) => sum + r.rating, 0) /
      productReviews.length;
    return {
      avg: Number(avg.toFixed(1)),
      count: productReviews.length,
    };
  }, [productReviews]);

  if (!product) return null;

  const customerUnitPrice = getCustomerPrice(product.price);
  const totalPrice = customerUnitPrice * quantity;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div className="relative w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="md:hidden pointer-events-none absolute top-2.5 left-0 right-0 z-20 flex justify-center">
          <div className="w-10 h-1.5 bg-white/85 backdrop-blur-md rounded-full shadow-sm" />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق تفاصيل المنتج"
          className="absolute top-3 left-3 z-20 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/90 backdrop-blur-md text-slate-800 border border-slate-200/70 shadow-sm hover:bg-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex-1 overflow-y-auto overscroll-contain">
          <div className="w-full h-52 sm:h-64 bg-slate-100 overflow-hidden">
            <SafeImage
              src={product.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="p-5 space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                <span>{CATEGORY_LABELS[product.category]}</span>
                <span aria-hidden="true">·</span>
                <span>{product.weightLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 font-medium">{product.freshnessLabel}</span>
              </div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 leading-snug">
                  {product.name}
                </h2>
                {productRating && (
                  <div className="flex items-center gap-1.5 text-xs text-slate-600 mt-1 tabular-nums">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    <span className="font-bold text-slate-900">
                      {productRating.avg}
                    </span>
                    <span>({productRating.count} تقييم للمنتج)</span>
                  </div>
                )}
              </div>
              <div className="text-lg font-bold text-emerald-700 tabular-nums whitespace-nowrap shrink-0">
                {formatSDG(customerUnitPrice)}
              </div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mt-2">
              {product.description}
            </p>
          </div>

          {shop && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-emerald-700 shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {shop.name}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <span>{shop.district}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">التوصيل {shop.deliveryMinutes} د</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 text-xs font-semibold text-slate-800 tabular-nums">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                  <span>{shop.rating > 0 ? shop.rating : 'جديد'}</span>
                  {shop.reviewCount > 0 && (
                    <span className="text-slate-500 font-normal">
                      ({shop.reviewCount})
                    </span>
                  )}
                </div>
                {onOpenShopReviews && (
                  <button
                    type="button"
                    onClick={() => onOpenShopReviews(shop)}
                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-700 transition-colors"
                  >
                    آراء المحل
                  </button>
                )}
              </div>
            </div>
          )}

          <div>
            <div className="text-sm font-semibold text-slate-900 mb-2.5">
              طريقة التقطيع والتجهيز
            </div>
            <div className="grid grid-cols-2 gap-2">
              {product.cutOptions.map((cut) => {
                const active = selectedCut === cut;
                return (
                  <button
                    key={cut}
                    type="button"
                    onClick={() => setSelectedCut(cut)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors text-center ${
                      active
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {cut}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <ReviewsSection
              reviews={productReviews}
              targetType="product"
              targetId={product.id}
              shopId={product.shopId}
              onRequireLogin={onRequireLogin}
            />
          </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 bg-white flex items-center gap-3 shrink-0">
          <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="إنقاص الكمية"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-700 hover:text-slate-950"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center text-sm font-bold tabular-nums text-slate-900">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(product.stock || 20, q + 1))}
              aria-label="زيادة الكمية"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-700 hover:text-slate-950"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={!product.isAvailable || product.stock <= 0}
            onClick={() => {
              onAddToCart(product, selectedCut, quantity);
              onClose();
            }}
            className="flex-1 min-h-[48px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white text-sm font-semibold flex items-center justify-between transition-colors"
          >
            <span>إضافة إلى السلة</span>
            <span className="tabular-nums">{formatSDG(totalPrice)}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
