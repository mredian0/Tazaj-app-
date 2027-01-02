import React, { useMemo, useState } from 'react';
import { BarChart3, TrendingDown, TrendingUp } from 'lucide-react';
import { Order } from '../types';
import { formatSDG } from '../utils/pricing';

interface SalesAnalyticsChartProps {
  orders: Order[];
  mode: 'merchant' | 'admin';
  title?: string;
  subtitle?: string;
}

type TimeframeMode = 'daily' | 'weekly';
type MetricFocus = 'sales' | 'orders';

interface ChartBucket {
  key: string;
  shortLabel: string;
  fullLabel: string;
  sales: number;
  commission: number;
  ordersCount: number;
}

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatArabicDayMonth(date: Date): string {
  return `${date.getDate()} ${ARABIC_MONTHS[date.getMonth()]}`;
}

function getNiceMax(rawMax: number, minFloor: number): number {
  if (rawMax <= 0) return minFloor;
  if (rawMax <= 4) return 4;
  if (rawMax <= 10) return Math.ceil(rawMax / 2) * 2;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const step = magnitude / 2;
  return Math.max(minFloor, Math.ceil((rawMax * 1.12) / step) * step);
}

export const SalesAnalyticsChart: React.FC<SalesAnalyticsChartProps> = ({
  orders,
  mode,
  title = 'إحصائيات المبيعات والطلبات',
  subtitle = 'تحليل تفاعلي للأداء اليومي والأسبوعي',
}) => {
  const [timeframe, setTimeframe] = useState<TimeframeMode>('daily');
  const [metric, setMetric] = useState<MetricFocus>('sales');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const validOrders = useMemo(
    () => orders.filter((o) => o.status !== 'cancelled'),
    [orders]
  );

  const buckets: ChartBucket[] = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0
    );

    if (timeframe === 'daily') {
      const result: ChartBucket[] = [];
      for (let offset = 6; offset >= 0; offset -= 1) {
        const d = new Date(todayStart);
        d.setDate(todayStart.getDate() - offset);
        const key = toLocalDateKey(d);
        const dayOrders = validOrders.filter((o) => {
          const od = new Date(o.createdAt);
          return !Number.isNaN(od.getTime()) && toLocalDateKey(od) === key;
        });

        const sales = dayOrders.reduce(
          (sum, o) => sum + (mode === 'merchant' ? o.subtotal : o.total),
          0
        );
        const commission = dayOrders.reduce(
          (sum, o) => sum + o.platformCommission,
          0
        );

        const weekday = ARABIC_WEEKDAYS[d.getDay()];
        const shortLabel =
          offset === 0 ? 'اليوم' : offset === 1 ? 'أمس' : weekday;
        const fullLabel = `${shortLabel} · ${formatArabicDayMonth(d)}`;

        result.push({
          key,
          shortLabel,
          fullLabel,
          sales: Math.round(sales),
          commission: Number(commission.toFixed(1)),
          ordersCount: dayOrders.length,
        });
      }
      return result;
    }

    // Weekly: last 4 rolling 7-day windows
    const weekLabels = [
      'قبل 3 أسابيع',
      'قبل أسبوعين',
      'الأسبوع الماضي',
      'هذا الأسبوع',
    ];
    const result: ChartBucket[] = [];
    for (let w = 3; w >= 0; w -= 1) {
      const endDate = new Date(todayStart);
      endDate.setDate(todayStart.getDate() - w * 7);
      const endTs = endDate.getTime() + 86400000 - 1;

      const startDate = new Date(endDate);
      startDate.setDate(endDate.getDate() - 6);
      const startTs = startDate.getTime();

      const weekOrders = validOrders.filter((o) => {
        const ts = new Date(o.createdAt).getTime();
        return !Number.isNaN(ts) && ts >= startTs && ts <= endTs;
      });

      const sales = weekOrders.reduce(
        (sum, o) => sum + (mode === 'merchant' ? o.subtotal : o.total),
        0
      );
      const commission = weekOrders.reduce(
        (sum, o) => sum + o.platformCommission,
        0
      );

      const labelIdx = 3 - w;
      const shortLabel = weekLabels[labelIdx];
      const fullLabel = `${shortLabel} (${formatArabicDayMonth(startDate)} – ${formatArabicDayMonth(endDate)})`;

      result.push({
        key: `week-${w}`,
        shortLabel,
        fullLabel,
        sales: Math.round(sales),
        commission: Number(commission.toFixed(1)),
        ordersCount: weekOrders.length,
      });
    }
    return result;
  }, [validOrders, timeframe, mode]);

  const activeIdx =
    selectedIndex !== null && selectedIndex >= 0 && selectedIndex < buckets.length
      ? selectedIndex
      : buckets.length - 1;

  const selectedBucket = buckets[activeIdx];
  const prevBucket = activeIdx > 0 ? buckets[activeIdx - 1] : null;

  const totalPeriodSales = useMemo(
    () => buckets.reduce((sum, b) => sum + b.sales, 0),
    [buckets]
  );

  const totalPeriodOrders = useMemo(
    () => buckets.reduce((sum, b) => sum + b.ordersCount, 0),
    [buckets]
  );

  const totalPeriodCommission = useMemo(
    () =>
      Number(buckets.reduce((sum, b) => sum + b.commission, 0).toFixed(1)),
    [buckets]
  );

  const peakBucket = useMemo(() => {
    return buckets.reduce((best, cur) => {
      const bestVal = metric === 'sales' ? best.sales : best.ordersCount;
      const curVal = metric === 'sales' ? cur.sales : cur.ordersCount;
      return curVal > bestVal ? cur : best;
    }, buckets[0]);
  }, [buckets, metric]);

  const maxSales = Math.max(...buckets.map((b) => b.sales), 0);
  const maxOrders = Math.max(...buckets.map((b) => b.ordersCount), 0);
  const nicePrimaryMax =
    metric === 'sales' ? getNiceMax(maxSales, 100) : getNiceMax(maxOrders, 4);
  const niceSecondaryMax =
    metric === 'sales' ? getNiceMax(maxOrders, 4) : getNiceMax(maxSales, 100);

  const yTicks = [
    nicePrimaryMax,
    Math.round((nicePrimaryMax * 2) / 3),
    Math.round(nicePrimaryMax / 3),
    0,
  ];

  // Build SVG coordinates for secondary trend curve (in 0..100 SVG coordinate box)
  const secondaryPoints = useMemo(() => {
    const count = buckets.length;
    return buckets.map((b, i) => {
      const val = metric === 'sales' ? b.ordersCount : b.sales;
      const x = ((i + 0.5) / count) * 100;
      const ratio = niceSecondaryMax > 0 ? val / niceSecondaryMax : 0;
      const y = 100 - Math.min(1, Math.max(0, ratio)) * 88 - 6;
      return { x, y, val };
    });
  }, [buckets, metric, niceSecondaryMax]);

  const polylinePath = secondaryPoints
    .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
    .join(' ');

  const growthPercent = useMemo(() => {
    if (!prevBucket || !selectedBucket) return null;
    const prevVal =
      metric === 'sales' ? prevBucket.sales : prevBucket.ordersCount;
    const curVal =
      metric === 'sales' ? selectedBucket.sales : selectedBucket.ordersCount;
    if (prevVal === 0) return curVal > 0 ? 100 : 0;
    return Math.round(((curVal - prevVal) / prevVal) * 100);
  }, [prevBucket, selectedBucket, metric]);

  const handleTimeframeSwitch = (next: TimeframeMode) => {
    setTimeframe(next);
    setSelectedIndex(null);
  };

  return (
    <section
      aria-label={title}
      className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-4"
    >
      {/* Header & Interactive Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Timeframe Toggle */}
          <div
            role="group"
            aria-label="الفترة الزمنية"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            <button
              type="button"
              onClick={() => handleTimeframeSwitch('daily')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                timeframe === 'daily'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              يومي (7 أيام)
            </button>
            <button
              type="button"
              onClick={() => handleTimeframeSwitch('weekly')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                timeframe === 'weekly'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              أسبوعي (4 أسابيع)
            </button>
          </div>

          {/* Metric Toggle */}
          <div
            role="group"
            aria-label="المؤشر الأساسي"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            <button
              type="button"
              onClick={() => setMetric('sales')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                metric === 'sales'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              المبيعات (ج.س)
            </button>
            <button
              type="button"
              onClick={() => setMetric('orders')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                metric === 'orders'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              عدد الطلبات
            </button>
          </div>
        </div>
      </div>

      {/* Period Summary Strip */}
      <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-100">
        <div>
          <div className="text-[11px] text-slate-500">
            {timeframe === 'daily'
              ? 'مبيعات آخر 7 أيام'
              : 'مبيعات آخر 4 أسابيع'}
          </div>
          <div className="text-base sm:text-lg font-bold text-slate-900 tabular-nums mt-0.5">
            {formatSDG(totalPeriodSales)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">
            {timeframe === 'daily'
              ? 'طلبات آخر 7 أيام'
              : 'طلبات آخر 4 أسابيع'}
          </div>
          <div className="text-base sm:text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
            {totalPeriodOrders} طلب
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">
            {mode === 'admin'
              ? 'رسوم طازج في الفترة'
              : timeframe === 'daily'
              ? 'أعلى يوم أداءً'
              : 'أعلى أسبوع أداءً'}
          </div>
          <div className="text-sm sm:text-base font-bold text-slate-900 tabular-nums mt-0.5 truncate">
            {mode === 'admin'
              ? formatSDG(totalPeriodCommission)
              : peakBucket?.shortLabel ?? '—'}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-3 h-3 rounded-sm inline-block ${
                metric === 'sales' ? 'bg-emerald-700' : 'bg-slate-900'
              }`}
            />
            <span className="font-medium text-slate-700">
              {metric === 'sales' ? 'الأعمدة: المبيعات (ج.س)' : 'الأعمدة: عدد الطلبات'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className={`w-4 h-0.5 inline-block rounded-full ${
                metric === 'sales' ? 'bg-amber-600' : 'bg-emerald-700'
              }`}
            />
            <span className="font-medium text-slate-700">
              {metric === 'sales' ? 'المؤشر الخطي: الطلبات' : 'المؤشر الخطي: المبيعات'}
            </span>
          </div>
        </div>
        <span>اضغط على أي عمود لعرض التفاصيل</span>
      </div>

      {/* Interactive Bar + Line Chart */}
      <div className="pt-2">
        <div className="flex items-stretch gap-2 sm:gap-3" dir="ltr">
          {/* Y-Axis Scale */}
          <div className="w-10 sm:w-12 h-48 sm:h-56 flex flex-col justify-between items-end pr-1 text-[10px] sm:text-[11px] text-slate-400 tabular-nums select-none shrink-0">
            {yTicks.map((tick, idx) => (
              <span key={`${tick}-${idx}`}>{tick}</span>
            ))}
          </div>

          {/* Plot Canvas */}
          <div className="flex-1 min-w-0">
            <div className="relative h-48 sm:h-56 border-b border-slate-200">
              {/* Horizontal Grid Lines */}
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                {yTicks.map((_, idx) => (
                  <div
                    key={idx}
                    className={`w-full ${
                      idx < yTicks.length - 1
                        ? 'border-t border-dashed border-slate-200/80'
                        : ''
                    }`}
                  />
                ))}
              </div>

              {/* Bars */}
              <div
                className={`relative z-10 h-full grid gap-1.5 sm:gap-3 items-end px-1 ${
                  buckets.length === 7 ? 'grid-cols-7' : 'grid-cols-4'
                }`}
              >
                {buckets.map((bucket, idx) => {
                  const value =
                    metric === 'sales' ? bucket.sales : bucket.ordersCount;
                  const heightPct =
                    nicePrimaryMax > 0
                      ? Math.max(value > 0 ? 6 : 2, (value / nicePrimaryMax) * 90)
                      : 2;
                  const isActive = idx === activeIdx;

                  return (
                    <button
                      key={bucket.key}
                      type="button"
                      onClick={() => setSelectedIndex(idx)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onFocus={() => setSelectedIndex(idx)}
                      aria-label={`${bucket.fullLabel}: ${bucket.sales} ج.س و ${bucket.ordersCount} طلب`}
                      aria-pressed={isActive}
                      className="group h-full min-h-[44px] flex flex-col justify-end items-center focus:outline-none cursor-pointer"
                    >
                      <span
                        className={`text-[10px] sm:text-[11px] font-bold tabular-nums mb-1 transition-opacity ${
                          isActive
                            ? 'opacity-100 text-slate-900'
                            : 'opacity-0 sm:group-hover:opacity-100 text-slate-500'
                        }`}
                      >
                        {value}
                      </span>
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[38px] sm:max-w-[48px] rounded-t-lg transition-all duration-300 ${
                          value === 0
                            ? isActive
                              ? 'bg-slate-300'
                              : 'bg-slate-200/80'
                            : metric === 'sales'
                            ? isActive
                              ? 'bg-emerald-700 ring-2 ring-emerald-700/20'
                              : 'bg-emerald-600/75 group-hover:bg-emerald-700'
                            : isActive
                            ? 'bg-slate-900 ring-2 ring-slate-900/20'
                            : 'bg-slate-700/75 group-hover:bg-slate-900'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Secondary Metric Trend Polyline */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute inset-0 w-full h-full pointer-events-none z-20"
              >
                <polyline
                  fill="none"
                  stroke={metric === 'sales' ? '#d97706' : '#047857'}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  points={polylinePath}
                />
              </svg>

              {/* Secondary Metric Node Markers */}
              <div className="absolute inset-0 pointer-events-none z-20">
                {secondaryPoints.map((pt, idx) => {
                  const isActive = idx === activeIdx;
                  return (
                    <span
                      key={buckets[idx].key}
                      style={{
                        left: `${pt.x}%`,
                        top: `${pt.y}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white transition-transform ${
                        metric === 'sales' ? 'bg-amber-600' : 'bg-emerald-700'
                      } ${isActive ? 'w-3 h-3 scale-110 shadow-sm' : 'w-2 h-2'}`}
                    />
                  );
                })}
              </div>
            </div>

            {/* X-Axis Labels */}
            <div
              className={`grid gap-1.5 sm:gap-3 pt-2 px-1 ${
                buckets.length === 7 ? 'grid-cols-7' : 'grid-cols-4'
              }`}
            >
              {buckets.map((bucket, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={`${bucket.key}-label`}
                    type="button"
                    dir="rtl"
                    onClick={() => setSelectedIndex(idx)}
                    className={`text-[10px] sm:text-xs text-center truncate py-0.5 rounded transition-colors ${
                      isActive
                        ? 'font-bold text-emerald-700'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {bucket.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Selected Period Interactive Detail Inspector */}
      {selectedBucket && (
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-slate-900">
              {selectedBucket.fullLabel}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
              {growthPercent === null ? (
                <span>بداية النطاق الزمني المعروض</span>
              ) : growthPercent > 0 ? (
                <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>+{growthPercent}% مقارنة بالفترة السابقة</span>
                </span>
              ) : growthPercent < 0 ? (
                <span className="text-rose-600 font-semibold inline-flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span>{growthPercent}% مقارنة بالفترة السابقة</span>
                </span>
              ) : (
                <span>ثبات في الأداء مقارنة بالفترة السابقة</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs tabular-nums">
            <div>
              <div className="text-slate-500">المبيعات</div>
              <div className="font-bold text-slate-900 text-sm">
                {formatSDG(selectedBucket.sales)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">الطلبات</div>
              <div className="font-bold text-emerald-700 text-sm">
                {selectedBucket.ordersCount} طلب
              </div>
            </div>
            <div>
              <div className="text-slate-500">
                {mode === 'admin' ? 'رسوم طازج الثابتة' : 'متوسط الطلب'}
              </div>
              <div className="font-bold text-slate-900 text-sm">
                {mode === 'admin'
                  ? formatSDG(selectedBucket.commission)
                  : selectedBucket.ordersCount > 0
                  ? formatSDG(Math.round(selectedBucket.sales / selectedBucket.ordersCount))
                  : formatSDG(0)}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
