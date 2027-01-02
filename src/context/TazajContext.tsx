import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  setDoc,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from '../firebase';
import {
  AppNotification,
  CartItem,
  ChickenProduct,
  CustomerReview,
  MerchantShop,
  Order,
  OrderStatus,
  PaymentMethod,
  ProductCategory,
  PromoBanner,
  ReviewTargetType,
  ShopStatus,
  UserAccount,
  WalletTopup,
  WalletTopupBank,
} from '../types';
import {
  DEMO_ACCOUNTS,
  DEMO_TRIAL_PRODUCT,
  DEMO_TRIAL_SHOP,
  DemoRoleKey,
  DemoSandboxState,
  TAZAJ_IMAGES,
  createDefaultPromoBanners,
  createInitialDemoSandboxState,
} from '../data/seed';
import { formatSDG, TAZAJ_SERVICE_FEE } from '../utils/pricing';
import { isSafeImageSrc } from '../utils/imageCompression';
import { isValidCoordinatePair } from '../utils/geo';

const CART_STORAGE_PREFIX = 'tazaj_cart_v1_';
const PENDING_REG_PREFIX = 'tazaj_pending_reg_v1_';
const DEMO_ROLE_STORAGE_KEY = 'tazaj_demo_role_v1';
const DEMO_SANDBOX_STORAGE_KEY = 'tazaj_demo_sandbox_v1';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

interface PendingRegistration {
  role: 'customer' | 'merchant';
  name: string;
  email: string;
  phone: string;
  city: string;
  address?: string;
  shopName?: string;
  district?: string;
  licenseNumber?: string;
  lat?: number;
  lng?: number;
}

export interface PendingOtpRegistration extends PendingRegistration {
  password: string;
}

interface LoginPayload {
  email: string;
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
  licenseNumber?: string;
  lat?: number;
  lng?: number;
}

interface CompleteProfilePayload {
  role: 'customer' | 'merchant';
  name: string;
  phone: string;
  city: string;
  address?: string;
  shopName?: string;
  district?: string;
  licenseNumber?: string;
  lat?: number;
  lng?: number;
}

interface CheckoutPayload {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryLat?: number;
  deliveryLng?: number;
  paymentMethod: PaymentMethod;
  transferReference?: string;
  receiptImageUrl?: string;
}

interface AddReviewPayload {
  targetType: ReviewTargetType;
  targetId: string;
  shopId: string;
  rating: number;
  comment: string;
}

interface RequestWalletTopupPayload {
  amount: number;
  bankMethod: WalletTopupBank;
  transferReference?: string;
  receiptImageUrl?: string;
}

interface AddBannerPayload {
  imageUrl: string;
  title?: string;
  targetCategory?: ProductCategory;
  targetSection?: 'market' | 'shops';
  isActive?: boolean;
}

type UpdateBannerPayload = Partial<
  Pick<
    PromoBanner,
    'imageUrl' | 'title' | 'targetCategory' | 'targetSection' | 'isActive' | 'displayOrder'
  >
>;

interface ActionResult {
  ok: boolean;
  error?: string;
  needsVerification?: boolean;
  needsOtp?: boolean;
  notConfigured?: boolean;
}

interface TazajContextValue {
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  needsEmailVerification: boolean;
  needsProfileSetup: boolean;
  pendingOtp: PendingOtpRegistration | null;
  shops: MerchantShop[];
  products: ChickenProduct[];
  orders: Order[];
  reviews: CustomerReview[];
  notifications: AppNotification[];
  walletTopups: WalletTopup[];
  banners: PromoBanner[];
  walletBalance: number;
  cart: CartItem[];
  currentUser: UserAccount | null;
  currentShop: MerchantShop | null;
  isDemoSession: boolean;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  login: (payload: LoginPayload) => Promise<ActionResult>;
  loginDemoAccount: (role: DemoRoleKey) => Promise<ActionResult>;
  resetDemoData: () => void;
  logout: () => Promise<void>;
  registerCustomer: (payload: RegisterCustomerPayload) => Promise<ActionResult>;
  registerMerchant: (payload: RegisterMerchantPayload) => Promise<ActionResult>;
  verifyOtpAndCompleteRegistration: (code: string) => Promise<ActionResult>;
  resendOtpCode: () => Promise<ActionResult>;
  cancelOtpStep: () => void;
  completeUserProfile: (payload: CompleteProfilePayload) => Promise<ActionResult>;
  resendVerificationEmail: () => Promise<ActionResult>;
  refreshVerificationStatus: () => Promise<ActionResult>;
  addToCart: (product: ChickenProduct, selectedCut: string, quantity?: number) => void;
  updateCartQuantity: (productId: string, selectedCut: string, delta: number) => void;
  removeFromCart: (productId: string, selectedCut: string) => void;
  clearCart: () => void;
  placeOrder: (
    payload: CheckoutPayload
  ) => Promise<{ ok: boolean; createdOrders?: Order[]; error?: string }>;
  addReview: (payload: AddReviewPayload) => Promise<ActionResult>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  clearReadNotifications: () => Promise<void>;
  addProduct: (
    shopId: string,
    data: Omit<ChickenProduct, 'id' | 'shopId' | 'ownerId' | 'isApprovedByAdmin'>
  ) => Promise<void>;
  updateProduct: (productId: string, patch: Partial<ChickenProduct>) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  verifyOrderPayment: (orderId: string) => Promise<void>;
  updateShopStatus: (shopId: string, status: ShopStatus) => Promise<void>;
  updateShopLocation: (shopId: string, lat: number, lng: number) => Promise<void>;
  toggleProductAdminApproval: (productId: string) => Promise<void>;
  requestWalletTopup: (payload: RequestWalletTopupPayload) => Promise<ActionResult>;
  reviewWalletTopup: (
    topupId: string,
    decision: 'approved' | 'rejected'
  ) => Promise<void>;
  addBanner: (payload: AddBannerPayload) => Promise<ActionResult>;
  updateBanner: (bannerId: string, patch: UpdateBannerPayload) => Promise<ActionResult>;
  deleteBanner: (bannerId: string) => Promise<void>;
  seedDefaultBanners: () => Promise<void>;
}

const TazajContext = createContext<TazajContextValue | null>(null);

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function mapAuthErrorToArabic(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/user-disabled':
      return 'تم تعطيل هذا الحساب من قبل الإدارة.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل مسبقاً. يمكنك تسجيل الدخول مباشرة.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة، يجب أن تتكون من 6 أحرف على الأقل.';
    case 'auth/too-many-requests':
      return 'تم إجراء محاولات كثيرة، يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
    case 'auth/operation-not-allowed':
      return 'يرجى تفعيل خيار البريد الإلكتروني وكلمة المرور من لوحة تحكم Firebase (Authentication → Sign-in method → Email/Password) ليتمكن المستخدمون الجدد من التسجيل واستلام رسالة التحقق على البريد.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بالإنترنت. تحقق من الشبكة وحاول مجدداً.';
    default:
      return code
        ? `حدث خطأ أثناء المصادقة (${code}). يرجى المحاولة مرة أخرى.`
        : 'حدث خطأ أثناء المصادقة. يرجى المحاولة مرة أخرى.';
  }
}

export const TazajProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [needsProfileSetup, setNeedsProfileSetup] = useState(false);
  const [pendingOtp, setPendingOtp] = useState<PendingOtpRegistration | null>(null);
  const [remoteUser, setRemoteUser] = useState<UserAccount | null>(null);
  const skipAuthLoadRef = useRef(false);

  const [demoRole, setDemoRole] = useState<DemoRoleKey | null>(() => {
    try {
      const saved = localStorage.getItem(DEMO_ROLE_STORAGE_KEY);
      if (saved === 'customer' || saved === 'merchant' || saved === 'admin') {
        return saved;
      }
    } catch {
      // Ignore storage error
    }
    return null;
  });

  const [demoSandbox, setDemoSandbox] = useState<DemoSandboxState>(() => {
    try {
      const raw = localStorage.getItem(DEMO_SANDBOX_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DemoSandboxState>;
        if (
          parsed &&
          Array.isArray(parsed.shops) &&
          Array.isArray(parsed.products) &&
          Array.isArray(parsed.orders)
        ) {
          const fallback = createInitialDemoSandboxState();
          return {
            customerWalletBalance:
              typeof parsed.customerWalletBalance === 'number'
                ? parsed.customerWalletBalance
                : fallback.customerWalletBalance,
            shops: parsed.shops,
            products: parsed.products,
            orders: parsed.orders,
            reviews: Array.isArray(parsed.reviews) ? parsed.reviews : fallback.reviews,
            notifications: Array.isArray(parsed.notifications)
              ? parsed.notifications
              : fallback.notifications,
            walletTopups: Array.isArray(parsed.walletTopups)
              ? parsed.walletTopups
              : fallback.walletTopups,
            banners: Array.isArray(parsed.banners)
              ? parsed.banners
              : fallback.banners,
          };
        }
      }
    } catch {
      // Ignore storage parse error
    }
    return createInitialDemoSandboxState();
  });

  const [rawShops, setRawShops] = useState<MerchantShop[]>([]);
  const [ownShop, setOwnShop] = useState<MerchantShop | null>(null);
  const [rawProducts, setRawProducts] = useState<ChickenProduct[]>([]);
  const [rawOrders, setRawOrders] = useState<Order[]>([]);
  const [rawReviews, setRawReviews] = useState<CustomerReview[]>([]);
  const [rawNotifications, setRawNotifications] = useState<AppNotification[]>([]);
  const [rawWalletTopups, setRawWalletTopups] = useState<WalletTopup[]>([]);
  const [rawBanners, setRawBanners] = useState<PromoBanner[]>([]);
  const [liveWalletBalance, setLiveWalletBalance] = useState<number | null>(null);
  const [demoWalletSpent, setDemoWalletSpent] = useState<number>(0);
  const [demoOrders, setDemoOrders] = useState<Order[]>([]);
  const [demoReviews, setDemoReviews] = useState<CustomerReview[]>([]);
  const [demoNotifications, setDemoNotifications] = useState<AppNotification[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isDemoSession = demoRole !== null;

  const currentUser = useMemo<UserAccount | null>(() => {
    if (demoRole) {
      const base = DEMO_ACCOUNTS[demoRole].account;
      if (demoRole === 'customer') {
        return { ...base, walletBalance: demoSandbox.customerWalletBalance };
      }
      return base;
    }
    return remoteUser;
  }, [demoRole, demoSandbox.customerWalletBalance, remoteUser]);

  useEffect(() => {
    try {
      if (demoRole) {
        localStorage.setItem(DEMO_ROLE_STORAGE_KEY, demoRole);
      } else {
        localStorage.removeItem(DEMO_ROLE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [demoRole]);

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_SANDBOX_STORAGE_KEY, JSON.stringify(demoSandbox));
    } catch {
      // Ignore storage quota errors
    }
  }, [demoSandbox]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Persist cart per authenticated user locally
  const cartKey = `${CART_STORAGE_PREFIX}${currentUser?.id ?? 'guest'}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(cartKey);
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        setCart(Array.isArray(parsed) ? parsed : []);
      } else {
        setCart([]);
      }
    } catch {
      setCart([]);
    }
  }, [cartKey]);

  useEffect(() => {
    try {
      localStorage.setItem(cartKey, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart, cartKey]);

  const flushPendingRegistration = useCallback(
    async (fbUser: FirebaseUser, reg: PendingRegistration): Promise<UserAccount> => {
      const uid = fbUser.uid;
      const batch = writeBatch(db);
      const cleanName = reg.name.trim().slice(0, 80);
      const cleanCity = (reg.city || 'الخرطوم').trim().slice(0, 50);
      const cleanPhone = reg.phone.trim().slice(0, 30);
      const cleanEmail = (fbUser.email || reg.email).trim().slice(0, 150);

      let shopId: string | undefined;
      if (reg.role === 'merchant') {
        shopId = makeDocId('shop');
        const shopRef = doc(db, 'shops', shopId);
        const shopDocData: Record<string, unknown> = {
          id: shopId,
          ownerId: uid,
          name: (reg.shopName || cleanName).trim().slice(0, 100),
          city: cleanCity,
          district: (reg.district || 'وسط المدينة').trim().slice(0, 80),
          businessPhone: cleanPhone,
          rating: 0,
          reviewCount: 0,
          deliveryMinutes: 40,
          status: 'pending',
          avatarUrl: TAZAJ_IMAGES.shop,
          licenseNumber: (reg.licenseNumber || '').trim().slice(0, 60),
          createdAt: serverTimestamp(),
        };
        if (isValidCoordinatePair(reg.lat, reg.lng)) {
          shopDocData.lat = Number(reg.lat);
          shopDocData.lng = Number(reg.lng);
        }
        batch.set(shopRef, shopDocData);
      }

      const userPublicPayload: Record<string, unknown> = {
        id: uid,
        name: cleanName,
        role: reg.role,
        city: cleanCity,
        createdAt: serverTimestamp(),
      };
      if (shopId) {
        userPublicPayload.shopId = shopId;
      }

      batch.set(doc(db, 'users', uid), userPublicPayload);

      const contactPayload: Record<string, unknown> = {
        email: cleanEmail,
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      };
      if (reg.address && reg.address.trim()) {
        contactPayload.address = reg.address.trim().slice(0, 250);
      }
      batch.set(doc(db, 'users', uid, 'private', 'contact'), contactPayload);

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
      }

      localStorage.removeItem(`${PENDING_REG_PREFIX}${uid}`);

      return {
        id: uid,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: reg.role,
        city: cleanCity,
        address: reg.address?.trim() || undefined,
        shopId,
      };
    },
    []
  );

  const loadUserContextFromFirestore = useCallback(
    async (fbUser: FirebaseUser) => {
      const isAdminEmail = fbUser.email?.toLowerCase() === ADMIN_EMAIL;
      if (isAdminEmail && !fbUser.emailVerified) {
        setNeedsEmailVerification(true);
        setNeedsProfileSetup(false);
        setRemoteUser(null);
        setAuthReady(true);
        return;
      }

      setNeedsEmailVerification(false);
      const uid = fbUser.uid;

      let isAdminUser =
        fbUser.email?.toLowerCase() === ADMIN_EMAIL && fbUser.emailVerified;

      if (!isAdminUser) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', uid));
          if (adminSnap.exists()) {
            isAdminUser = true;
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `admins/${uid}`);
        }
      }

      let userSnapData: Record<string, unknown> | null = null;
      try {
        const userSnap = await getDoc(doc(db, 'users', uid));
        if (userSnap.exists()) {
          userSnapData = userSnap.data() as Record<string, unknown>;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }

      let contactData: Record<string, unknown> | null = null;
      if (userSnapData) {
        try {
          const contactSnap = await getDoc(
            doc(db, 'users', uid, 'private', 'contact')
          );
          if (contactSnap.exists()) {
            contactData = contactSnap.data() as Record<string, unknown>;
          }
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.GET,
            `users/${uid}/private/contact`
          );
        }
      }

      // Check pending registration saved prior to email verification
      if (!userSnapData) {
        const pendingRaw = localStorage.getItem(`${PENDING_REG_PREFIX}${uid}`);
        if (pendingRaw && !isAdminUser) {
          try {
            const parsed = JSON.parse(pendingRaw) as PendingRegistration;
            const createdAccount = await flushPendingRegistration(fbUser, parsed);
            setRemoteUser(createdAccount);
            setNeedsProfileSetup(false);
            setAuthReady(true);
            return;
          } catch {
            localStorage.removeItem(`${PENDING_REG_PREFIX}${uid}`);
          }
        }
      }

      if (isAdminUser) {
        setRemoteUser({
          id: uid,
          name:
            (userSnapData?.name as string) ||
            fbUser.displayName ||
            'إدارة منصة طازج',
          email: fbUser.email || ADMIN_EMAIL,
          phone: (contactData?.phone as string) || '',
          role: 'admin',
          city: (userSnapData?.city as string) || 'الخرطوم',
          address: (contactData?.address as string) || undefined,
        });
        setNeedsProfileSetup(false);
        setAuthReady(true);
        return;
      }

      if (userSnapData) {
        const role =
          userSnapData.role === 'merchant' ? 'merchant' : 'customer';
        setRemoteUser({
          id: uid,
          name: String(userSnapData.name || fbUser.displayName || 'مستخدم طازج'),
          email: String(contactData?.email || fbUser.email || ''),
          phone: String(contactData?.phone || ''),
          role,
          city: String(userSnapData.city || 'الخرطوم'),
          address: contactData?.address ? String(contactData.address) : undefined,
          shopId: userSnapData.shopId ? String(userSnapData.shopId) : undefined,
          walletBalance: Number(userSnapData.walletBalance ?? 0) || 0,
        });
        setLiveWalletBalance(Number(userSnapData.walletBalance ?? 0) || 0);
        setNeedsProfileSetup(false);
        setAuthReady(true);
        return;
      }

      setRemoteUser(null);
      setNeedsProfileSetup(true);
      setAuthReady(true);
    },
    [flushPendingRegistration]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      if (skipAuthLoadRef.current) {
        return;
      }
      if (!fbUser) {
        setRemoteUser(null);
        setNeedsEmailVerification(false);
        setNeedsProfileSetup(false);
        setRawShops([]);
        setOwnShop(null);
        setRawProducts([]);
        setRawOrders([]);
        setRawReviews([]);
        setRawNotifications([]);
        setRawWalletTopups([]);
        setRawBanners([]);
        setLiveWalletBalance(null);
        setDemoWalletSpent(0);
        setDemoOrders([]);
        setDemoReviews([]);
        setDemoNotifications([]);
        setAuthReady(true);
        return;
      }
      void loadUserContextFromFirestore(fbUser);
    });
    return unsubscribe;
  }, [loadUserContextFromFirestore]);

  // Live Firestore subscriptions gated on authenticated + profile-ready user
  const userId = remoteUser?.id;
  const userRole = remoteUser?.role;
  const userShopId = remoteUser?.shopId;

  useEffect(() => {
    if (!authReady || !userId || !userRole || demoRole) return;

    const unsubscribers: (() => void)[] = [];

    // 1. Shops listener
    if (userRole === 'admin') {
      const shopsQuery = query(collection(db, 'shops'), limit(100));
      unsubscribers.push(
        onSnapshot(
          shopsQuery,
          (snap) => {
            const list = snap.docs.map((d) => {
              const data = d.data();
              return {
                ...data,
                id: d.id,
                createdAt: toIsoString(data.createdAt),
              } as MerchantShop;
            });
            list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setRawShops(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'shops')
        )
      );
    } else {
      const approvedShopsQuery = query(
        collection(db, 'shops'),
        where('status', '==', 'approved'),
        limit(100)
      );
      unsubscribers.push(
        onSnapshot(
          approvedShopsQuery,
          (snap) => {
            const list = snap.docs.map((d) => {
              const data = d.data();
              return {
                ...data,
                id: d.id,
                createdAt: toIsoString(data.createdAt),
              } as MerchantShop;
            });
            list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setRawShops(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'shops')
        )
      );

      if (userRole === 'merchant' && userShopId) {
        unsubscribers.push(
          onSnapshot(
            doc(db, 'shops', userShopId),
            (snap) => {
              if (snap.exists()) {
                const data = snap.data();
                setOwnShop({
                  ...data,
                  id: snap.id,
                  createdAt: toIsoString(data.createdAt),
                } as MerchantShop);
              } else {
                setOwnShop(null);
              }
            },
            (err) =>
              handleFirestoreError(err, OperationType.GET, `shops/${userShopId}`)
          )
        );
      } else {
        setOwnShop(null);
      }
    }

    // 2. Products listener
    const productsQuery =
      userRole === 'admin'
        ? query(collection(db, 'products'), limit(150))
        : userRole === 'merchant'
        ? query(
            collection(db, 'products'),
            where('ownerId', '==', userId),
            limit(100)
          )
        : query(
            collection(db, 'products'),
            where('isApprovedByAdmin', '==', true),
            limit(120)
          );

    unsubscribers.push(
      onSnapshot(
        productsQuery,
        (snap) => {
          const list = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
            } as ChickenProduct;
          });
          list.sort((a, b) =>
            (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
          );
          setRawProducts(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'products')
      )
    );

    // 3. Orders listener
    const ordersQuery =
      userRole === 'admin'
        ? query(collection(db, 'orders'), limit(150))
        : userRole === 'merchant'
        ? query(
            collection(db, 'orders'),
            where('merchantOwnerId', '==', userId),
            limit(100)
          )
        : query(
            collection(db, 'orders'),
            where('customerId', '==', userId),
            limit(100)
          );

    unsubscribers.push(
      onSnapshot(
        ordersQuery,
        (snap) => {
          const list = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              createdAt: toIsoString(data.createdAt),
            } as Order;
          });
          list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setRawOrders(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
      )
    );

    // 4. Reviews listener
    const reviewsQuery = query(collection(db, 'reviews'), limit(100));
    unsubscribers.push(
      onSnapshot(
        reviewsQuery,
        (snap) => {
          const list = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              createdAt: toIsoString(data.createdAt),
            } as CustomerReview;
          });
          list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setRawReviews(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
      )
    );

    // 5. Notifications listener
    const notifQuery =
      userRole === 'admin'
        ? query(collection(db, 'notifications'), limit(50))
        : query(
            collection(db, 'notifications'),
            where('userId', '==', userId),
            limit(50)
          );

    unsubscribers.push(
      onSnapshot(
        notifQuery,
        (snap) => {
          const list = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              createdAt: toIsoString(data.createdAt),
            } as AppNotification;
          });
          list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setRawNotifications(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    // 6. Customer live wallet balance & walletTopups listener
    if (userRole === 'customer') {
      unsubscribers.push(
        onSnapshot(
          doc(db, 'users', userId),
          (snap) => {
            if (snap.exists()) {
              const bal = Number(snap.data().walletBalance ?? 0) || 0;
              setLiveWalletBalance(bal);
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `users/${userId}`)
        )
      );
    }

    if (userRole === 'admin' || userRole === 'customer') {
      const topupsQuery =
        userRole === 'admin'
          ? query(collection(db, 'walletTopups'), limit(100))
          : query(
              collection(db, 'walletTopups'),
              where('userId', '==', userId),
              limit(50)
            );
      unsubscribers.push(
        onSnapshot(
          topupsQuery,
          (snap) => {
            const list = snap.docs.map((d) => {
              const data = d.data();
              return {
                ...data,
                id: d.id,
                createdAt: toIsoString(data.createdAt),
                reviewedAt: data.reviewedAt
                  ? toIsoString(data.reviewedAt)
                  : undefined,
              } as WalletTopup;
            });
            list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setRawWalletTopups(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'walletTopups')
        )
      );
    } else {
      setRawWalletTopups([]);
    }

    // 7. Promotional banners listener
    const bannersQuery =
      userRole === 'admin'
        ? query(collection(db, 'banners'), limit(20))
        : query(
            collection(db, 'banners'),
            where('isActive', '==', true),
            limit(20)
          );
    unsubscribers.push(
      onSnapshot(
        bannersQuery,
        (snap) => {
          const list = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              createdAt: toIsoString(data.createdAt),
            } as PromoBanner;
          });
          list.sort(
            (a, b) =>
              (a.displayOrder ?? 0) - (b.displayOrder ?? 0) ||
              b.createdAt.localeCompare(a.createdAt)
          );
          setRawBanners(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'banners')
      )
    );

    return () => {
      for (const unsub of unsubscribers) {
        unsub();
      }
    };
  }, [authReady, userId, userRole, userShopId, demoRole]);

  const walletBalance = useMemo(() => {
    if (demoRole) {
      return Math.max(0, demoSandbox.customerWalletBalance);
    }
    const base =
      liveWalletBalance !== null
        ? liveWalletBalance
        : Number(remoteUser?.walletBalance ?? 0) || 0;
    return Math.max(0, base - demoWalletSpent);
  }, [demoRole, demoSandbox.customerWalletBalance, liveWalletBalance, remoteUser?.walletBalance, demoWalletSpent]);

  const hasRealCustomerProducts = useMemo(() => {
    const approvedIds = new Set(
      rawShops.filter((s) => s.status === 'approved').map((s) => s.id)
    );
    return rawProducts.some(
      (p) => p.isApprovedByAdmin && p.isAvailable && approvedIds.has(p.shopId)
    );
  }, [rawShops, rawProducts]);

  const showCustomerTrialCatalog =
    !demoRole && currentUser?.role === 'customer' && !hasRealCustomerProducts;

  const products = useMemo<ChickenProduct[]>(
    () => {
      if (demoRole) {
        return [...demoSandbox.products].sort((a, b) =>
          (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
        );
      }
      return showCustomerTrialCatalog
        ? [DEMO_TRIAL_PRODUCT, ...rawProducts]
        : rawProducts;
    },
    [demoRole, demoSandbox.products, showCustomerTrialCatalog, rawProducts]
  );

  const orders = useMemo<Order[]>(
    () => {
      if (demoRole) {
        return [...demoSandbox.orders].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );
      }
      return [...demoOrders, ...rawOrders].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
    },
    [demoRole, demoSandbox.orders, demoOrders, rawOrders]
  );

  const reviews = useMemo<CustomerReview[]>(
    () => {
      if (demoRole) {
        return [...demoSandbox.reviews].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );
      }
      return [...demoReviews, ...rawReviews].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
    },
    [demoRole, demoSandbox.reviews, demoReviews, rawReviews]
  );

  const notifications = useMemo<AppNotification[]>(
    () => {
      if (demoRole) {
        return [...demoSandbox.notifications].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );
      }
      return [...demoNotifications, ...rawNotifications].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
    },
    [demoRole, demoSandbox.notifications, demoNotifications, rawNotifications]
  );

  const walletTopups = useMemo<WalletTopup[]>(
    () => {
      if (demoRole) {
        return [...demoSandbox.walletTopups].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );
      }
      return rawWalletTopups;
    },
    [demoRole, demoSandbox.walletTopups, rawWalletTopups]
  );

  const banners = useMemo<PromoBanner[]>(() => {
    const source = demoRole ? demoSandbox.banners : rawBanners;
    return [...source].sort(
      (a, b) =>
        (a.displayOrder ?? 0) - (b.displayOrder ?? 0) ||
        b.createdAt.localeCompare(a.createdAt)
    );
  }, [demoRole, demoSandbox.banners, rawBanners]);

  // Compute live shop rating & reviewCount from reviews collection
  const shops = useMemo<MerchantShop[]>(() => {
    const mergedMap = new Map<string, MerchantShop>();
    if (demoRole) {
      for (const s of demoSandbox.shops) {
        mergedMap.set(s.id, s);
      }
    } else {
      if (showCustomerTrialCatalog) {
        mergedMap.set(DEMO_TRIAL_SHOP.id, DEMO_TRIAL_SHOP);
      }
      for (const s of rawShops) {
        mergedMap.set(s.id, s);
      }
      if (ownShop) {
        mergedMap.set(ownShop.id, ownShop);
      }
    }
    const reviewMap = new Map<string, { sum: number; count: number }>();
    for (const r of reviews) {
      const entry = reviewMap.get(r.shopId) ?? { sum: 0, count: 0 };
      entry.sum += r.rating;
      entry.count += 1;
      reviewMap.set(r.shopId, entry);
    }
    return Array.from(mergedMap.values()).map((shop) => {
      const stats = reviewMap.get(shop.id);
      if (!stats || stats.count === 0) {
        if (shop.id === DEMO_TRIAL_SHOP.id) {
          return DEMO_TRIAL_SHOP;
        }
        return { ...shop, rating: 0, reviewCount: 0 };
      }
      return {
        ...shop,
        rating: Number((stats.sum / stats.count).toFixed(1)),
        reviewCount: stats.count,
      };
    });
  }, [demoRole, demoSandbox.shops, showCustomerTrialCatalog, rawShops, ownShop, reviews]);

  const currentShop = useMemo(() => {
    if (currentUser?.role !== 'merchant') return null;
    if (!demoRole && ownShop) {
      const enriched = shops.find((s) => s.id === ownShop.id);
      return enriched ?? ownShop;
    }
    if (currentUser.shopId) {
      return shops.find((s) => s.id === currentUser.shopId) ?? null;
    }
    return shops.find((s) => s.ownerId === currentUser.id) ?? null;
  }, [currentUser, demoRole, ownShop, shops]);

  // Auth actions
  const login = async ({
    email,
    password,
  }: LoginPayload): Promise<ActionResult> => {
    try {
      const cred = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      setDemoRole(null);
      if (
        cred.user.email?.toLowerCase() === ADMIN_EMAIL &&
        !cred.user.emailVerified
      ) {
        setNeedsEmailVerification(true);
        return {
          ok: true,
          needsVerification: true,
        };
      }
      showToast('أهلاً بك في منصة طازج');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAuthErrorToArabic(err) };
    }
  };

  const loginDemoAccount = async (role: DemoRoleKey): Promise<ActionResult> => {
    setPendingOtp(null);
    setNeedsEmailVerification(false);
    setNeedsProfileSetup(false);
    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch {
        // Ignore signout error when entering demo sandbox
      }
    }
    setDemoRole(role);
    setAuthReady(true);
    showToast(`تم الدخول إلى ${DEMO_ACCOUNTS[role].title}`);
    return { ok: true };
  };

  const resetDemoData = () => {
    setDemoSandbox(createInitialDemoSandboxState());
    setCart([]);
    showToast('تمت إعادة ضبط الحسابات والبيانات التجريبية بنجاح');
  };

  const logout = async () => {
    try {
      setPendingOtp(null);
      if (demoRole) {
        setDemoRole(null);
        showToast('تم تسجيل الخروج من الحساب التجريبي');
        return;
      }
      await signOut(auth);
      showToast('تم تسجيل الخروج بنجاح');
    } catch {
      showToast('تعذر تسجيل الخروج');
    }
  };

  const requestEmailOtp = async (
    email: string
  ): Promise<ActionResult> => {
    try {
      const resp = await fetch(`${API_BASE}/api/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        notConfigured?: boolean;
      };
      if (!resp.ok || !data.ok) {
        return {
          ok: false,
          notConfigured: Boolean(data.notConfigured),
          error:
            data.error ||
            'تعذر إرسال رمز التحقق إلى البريد الإلكتروني.',
        };
      }
      return { ok: true, needsOtp: true };
    } catch {
      return {
        ok: false,
        error: 'تعذر الاتصال بخادم إرسال رمز التحقق. حاول مرة أخرى.',
      };
    }
  };

  const registerCustomer = async (
    payload: RegisterCustomerPayload
  ): Promise<ActionResult> => {
    const cleanEmail = payload.email.trim().toLowerCase();
    const sendRes = await requestEmailOtp(cleanEmail);
    if (!sendRes.ok) {
      return sendRes;
    }
    setPendingOtp({
      role: 'customer',
      name: payload.name.trim(),
      email: cleanEmail,
      phone: payload.phone.trim(),
      password: payload.password,
      city: payload.city.trim(),
      address: payload.address.trim(),
    });
    showToast('تم إرسال رمز التحقق المكون من 6 أرقام إلى بريدك الإلكتروني');
    return { ok: true, needsOtp: true };
  };

  const registerMerchant = async (
    payload: RegisterMerchantPayload
  ): Promise<ActionResult> => {
    const cleanEmail = payload.email.trim().toLowerCase();
    const sendRes = await requestEmailOtp(cleanEmail);
    if (!sendRes.ok) {
      return sendRes;
    }
    setPendingOtp({
      role: 'merchant',
      name: payload.ownerName.trim(),
      shopName: payload.shopName.trim(),
      email: cleanEmail,
      phone: payload.phone.trim(),
      password: payload.password,
      city: payload.city.trim(),
      district: payload.district.trim(),
      licenseNumber: (payload.licenseNumber || '').trim(),
      lat: isValidCoordinatePair(payload.lat, payload.lng) ? payload.lat : undefined,
      lng: isValidCoordinatePair(payload.lat, payload.lng) ? payload.lng : undefined,
    });
    showToast('تم إرسال رمز التحقق المكون من 6 أرقام إلى بريدك الإلكتروني');
    return { ok: true, needsOtp: true };
  };

  const verifyOtpAndCompleteRegistration = async (
    code: string
  ): Promise<ActionResult> => {
    if (!pendingOtp) {
      return { ok: false, error: 'لا يوجد طلب تسجيل قيد التحقق.' };
    }
    const cleanCode = code.trim();
    if (!/^[0-9]{6}$/.test(cleanCode)) {
      return {
        ok: false,
        error: 'يرجى إدخال رمز التحقق المكون من 6 أرقام.',
      };
    }

    try {
      const resp = await fetch(`${API_BASE}/api/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: pendingOtp.email,
          code: cleanCode,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.ok) {
        return {
          ok: false,
          error: data.error || 'رمز التحقق غير صحيح.',
        };
      }
    } catch {
      return {
        ok: false,
        error: 'تعذر التحقق من الرمز عبر الخادم. حاول مرة أخرى.',
      };
    }

    skipAuthLoadRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        pendingOtp.email,
        pendingOtp.password
      );
      await updateProfile(cred.user, {
        displayName: pendingOtp.name.slice(0, 80),
      });

      if (pendingOtp.email.toLowerCase() === ADMIN_EMAIL) {
        localStorage.setItem(
          `${PENDING_REG_PREFIX}${cred.user.uid}`,
          JSON.stringify({
            role: pendingOtp.role,
            name: pendingOtp.name,
            email: pendingOtp.email,
            phone: pendingOtp.phone,
            city: pendingOtp.city,
            address: pendingOtp.address,
            shopName: pendingOtp.shopName,
            district: pendingOtp.district,
            licenseNumber: pendingOtp.licenseNumber,
            lat: pendingOtp.lat,
            lng: pendingOtp.lng,
          })
        );
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-fatal
        }
        setPendingOtp(null);
        setNeedsEmailVerification(true);
        setAuthReady(true);
        return { ok: true, needsVerification: true };
      }

      const createdAccount = await flushPendingRegistration(
        cred.user,
        pendingOtp
      );
      setPendingOtp(null);
      setDemoRole(null);
      setNeedsEmailVerification(false);
      setNeedsProfileSetup(false);
      setRemoteUser(createdAccount);
      setAuthReady(true);
      showToast(
        pendingOtp.role === 'merchant'
          ? 'تم تأكيد الرمز وتسجيل متجرك بنجاح'
          : 'تم تأكيد الرمز وإنشاء حسابك بنجاح'
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAuthErrorToArabic(err) };
    } finally {
      skipAuthLoadRef.current = false;
    }
  };

  const resendOtpCode = async (): Promise<ActionResult> => {
    if (!pendingOtp) {
      return { ok: false, error: 'لا يوجد بريد إلكتروني لإعادة الإرسال.' };
    }
    const res = await requestEmailOtp(pendingOtp.email);
    if (res.ok) {
      showToast('تم إرسال رمز تحقق جديد إلى بريدك الإلكتروني');
    }
    return res;
  };

  const cancelOtpStep = () => {
    setPendingOtp(null);
  };

  const completeUserProfile = async (
    payload: CompleteProfilePayload
  ): Promise<ActionResult> => {
    if (!auth.currentUser) {
      return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };
    }
    const account = await flushPendingRegistration(auth.currentUser, {
      role: payload.role,
      name: payload.name,
      email: auth.currentUser.email || '',
      phone: payload.phone,
      city: payload.city,
      address: payload.address,
      shopName: payload.shopName,
      district: payload.district,
      licenseNumber: payload.licenseNumber,
      lat: isValidCoordinatePair(payload.lat, payload.lng) ? payload.lat : undefined,
      lng: isValidCoordinatePair(payload.lat, payload.lng) ? payload.lng : undefined,
    });
    setDemoRole(null);
    setRemoteUser(account);
    setNeedsProfileSetup(false);
    showToast(
      payload.role === 'merchant'
        ? 'تم حفظ بيانات متجرك وإرساله للاعتماد'
        : 'تم حفظ بيانات حسابك بنجاح'
    );
    return { ok: true };
  };

  const resendVerificationEmail = async (): Promise<ActionResult> => {
    if (!auth.currentUser) {
      return { ok: false, error: 'لا يوجد مستخدم مسجل حالياً.' };
    }
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('تم إعادة إرسال رابط التفعيل إلى بريدك الإلكتروني');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAuthErrorToArabic(err) };
    }
  };

  const refreshVerificationStatus = async (): Promise<ActionResult> => {
    if (!auth.currentUser) {
      return { ok: false, error: 'لا يوجد مستخدم مسجل حالياً.' };
    }
    try {
      await reload(auth.currentUser);
      if (!auth.currentUser.emailVerified) {
        return {
          ok: false,
          error: 'لم يتم تأكيد البريد الإلكتروني بعد. افتح الرسالة في بريدك واضغط على رابط التفعيل ثم أعد المحاولة.',
        };
      }
      await auth.currentUser.getIdToken(true);
      await loadUserContextFromFirestore(auth.currentUser);
      showToast('تم تفعيل بريدك الإلكتروني بنجاح');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAuthErrorToArabic(err) };
    }
  };

  // Cart actions
  const addToCart = (
    product: ChickenProduct,
    selectedCut: string,
    quantity = 1
  ) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.productId === product.id && item.selectedCut === selectedCut
      );
      if (existingIndex >= 0) {
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          shopId: product.shopId,
          quantity,
          selectedCut,
        },
      ];
    });
    showToast(`تمت إضافة "${product.name}" إلى السلة`);
  };

  const updateCartQuantity = (
    productId: string,
    selectedCut: string,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.selectedCut === selectedCut
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (productId: string, selectedCut: string) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(item.productId === productId && item.selectedCut === selectedCut)
      )
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  // Firestore mutations
  const placeOrder = async (
    payload: CheckoutPayload
  ): Promise<{ ok: boolean; createdOrders?: Order[]; error?: string }> => {
    if (!currentUser || currentUser.role !== 'customer') {
      return { ok: false, error: 'يجب تسجيل الدخول بحساب عميل لإتمام الطلب.' };
    }
    if (cart.length === 0) {
      return { ok: false, error: 'سلة المشتريات فارغة.' };
    }

    const itemsByShop = new Map<string, CartItem[]>();
    for (const item of cart) {
      const group = itemsByShop.get(item.shopId) ?? [];
      group.push(item);
      itemsByShop.set(item.shopId, group);
    }

    const batch = writeBatch(db);
    let hasFirestoreWrites = false;
    let firestoreWalletDeduction = 0;
    let demoWalletDeduction = 0;
    const createdOrders: Order[] = [];
    const newDemoOrders: Order[] = [];
    const newDemoNotifs: AppNotification[] = [];
    const baseNum = 1043 + Math.floor(Date.now() % 8000);
    let indexOffset = 0;

    for (const [shopId, shopItems] of itemsByShop.entries()) {
      const shop = shops.find((s) => s.id === shopId);
      if (!shop || shop.status !== 'approved') {
        return {
          ok: false,
          error: 'أحد المتاجر في السلة غير متاح للطلب حالياً.',
        };
      }

      const orderItems = shopItems
        .map((ci) => {
          const prod = products.find((p) => p.id === ci.productId);
          if (!prod) return null;
          return {
            productId: prod.id,
            productName: prod.name.slice(0, 100),
            price: prod.price,
            quantity: ci.quantity,
            selectedCut: ci.selectedCut.slice(0, 60),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 30);

      if (orderItems.length === 0) continue;

      const subtotal = orderItems.reduce(
        (sum, i) => sum + i.price * i.quantity,
        0
      );
      const totalQuantity = orderItems.reduce((sum, i) => sum + i.quantity, 0);
      const deliveryFee = 0;
      const platformCommission = totalQuantity * TAZAJ_SERVICE_FEE;
      const total = subtotal + platformCommission + deliveryFee;

      const isDemoOrder = Boolean(demoRole) || shopId === DEMO_TRIAL_SHOP.id;
      const orderId = makeDocId(isDemoOrder ? `demo_ord${indexOffset}` : `ord${indexOffset}`);
      const orderNumber = `TZ-${baseNum + indexOffset}`;
      const paymentStatus =
        payload.paymentMethod === 'wallet'
          ? 'paid'
          : payload.paymentMethod === 'cod'
          ? 'pending_cod'
          : 'pending_verification';

      const orderDocData: Record<string, unknown> = {
        id: orderId,
        orderNumber,
        customerId: currentUser.id,
        customerName: payload.customerName.trim().slice(0, 80),
        customerPhone: payload.customerPhone.trim().slice(0, 30),
        deliveryAddress: payload.deliveryAddress.trim().slice(0, 250),
        shopId,
        merchantOwnerId: shop.ownerId,
        shopName: shop.name.slice(0, 100),
        items: orderItems,
        subtotal,
        deliveryFee,
        platformCommission,
        total,
        paymentMethod: payload.paymentMethod,
        paymentStatus,
        status: 'pending',
        createdAt: serverTimestamp(),
      };

      const hasValidDeliveryCoords = isValidCoordinatePair(
        payload.deliveryLat,
        payload.deliveryLng
      );
      if (hasValidDeliveryCoords) {
        orderDocData.deliveryLat = Number(payload.deliveryLat);
        orderDocData.deliveryLng = Number(payload.deliveryLng);
      }

      if (
        payload.paymentMethod === 'bank_khartoum' ||
        payload.paymentMethod === 'bank_omdurman'
      ) {
        const cleanRef = payload.transferReference?.trim();
        if (cleanRef && /^\d{4}$/.test(cleanRef)) {
          orderDocData.transferReference = cleanRef;
        }
        const cleanReceipt = payload.receiptImageUrl?.trim();
        if (cleanReceipt && isSafeImageSrc(cleanReceipt) && cleanReceipt.length <= 240000) {
          orderDocData.receiptImageUrl = cleanReceipt;
        }
        if (!orderDocData.receiptImageUrl && !orderDocData.transferReference) {
          return {
            ok: false,
            error: 'يرجى إرفاق صورة إشعار التحويل البنكي لتأكيد الطلب.',
          };
        }
      }

      if (payload.paymentMethod === 'wallet') {
        if (isDemoOrder) {
          demoWalletDeduction += total;
        } else {
          firestoreWalletDeduction += total;
        }
      }

      const notifId = makeDocId(isDemoOrder ? `demo_notif_ord${indexOffset}` : `notif_ord${indexOffset}`);
      const notifTitle = `تم استلام طلبك #${orderNumber}`.slice(0, 140);
      const notifMessage = `تم إرسال طلبك إلى ${shop.name} بمبلغ ${formatSDG(total)}، ويمكنك متابعته خطوة بخطوة.`.slice(
        0,
        400
      );

      const isBankTransferOrder =
        payload.paymentMethod === 'bank_khartoum' ||
        payload.paymentMethod === 'bank_omdurman';

      const createdOrderObj: Order = {
        id: orderId,
        orderNumber,
        customerId: currentUser.id,
        customerName: payload.customerName.trim(),
        customerPhone: payload.customerPhone.trim(),
        deliveryAddress: payload.deliveryAddress.trim(),
        deliveryLat: hasValidDeliveryCoords ? Number(payload.deliveryLat) : undefined,
        deliveryLng: hasValidDeliveryCoords ? Number(payload.deliveryLng) : undefined,
        shopId,
        merchantOwnerId: shop.ownerId,
        shopName: shop.name,
        items: orderItems,
        subtotal,
        deliveryFee,
        platformCommission,
        total,
        paymentMethod: payload.paymentMethod,
        paymentStatus,
        transferReference: isBankTransferOrder
          ? (orderDocData.transferReference as string | undefined)
          : undefined,
        receiptImageUrl: isBankTransferOrder
          ? (orderDocData.receiptImageUrl as string | undefined)
          : undefined,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      if (isDemoOrder) {
        newDemoOrders.push(createdOrderObj);
        newDemoNotifs.push({
          id: notifId,
          userId: currentUser.id,
          senderId: currentUser.id,
          kind: 'order_status',
          title: notifTitle,
          message: notifMessage,
          createdAt: createdOrderObj.createdAt,
          isRead: false,
          actionLabel: 'تتبع الطلب الآن',
          targetSection: 'orders',
          orderId,
        });
      } else {
        hasFirestoreWrites = true;
        batch.set(doc(db, 'orders', orderId), orderDocData);
        batch.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: currentUser.id,
          senderId: currentUser.id,
          kind: 'order_status',
          title: notifTitle,
          message: notifMessage,
          createdAt: serverTimestamp(),
          isRead: false,
          actionLabel: 'تتبع الطلب الآن',
          targetSection: 'orders',
          orderId,
        });
      }

      createdOrders.push(createdOrderObj);
      indexOffset += 1;
    }

    if (createdOrders.length === 0) {
      return { ok: false, error: 'تعذر تجهيز عناصر الطلب.' };
    }

    const totalWalletNeeded = firestoreWalletDeduction + demoWalletDeduction;
    if (totalWalletNeeded > 0) {
      if (walletBalance < totalWalletNeeded) {
        return {
          ok: false,
          error: 'رصيد المحفظة غير كافٍ لإتمام الطلب. يرجى شحن المحفظة أو اختيار وسيلة دفع أخرى.',
        };
      }
      if (!demoRole && firestoreWalletDeduction > 0) {
        const rawLive =
          liveWalletBalance !== null
            ? liveWalletBalance
            : Number(remoteUser?.walletBalance ?? 0) || 0;
        if (rawLive < firestoreWalletDeduction) {
          return {
            ok: false,
            error: 'رصيد المحفظة غير كافٍ لإتمام الطلب.',
          };
        }
        hasFirestoreWrites = true;
        batch.update(doc(db, 'users', currentUser.id), {
          walletBalance: rawLive - firestoreWalletDeduction,
        });
      }
    }

    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        customerWalletBalance: Math.max(
          0,
          prev.customerWalletBalance - demoWalletDeduction
        ),
        orders: [...newDemoOrders, ...prev.orders],
        notifications: [...newDemoNotifs, ...prev.notifications],
      }));
      setCart([]);
      showToast('تم تأكيد الطلب في الحساب التجريبي (يمكنك متابعته في التاجر والإدارة)');
      return { ok: true, createdOrders };
    }

    if (hasFirestoreWrites) {
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'orders');
      }
    }

    if (demoWalletDeduction > 0) {
      setDemoWalletSpent((prev) => prev + demoWalletDeduction);
    }

    if (newDemoOrders.length > 0) {
      setDemoOrders((prev) => [...newDemoOrders, ...prev]);
      setDemoNotifications((prev) => [...newDemoNotifs, ...prev]);
    }

    setCart([]);
    showToast(
      newDemoOrders.length > 0 && !hasFirestoreWrites
        ? 'تم تأكيد الطلب التجريبي وحفظه للمعاينة'
        : 'تم تأكيد طلبك وحفظه بنجاح'
    );
    return { ok: true, createdOrders };
  };

  const addProduct = async (
    shopId: string,
    data: Omit<ChickenProduct, 'id' | 'shopId' | 'ownerId' | 'isApprovedByAdmin'>
  ) => {
    if (!currentUser) return;
    const productId = makeDocId(demoRole ? 'demo_prod' : 'prod');
    const cuts = data.cutOptions
      .map((c) => c.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 10);

    const trimmedImg = data.imageUrl.trim();
    if (!isSafeImageSrc(trimmedImg) || trimmedImg.length > 220000) {
      showToast('صورة المنتج غير صالحة أو كبيرة جداً.');
      return;
    }

    if (demoRole) {
      const demoProduct: ChickenProduct = {
        id: productId,
        shopId,
        ownerId: currentUser.id,
        name: data.name.trim().slice(0, 100),
        category: data.category,
        weightLabel: data.weightLabel.trim().slice(0, 40),
        price: Math.max(1, Math.min(10000000, Number(data.price) || 1)),
        stock: Math.max(0, Math.min(100000, Number(data.stock) || 999)),
        isAvailable: Boolean(data.isAvailable),
        isApprovedByAdmin: true,
        imageUrl: trimmedImg,
        description: data.description.trim().slice(0, 500),
        cutOptions: cuts.length > 0 ? cuts : ['تجهيز قياسي'],
        freshnessLabel: (data.freshnessLabel || 'طازج يومياً').trim().slice(0, 50),
        createdAt: new Date().toISOString(),
      };
      setDemoSandbox((prev) => ({
        ...prev,
        products: [demoProduct, ...prev.products],
      }));
      showToast('تمت إضافة المنتج للسوق التجريبي بنجاح');
      return;
    }

    const payload = {
      id: productId,
      shopId,
      ownerId: currentUser.id,
      name: data.name.trim().slice(0, 100),
      category: data.category,
      weightLabel: data.weightLabel.trim().slice(0, 40),
      price: Math.max(1, Math.min(10000000, Number(data.price) || 1)),
      stock: Math.max(0, Math.min(100000, Number(data.stock) || 999)),
      isAvailable: Boolean(data.isAvailable),
      isApprovedByAdmin: true,
      imageUrl: trimmedImg,
      description: data.description.trim().slice(0, 500),
      cutOptions: cuts.length > 0 ? cuts : ['تجهيز قياسي'],
      freshnessLabel: (data.freshnessLabel || 'طازج يومياً').trim().slice(0, 50),
      createdAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'products', productId), payload);
      showToast('تمت إضافة المنتج للسوق بنجاح');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `products/${productId}`);
    }
  };

  const updateProduct = async (
    productId: string,
    patch: Partial<ChickenProduct>
  ) => {
    const cleanPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) cleanPatch.name = patch.name.trim().slice(0, 100);
    if (patch.category !== undefined) cleanPatch.category = patch.category;
    if (patch.weightLabel !== undefined)
      cleanPatch.weightLabel = patch.weightLabel.trim().slice(0, 40);
    if (patch.price !== undefined)
      cleanPatch.price = Math.max(1, Math.min(10000000, Number(patch.price) || 1));
    if (patch.stock !== undefined)
      cleanPatch.stock = Math.max(0, Math.min(100000, Number(patch.stock) || 0));
    if (patch.isAvailable !== undefined) cleanPatch.isAvailable = patch.isAvailable;
    if (patch.imageUrl !== undefined) {
      const trimmedImg = patch.imageUrl.trim();
      if (!isSafeImageSrc(trimmedImg) || trimmedImg.length > 220000) {
        showToast('صورة المنتج غير صالحة أو كبيرة جداً.');
        return;
      }
      cleanPatch.imageUrl = trimmedImg;
    }
    if (patch.description !== undefined)
      cleanPatch.description = patch.description.trim().slice(0, 500);
    if (patch.cutOptions !== undefined) {
      const cuts = patch.cutOptions
        .map((c) => c.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 10);
      cleanPatch.cutOptions = cuts.length > 0 ? cuts : ['تجهيز قياسي'];
    }
    if (patch.freshnessLabel !== undefined)
      cleanPatch.freshnessLabel = patch.freshnessLabel.trim().slice(0, 50);

    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, ...(cleanPatch as Partial<ChickenProduct>) } : p
        ),
      }));
      showToast('تم تحديث بيانات المنتج التجريبي');
      return;
    }

    try {
      await updateDoc(doc(db, 'products', productId), cleanPatch);
      showToast('تم تحديث بيانات المنتج');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
    }
  };

  const deleteProduct = async (productId: string) => {
    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== productId),
      }));
      setCart((prev) => prev.filter((c) => c.productId !== productId));
      showToast('تم حذف المنتج التجريبي');
      return;
    }
    try {
      await deleteDoc(doc(db, 'products', productId));
      setCart((prev) => prev.filter((c) => c.productId !== productId));
      showToast('تم حذف المنتج');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
    }
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (!currentUser) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder || targetOrder.status === status) return;

    const statusCopy: Record<OrderStatus, { title: string; message: string }> = {
      pending: {
        title: `تم استلام طلبك #${targetOrder.orderNumber}`,
        message: `طلبك لدى ${targetOrder.shopName} بانتظار بدء التجهيز.`,
      },
      preparing: {
        title: `بدأ تجهيز طلبك #${targetOrder.orderNumber}`,
        message: `يقوم ${targetOrder.shopName} الآن بتقطيع وتغليف الفراخ الطازجة مبردة.`,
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
    const notifId = makeDocId(demoRole ? 'demo_notif_status' : 'notif_status');

    if (demoRole || orderId.startsWith('demo_')) {
      const notifObj: AppNotification = {
        id: notifId,
        userId: targetOrder.customerId,
        senderId: currentUser.id,
        kind: 'order_status',
        title: info.title.slice(0, 140),
        message: info.message.slice(0, 400),
        createdAt: new Date().toISOString(),
        isRead: false,
        actionLabel: 'تتبع على الخريطة',
        targetSection: 'orders',
        orderId: targetOrder.id,
      };
      if (demoRole) {
        setDemoSandbox((prev) => ({
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId ? { ...o, status } : o
          ),
          notifications: [notifObj, ...prev.notifications],
        }));
      } else {
        setDemoOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status } : o))
        );
        setDemoNotifications((prev) => [notifObj, ...prev]);
      }
      showToast('تم تحديث حالة الطلب');
      return;
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), { status });

    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: targetOrder.customerId,
      senderId: currentUser.id,
      kind: 'order_status',
      title: info.title.slice(0, 140),
      message: info.message.slice(0, 400),
      createdAt: serverTimestamp(),
      isRead: false,
      actionLabel: 'تتبع على الخريطة',
      targetSection: 'orders',
      orderId: targetOrder.id,
    });

    try {
      await batch.commit();
      showToast('تم تحديث حالة الطلب');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const verifyOrderPayment = async (orderId: string) => {
    if (!currentUser) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder || targetOrder.paymentStatus === 'paid') return;

    const bankLabel =
      targetOrder.paymentMethod === 'bank_omdurman'
        ? 'بنك أم درمان أوكاش'
        : 'بنك الخرطوم بنكك';
    const notifId = makeDocId(demoRole ? 'demo_notif_pay' : 'notif_pay');
    const title = `تم تأكيد التحويل للطلب #${targetOrder.orderNumber}`.slice(0, 140);
    const message = (targetOrder.transferReference
      ? `تمت مطابقة إشعار التحويل (رقم العملية ${targetOrder.transferReference}) عبر ${bankLabel} بمبلغ ${formatSDG(targetOrder.total)} واعتماد الدفع بنجاح.`
      : `تمت مراجعة إشعار التحويل البنكي عبر ${bankLabel} بمبلغ ${formatSDG(targetOrder.total)} واعتماد الدفع بنجاح.`
    ).slice(0, 400);

    if (demoRole || orderId.startsWith('demo_')) {
      const notifObj: AppNotification = {
        id: notifId,
        userId: targetOrder.customerId,
        senderId: currentUser.id,
        kind: 'payment',
        title,
        message,
        createdAt: new Date().toISOString(),
        isRead: false,
        actionLabel: 'عرض الطلب',
        targetSection: 'orders',
        orderId: targetOrder.id,
      };
      if (demoRole) {
        setDemoSandbox((prev) => ({
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId ? { ...o, paymentStatus: 'paid' } : o
          ),
          notifications: [notifObj, ...prev.notifications],
        }));
      } else {
        setDemoOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, paymentStatus: 'paid' } : o))
        );
        setDemoNotifications((prev) => [notifObj, ...prev]);
      }
      showToast('تم تأكيد استلام التحويل البنكي');
      return;
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), { paymentStatus: 'paid' });

    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: targetOrder.customerId,
      senderId: currentUser.id,
      kind: 'payment',
      title,
      message,
      createdAt: serverTimestamp(),
      isRead: false,
      actionLabel: 'عرض الطلب',
      targetSection: 'orders',
      orderId: targetOrder.id,
    });

    try {
      await batch.commit();
      showToast('تم تأكيد استلام التحويل البنكي');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const updateShopStatus = async (shopId: string, status: ShopStatus) => {
    const labels: Record<ShopStatus, string> = {
      approved: 'تم اعتماد المحل في سوق طازج',
      pending: 'تم تحويل المحل لقائمة الانتظار',
      suspended: 'تم تعليق نشاط المحل',
    };
    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        shops: prev.shops.map((s) => (s.id === shopId ? { ...s, status } : s)),
      }));
      showToast(labels[status]);
      return;
    }
    try {
      await updateDoc(doc(db, 'shops', shopId), { status });
      showToast(labels[status]);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `shops/${shopId}`);
    }
  };

  const updateShopLocation = async (
    shopId: string,
    lat: number,
    lng: number
  ) => {
    if (!isValidCoordinatePair(lat, lng)) {
      showToast('إحداثيات الموقع غير صالحة.');
      return;
    }
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));
    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        shops: prev.shops.map((s) =>
          s.id === shopId ? { ...s, lat: cleanLat, lng: cleanLng } : s
        ),
      }));
      showToast('تم حفظ موقع محل الدواجن على الخريطة بنجاح');
      return;
    }
    try {
      await updateDoc(doc(db, 'shops', shopId), {
        lat: cleanLat,
        lng: cleanLng,
      });
      showToast('تم حفظ موقع محل الدواجن على الخريطة بنجاح');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `shops/${shopId}`);
    }
  };

  const toggleProductAdminApproval = async (productId: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId
            ? { ...p, isApprovedByAdmin: !p.isApprovedByAdmin }
            : p
        ),
      }));
      showToast('تم تحديث حالة اعتماد المنتج');
      return;
    }
    try {
      await updateDoc(doc(db, 'products', productId), {
        isApprovedByAdmin: !prod.isApprovedByAdmin,
      });
      showToast('تم تحديث حالة اعتماد المنتج');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
    }
  };

  const addReview = async (payload: AddReviewPayload): Promise<ActionResult> => {
    if (!currentUser) {
      return { ok: false, error: 'يرجى تسجيل الدخول لإضافة تقييمك ومراجعتك.' };
    }
    const cleanComment = payload.comment.trim().slice(0, 500);
    if (payload.rating < 1 || payload.rating > 5) {
      return { ok: false, error: 'يرجى اختيار عدد النجوم من 1 إلى 5.' };
    }
    if (cleanComment.length < 4) {
      return { ok: false, error: 'يرجى كتابة تعليق مختصر لا يقل عن 4 أحرف.' };
    }

    const verifiedPurchase = orders.some((o) => {
      if (o.customerId !== currentUser.id || o.status === 'cancelled') return false;
      if (payload.targetType === 'shop') {
        return o.shopId === payload.shopId;
      }
      return o.items.some((item) => item.productId === payload.targetId);
    });

    const reviewId = makeDocId(
      demoRole || payload.shopId === DEMO_TRIAL_SHOP.id ? 'demo_rev' : 'rev'
    );

    if (demoRole) {
      const demoRev: CustomerReview = {
        id: reviewId,
        targetType: payload.targetType,
        targetId: payload.targetId,
        shopId: payload.shopId,
        customerId: currentUser.id,
        customerName: currentUser.name.slice(0, 80),
        rating: Math.round(payload.rating),
        comment: cleanComment,
        verifiedPurchase,
        createdAt: new Date().toISOString(),
      };
      setDemoSandbox((prev) => ({
        ...prev,
        reviews: [demoRev, ...prev.reviews],
      }));
      showToast('شكراً لك! تم إضافة تقييمك في الحساب التجريبي');
      return { ok: true };
    }

    if (payload.shopId === DEMO_TRIAL_SHOP.id) {
      setDemoReviews((prev) => [
        {
          id: reviewId,
          targetType: payload.targetType,
          targetId: payload.targetId,
          shopId: payload.shopId,
          customerId: currentUser.id,
          customerName: currentUser.name.slice(0, 80),
          rating: Math.round(payload.rating),
          comment: cleanComment,
          verifiedPurchase,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      showToast('شكراً لك! تم إضافة تقييمك التجريبي');
      return { ok: true };
    }

    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        id: reviewId,
        targetType: payload.targetType,
        targetId: payload.targetId,
        shopId: payload.shopId,
        customerId: currentUser.id,
        customerName: currentUser.name.slice(0, 80),
        rating: Math.round(payload.rating),
        comment: cleanComment,
        verifiedPurchase,
        createdAt: serverTimestamp(),
      });
      showToast('شكراً لك! تم نشر تقييمك بنجاح');
      return { ok: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `reviews/${reviewId}`);
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === notificationId ? { ...n, isRead: true } : n
        ),
      }));
      return;
    }
    if (notificationId.startsWith('demo_notif')) {
      setDemoNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        isRead: true,
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `notifications/${notificationId}`
      );
    }
  };

  const markAllNotificationsRead = async () => {
    if (!currentUser) return;
    const unread = notifications.filter(
      (n) => !n.isRead && n.userId === currentUser.id
    );
    if (unread.length === 0) return;

    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.userId === currentUser.id ? { ...n, isRead: true } : n
        ),
      }));
      showToast('تم تحديد جميع الإشعارات كمقروءة');
      return;
    }

    const demoUnreadIds = new Set(
      unread.filter((n) => n.id.startsWith('demo_notif')).map((n) => n.id)
    );
    if (demoUnreadIds.size > 0) {
      setDemoNotifications((prev) =>
        prev.map((n) => (demoUnreadIds.has(n.id) ? { ...n, isRead: true } : n))
      );
    }

    const remoteUnread = unread.filter((n) => !n.id.startsWith('demo_notif'));
    if (remoteUnread.length === 0) {
      showToast('تم تحديد جميع الإشعارات كمقروءة');
      return;
    }

    const batch = writeBatch(db);
    for (const n of remoteUnread) {
      batch.update(doc(db, 'notifications', n.id), { isRead: true });
    }
    try {
      await batch.commit();
      showToast('تم تحديد جميع الإشعارات كمقروءة');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'notifications');
    }
  };

  const clearReadNotifications = async () => {
    if (!currentUser) return;
    const readItems = notifications.filter(
      (n) => n.isRead && n.userId === currentUser.id
    );
    if (readItems.length === 0) return;

    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        notifications: prev.notifications.filter(
          (n) => !(n.isRead && n.userId === currentUser.id)
        ),
      }));
      showToast('تم مسح الإشعارات المقروءة');
      return;
    }

    const demoReadIds = new Set(
      readItems.filter((n) => n.id.startsWith('demo_notif')).map((n) => n.id)
    );
    if (demoReadIds.size > 0) {
      setDemoNotifications((prev) =>
        prev.filter((n) => !demoReadIds.has(n.id))
      );
    }

    const remoteRead = readItems.filter((n) => !n.id.startsWith('demo_notif'));
    if (remoteRead.length === 0) {
      showToast('تم مسح الإشعارات المقروءة');
      return;
    }

    const batch = writeBatch(db);
    for (const n of remoteRead) {
      batch.delete(doc(db, 'notifications', n.id));
    }
    try {
      await batch.commit();
      showToast('تم مسح الإشعارات المقروءة');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'notifications');
    }
  };

  const requestWalletTopup = async (
    payload: RequestWalletTopupPayload
  ): Promise<ActionResult> => {
    if (!currentUser || currentUser.role !== 'customer') {
      return { ok: false, error: 'خدمة شحن المحفظة متاحة لحساب العميل فقط.' };
    }
    const cleanAmount = Math.round(Number(payload.amount) || 0);
    if (cleanAmount < 1000 || cleanAmount > 10000000) {
      return {
        ok: false,
        error: 'يرجى إدخال مبلغ شحن صحيح لا يقل عن 1,000 ج.س.',
      };
    }

    const cleanRef = payload.transferReference?.trim();
    if (cleanRef && !/^\d{4}$/.test(cleanRef)) {
      return {
        ok: false,
        error: 'في حال كتابة رقم العملية، يرجى إدخال آخر 4 أرقام فقط.',
      };
    }

    const cleanReceipt = payload.receiptImageUrl?.trim();
    if (cleanReceipt && (!isSafeImageSrc(cleanReceipt) || cleanReceipt.length > 240000)) {
      return {
        ok: false,
        error: 'صورة إشعار التحويل غير صالحة أو كبيرة جداً.',
      };
    }

    if (!cleanReceipt && !cleanRef) {
      return {
        ok: false,
        error: 'يرجى إرفاق صورة إشعار التحويل البنكي لتأكيد شحن المحفظة.',
      };
    }

    const topupId = makeDocId(demoRole ? 'demo_topup' : 'topup');
    const notifId = makeDocId(demoRole ? 'demo_notif_topup' : 'notif_topup');

    if (demoRole) {
      const demoTopup: WalletTopup = {
        id: topupId,
        userId: currentUser.id,
        customerName: currentUser.name.trim().slice(0, 80),
        customerPhone: (currentUser.phone || '0910000000').trim().slice(0, 30),
        amount: cleanAmount,
        bankMethod: payload.bankMethod,
        transferReference: cleanRef,
        receiptImageUrl: cleanReceipt,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      const demoNotif: AppNotification = {
        id: notifId,
        userId: currentUser.id,
        senderId: currentUser.id,
        kind: 'payment',
        title: `تم استلام طلب شحن المحفظة (${formatSDG(cleanAmount)})`.slice(0, 140),
        message: 'جاري مراجعة إشعار التحويل البنكي من الإدارة وسيتم إضافة الرصيد فور التأكيد.'.slice(
          0,
          400
        ),
        createdAt: demoTopup.createdAt,
        isRead: false,
        actionLabel: 'تصفح السوق',
        targetSection: 'market',
      };
      setDemoSandbox((prev) => ({
        ...prev,
        walletTopups: [demoTopup, ...prev.walletTopups],
        notifications: [demoNotif, ...prev.notifications],
      }));
      showToast('تم إرسال طلب شحن المحفظة التجريبي (يمكنك اعتماده من حساب الإدارة)');
      return { ok: true };
    }

    const topupDocData: Record<string, unknown> = {
      id: topupId,
      userId: currentUser.id,
      customerName: currentUser.name.trim().slice(0, 80),
      customerPhone: (currentUser.phone || '0910000000').trim().slice(0, 30),
      amount: cleanAmount,
      bankMethod: payload.bankMethod,
      status: 'pending',
      createdAt: serverTimestamp(),
    };
    if (cleanRef) topupDocData.transferReference = cleanRef;
    if (cleanReceipt) topupDocData.receiptImageUrl = cleanReceipt;

    const batch = writeBatch(db);
    batch.set(doc(db, 'walletTopups', topupId), topupDocData);
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: currentUser.id,
      senderId: currentUser.id,
      kind: 'payment',
      title: `تم استلام طلب شحن المحفظة (${formatSDG(cleanAmount)})`.slice(0, 140),
      message: 'جاري مراجعة إشعار التحويل البنكي من الإدارة وسيتم إضافة الرصيد فور التأكيد.'.slice(
        0,
        400
      ),
      createdAt: serverTimestamp(),
      isRead: false,
      actionLabel: 'تصفح السوق',
      targetSection: 'market',
    });

    try {
      await batch.commit();
      showToast('تم إرسال طلب شحن المحفظة وبانتظار تأكيد الإدارة');
      return { ok: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `walletTopups/${topupId}`);
    }
  };

  const reviewWalletTopup = async (
    topupId: string,
    decision: 'approved' | 'rejected'
  ) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const target = walletTopups.find((t) => t.id === topupId);
    if (!target || target.status !== 'pending') return;

    const notifId = makeDocId(demoRole ? 'demo_notif_topup_rev' : 'notif_topup_rev');
    const title =
      decision === 'approved'
        ? `تم شحن محفظتك بمبلغ ${formatSDG(target.amount)}`.slice(0, 140)
        : `تعذر اعتماد طلب شحن المحفظة (${formatSDG(target.amount)})`.slice(0, 140);
    const message =
      decision === 'approved'
        ? `تمت مراجعة إشعار التحويل وإضافة ${formatSDG(target.amount)} إلى رصيد محفظتك في طازج بنجاح.`.slice(
            0,
            400
          )
        : 'لم نتمكن من مطابقة إشعار التحويل المرفق، يرجى التواصل معنا أو إعادة إرسال صورة أوضح.'.slice(
            0,
            400
          );

    if (demoRole) {
      const nowIso = new Date().toISOString();
      const notifObj: AppNotification = {
        id: notifId,
        userId: target.userId,
        senderId: currentUser.id,
        kind: 'payment',
        title,
        message,
        createdAt: nowIso,
        isRead: false,
        actionLabel: 'تصفح السوق',
        targetSection: 'market',
      };
      setDemoSandbox((prev) => ({
        ...prev,
        customerWalletBalance:
          decision === 'approved'
            ? prev.customerWalletBalance + target.amount
            : prev.customerWalletBalance,
        walletTopups: prev.walletTopups.map((t) =>
          t.id === topupId
            ? { ...t, status: decision, reviewedAt: nowIso }
            : t
        ),
        notifications: [notifObj, ...prev.notifications],
      }));
      showToast(
        decision === 'approved'
          ? 'تم اعتماد الشحن وإضافة الرصيد لمحفظة العميل التجريبي'
          : 'تم رفض طلب شحن المحفظة'
      );
      return;
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'walletTopups', topupId), {
      status: decision,
      reviewedAt: serverTimestamp(),
    });

    if (decision === 'approved') {
      batch.update(doc(db, 'users', target.userId), {
        walletBalance: increment(target.amount),
      });
    }

    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: target.userId,
      senderId: currentUser.id,
      kind: 'payment',
      title,
      message,
      createdAt: serverTimestamp(),
      isRead: false,
      actionLabel: 'تصفح السوق',
      targetSection: 'market',
    });

    try {
      await batch.commit();
      showToast(
        decision === 'approved'
          ? 'تم اعتماد الشحن وإضافة الرصيد لمحفظة العميل'
          : 'تم رفض طلب شحن المحفظة'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `walletTopups/${topupId}`);
    }
  };

  const addBanner = async (payload: AddBannerPayload): Promise<ActionResult> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'التحكم في البانر الإعلاني متاح لإدارة طازج فقط.' };
    }
    const cleanImg = payload.imageUrl?.trim();
    if (!cleanImg || !isSafeImageSrc(cleanImg) || cleanImg.length > 240000) {
      return { ok: false, error: 'يرجى اختيار صورة صالحة للبانر الإعلاني.' };
    }
    const cleanTitle = payload.title?.trim().slice(0, 100);
    const nextOrder =
      banners.length === 0
        ? 0
        : Math.min(1000, Math.max(...banners.map((b) => b.displayOrder ?? 0)) + 1);
    const bannerId = makeDocId(demoRole ? 'demo_banner' : 'banner');

    if (demoRole) {
      const created: PromoBanner = {
        id: bannerId,
        imageUrl: cleanImg,
        title: cleanTitle || undefined,
        targetCategory: payload.targetCategory ?? 'all',
        targetSection: payload.targetSection ?? 'market',
        isActive: payload.isActive ?? true,
        displayOrder: nextOrder,
        createdAt: new Date().toISOString(),
      };
      setDemoSandbox((prev) => ({
        ...prev,
        banners: [...prev.banners, created],
      }));
      showToast('تمت إضافة صورة البانر الإعلاني بنجاح');
      return { ok: true };
    }

    const docData: Record<string, unknown> = {
      id: bannerId,
      imageUrl: cleanImg,
      targetCategory: payload.targetCategory ?? 'all',
      targetSection: payload.targetSection ?? 'market',
      isActive: payload.isActive ?? true,
      displayOrder: nextOrder,
      createdAt: serverTimestamp(),
    };
    if (cleanTitle) docData.title = cleanTitle;

    try {
      await setDoc(doc(db, 'banners', bannerId), docData);
      showToast('تمت إضافة صورة البانر الإعلاني بنجاح');
      return { ok: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `banners/${bannerId}`);
    }
  };

  const updateBanner = async (
    bannerId: string,
    patch: UpdateBannerPayload
  ): Promise<ActionResult> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'هذا الإجراء متاح لإدارة طازج فقط.' };
    }
    const existing = banners.find((b) => b.id === bannerId);
    if (!existing) {
      return { ok: false, error: 'لم يتم العثور على هذا البانر.' };
    }

    if (patch.imageUrl !== undefined) {
      const cleanImg = patch.imageUrl.trim();
      if (!isSafeImageSrc(cleanImg) || cleanImg.length > 240000) {
        return { ok: false, error: 'صورة البانر غير صالحة أو كبيرة جداً.' };
      }
    }

    const safePatch: Record<string, unknown> = {};
    if (patch.imageUrl !== undefined) safePatch.imageUrl = patch.imageUrl.trim();
    if (patch.title !== undefined) safePatch.title = patch.title.trim().slice(0, 100);
    if (patch.targetCategory !== undefined) safePatch.targetCategory = patch.targetCategory;
    if (patch.targetSection !== undefined) safePatch.targetSection = patch.targetSection;
    if (patch.isActive !== undefined) safePatch.isActive = patch.isActive;
    if (patch.displayOrder !== undefined) {
      safePatch.displayOrder = Math.max(0, Math.min(1000, Math.round(patch.displayOrder)));
    }

    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        banners: prev.banners.map((b) =>
          b.id === bannerId ? { ...b, ...safePatch } : b
        ),
      }));
      showToast('تم تحديث البانر الإعلاني');
      return { ok: true };
    }

    try {
      await updateDoc(doc(db, 'banners', bannerId), safePatch);
      showToast('تم تحديث البانر الإعلاني');
      return { ok: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `banners/${bannerId}`);
    }
  };

  const deleteBanner = async (bannerId: string) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        banners: prev.banners.filter((b) => b.id !== bannerId),
      }));
      showToast('تم حذف صورة البانر');
      return;
    }

    try {
      await deleteDoc(doc(db, 'banners', bannerId));
      showToast('تم حذف صورة البانر');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `banners/${bannerId}`);
    }
  };

  const seedDefaultBanners = async () => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const defaults = createDefaultPromoBanners();
    if (demoRole) {
      setDemoSandbox((prev) => ({
        ...prev,
        banners: defaults,
      }));
      showToast('تمت إضافة صور البانر الافتراضية');
      return;
    }

    const batch = writeBatch(db);
    defaults.forEach((b, idx) => {
      const id = makeDocId(`banner_def_${idx}`);
      batch.set(doc(db, 'banners', id), {
        id,
        imageUrl: b.imageUrl,
        title: b.title ?? '',
        targetCategory: b.targetCategory ?? 'all',
        targetSection: b.targetSection ?? 'market',
        isActive: true,
        displayOrder: idx,
        createdAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
      showToast('تمت إضافة صور البانر الافتراضية');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'banners');
    }
  };

  return (
    <TazajContext.Provider
      value={{
        authReady,
        firebaseUser,
        needsEmailVerification,
        needsProfileSetup,
        pendingOtp,
        shops,
        products,
        orders,
        reviews,
        notifications,
        walletTopups,
        banners,
        walletBalance,
        cart,
        currentUser,
        currentShop,
        isDemoSession,
        toastMessage,
        showToast,
        login,
        loginDemoAccount,
        resetDemoData,
        logout,
        registerCustomer,
        registerMerchant,
        verifyOtpAndCompleteRegistration,
        resendOtpCode,
        cancelOtpStep,
        completeUserProfile,
        resendVerificationEmail,
        refreshVerificationStatus,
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
        updateShopLocation,
        toggleProductAdminApproval,
        requestWalletTopup,
        reviewWalletTopup,
        addBanner,
        updateBanner,
        deleteBanner,
        seedDefaultBanners,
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
