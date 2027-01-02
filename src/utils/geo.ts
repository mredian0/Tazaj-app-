import { MerchantShop, Order } from '../types';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export const SUDAN_CITY_CENTERS: Record<string, LatLngPoint> = {
  الخرطوم: { lat: 15.5007, lng: 32.5599 },
  بحري: { lat: 15.6365, lng: 32.5364 },
  امدرمان: { lat: 15.6445, lng: 32.4777 },
};

export const DEFAULT_KHARTOUM_CENTER: LatLngPoint = SUDAN_CITY_CENTERS['الخرطوم'];

export function getCityCenter(city?: string): LatLngPoint {
  if (!city) return DEFAULT_KHARTOUM_CENTER;
  return SUDAN_CITY_CENTERS[city.trim()] ?? DEFAULT_KHARTOUM_CENTER;
}

export function isValidCoordinatePair(lat?: unknown, lng?: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function resolveShopCoordinates(shop?: Pick<MerchantShop, 'city' | 'lat' | 'lng'> | null): LatLngPoint & {
  isExact: boolean;
} {
  if (shop && isValidCoordinatePair(shop.lat, shop.lng)) {
    return { lat: shop.lat as number, lng: shop.lng as number, isExact: true };
  }
  const fallback = getCityCenter(shop?.city);
  return { ...fallback, isExact: false };
}

export function resolveOrderDeliveryCoordinates(
  order?: Pick<Order, 'deliveryLat' | 'deliveryLng'> | null,
  fallbackCity?: string
): LatLngPoint & { isExact: boolean } {
  if (order && isValidCoordinatePair(order.deliveryLat, order.deliveryLng)) {
    return {
      lat: order.deliveryLat as number,
      lng: order.deliveryLng as number,
      isExact: true,
    };
  }
  const center = getCityCenter(fallbackCity);
  // Slight visual offset from shop city center when order has no pinned GPS yet
  return {
    lat: Number((center.lat + 0.018).toFixed(5)),
    lng: Number((center.lng - 0.016).toFixed(5)),
    isExact: false,
  };
}

export function calculateDistanceKm(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Number((earthRadiusKm * c).toFixed(1));
}

export function formatCoordinates(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

export function buildGoogleMapsPlaceUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function buildGoogleMapsDirectionsUrl(
  origin: LatLngPoint,
  destination: LatLngPoint
): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}&destination=${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}&travelmode=driving`;
}

export function requestCurrentPosition(): Promise<LatLngPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('المتصفح أو الجهاز لا يدعم تحديد الموقع الجغرافي (GPS).'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              'تم رفض إذن الوصول للموقع. يرجى تفعيل الموقع (GPS) أو تحديد النقطة يدوياً بالنقر على الخريطة.'
            )
          );
        } else if (err.code === err.TIMEOUT) {
          reject(
            new Error(
              'انتهت مهلة تحديد الموقع. تأكد من تفعيل GPS أو انقر مباشرة على الخريطة.'
            )
          );
        } else {
          reject(
            new Error(
              'تعذر تحديد موقعك الفعلي تلقائياً. يمكنك النقر على الخريطة لتثبيت الدبوس يدوياً.'
            )
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 30000,
      }
    );
  });
}
