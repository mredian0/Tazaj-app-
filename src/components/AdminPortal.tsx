import React, { useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
  FileImage,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { useTazaj } from '../context/TazajContext';
import { CATEGORY_LABELS } from '../data/seed';
import { Order, OrderStatus } from '../types';
import { SafeImage } from './SafeImage';
import { SalesAnalyticsChart } from './SalesAnalyticsChart';

interface AdminPortalProps {
  activeTab: 'shops' | 'products' | 'orders';
  onTabChange: (tab: 'shops' | 'products' | 'orders') => void;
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
    updateShopStatus,
    toggleProductAdminApproval,
    verifyOrderPayment,
  } = useTazaj();

  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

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
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              لوحة تحكم إدارة طازج
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              اعتماد محلات الدجاج، مراقبة جودة المنتجات والأسعار، ومتابعة طلبات السوق
            </p>
          </div>
        </div>
      </div>

      {/* 4-column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">حجم مبيعات السوق</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {totalSales} ج.س
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">عمولة طازج (10%)</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {totalCommission.toFixed(1)} ج.س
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
        subtitle="أداء جميع محلات طازج على المستوى اليومي والأسبوعي مع العمولة"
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
          محلات الدجاج ({shops.length})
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
      </div>

      {activeTab === 'shops' && (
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
                      {shop.city} - {shop.district} · {shop.licenseNumber}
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

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <div className="text-xs text-slate-500 tabular-nums">
                  جوال: {shop.phone}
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
      )}

      {activeTab === 'products' && (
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
                        {prod.price} ج.س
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
      )}

      {activeTab === 'orders' && (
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
                    {order.paymentMethod === 'bank_khartoum'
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
                  <span className="font-bold text-slate-900">{order.total} ج.س</span>
                </div>
                <div>
                  <span className="text-slate-500">العمولة: </span>
                  <span className="font-bold text-emerald-700">
                    {order.platformCommission.toFixed(1)} ج.س
                  </span>
                </div>
                {order.transferReference && (
                  <div>
                    <span className="text-slate-500">رقم العملية: </span>
                    <span className="font-bold text-slate-900">
                      {order.transferReference}
                    </span>
                  </div>
                )}
                {order.transferReceiptImage && (
                  <button
                    type="button"
                    onClick={() => setReceiptOrder(order)}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <FileImage className="w-3.5 h-3.5 text-emerald-700" />
                    <span>إشعار التحويل</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {receiptOrder && receiptOrder.transferReceiptImage && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="مراجعة إشعار التحويل البنكي"
        >
          <div className="w-full md:max-w-md bg-white rounded-t-3xl md:rounded-2xl shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 tabular-nums">
                  إشعار تحويل — طلب #{receiptOrder.orderNumber}
                </h3>
                <div className="text-xs text-slate-500">
                  {receiptOrder.paymentMethod === 'bank_omdurman'
                    ? 'بنك أم درمان أوكاش · حساب 1851869 · طازج لتوصيل الطلبات'
                    : 'بنك الخرطوم · حساب 1960696 · طازج لتوصيل الطلبات'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                aria-label="إغلاق"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="rounded-xl bg-slate-100 border border-slate-200 overflow-hidden">
                <img
                  src={receiptOrder.transferReceiptImage}
                  alt="صورة إشعار التحويل البنكي"
                  className="w-full max-h-80 object-contain"
                />
              </div>
              <div className="text-xs text-slate-600 flex items-center justify-between">
                <span>المبلغ المطلوب:</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {receiptOrder.total} ج.س
                </span>
              </div>
              {receiptOrder.transferReference && (
                <div className="text-xs text-slate-600 flex items-center justify-between">
                  <span>رقم العملية (آخر 4 أرقام):</span>
                  <span className="font-bold text-slate-900 tabular-nums tracking-wider">
                    {receiptOrder.transferReference}
                  </span>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-xs font-medium text-slate-700"
              >
                إغلاق
              </button>
              {receiptOrder.paymentStatus !== 'paid' && (
                <button
                  type="button"
                  onClick={() => {
                    verifyOrderPayment(receiptOrder.id);
                    setReceiptOrder(null);
                  }}
                  className="flex-1 min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                >
                  تأكيد استلام التحويل
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
