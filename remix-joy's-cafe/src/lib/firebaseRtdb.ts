import { getApp, getApps, initializeApp } from 'firebase/app';
import { get, getDatabase, onValue, ref, remove, set } from 'firebase/database';
import type { OrderHistoryEntry, OrderItem, OrderRecord, OrderStatus } from '../types';

const env = (import.meta.env || {}) as Record<string, string | undefined>;

export const firebaseConfig = {
  apiKey: env['VITE_FIREBASE_API_KEY'] || 'AIzaSyCcGfyzX-xrcF3q8OkBJa2QjdcT718R98o',
  authDomain: env['VITE_FIREBASE_AUTH_DOMAIN'] || 'joy-s-cafe.firebaseapp.com',
  databaseURL:
    env['VITE_FIREBASE_DATABASE_URL'] || 'https://joy-s-cafe-default-rtdb.firebaseio.com',
  projectId: env['VITE_FIREBASE_PROJECT_ID'] || 'joy-s-cafe',
  storageBucket: env['VITE_FIREBASE_STORAGE_BUCKET'] || 'joy-s-cafe.firebasestorage.app',
  messagingSenderId: env['VITE_FIREBASE_MESSAGING_SENDER_ID'] || '885994172458',
  appId: env['VITE_FIREBASE_APP_ID'] || '1:885994172458:web:4b78c1ce37d30bf5309a7b',
  measurementId: env['VITE_FIREBASE_MEASUREMENT_ID'] || 'G-X98RTQ8888',
};

const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const rtdb = getDatabase(firebaseApp, firebaseConfig.databaseURL);

const VALID_STATUSES: OrderStatus[] = [
  'Pending Acceptance',
  'Accepted',
  'Preparing',
  'Ready',
  'Completed',
  'Rejected',
  'Cancelled',
];

function sanitizeRtdbKey(raw: string): string {
  return raw.replace(/[.#$/[\]]/g, '_').trim();
}

/**
 * Recursively strip undefined values because Firebase Realtime Database rejects undefined fields.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    }
    return clean as T;
  }
  return value;
}

function normalizePhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

function normalizeItems(rawItems: unknown, orderId: number): OrderItem[] {
  const list = Array.isArray(rawItems)
    ? rawItems
    : rawItems && typeof rawItems === 'object'
      ? Object.values(rawItems as Record<string, unknown>)
      : [];

  return list
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((item, idx) => {
      const unitPrice = Number(item['unitPrice'] ?? item['price'] ?? 0) || 0;
      const quantity = Math.max(1, Number(item['quantity'] ?? 1) || 1);
      return {
        id: Number(item['id']) || idx + 1,
        orderId: Number(item['orderId']) || orderId,
        foodItemId: Number(item['foodItemId']) || 0,
        foodName: String(item['foodName'] ?? item['name'] ?? 'Cafe Item'),
        optionLabel: String(item['optionLabel'] ?? ''),
        unitPrice,
        quantity,
        lineTotal: Number(item['lineTotal']) || unitPrice * quantity,
      };
    });
}

function normalizeHistory(
  rawHistory: unknown,
  fallbackStatus: OrderStatus,
  fallbackTimestamp: string,
): OrderHistoryEntry[] {
  const list = Array.isArray(rawHistory)
    ? rawHistory
    : rawHistory && typeof rawHistory === 'object'
      ? Object.values(rawHistory as Record<string, unknown>)
      : [];

  const parsed = list
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => {
      const st = String(entry['status'] || fallbackStatus);
      const safeStatus: OrderStatus = VALID_STATUSES.includes(st as OrderStatus)
        ? (st as OrderStatus)
        : fallbackStatus;
      const mapped: OrderHistoryEntry = {
        status: safeStatus,
        changedBy: String(entry['changedBy'] || 'System'),
        timestamp: String(entry['timestamp'] || fallbackTimestamp),
      };
      if (entry['note']) {
        mapped.note = String(entry['note']);
      }
      return mapped;
    });

  if (parsed.length === 0) {
    return [
      {
        status: fallbackStatus,
        changedBy: 'System',
        timestamp: fallbackTimestamp,
      },
    ];
  }
  return parsed;
}

export function normalizeRtdbOrder(raw: unknown, fallbackKey?: string): OrderRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const d = raw as Record<string, unknown>;

  const orderNumber = String(d['orderNumber'] || fallbackKey || '').trim();
  if (!orderNumber) return null;

  const createdAt = String(d['createdAt'] || new Date().toISOString());
  const updatedAt = String(d['updatedAt'] || createdAt);

  const rawId = Number(d['id']);
  const derivedNumericId =
    Number.isFinite(rawId) && rawId > 0
      ? rawId
      : Math.abs(
          Array.from(orderNumber).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7),
        ) || Date.now();

  const rawStatus = String(d['orderStatus'] || 'Pending Acceptance');
  const orderStatus: OrderStatus =
    rawStatus === 'Pending'
      ? 'Pending Acceptance'
      : VALID_STATUSES.includes(rawStatus as OrderStatus)
        ? (rawStatus as OrderStatus)
        : 'Pending Acceptance';

  const rawOrderType = String(d['orderType'] || 'dine_in');
  const orderType: 'dine_in' | 'takeaway' | 'delivery' =
    rawOrderType === 'takeaway' || rawOrderType === 'delivery' ? rawOrderType : 'dine_in';

  const items = normalizeItems(d['items'], derivedNumericId);
  const computedSubtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const subtotal = Number(d['subtotal']) || computedSubtotal;
  const discountAmount = Number(d['discountAmount']) || 0;
  const totalAmount = Number(d['totalAmount']) || Math.max(0, subtotal - discountAmount);

  const record: OrderRecord = {
    id: derivedNumericId,
    orderNumber,
    customerId: d['customerId'] ? Number(d['customerId']) : null,
    customerName: String(d['customerName'] || 'Guest Customer'),
    customerPhone: String(d['customerPhone'] || ''),
    orderType,
    tableNumber: String(d['tableNumber'] || ''),
    deliveryAddress: String(d['deliveryAddress'] || ''),
    specialInstructions: String(d['specialInstructions'] || ''),
    subtotal,
    discountAmount,
    loyaltyPointsRedeemed: Number(d['loyaltyPointsRedeemed']) || 0,
    totalAmount,
    paymentMethod: 'Pay at Counter',
    paymentStatus: d['paymentStatus'] === 'Paid' ? 'Paid' : 'Unpaid',
    orderStatus,
    loyaltyPointsCredited: Boolean(d['loyaltyPointsCredited']),
    whatsappOptIn: d['whatsappOptIn'] !== false,
    items,
    statusHistory: normalizeHistory(d['statusHistory'], orderStatus, createdAt),
    createdAt,
    updatedAt,
  };

  if (d['rejectionReason']) {
    record.rejectionReason = String(d['rejectionReason']);
  }
  if (d['acceptedAt']) {
    record.acceptedAt = String(d['acceptedAt']);
  }
  if (d['rejectedAt']) {
    record.rejectedAt = String(d['rejectedAt']);
  }

  return record;
}

export async function saveOrderToRtdb(order: OrderRecord): Promise<void> {
  const key = sanitizeRtdbKey(order.orderNumber || `JC-${Date.now()}`);
  const payload = stripUndefined({
    ...order,
    orderNumber: order.orderNumber || key,
    updatedAt: order.updatedAt || new Date().toISOString(),
  });
  await set(ref(rtdb, `orders/${key}`), payload);
}

export async function updateOrderInRtdb(order: OrderRecord): Promise<void> {
  await saveOrderToRtdb(order);
}

export async function clearOrdersInRtdb(): Promise<void> {
  await remove(ref(rtdb, 'orders'));
}

export function subscribeToRtdbOrders(
  onOrders: (orders: OrderRecord[]) => void,
  onError?: (err: Error) => void,
): () => void {
  const ordersRef = ref(rtdb, 'orders');
  return onValue(
    ordersRef,
    (snapshot) => {
      const val = snapshot.val();
      if (!val || typeof val !== 'object') {
        onOrders([]);
        return;
      }
      const list: OrderRecord[] = [];
      for (const [key, entry] of Object.entries(val as Record<string, unknown>)) {
        const normalized = normalizeRtdbOrder(entry, key);
        if (normalized) {
          list.push(normalized);
        }
      }
      list.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      onOrders(list);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error('Realtime Database sync error'));
      }
    },
  );
}

export async function lookupOrderInRtdb(
  orderNumber: string,
  customerPhone: string,
): Promise<OrderRecord | null> {
  const key = sanitizeRtdbKey(orderNumber.trim().toUpperCase());
  if (!key) return null;
  const snap = await get(ref(rtdb, `orders/${key}`));
  if (!snap.exists()) return null;
  const normalized = normalizeRtdbOrder(snap.val(), key);
  if (!normalized) return null;
  if (normalizePhone(normalized.customerPhone) !== normalizePhone(customerPhone)) {
    return null;
  }
  return normalized;
}

export function subscribeToRtdbOrderByNumber(
  orderNumber: string,
  customerPhone: string,
  onOrder: (order: OrderRecord) => void,
): () => void {
  const key = sanitizeRtdbKey(orderNumber.trim().toUpperCase());
  if (!key) return () => {};
  const orderRef = ref(rtdb, `orders/${key}`);
  return onValue(
    orderRef,
    (snapshot) => {
      if (!snapshot.exists()) return;
      const normalized = normalizeRtdbOrder(snapshot.val(), key);
      if (
        normalized &&
        normalizePhone(normalized.customerPhone) === normalizePhone(customerPhone)
      ) {
        onOrder(normalized);
      }
    },
    () => {
      // Ignore transient listener errors
    },
  );
}

export function buildDirectWhatsappOrderUrl(
  cafeName: string,
  ownerWhatsappNumber: string,
  order: OrderRecord,
): string {
  const rawDigits = String(ownerWhatsappNumber || '').replace(/\D/g, '');
  const e164 =
    rawDigits.length === 10
      ? `91${rawDigits}`
      : rawDigits.length >= 11
        ? rawDigits
        : '918595326853';

  const itemsText = order.items
    .map(
      (i) =>
        `• ${i.foodName}${i.optionLabel ? ` (${i.optionLabel})` : ''} × ${i.quantity} (₹${i.lineTotal})`,
    )
    .join('\n');

  const orderTypeLabel =
    order.orderType === 'dine_in'
      ? order.tableNumber
        ? `Dine-in (Table ${order.tableNumber})`
        : 'Dine-in'
      : order.orderType === 'delivery'
        ? 'Delivery'
        : 'Takeaway';

  const lines = [
    `*${cafeName} – NEW ORDER RECEIVED!*`,
    '',
    'A new customer order has arrived.',
    '',
    `Order ID: *${order.orderNumber}*`,
    `Customer: ${order.customerName}`,
    `Mobile: ${order.customerPhone}`,
    `Items:\n${itemsText}`,
    `Total: *₹${order.totalAmount}*`,
    `Order Type: ${orderTypeLabel}`,
    order.orderType === 'delivery' && order.deliveryAddress
      ? `Delivery Address: ${order.deliveryAddress}`
      : '',
    order.specialInstructions ? `Special Instructions: ${order.specialInstructions}` : '',
    `Payment: ${order.paymentMethod}`,
    `Status: ${order.orderStatus}`,
    '',
    `Please open your ${cafeName} Admin Panel to accept or reject this order.`,
  ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''));

  return `https://wa.me/${e164}?text=${encodeURIComponent(lines.join('\n'))}`;
}
