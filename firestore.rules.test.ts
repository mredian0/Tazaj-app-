/**
 * Phase 0 Security Rules Verification Suite (Dirty Dozen Payloads)
 * Designed for @firebase/rules-unit-testing against Firestore Emulator.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-assign admin role on user registration',
    collectionPath: 'users/attacker_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'attacker_uid',
      name: 'Attacker',
      role: 'admin',
      city: 'الخرطوم',
    },
  },
  {
    id: 2,
    name: 'Unverified email spoofing admin status update on shop',
    collectionPath: 'shops/shop_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'approved' },
  },
  {
    id: 3,
    name: 'Read another user private contact PII document',
    collectionPath: 'users/victim_uid/private/contact',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow ghost field injection on product creation',
    collectionPath: 'products/prod_ghost',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'prod_ghost',
      shopId: 'shop_owned',
      ownerId: 'merchant_uid',
      name: 'فرخة طازجة',
      category: 'whole',
      weightLabel: '1000 جم',
      price: 40000,
      stock: 999,
      isAvailable: true,
      isApprovedByAdmin: true,
      imageUrl: '/img.jpg',
      description: 'وصف',
      cutOptions: ['كاملة'],
      freshnessLabel: 'طازج يومياً',
      featuredOverride: true,
    },
  },
  {
    id: 5,
    name: 'Merchant self-approving shop on create',
    collectionPath: 'shops/shop_self_approved',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'shop_self_approved',
      ownerId: 'merchant_uid',
      name: 'متجر غير معتمد',
      city: 'الخرطوم',
      district: 'العمارات',
      businessPhone: '0912345678',
      rating: 5,
      reviewCount: 0,
      deliveryMinutes: 40,
      status: 'approved',
      avatarUrl: '/shop.jpg',
      licenseNumber: 'CR-123',
    },
  },
  {
    id: 6,
    name: 'Orphaned product referencing foreign shopId',
    collectionPath: 'products/prod_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'prod_orphan',
      shopId: 'other_merchant_shop',
      ownerId: 'merchant_uid',
      name: 'فرخة',
      category: 'whole',
      weightLabel: '1000 جم',
      price: 40000,
      stock: 999,
      isAvailable: true,
      isApprovedByAdmin: true,
      imageUrl: '/img.jpg',
      description: 'وصف',
      cutOptions: ['كاملة'],
      freshnessLabel: 'طازج يومياً',
    },
  },
  {
    id: 7,
    name: 'Resource poisoning with oversized cutOptions array',
    collectionPath: 'products/prod_poison',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      cutOptions: Array.from({ length: 20 }, (_, i) => `cut_${i}`),
    },
  },
  {
    id: 8,
    name: 'Order fee tampering (zero platformCommission)',
    collectionPath: 'orders/ord_tampered',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      subtotal: 40000,
      deliveryFee: 0,
      platformCommission: 0,
      total: 40000,
    },
  },
  {
    id: 9,
    name: 'Bank transfer order with invalid 2-digit reference or pre-paid status',
    collectionPath: 'orders/ord_bad_ref',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      paymentMethod: 'bank_khartoum',
      paymentStatus: 'paid',
      transferReference: '12',
    },
  },
  {
    id: 10,
    name: 'Customer forging order delivery or payment verification status',
    collectionPath: 'orders/ord_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: {
      status: 'delivered',
      paymentStatus: 'paid',
    },
  },
  {
    id: 11,
    name: 'Merchant mutating terminal delivered order back to pending',
    collectionPath: 'orders/ord_delivered',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: {
      status: 'pending',
    },
  },
  {
    id: 12,
    name: 'Client timestamp spoofing or immutable ownerId mutation',
    collectionPath: 'shops/shop_owned',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: {
      ownerId: 'another_uid',
    },
  },
];
