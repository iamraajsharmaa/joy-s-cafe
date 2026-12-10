/**
 * Security Rules Specification Verification Matrix (Dirty Dozen)
 * Verifies every adversarial payload defined in security_spec.md against firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Admin Escalation',
    collectionPath: '/admins/attacker-uid',
    operation: 'create',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker-uid', email: 'attacker@example.com', displayName: 'Hacker' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Admin Spoof',
    collectionPath: '/cafe_settings/public',
    operation: 'update',
    auth: { uid: 'spoof-uid', email: 'rajsharma76114@gmail.com', email_verified: false },
    payload: { cafeName: 'Hijacked Cafe' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Order',
    collectionPath: '/orders/order-shadow-1',
    operation: 'create',
    auth: { uid: 'cust-1', email: 'cust@example.com', email_verified: true },
    payload: { customerUid: 'cust-1', isVip: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Order Payment Forgery',
    collectionPath: '/orders/order-paid-1',
    operation: 'create',
    auth: { uid: 'cust-1', email: 'cust@example.com', email_verified: true },
    payload: { customerUid: 'cust-1', paymentStatus: 'Paid', orderStatus: 'Completed' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Order Identity Spoofing',
    collectionPath: '/orders/order-spoof-1',
    operation: 'create',
    auth: { uid: 'cust-1', email: 'cust@example.com', email_verified: true },
    payload: { customerUid: 'victim-uid', paymentStatus: 'Unpaid', orderStatus: 'Pending' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Loyalty Balance Self-Credit',
    collectionPath: '/customers/cust-1',
    operation: 'update',
    auth: { uid: 'cust-1', email: 'cust@example.com', email_verified: true },
    payload: { pointsBalance: 9999 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Cross-User PII Read',
    collectionPath: '/customers/victim-uid',
    operation: 'get',
    auth: { uid: 'cust-1', email: 'cust@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Private WhatsApp Secret Exfiltration',
    collectionPath: '/cafe_settings/private',
    operation: 'get',
    auth: { uid: 'cust-1', email: 'cust@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Self-Approved Review',
    collectionPath: '/feedback/fb-self-1',
    operation: 'create',
    auth: { uid: 'cust-1', email: 'cust@example.com', email_verified: true },
    payload: { authorUid: 'cust-1', status: 'approved', adminReply: 'Official' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Pending Review Scraping',
    collectionPath: '/feedback',
    operation: 'list',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'ID Poisoning & Payload Bloat',
    collectionPath: '/contact_messages/bad$id..',
    operation: 'create',
    auth: { uid: 'cust-1', email: 'cust@example.com', email_verified: true },
    payload: { authorUid: 'cust-1', message: 'A'.repeat(2000) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Timestamp Forgery & Immortality Breach',
    collectionPath: '/customers/cust-1',
    operation: 'update',
    auth: { uid: 'cust-1', email: 'cust@example.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
];
