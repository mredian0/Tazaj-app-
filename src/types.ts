export type AccountRole = 'customer' | 'merchant' | 'admin';

export type ProductCategory = 'all' | 'whole' | 'breast' | 'wings' | 'marinated';

export type ShopStatus = 'approved' | 'pending' | 'suspended';

export type PaymentMethod = 'bank_khartoum' | 'bank_omdurman' | 'cod';

export type OrderStatus =
  | 'pending'
  | 'preparing'
  | 'on_the_way'
  | 'delivered'
  | 'cancelled';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: AccountRole;
  city: string;
  address?: string;
  shopId?: string;
}

export interface MerchantShop {
  id: string;
  ownerId: string;
  name: string;
  city: string;
  district: string;
  phone: string;
  rating: number;
  reviewCount: number;
  deliveryMinutes: number;
  status: ShopStatus;
  avatarUrl: string;
  licenseNumber: string;
  createdAt: string;
}

export interface ChickenProduct {
  id: string;
  shopId: string;
  name: string;
  category: Exclude<ProductCategory, 'all'>;
  weightLabel: string;
  price: number;
  stock: number;
  isAvailable: boolean;
  isApprovedByAdmin: boolean;
  imageUrl: string;
  description: string;
  cutOptions: string[];
  freshnessLabel: string;
}

export interface CartItem {
  productId: string;
  shopId: string;
  quantity: number;
  selectedCut: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  selectedCut: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  shopId: string;
  shopName: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  platformCommission: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'paid' | 'pending_cod' | 'pending_verification';
  transferReceiptImage?: string;
  transferReceiptName?: string;
  transferReference?: string;
  status: OrderStatus;
  createdAt: string;
}

export type ReviewTargetType = 'product' | 'shop';

export interface CustomerReview {
  id: string;
  targetType: ReviewTargetType;
  targetId: string;
  shopId: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export type NotificationKind = 'order_status' | 'payment' | 'promo';

export interface AppNotification {
  id: string;
  userId?: string;
  kind: NotificationKind;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  actionLabel?: string;
  targetSection?: 'market' | 'shops' | 'orders';
  targetCategory?: ProductCategory;
  orderId?: string;
}
