# Security Specification — طازج (Tazaj) Firestore Rules

## 1. Data Invariants
1. **Strict Identity & Role Isolation**:
   - Users creating `/users/{userId}` MUST be authenticated with verified email (`request.auth.token.email_verified == true`), and `userId == request.auth.uid == incoming().id`.
   - Self-assigned `role: 'admin'` is strictly impossible; `UserPublic.role` only allows `'customer'` or `'merchant'`. Admin privileges derive solely from `/admins/{uid}` or verified bootstrapped email `ahmedabumedian6@gmail.com`.
2. **PII Isolation**:
   - User email, phone, and address are stored exclusively in `/users/{userId}/private/contact`, readable and writable only by `isOwner(userId)` or `isAdmin()`.
   - Orders containing customer contact details (`customerName`, `customerPhone`, `deliveryAddress`) are readable/listable ONLY by `customerId == uid`, `merchantOwnerId == uid`, or `isAdmin()`.
3. **Shop & Product Ownership Integrity**:
   - Every `/shops/{shopId}` created by a user must set `ownerId == request.auth.uid`, `status == 'pending'`, `rating == 0`, `reviewCount == 0`, and `createdAt == request.time`. Only `isAdmin()` can transition `status` to `'approved'` or `'suspended'`.
   - Every `/products/{productId}` must reference an existing `/shops/{shopId}` owned by `request.auth.uid` (`ownerId == request.auth.uid`) and enforce bounded `cutOptions` (`size >= 1 && size <= 10`) and positive `price`.
4. **Order Financial, Bank Transfer & Terminal State Integrity**:
   - Every `/orders/{orderId}` must satisfy `customerId == request.auth.uid`, reference an existing shop whose `ownerId == merchantOwnerId`, have `deliveryFee == 0`, `platformCommission > 0`, `total == subtotal + platformCommission`, bounded `items` (`size >= 1 && size <= 30`), `status == 'pending'`, and `createdAt == request.time`.
   - Bank transfer orders (`bank_khartoum` or `bank_omdurman`) must carry a 4-digit `transferReference` (`^[0-9]{4}$`) and `paymentStatus == 'pending_verification'`, with no image blobs stored.
   - Once an order reaches terminal state `'delivered'` or `'cancelled'`, all non-admin updates are strictly rejected.
5. **Temporal, Size & Schema Enforcement**:
   - All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).
   - Every string enforces explicit `.size()` bounds; every `create`/`update` calls `isValid[Entity](incoming())`, uses `hasAll`/`hasOnly` on create, and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Attack Payloads (All Expected: `PERMISSION_DENIED`)
1. **Privilege Escalation on User Profile**: Authenticated user attempts `create` on `/users/{uid}` with `{ role: 'admin' }`.
2. **Email Spoofing Admin Bypass**: User with unverified email (`email_verified: false`) matching admin email attempts `create`/`update` on `/shops/{shopId}` to approve a shop.
3. **PII Cross-User Read**: Customer A attempts `get` on `/users/{customerB}/private/contact` or `list` on `/orders` without `customerId == uid`.
4. **Shadow / Ghost Field Injection**: Authenticated merchant attempts `create` on `/products/{productId}` including an extra ghost field `{ featuredOverride: true }`.
5. **Self-Approving Pending Shop**: Merchant attempts `create` on `/shops/{shopId}` with `status: 'approved'` instead of `'pending'`, or `update` changing `status: 'approved'`.
6. **Orphaned Product Creation**: Attacker attempts `create` on `/products/{productId}` referencing a non-existent or another merchant's `shopId`.
7. **Unbounded Array / Resource Poisoning**: Merchant attempts `create` on `/products/{productId}` with 25 `cutOptions` or a 10KB `description` string, or a 1.5KB document ID.
8. **Price / Fee Tampering on Order**: Customer attempts `create` on `/orders/{orderId}` setting `platformCommission: 0` or `total != subtotal + platformCommission`.
9. **Missing 4-Digit Transfer Reference**: Customer attempts `create` on `/orders/{orderId}` with `paymentMethod: 'bank_khartoum'` and `transferReference: '12'` (invalid pattern) or `paymentStatus: 'paid'`.
10. **Customer Forging Order Delivery Status**: Customer attempts `update` on `/orders/{orderId}` changing `status: 'delivered'` or `paymentStatus: 'paid'`.
11. **Terminal State Mutation**: Merchant attempts `update` on an already `'delivered'` order to change `status` back to `'pending'`.
12. **Timestamp Spoofing / Immutable Field Mutation**: User attempts `create` with backdated `createdAt` (`!= request.time`) or `update` modifying `ownerId` / `createdAt`.
