/// <reference types="google.maps" />
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map,
  MapMouseEvent,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { MerchantShop, Order } from '../types';
import {
  LatLngPoint,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPlaceUrl,
  calculateDistanceKm,
  formatCoordinates,
  getCityCenter,
  isValidCoordinatePair,
  requestCurrentPosition,
  resolveOrderDeliveryCoordinates,
  resolveShopCoordinates,
} from '../utils/geo';

const GOOGLE_MAPS_API_KEY = (
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
).trim();

const DEMO_MAP_ID = 'DEMO_MAP_ID';
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

export function hasGoogleMapsKey(): boolean {
  return GOOGLE_MAPS_API_KEY.length > 0;
}

export const GoogleMapsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  if (!GOOGLE_MAPS_API_KEY) {
    return <>{children}</>;
  }

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      language="ar"
      region="SD"
      libraries={['marker']}
    >
      {children}
    </APIProvider>
  );
};

interface LocationPickerMapProps {
  value: LatLngPoint | null;
  onChange: (coords: LatLngPoint) => void;
  defaultCity?: string;
  label?: string;
  helperText?: string;
  pinVariant?: 'shop' | 'customer';
  heightClassName?: string;
}

export const LocationPickerMap: React.FC<LocationPickerMapProps> = ({
  value,
  onChange,
  defaultCity,
  label = 'تحديد الموقع الفعلي على خريطة قوقل',
  helperText = 'اضغط على زر "تحديد موقعي الحالي" أو انقر مباشرة على الخريطة لوضع الدبوس بدقة.',
  pinVariant = 'customer',
  heightClassName = 'h-56 sm:h-64',
}) => {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [cameraCenter, setCameraCenter] = useState<LatLngPoint>(
    value ?? getCityCenter(defaultCity)
  );
  const [zoom, setZoom] = useState<number>(value ? 15 : 13);

  useEffect(() => {
    if (value) {
      setCameraCenter(value);
      setZoom(15);
    }
  }, [value?.lat, value?.lng]);

  useEffect(() => {
    if (!value && defaultCity) {
      setCameraCenter(getCityCenter(defaultCity));
    }
  }, [defaultCity, value]);

  const handleUseCurrentLocation = async () => {
    setGeoError(null);
    setLocating(true);
    try {
      const coords = await requestCurrentPosition();
      onChange(coords);
      setCameraCenter(coords);
      setZoom(16);
    } catch (err) {
      setGeoError(
        err instanceof Error ? err.message : 'تعذر الحصول على الموقع الحالي.'
      );
    } finally {
      setLocating(false);
    }
  };

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;
      if (!latLng) return;
      const next = {
        lat: Number(latLng.lat.toFixed(6)),
        lng: Number(latLng.lng.toFixed(6)),
      };
      setGeoError(null);
      onChange(next);
    },
    [onChange]
  );

  const pinColors =
    pinVariant === 'shop'
      ? { background: '#047857', borderColor: '#064e3b', glyphColor: '#ffffff' }
      : { background: '#0f172a', borderColor: '#020617', glyphColor: '#ffffff' };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-emerald-700" />
          <span>{label}</span>
        </span>
        <button
          type="button"
          disabled={locating}
          onClick={() => void handleUseCurrentLocation()}
          className="min-h-[36px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
        >
          {locating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Crosshair className="w-3.5 h-3.5" />
          )}
          <span>تحديد موقعي الحالي (GPS)</span>
        </button>
      </div>

      {geoError && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] leading-relaxed">
          {geoError}
        </div>
      )}

      {hasGoogleMapsKey() ? (
        <div
          className={`w-full ${heightClassName} rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative`}
        >
          <Map
            mapId={DEMO_MAP_ID}
            center={cameraCenter}
            zoom={zoom}
            onCameraChanged={(ev) => {
              setCameraCenter(ev.detail.center);
              setZoom(ev.detail.zoom);
            }}
            onClick={handleMapClick}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={false}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={{ width: '100%', height: '100%' }}
          >
            {value && (
              <AdvancedMarker
                position={value}
                title={pinVariant === 'shop' ? 'موقع محل الدواجن' : 'موقع التوصيل'}
              >
                <Pin
                  background={pinColors.background}
                  borderColor={pinColors.borderColor}
                  glyphColor={pinColors.glyphColor}
                />
              </AdvancedMarker>
            )}
          </Map>
        </div>
      ) : (
        <div className="p-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-2">
          <p className="text-xs text-slate-600">
            خريطة قوقل غير مفعلة حالياً (مفتاح الخرائط غير متوفر). يمكنك استخدام زر تحديد الموقع الحالي (GPS) أعلاه لحفظ الإحداثيات.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>{helperText}</span>
        {value ? (
          <span
            dir="ltr"
            className="font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg tabular-nums"
          >
            {formatCoordinates(value.lat, value.lng)}
          </span>
        ) : (
          <span className="text-amber-700 font-medium">
            لم يتم تثبيت إحداثيات الموقع بعد
          </span>
        )}
      </div>
    </div>
  );
};

interface RouteLineOverlayProps {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
}

const RouteLineOverlay: React.FC<RouteLineOverlayProps> = ({
  originLat,
  originLng,
  destLat,
  destLng,
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');
  const polylineRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map || !mapsLib || !coreLib) return;

    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    const line = new mapsLib.Polyline({
      path: [
        { lat: originLat, lng: originLng },
        { lat: destLat, lng: destLng },
      ],
      geodesic: true,
      strokeColor: '#047857',
      strokeOpacity: 0.78,
      strokeWeight: 3.5,
    });
    line.setMap(map);
    polylineRef.current = line;

    const bounds = new coreLib.LatLngBounds();
    bounds.extend({ lat: originLat, lng: originLng });
    bounds.extend({ lat: destLat, lng: destLng });
    map.fitBounds(bounds, 56);

    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, [map, mapsLib, coreLib, originLat, originLng, destLat, destLng]);

  return null;
};

interface DeliveryRouteMapProps {
  order: Order;
  shop?: MerchantShop | null;
  courierProgress?: number;
  selectedPin?: 'shop' | 'courier' | 'home';
  onSelectPin?: (pin: 'shop' | 'courier' | 'home') => void;
  heightClassName?: string;
}

export const DeliveryRouteMap: React.FC<DeliveryRouteMapProps> = ({
  order,
  shop,
  courierProgress = 0,
  selectedPin = 'home',
  onSelectPin,
  heightClassName = 'h-60 sm:h-72',
}) => {
  const shopPoint = resolveShopCoordinates(shop);
  const customerPoint = resolveOrderDeliveryCoordinates(order, shop?.city);
  const distanceKm = calculateDistanceKm(shopPoint, customerPoint);

  const [shopMarkerRef, shopMarker] = useAdvancedMarkerRef();
  const [homeMarkerRef, homeMarker] = useAdvancedMarkerRef();
  const [courierMarkerRef, courierMarker] = useAdvancedMarkerRef();

  const showCourier = order.status === 'on_the_way';
  const clampedProgress = Math.max(0.05, Math.min(0.95, courierProgress));
  const courierPoint: LatLngPoint = {
    lat:
      shopPoint.lat +
      (customerPoint.lat - shopPoint.lat) * clampedProgress,
    lng:
      shopPoint.lng +
      (customerPoint.lng - shopPoint.lng) * clampedProgress,
  };

  const directionsUrl = buildGoogleMapsDirectionsUrl(shopPoint, customerPoint);
  const customerPlaceUrl = buildGoogleMapsPlaceUrl(
    customerPoint.lat,
    customerPoint.lng
  );
  const shopPlaceUrl = buildGoogleMapsPlaceUrl(shopPoint.lat, shopPoint.lng);

  return (
    <div className="space-y-2.5">
      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-100 relative">
        {hasGoogleMapsKey() ? (
          <div className={`w-full ${heightClassName}`}>
            <Map
              mapId={DEMO_MAP_ID}
              defaultCenter={customerPoint}
              defaultZoom={13}
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              style={{ width: '100%', height: '100%' }}
            >
              <RouteLineOverlay
                originLat={shopPoint.lat}
                originLng={shopPoint.lng}
                destLat={customerPoint.lat}
                destLng={customerPoint.lng}
              />

              <AdvancedMarker
                ref={shopMarkerRef}
                position={{ lat: shopPoint.lat, lng: shopPoint.lng }}
                title={`محل الدواجن: ${order.shopName}`}
                onClick={() => onSelectPin?.('shop')}
              >
                <Pin
                  background="#047857"
                  borderColor="#064e3b"
                  glyphColor="#ffffff"
                  scale={selectedPin === 'shop' ? 1.25 : 1.05}
                />
              </AdvancedMarker>

              <AdvancedMarker
                ref={homeMarkerRef}
                position={{ lat: customerPoint.lat, lng: customerPoint.lng }}
                title={`موقع العميل: ${order.customerName}`}
                onClick={() => onSelectPin?.('home')}
              >
                <Pin
                  background="#0f172a"
                  borderColor="#020617"
                  glyphColor="#ffffff"
                  scale={selectedPin === 'home' ? 1.25 : 1.05}
                />
              </AdvancedMarker>

              {showCourier && (
                <AdvancedMarker
                  ref={courierMarkerRef}
                  position={courierPoint}
                  title="مندوب التوصيل المبرد"
                  onClick={() => onSelectPin?.('courier')}
                >
                  <div className="w-8 h-8 rounded-full bg-emerald-700 border-2 border-white shadow-md flex items-center justify-center text-white">
                    <Truck className="w-4 h-4" />
                  </div>
                </AdvancedMarker>
              )}

              {selectedPin === 'shop' && shopMarker && (
                <InfoWindow
                  anchor={shopMarker}
                  onCloseClick={() => onSelectPin?.('home')}
                >
                  <div className="text-right space-y-1 p-0.5 max-w-[200px]">
                    <div className="text-xs font-bold text-slate-900">
                      {order.shopName}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {shop ? `${shop.city} - ${shop.district}` : 'محل الدواجن'}
                    </div>
                    <div className="text-[10px] text-emerald-700 font-medium">
                      {shopPoint.isExact
                        ? 'موقع المحل المثبت على الخريطة'
                        : 'موقع تقريبي حسب المدينة'}
                    </div>
                  </div>
                </InfoWindow>
              )}

              {selectedPin === 'home' && homeMarker && (
                <InfoWindow
                  anchor={homeMarker}
                  onCloseClick={() => onSelectPin?.('shop')}
                >
                  <div className="text-right space-y-1 p-0.5 max-w-[210px]">
                    <div className="text-xs font-bold text-slate-900">
                      موقع العميل: {order.customerName}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {order.deliveryAddress}
                    </div>
                    <div className="text-[10px] text-emerald-700 font-medium">
                      {customerPoint.isExact
                        ? 'الموقع الفعلي المحدد من العميل'
                        : 'موقع تقريبي (لم يحدد العميل GPS)'}
                    </div>
                  </div>
                </InfoWindow>
              )}

              {selectedPin === 'courier' && showCourier && courierMarker && (
                <InfoWindow
                  anchor={courierMarker}
                  onCloseClick={() => onSelectPin?.('home')}
                >
                  <div className="text-right space-y-0.5 p-0.5">
                    <div className="text-xs font-bold text-emerald-800">
                      المندوب في الطريق إليك
                    </div>
                    <div className="text-[11px] text-slate-600">
                      المسافة الكلية ~{distanceKm} كم
                    </div>
                  </div>
                </InfoWindow>
              )}
            </Map>
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-600 space-y-2">
            <p>تعذر تحميل خريطة قوقل لعدم توفر مفتاح الخرائط.</p>
          </div>
        )}
      </div>

      {/* Location Status & External Navigation Links */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-lg border font-medium ${
              shopPoint.isExact
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            المحل: {shopPoint.isExact ? 'موقع دقيق' : 'موقع المدينة'}
          </span>
          <span
            className={`px-2.5 py-1 rounded-lg border font-medium ${
              customerPoint.isExact
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            العميل: {customerPoint.isExact ? 'موقع فعلي (GPS)' : 'تقريبي'}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold tabular-nums">
            المسافة ~{distanceKm} كم
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={shopPlaceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1"
          >
            <Store className="w-3 h-3 text-emerald-700" />
            <span>موقع المحل</span>
          </a>
          <a
            href={customerPlaceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1"
          >
            <MapPin className="w-3 h-3 text-slate-900" />
            <span>موقع العميل</span>
          </a>
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[34px] px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1.5"
          >
            <Navigation className="w-3 h-3" />
            <span>فتح المسار في خرائط قوقل</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
};

interface ShopMarkerItemProps {
  shop: MerchantShop;
  isSelected: boolean;
  customerPoint: LatLngPoint | null;
  onSelect: (shop: MerchantShop) => void;
  onBrowseProducts: (shopId: string) => void;
}

const ShopMarkerItem: React.FC<ShopMarkerItemProps> = ({
  shop,
  isSelected,
  customerPoint,
  onSelect,
  onBrowseProducts,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const pos = resolveShopCoordinates(shop);
  const distKm = customerPoint ? calculateDistanceKm(customerPoint, pos) : null;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: pos.lat, lng: pos.lng }}
        title={shop.name}
        onClick={() => onSelect(shop)}
      >
        <Pin
          background={isSelected ? '#0f172a' : '#047857'}
          borderColor={isSelected ? '#020617' : '#064e3b'}
          glyphColor="#ffffff"
          scale={isSelected ? 1.25 : 1.05}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => onSelect(shop)}>
          <div className="text-right space-y-1.5 p-1 max-w-[220px]">
            <div className="text-xs font-bold text-slate-900">{shop.name}</div>
            <div className="text-[11px] text-slate-600">
              {shop.city} - {shop.district}
            </div>
            <div className="text-[11px] text-emerald-700 font-medium tabular-nums">
              {distKm !== null
                ? `يبعد عنك ~${distKm} كم`
                : pos.isExact
                ? 'موقع المحل المثبت'
                : 'موقع تقريبي حسب المدينة'}
            </div>
            <button
              type="button"
              onClick={() => onBrowseProducts(shop.id)}
              className="w-full mt-1 py-1.5 px-2.5 rounded-lg bg-emerald-700 text-white text-[11px] font-semibold"
            >
              عرض منتجات المحل
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface ShopsExplorerMapProps {
  shops: MerchantShop[];
  customerPoint: LatLngPoint | null;
  onBrowseShopProducts: (shopId: string) => void;
}

export const ShopsExplorerMap: React.FC<ShopsExplorerMapProps> = ({
  shops,
  customerPoint,
  onBrowseShopProducts,
}) => {
  const [selectedShopId, setSelectedShopId] = useState<string | null>(
    shops[0]?.id ?? null
  );

  const initialCenter = customerPoint
    ? customerPoint
    : shops[0]
    ? resolveShopCoordinates(shops[0])
    : getCityCenter('الخرطوم');

  if (!hasGoogleMapsKey()) {
    return null;
  }

  return (
    <div className="w-full h-72 sm:h-80 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
      <Map
        mapId={DEMO_MAP_ID}
        defaultCenter={initialCenter}
        defaultZoom={12}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ width: '100%', height: '100%' }}
      >
        {customerPoint && (
          <AdvancedMarker position={customerPoint} title="موقعك الحالي">
            <Pin
              background="#0f172a"
              borderColor="#020617"
              glyphColor="#ffffff"
              scale={1.15}
            />
          </AdvancedMarker>
        )}

        {shops.map((shop) => (
          <ShopMarkerItem
            key={shop.id}
            shop={shop}
            isSelected={selectedShopId === shop.id}
            customerPoint={customerPoint}
            onSelect={(s) =>
              setSelectedShopId((prev) => (prev === s.id ? null : s.id))
            }
            onBrowseProducts={onBrowseShopProducts}
          />
        ))}
      </Map>
    </div>
  );
};

interface OrderLocationModalProps {
  order: Order | null;
  shop?: MerchantShop | null;
  onClose: () => void;
}

export const OrderLocationModal: React.FC<OrderLocationModalProps> = ({
  order,
  shop,
  onClose,
}) => {
  const [selectedPin, setSelectedPin] = useState<'shop' | 'courier' | 'home'>(
    'home'
  );

  if (!order) return null;

  const hasExactCustomer = isValidCoordinatePair(
    order.deliveryLat,
    order.deliveryLng
  );
  const hasExactShop = isValidCoordinatePair(shop?.lat, shop?.lng);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`موقع توصيل الطلب ${order.orderNumber}`}
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-2xl bg-white rounded-t-3xl md:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900 tabular-nums">
              خريطة موقع العميل والمحل — طلب #{order.orderNumber}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {order.customerName} · {order.deliveryAddress}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الخريطة"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
              <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-emerald-700" />
                <span>محل الدواجن: {order.shopName}</span>
              </div>
              <div className="text-slate-600">
                {shop ? `${shop.city} - ${shop.district}` : ''}
              </div>
              <div className="text-[11px] font-medium text-emerald-800">
                {hasExactShop
                  ? `GPS: ${formatCoordinates(shop!.lat!, shop!.lng!)}`
                  : 'لم يحدد المحل إحداثيات GPS بعد (يظهر مركز المدينة)'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-900" />
                <span>موقع العميل: {order.customerName}</span>
              </div>
              <div className="text-slate-600 truncate">{order.deliveryAddress}</div>
              <div className="text-[11px] font-medium text-slate-700">
                {hasExactCustomer
                  ? `GPS: ${formatCoordinates(order.deliveryLat!, order.deliveryLng!)}`
                  : 'لم يشارك العميل إحداثيات GPS (يظهر موقع المدينة)'}
              </div>
            </div>
          </div>

          <DeliveryRouteMap
            order={order}
            shop={shop}
            selectedPin={selectedPin}
            onSelectPin={setSelectedPin}
            heightClassName="h-64 sm:h-72"
          />
        </div>
      </div>
    </div>
  );
};
