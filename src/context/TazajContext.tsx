import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AccountRole,
  AppNotification,
  CartItem,
  ChickenProduct,
  CustomerReview,
  MerchantShop,
  Order,
  OrderStatus,
  PaymentMethod,
  ReviewTargetType,
  ShopStatus,
  UserAccount,
} from '../types';
import {
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SHOPS,
  INITIAL_USERS,
  TAZAJ_IMAGES,
} from '../data/seed';

const STORAGE_KEY = 'tazaj_marketplace_state_v2';

interface PersistedState {
  users: UserAccount[];
  shops: MerchantShop[];
  products: ChickenProduct[];
  orders: Order[];
  reviews: CustomerReview[];
  notifications: AppNotification[];
  cart: CartItem[];
  currentUserId: string | null;
}

interface LoginPayload {
  emailOrPhone: string;
  password: string;
}

interface RegisterCustomerPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  city: string;
  address: string;
}

interface RegisterMerchantPayload {
  ownerName: string;
  shopName: string;
  email: string;
  phone: string;
  password: string;
  city: string;
  district: string;
  licenseNumber: string;
}

interface CheckoutPayload {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  paymentMethod: PaymentMethod;
  transferReceiptImage?: string;
  transferReceiptName?: string;
  transferReference?: string;
}

interface AddReviewPayload {
  targetType: ReviewTargetType;
  targetId: string;
  shopId: string;
  rating: number;
  comment: string;
}

interface TazajContextValue {
  users: UserAccount[];
  shops: MerchantShop[];
  products: ChickenProduct[];
  orders: Order[];
  reviews: CustomerReview[];
  notifications: AppNotification[];
  cart: CartItem[];
  currentUser: UserAccount | null;
  currentShop: MerchantShop | null;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  login: (payload: LoginPayload) => { ok: boolean; error?: string };
  quickSwitchRole: (role: AccountRole) => void;
  logout: () => void;
  registerCustomer: (payload: RegisterCustomerPayload) => { ok: boolean; error?: string };
  registerMerchant: (payload: RegisterMerchantPayload) => { ok: boolean; error?: string };
  addToCart: (product: ChickenProduct, selectedCut: string, quantity?: number) => void;
  updateCartQuantity: (productId: string, selectedCut: string, delta: number) => void;
  removeFromCart: (productId: string, selectedCut: string) => void;
  clearCart: () => void;
  placeOrder: (payload: CheckoutPayload) => { ok: boolean; createdOrders?: Order[]; error?: string };
  addReview: (payload: AddReviewPayload) => { ok: boolean; error?: string };
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  clearReadNotifications: () => void;
  addProduct: (
    shopId: string,
    data: Omit<ChickenProduct, 'id' | 'shopId' | 'isApprovedByAdmin'>
  ) => void;
  updateProduct: (productId: string, patch: Partial<ChickenProduct>) => void;
  deleteProduct: (productId: string) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  verifyOrderPayment: (orderId: string) => void;
  updateShopStatus: (shopId: string, status: ShopStatus) => void;
  toggleProductAdminApproval: (productId: string) => void;
  resetDemoData: () => void;
}

const TazajContext = createContext<TazajContextValue | null>(null);

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.products)) {
        const existingOrders = Array.isArray(parsed.orders) ? parsed.orders : [];
        const hasHistorySeed = existingOrders.some((o) => o.id === 'ord_103');
        const mergedOrders = hasHistorySeed
          ? existingOrders
          : [
              ...existingOrders,
              ...INITIAL_ORDERS.filter(
                (o) => !existingOrders.some((eo) => eo.id === o.id)
              ),
            ];
        const mergedReviews =
          Array.isArray(parsed.reviews) && parsed.reviews.length > 0
            ? parsed.reviews
            : INITIAL_REVIEWS;

        const mergedNotifications =
          Array.isArray(parsed.notifications)
            ? parsed.notifications
            : INITIAL_NOTIFICATIONS;

        const needsSudanMigration =
          Array.isArray(parsed.shops) &&
          parsed.shops.some(
            (s) =>
              (s.id === 'shop_1' && s.city === 'الرياض') ||
              (s.id === 'shop_3' && s.city === 'جدة')
          );

        if (needsSudanMigration) {
          const seedUserMap = new Map(INITIAL_USERS.map((u) => [u.id, u]));
          const seedShopMap = new Map(INITIAL_SHOPS.map((s) => [s.id, s]));
          const seedOrderMap = new Map(INITIAL_ORDERS.map((o) => [o.id, o]));
          return {
            ...parsed,
            users: parsed.users.map((u) => {
              const su = seedUserMap.get(u.id);
              return su
                ? { ...u, city: su.city, address: su.address ?? u.address, phone: su.phone }
                : u;
            }),
            shops: parsed.shops.map((s) => {
              const ss = seedShopMap.get(s.id);
              return ss
                ? { ...s, city: ss.city, district: ss.district, phone: ss.phone }
                : s;
            }),
            orders: mergedOrders.map((o) => {
              const so = seedOrderMap.get(o.id);
              return so
                ? { ...o, deliveryAddress: so.deliveryAddress, customerPhone: so.customerPhone }
                : o;
            }),
            reviews: mergedReviews,
            notifications: mergedNotifications,
          };
        }

        return {
          ...parsed,
          orders: mergedOrders,
          reviews: mergedReviews,
          notifications: mergedNotifications,
        };
      }
    }
  } catch {
    // Fallback to clean seed state
  }
  return {
    users: INITIAL_USERS,
    shops: INITIAL_SHOPS,
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    reviews: INITIAL_REVIEWS,
    notifications: INITIAL_NOTIFICATIONS,
    cart: [],
    currentUserId: null,
  };
}

export const TazajProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const currentUser =
    state.users.find((u) => u.id === state.currentUserId) ?? null;

  const currentShop =
    currentUser?.role === 'merchant' && currentUser.shopId
      ? state.shops.find((s) => s.id === currentUser.shopId) ?? null
      : null;

  const login = ({ emailOrPhone, password }: LoginPayload) => {
    const normalized = emailOrPhone.trim().toLowerCase();
    const user = state.users.find(
      (u) =>
        (u.email.toLowerCase() === normalized || u.phone === normalized) &&
        u.password === password
    );
    if (!user) {
      return {
        ok: false,
        error: 'بيانات الدخول غير صحيحة. تأكد من البريد الإلكتروني أو رقم الجوال وكلمة المرور.',
      };
    }
    setState((prev) => ({ ...prev, currentUserId: user.id }));
    showToast(`أهلاً بك ${user.name}`);
    return { ok: true };
  };

  const quickSwitchRole = (role: AccountRole) => {
    const target = state.users.find((u) => u.role === role);
    if (target) {
      setState((prev) => ({ ...prev, currentUserId: target.id }));
      const roleLabels: Record<AccountRole, string> = {
        customer: 'تم التبديل إلى حساب العميل',
        merchant: 'تم التبديل إلى حساب التاجر',
        admin: 'تم التبديل إلى لوحة إدارة طازج',
      };
      showToast(roleLabels[role]);
    }
  };

  const logout = () => {
    setState((prev) => ({ ...prev, currentUserId: null }));
    showToast('تم تسجيل الخروج بنجاح');
  };

  const registerCustomer = (payload: RegisterCustomerPayload) => {
    const exists = state.users.some(
      (u) =>
        u.email.toLowerCase() === payload.email.trim().toLowerCase() ||
        u.phone === payload.phone.trim()
    );
    if (exists) {
      return { ok: false, error: 'البريد الإلكتروني أو رقم الجوال مسجل مسبقاً.' };
    }
    const newUser: UserAccount = {
      id: `user_cust_${Date.now()}`,
      name: payload.name.trim(),
      email: payload.email.trim(),
      phone: payload.phone.trim(),
      password: payload.password,
      role: 'customer',
      city: payload.city.trim(),
      address: payload.address.trim(),
    };
    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      currentUserId: newUser.id,
    }));
    showToast('تم إنشاء حساب العميل بنجاح');
    return { ok: true };
  };

  const registerMerchant = (payload: RegisterMerchantPayload) => {
    const exists = state.users.some(
      (u) =>
        u.email.toLowerCase() === payload.email.trim().toLowerCase() ||
        u.phone === payload.phone.trim()
    );
    if (exists) {
      return { ok: false, error: 'البريد الإلكتروني أو رقم الجوال مسجل مسبقاً.' };
    }
    const shopId = `shop_${Date.now()}`;
    const userId = `user_merch_${Date.now()}`;
    const newShop: MerchantShop = {
      id: shopId,
      ownerId: userId,
      name: payload.shopName.trim(),
      city: payload.city.trim(),
      district: payload.district.trim(),
      phone: payload.phone.trim(),
      rating: 5.0,
      reviewCount: 0,
      deliveryMinutes: 40,
      status: 'pending',
      avatarUrl: TAZAJ_IMAGES.shop,
      licenseNumber: payload.licenseNumber.trim() || 'CR-NEW-2026',
      createdAt: new Date().toISOString(),
    };
    const newMerchant: UserAccount = {
      id: userId,
      name: payload.ownerName.trim(),
      email: payload.email.trim(),
      phone: payload.phone.trim(),
      password: payload.password,
      role: 'merchant',
      city: payload.city.trim(),
      shopId,
    };
    setState((prev) => ({
      ...prev,
      users: [...prev.users, newMerchant],
      shops: [...prev.shops, newShop],
      currentUserId: newMerchant.id,
    }));
    showToast('تم تسجيل متجرك! بانتظار اعتماد إدارة طازج لعرضه للعملاء.');
    return { ok: true };
  };

  const addToCart = (product: ChickenProduct, selectedCut: string, quantity = 1) => {
    setState((prev) => {
      const existingIndex = prev.cart.findIndex(
        (item) =>
          item.productId === product.id && item.selectedCut === selectedCut
      );
      let nextCart: CartItem[];
      if (existingIndex >= 0) {
        nextCart = prev.cart.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      } else {
        nextCart = [
          ...prev.cart,
          {
            productId: product.id,
            shopId: product.shopId,
            quantity,
            selectedCut,
          },
        ];
      }
      return { ...prev, cart: nextCart };
    });
    showToast(`تمت إضافة "${product.name}" إلى السلة`);
  };

  const updateCartQuantity = (
    productId: string,
    selectedCut: string,
    delta: number
  ) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart
        .map((item) =>
          item.productId === productId && item.selectedCut === selectedCut
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0),
    }));
  };

  const removeFromCart = (productId: string, selectedCut: string) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.filter(
        (item) =>
          !(item.productId === productId && item.selectedCut === selectedCut)
      ),
    }));
  };

  const clearCart = () => {
    setState((prev) => ({ ...prev, cart: [] }));
  };

  const placeOrder = (payload: CheckoutPayload) => {
    if (!currentUser || currentUser.role !== 'customer') {
      return { ok: false, error: 'يجب تسجيل الدخول بحساب عميل لإتمام الطلب.' };
    }
    if (state.cart.length === 0) {
      return { ok: false, error: 'سلة المشتريات فارغة.' };
    }

    // Group cart items by shop so each poultry shop gets its own order
    const itemsByShop = new Map<string, CartItem[]>();
    for (const item of state.cart) {
      const group = itemsByShop.get(item.shopId) ?? [];
      group.push(item);
      itemsByShop.set(item.shopId, group);
    }

    const createdOrders: Order[] = [];
    const baseNum = 1043 + state.orders.length;
    let indexOffset = 0;

    for (const [shopId, shopItems] of itemsByShop.entries()) {
      const shop = state.shops.find((s) => s.id === shopId);
      const orderItems = shopItems
        .map((ci) => {
          const prod = state.products.find((p) => p.id === ci.productId);
          if (!prod) return null;
          return {
            productId: prod.id,
            productName: prod.name,
            price: prod.price,
            quantity: ci.quantity,
            selectedCut: ci.selectedCut,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (orderItems.length === 0) continue;

      const subtotal = orderItems.reduce(
        (sum, i) => sum + i.price * i.quantity,
        0
      );
      const deliveryFee = subtotal >= 120 ? 0 : 10;
      const platformCommission = Number((subtotal * 0.1).toFixed(2));
      const total = subtotal + deliveryFee;

      createdOrders.push({
        id: `ord_${Date.now()}_${indexOffset}`,
        orderNumber: `TZ-${baseNum + indexOffset}`,
        customerId: currentUser.id,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        deliveryAddress: payload.deliveryAddress,
        shopId,
        shopName: shop?.name ?? 'متجر طازج',
        items: orderItems,
        subtotal,
        deliveryFee,
        platformCommission,
        total,
        paymentMethod: payload.paymentMethod,
        paymentStatus:
          payload.paymentMethod === 'cod'
            ? 'pending_cod'
            : 'pending_verification',
        transferReceiptImage: payload.transferReceiptImage,
        transferReceiptName: payload.transferReceiptName,
        transferReference: payload.transferReference,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      indexOffset += 1;
    }

    // Deduct stock and save orders
    setState((prev) => {
      const updatedProducts = prev.products.map((prod) => {
        const boughtQty = prev.cart
          .filter((ci) => ci.productId === prod.id)
          .reduce((s, ci) => s + ci.quantity, 0);
        if (boughtQty === 0) return prod;
        const nextStock = Math.max(0, prod.stock - boughtQty);
        return {
          ...prod,
          stock: nextStock,
          isAvailable: nextStock > 0 ? prod.isAvailable : false,
        };
      });

      const orderNotifications: AppNotification[] = createdOrders.map((ord) => ({
        id: `notif_ord_${ord.id}`,
        userId: ord.customerId,
        kind: 'order_status',
        title: `تم استلام طلبك #${ord.orderNumber}`,
        message: `تم إرسال طلبك إلى ${ord.shopName} بمبلغ ${ord.total} ج.س، ويمكنك متابعته خطوة بخطوة.`,
        createdAt: new Date().toISOString(),
        isRead: false,
        actionLabel: 'تتبع الطلب الآن',
        targetSection: 'orders',
        orderId: ord.id,
      }));

      return {
        ...prev,
        products: updatedProducts,
        orders: [...createdOrders, ...prev.orders],
        notifications: [...orderNotifications, ...prev.notifications],
        cart: [],
      };
    });

    showToast('تم تأكيد طلبك والدفع بنجاح');
    return { ok: true, createdOrders };
  };

  const addProduct = (
    shopId: string,
    data: Omit<ChickenProduct, 'id' | 'shopId' | 'isApprovedByAdmin'>
  ) => {
    const newProd: ChickenProduct = {
      ...data,
      id: `prod_${Date.now()}`,
      shopId,
      isApprovedByAdmin: true,
    };
    setState((prev) => ({
      ...prev,
      products: [newProd, ...prev.products],
    }));
    showToast('تمت إضافة المنتج للسوق بنجاح');
  };

  const updateProduct = (productId: string, patch: Partial<ChickenProduct>) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId ? { ...p, ...patch } : p
      ),
    }));
    showToast('تم تحديث بيانات المنتج');
  };

  const deleteProduct = (productId: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== productId),
      cart: prev.cart.filter((c) => c.productId !== productId),
    }));
    showToast('تم حذف المنتج');
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    setState((prev) => {
      const targetOrder = prev.orders.find((o) => o.id === orderId);
      const nextOrders = prev.orders.map((o) =>
        o.id === orderId ? { ...o, status } : o
      );

      if (!targetOrder || targetOrder.status === status) {
        return { ...prev, orders: nextOrders };
      }

      const statusCopy: Record<
        OrderStatus,
        { title: string; message: string }
      > = {
        pending: {
          title: `تم استلام طلبك #${targetOrder.orderNumber}`,
          message: `طلبك لدى ${targetOrder.shopName} بانتظار بدء التجهيز.`,
        },
        preparing: {
          title: `بدأ تجهيز طلبك #${targetOrder.orderNumber}`,
          message: `يقوم ${targetOrder.shopName} الآن بتقطيع وتغليف الدجاج الطازج مبرداً.`,
        },
        on_the_way: {
          title: `طلبك #${targetOrder.orderNumber} في الطريق إليك`,
          message: `انطلق مندوب التوصيل المبرد من ${targetOrder.shopName} نحو عنوانك.`,
        },
        delivered: {
          title: `تم تسليم طلبك #${targetOrder.orderNumber}`,
          message: `وصل طلبك من ${targetOrder.shopName} بنجاح. صحة وعافية! يمكنك تقييم تجربتك الآن.`,
        },
        cancelled: {
          title: `تم إلغاء الطلب #${targetOrder.orderNumber}`,
          message: `تم تحديث حالة طلبك لدى ${targetOrder.shopName} إلى ملغي.`,
        },
      };

      const info = statusCopy[status];
      const newNotif: AppNotification = {
        id: `notif_status_${orderId}_${Date.now()}`,
        userId: targetOrder.customerId,
        kind: 'order_status',
        title: info.title,
        message: info.message,
        createdAt: new Date().toISOString(),
        isRead: false,
        actionLabel: 'تتبع على الخريطة',
        targetSection: 'orders',
        orderId: targetOrder.id,
      };

      return {
        ...prev,
        orders: nextOrders,
        notifications: [newNotif, ...prev.notifications],
      };
    });
    showToast('تم تحديث حالة الطلب');
  };

  const verifyOrderPayment = (orderId: string) => {
    setState((prev) => {
      const targetOrder = prev.orders.find((o) => o.id === orderId);
      const nextOrders = prev.orders.map((o) =>
        o.id === orderId ? { ...o, paymentStatus: 'paid' as const } : o
      );

      if (!targetOrder || targetOrder.paymentStatus === 'paid') {
        return { ...prev, orders: nextOrders };
      }

      const bankLabel =
        targetOrder.paymentMethod === 'bank_omdurman'
          ? 'بنك أم درمان أوكاش'
          : 'بنك الخرطوم بنكك';
      const newNotif: AppNotification = {
        id: `notif_pay_${orderId}_${Date.now()}`,
        userId: targetOrder.customerId,
        kind: 'payment',
        title: `تم تأكيد التحويل للطلب #${targetOrder.orderNumber}`,
        message: `تمت مطابقة إشعار ${bankLabel} بمبلغ ${targetOrder.total} ج.س واعتماد الدفع بنجاح.`,
        createdAt: new Date().toISOString(),
        isRead: false,
        actionLabel: 'عرض الطلب',
        targetSection: 'orders',
        orderId: targetOrder.id,
      };

      return {
        ...prev,
        orders: nextOrders,
        notifications: [newNotif, ...prev.notifications],
      };
    });
    showToast('تم تأكيد استلام التحويل البنكي');
  };

  const updateShopStatus = (shopId: string, status: ShopStatus) => {
    setState((prev) => ({
      ...prev,
      shops: prev.shops.map((s) =>
        s.id === shopId ? { ...s, status } : s
      ),
    }));
    const labels: Record<ShopStatus, string> = {
      approved: 'تم اعتماد المحل في سوق طازج',
      pending: 'تم تحويل المحل لقائمة الانتظار',
      suspended: 'تم تعليق نشاط المحل',
    };
    showToast(labels[status]);
  };

  const toggleProductAdminApproval = (productId: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId
          ? { ...p, isApprovedByAdmin: !p.isApprovedByAdmin }
          : p
      ),
    }));
    showToast('تم تحديث حالة اعتماد المنتج');
  };

  const addReview = (
    payload: AddReviewPayload
  ): { ok: boolean; error?: string } => {
    if (!currentUser) {
      return { ok: false, error: 'يرجى تسجيل الدخول لإضافة تقييمك ومراجعتك.' };
    }
    const cleanComment = payload.comment.trim();
    if (payload.rating < 1 || payload.rating > 5) {
      return { ok: false, error: 'يرجى اختيار عدد النجوم من 1 إلى 5.' };
    }
    if (cleanComment.length < 4) {
      return { ok: false, error: 'يرجى كتابة تعليق مختصر لا يقل عن 4 أحرف.' };
    }

    const verifiedPurchase = state.orders.some((o) => {
      if (o.customerId !== currentUser.id || o.status === 'cancelled') return false;
      if (payload.targetType === 'shop') {
        return o.shopId === payload.shopId;
      }
      return o.items.some((item) => item.productId === payload.targetId);
    });

    const newReview: CustomerReview = {
      id: `rev_${Date.now()}`,
      targetType: payload.targetType,
      targetId: payload.targetId,
      shopId: payload.shopId,
      customerId: currentUser.id,
      customerName: currentUser.name,
      rating: Math.round(payload.rating),
      comment: cleanComment,
      verifiedPurchase,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => {
      const nextReviews = [newReview, ...prev.reviews];
      const shopScopedReviews = nextReviews.filter(
        (r) => r.shopId === payload.shopId
      );
      const updatedShops = prev.shops.map((s) => {
        if (s.id !== payload.shopId) return s;
        if (shopScopedReviews.length === 0) return s;
        const avg =
          shopScopedReviews.reduce((sum, r) => sum + r.rating, 0) /
          shopScopedReviews.length;
        return {
          ...s,
          rating: Number(avg.toFixed(1)),
          reviewCount: shopScopedReviews.length,
        };
      });

      return {
        ...prev,
        reviews: nextReviews,
        shops: updatedShops,
      };
    });

    showToast('شكراً لك! تم نشر تقييمك بنجاح');
    return { ok: true };
  };

  const markNotificationRead = (notificationId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, isRead: true } : n
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        !n.userId || n.userId === currentUser?.id ? { ...n, isRead: true } : n
      ),
    }));
    showToast('تم تحديد جميع الإشعارات كمقروءة');
  };

  const clearReadNotifications = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.filter(
        (n) =>
          !n.isRead ||
          (n.userId !== undefined && n.userId !== currentUser?.id)
      ),
    }));
    showToast('تم مسح الإشعارات المقروءة');
  };

  const resetDemoData = () => {
    const fresh: PersistedState = {
      users: INITIAL_USERS,
      shops: INITIAL_SHOPS,
      products: INITIAL_PRODUCTS,
      orders: INITIAL_ORDERS,
      reviews: INITIAL_REVIEWS,
      notifications: INITIAL_NOTIFICATIONS,
      cart: [],
      currentUserId: 'user_cust_1',
    };
    setState(fresh);
    showToast('تمت استعادة البيانات الافتراضية');
  };

  return (
    <TazajContext.Provider
      value={{
        users: state.users,
        shops: state.shops,
        products: state.products,
        orders: state.orders,
        reviews: state.reviews,
        notifications: state.notifications,
        cart: state.cart,
        currentUser,
        currentShop,
        toastMessage,
        showToast,
        login,
        quickSwitchRole,
        logout,
        registerCustomer,
        registerMerchant,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        placeOrder,
        addReview,
        markNotificationRead,
        markAllNotificationsRead,
        clearReadNotifications,
        addProduct,
        updateProduct,
        deleteProduct,
        updateOrderStatus,
        verifyOrderPayment,
        updateShopStatus,
        toggleProductAdminApproval,
        resetDemoData,
      }}
    >
      {children}
    </TazajContext.Provider>
  );
};

export function useTazaj() {
  const ctx = useContext(TazajContext);
  if (!ctx) {
    throw new Error('useTazaj must be used within TazajProvider');
  }
  return ctx;
}
