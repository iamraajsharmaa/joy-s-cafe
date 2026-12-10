import type { OrderRecord, OrderStatus } from '../types.ts';
import type { CafeDatabase } from './cafeStore.ts';

const RTDB_BASE_URL = (
  process.env['FIREBASE_DATABASE_URL'] ||
  process.env['VITE_FIREBASE_DATABASE_URL'] ||
  'https://joy-s-cafe-default-rtdb.firebaseio.com'
).replace(/\/+$/, '');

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

function normalizeIsoTimestamp(value: unknown, fallback: string): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return fallback;
}

function normalizeServerRtdbOrder(raw: unknown, fallbackKey?: string): OrderRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const d = raw as Record<string, unknown>;
  const orderNumber = String(d['orderNumber'] || fallbackKey || '').trim();
  if (!orderNumber) return null;

  const now = new Date().toISOString();
  const createdAt = normalizeIsoTimestamp(d['createdAt'], now);
  const updatedAt = normalizeIsoTimestamp(d['updatedAt'], createdAt);

  const rawItems = Array.isArray(d['items'])
    ? d['items']
    : d['items'] && typeof d['items'] === 'object'
      ? Object.values(d['items'] as Record<string, unknown>)
      : [];

  const items = rawItems
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((item, idx) => {
      const unitPrice = Number(item['unitPrice'] ?? item['price'] ?? 0) || 0;
      const quantity = Math.max(1, Number(item['quantity'] ?? 1) || 1);
      return {
        id: Number(item['id']) || idx + 1,
        orderId: Number(item['orderId']) || Number(d['id']) || 0,
        foodItemId: Number(item['foodItemId']) || 0,
        foodName: String(item['foodName'] ?? item['name'] ?? 'Cafe Item'),
        optionLabel: String(item['optionLabel'] ?? ''),
        unitPrice,
        quantity,
        lineTotal: Number(item['lineTotal']) || unitPrice * quantity,
      };
    });

  const subtotal = Number(d['subtotal']) || items.reduce((s, i) => s + i.lineTotal, 0);
  const discountAmount = Number(d['discountAmount']) || 0;
  const totalAmount = Number(d['totalAmount']) || Math.max(0, subtotal - discountAmount);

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

  const rawHistory = Array.isArray(d['statusHistory'])
    ? d['statusHistory']
    : d['statusHistory'] && typeof d['statusHistory'] === 'object'
      ? Object.values(d['statusHistory'] as Record<string, unknown>)
      : [];

  const statusHistory = rawHistory
    .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
    .map((h) => ({
      status: String(h['status'] || orderStatus),
      changedBy: String(h['changedBy'] || 'System'),
      ...(h['note'] ? { note: String(h['note']) } : {}),
      timestamp: normalizeIsoTimestamp(h['timestamp'], createdAt),
    }));

  return {
    id: Number(d['id']) || 0,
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
    ...(d['idempotencyKey'] ? { idempotencyKey: String(d['idempotencyKey']) } : {}),
    ...(d['acceptedAt'] ? { acceptedAt: normalizeIsoTimestamp(d['acceptedAt'], updatedAt) } : {}),
    ...(d['rejectedAt'] ? { rejectedAt: normalizeIsoTimestamp(d['rejectedAt'], updatedAt) } : {}),
    ...(d['rejectionReason'] ? { rejectionReason: String(d['rejectionReason']) } : {}),
    statusHistory:
      statusHistory.length > 0
        ? statusHistory
        : [{ status: orderStatus, changedBy: 'System', timestamp: createdAt }],
    createdAt,
    updatedAt,
    items,
  };
}

export async function mirrorOrderToRtdb(order: OrderRecord): Promise<boolean> {
  const key = sanitizeRtdbKey(order.orderNumber || `JC-${order.id}`);
  try {
    const res = await fetch(`${RTDB_BASE_URL}/orders/${encodeURIComponent(key)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stripUndefined(order)),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch (err) {
    console.warn('RTDB mirror write failed:', err);
    return false;
  }
}

export async function clearRtdbOrders(): Promise<boolean> {
  try {
    const res = await fetch(`${RTDB_BASE_URL}/orders.json`, {
      method: 'DELETE',
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch (err) {
    console.warn('RTDB clear orders failed:', err);
    return false;
  }
}

export async function fetchRtdbOrders(): Promise<OrderRecord[]> {
  try {
    const res = await fetch(`${RTDB_BASE_URL}/orders.json`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as Record<string, unknown> | null;
    if (!data || typeof data !== 'object') return [];
    const list: OrderRecord[] = [];
    for (const [key, entry] of Object.entries(data)) {
      const normalized = normalizeServerRtdbOrder(entry, key);
      if (normalized) list.push(normalized);
    }
    return list;
  } catch {
    return [];
  }
}

export async function fetchRtdbOrderByNumber(orderNumber: string): Promise<OrderRecord | null> {
  const key = sanitizeRtdbKey(orderNumber.trim().toUpperCase());
  if (!key) return null;
  try {
    const res = await fetch(`${RTDB_BASE_URL}/orders/${encodeURIComponent(key)}.json`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return normalizeServerRtdbOrder(data, key);
  } catch {
    return null;
  }
}

let lastSyncMs = 0;

/**
 * Bidirectional merge between Firebase Realtime Database `orders` node and local DB.
 * Ensures orders placed from any phone/instance appear in analytics, customers, reports,
 * and prevents Order ID collisions across instances.
 */
export async function syncOrdersWithRtdb(
  db: CafeDatabase,
  options: { force?: boolean; pushLocalMissing?: boolean } = {},
): Promise<boolean> {
  const nowMs = Date.now();
  if (!options.force && nowMs - lastSyncMs < 4000) {
    return false;
  }
  lastSyncMs = nowMs;

  const rtdbOrders = await fetchRtdbOrders();
  let changed = false;

  const localByNumber = new Map<string, OrderRecord>();
  for (const ord of db.orders) {
    localByNumber.set(ord.orderNumber.toUpperCase(), ord);
  }

  const rtdbNumbers = new Set<string>();

  for (const rOrd of rtdbOrders) {
    const key = rOrd.orderNumber.toUpperCase();
    rtdbNumbers.add(key);

    const seqMatch = /JC-(\d+)/i.exec(rOrd.orderNumber);
    if (seqMatch) {
      const seqNum = Number(seqMatch[1]) || 1000;
      if (seqNum >= db.counters.nextOrderSeq) {
        db.counters.nextOrderSeq = seqNum + 1;
        changed = true;
      }
    }

    const existing = localByNumber.get(key);
    if (!existing) {
      // Ensure customer record exists
      let customerId = rOrd.customerId;
      const phone = rOrd.customerPhone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
      if (phone) {
        let cust = db.customers.find((c) => c.phone === phone);
        if (!cust) {
          cust = {
            id: db.counters.nextCustomerId++,
            name: rOrd.customerName,
            phone,
            email: '',
            totalOrders: 1,
            totalSpent: rOrd.paymentStatus === 'Paid' ? rOrd.totalAmount : 0,
            lastOrderAt: rOrd.createdAt,
            pointsBalance: 0,
            lifetimeEarned: 0,
            lifetimeRedeemed: 0,
            createdAt: rOrd.createdAt,
          };
          db.customers.unshift(cust);
        } else {
          cust.totalOrders += 1;
          if (
            !cust.lastOrderAt ||
            new Date(rOrd.createdAt).getTime() > new Date(cust.lastOrderAt).getTime()
          ) {
            cust.lastOrderAt = rOrd.createdAt;
            cust.name = rOrd.customerName;
          }
        }
        customerId = cust.id;
      }

      const assignedId = db.counters.nextOrderId++;
      const imported: OrderRecord = {
        ...rOrd,
        id: assignedId,
        customerId,
        items: rOrd.items.map((it) => ({
          ...it,
          id: db.counters.nextOrderItemId++,
          orderId: assignedId,
        })),
      };
      db.orders.unshift(imported);
      localByNumber.set(key, imported);
      changed = true;
    } else {
      const rtdbTs = new Date(rOrd.updatedAt || rOrd.createdAt).getTime();
      const localTs = new Date(existing.updatedAt || existing.createdAt).getTime();
      if (rtdbTs > localTs) {
        existing.orderStatus = rOrd.orderStatus;
        existing.paymentStatus = rOrd.paymentStatus;
        existing.updatedAt = rOrd.updatedAt;
        if (rOrd.acceptedAt) existing.acceptedAt = rOrd.acceptedAt;
        if (rOrd.rejectedAt) existing.rejectedAt = rOrd.rejectedAt;
        if (rOrd.rejectionReason) existing.rejectionReason = rOrd.rejectionReason;
        if (Array.isArray(rOrd.statusHistory) && rOrd.statusHistory.length > 0) {
          existing.statusHistory = rOrd.statusHistory;
        }
        changed = true;
      }
    }
  }

  if (options.pushLocalMissing) {
    for (const localOrd of db.orders) {
      if (!rtdbNumbers.has(localOrd.orderNumber.toUpperCase())) {
        await mirrorOrderToRtdb(localOrd);
      }
    }
  }

  if (changed) {
    db.orders.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  return changed;
}
