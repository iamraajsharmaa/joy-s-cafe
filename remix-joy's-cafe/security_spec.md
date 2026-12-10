# JOY'S CAFE Firestore Security Specification

## 1. Data Invariants
1. **Default Deny:** Any path not explicitly matched is denied for both reads and writes.
2. **Verified Identity:** Every write operation requires a verified Firebase Auth account (`request.auth != null && request.auth.token.email_verified == true`).
3. **Admin Authorization:** Admin privileges are strictly verified via email-verified bootstrapped owner email (`rajsharma76114@gmail.com`) or membership in `/admins/{uid}`. Clients can never self-register into `/admins`.
4. **PII Isolation:** `customers/{uid}`, `customers/{uid}/loyalty_transactions/{txId}`, `orders/{orderId}`, `contact_messages/{messageId}`, and `cafe_settings/private` are never publicly readable; non-admin users can only read/list documents where `uid`/`customerUid`/`authorUid == request.auth.uid`.
5. **Loyalty Anti-Tampering:** Customers create their own profile with zeroed counters (`pointsBalance == 0`, `totalOrders == 0`, `totalSpent == 0`, `lifetimeEarned == 0`, `lifetimeRedeemed == 0`) and may only update `name`, `phone`, and `updatedAt`. Only admins can credit/adjust loyalty points or modify payment/order status.
6. **Order Integrity:** Orders created by customers must start with `orderStatus == 'Pending'`, `paymentStatus == 'Unpaid'`, `loyaltyPointsCredited == false`, and `customerUid == request.auth.uid`. Customers cannot update or delete orders; only admins transition order/payment states.
7. **Feedback Moderation:** Newly submitted feedback must start with `status == 'pending'` and `adminReply == ''`. Public reads are restricted strictly to `resource.data.status == 'approved'`. Public feedback documents omit customer phone numbers.
8. **Relational Integrity:** `food_items` must reference an existing `food_categories/{categoryDocId}` on create. `loyalty_transactions` require their parent `customers/{uid}` document to exist.
9. **Temporal & Structural Integrity:** All `createdAt`/`updatedAt` timestamps must match `request.time`, `createdAt` is immutable on update, all document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), and all strings/arrays have explicit max lengths.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Escalation:** Non-admin writes `/admins/{uid}` with their own UID. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Admin Spoof:** User with `email == 'rajsharma76114@gmail.com'` and `email_verified == false` attempts to write `/cafe_settings/public`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection on Order:** Customer creates `/orders/{id}` with extra field `isVip: true`. Expected: `PERMISSION_DENIED`.
4. **Order Payment Forgery:** Customer creates `/orders/{id}` with `paymentStatus: 'Paid'` or `orderStatus: 'Completed'`. Expected: `PERMISSION_DENIED`.
5. **Order Identity Spoofing:** Customer A creates `/orders/{id}` with `customerUid: 'victim-uid'`. Expected: `PERMISSION_DENIED`.
6. **Loyalty Balance Self-Credit:** Customer updates `/customers/{uid}` changing `pointsBalance` from `0` to `9999`. Expected: `PERMISSION_DENIED`.
7. **Cross-User PII Read:** Customer A attempts `get` or `list` on `/orders/{orderOfB}` or `/customers/{uidOfB}`. Expected: `PERMISSION_DENIED`.
8. **Private WhatsApp Secret Exfiltration:** Customer attempts `get` on `/cafe_settings/private`. Expected: `PERMISSION_DENIED`.
9. **Self-Approved Review:** Customer creates `/feedback/{id}` with `status: 'approved'` and `adminReply: 'Official'`. Expected: `PERMISSION_DENIED`.
10. **Pending Review Scraping:** Unauthenticated client attempts `list` on `/feedback` without filtering `status == 'approved'`. Expected: `PERMISSION_DENIED`.
11. **ID Poisoning & Payload Bloat:** Client attempts to create `/contact_messages/bad$id..` or sends a 2000-char `message` string. Expected: `PERMISSION_DENIED`.
12. **Timestamp Forgery & Immortality Breach:** Client sends backdated `createdAt` on create or alters `createdAt` on update. Expected: `PERMISSION_DENIED`.
