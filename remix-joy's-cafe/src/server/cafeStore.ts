import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_GALLERY_IMAGES,
  DEFAULT_INSTAGRAM_CARD_SETTINGS,
  DEFAULT_MENU_CATEGORIES,
  DEFAULT_PUBLIC_SETTINGS,
  DEFAULT_WIFI_SETTINGS,
  VERIFIED_DISH_PHOTOS,
} from '../lib/defaultCatalog.ts';
import type {
  FeedbackEntry,
  FoodCategory,
  FoodItem,
  GalleryImageEntry,
  LoyaltyReward,
  OrderRecord,
  PublicCafeSettings,
  PublicInstagramCardSettings,
  PublicWifiInfo,
} from '../types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../.data');
const DB_FILE = path.join(DATA_DIR, 'cafe-db.json');

export interface StoredAdminAccount {
  ownerName: string;
  passwordHash: string;
  updatedAt: string;
}

export interface StoredCafeSettings {
  cafeName: string;
  logoUrl: string;
  heroImageUrl: string;
  aboutImageUrl: string;
  contactNumber: string;
  whatsappNumber: string;
  address: string;
  googleMapsUrl: string;
  openingHours: string;
  snacksTiming: string;
  ordersPaused: boolean;
  pauseMessage: string;
  dineInEnabled: boolean;
  takeawayEnabled: boolean;
  deliveryEnabled: boolean;
  guestCheckoutEnabled: boolean;
  loyaltyEarnPerRupees: number;
  loyaltyPointsPerUnit: number;
  loyaltyRedemptionRupeesPerPoint: number;
  loyaltyMinRedeemPoints: number;
  loyaltyRewards: LoyaltyReward[];
  soundAlertsEnabled: boolean;
  waPhoneNumberId: string;
  waBusinessAccountId: string;
  waOwnerCountryCode: string;
  waOwnerNumber: string;
  waAccessToken: string;
  waTemplateNewOrder: string;
  waTemplateStatusUpdate: string;
  waTemplateThankYou: string;
  waAutoNotifyOwner: boolean;
  waAutoNotifyCustomer: boolean;
  waAutoThankCustomer: boolean;
}

export interface StoredCustomer {
  id: number;
  name: string;
  phone: string;
  email: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: string | null;
  pointsBalance: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  createdAt: string;
}

export interface StoredLoyaltyTransaction {
  id: number;
  customerId: number;
  orderId: number | null;
  pointsDelta: number;
  type: 'earned' | 'redeemed' | 'admin_adjustment';
  description: string;
  createdAt: string;
}

export interface StoredContactMessage {
  id: number;
  name: string;
  phone: string;
  email: string;
  message: string;
  createdAt: string;
}

export interface StoredNotificationLog {
  id: number;
  orderId: number | null;
  orderNumber?: string;
  channel: string;
  statusLabel?: string;
  dedupeKey?: string;
  recipientPhone: string;
  status: 'sent' | 'failed' | 'skipped';
  providerMessageId?: string;
  errorMessage: string;
  createdAt: string;
}

export interface CafeDatabase {
  adminAccount: StoredAdminAccount | null;
  settings: StoredCafeSettings;
  wifi: PublicWifiInfo;
  instagramCard: PublicInstagramCardSettings;
  categories: Array<Omit<FoodCategory, 'items'>>;
  items: FoodItem[];
  gallery: GalleryImageEntry[];
  orders: OrderRecord[];
  customers: StoredCustomer[];
  loyaltyTransactions: StoredLoyaltyTransaction[];
  feedback: FeedbackEntry[];
  contactMessages: StoredContactMessage[];
  notificationLogs: StoredNotificationLog[];
  counters: {
    nextOrderSeq: number;
    nextOrderId: number;
    nextOrderItemId: number;
    nextCategoryId: number;
    nextItemId: number;
    nextOptionId: number;
    nextGalleryId: number;
    nextCustomerId: number;
    nextLoyaltyTxId: number;
    nextFeedbackId: number;
    nextContactId: number;
    nextLogId: number;
  };
}

function createInitialDatabase(): CafeDatabase {
  const categories: Array<Omit<FoodCategory, 'items'>> = [];
  const items: FoodItem[] = [];
  let maxCatId = 0;
  let maxItemId = 0;
  let maxOptionId = 0;

  for (const cat of DEFAULT_MENU_CATEGORIES) {
    maxCatId = Math.max(maxCatId, cat.id);
    categories.push({
      id: cat.id,
      slug: cat.slug,
      name: cat.name,
      description: cat.description,
      timingNotice: cat.timingNotice,
      footerNotice: cat.footerNotice,
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    });
    for (const item of cat.items) {
      maxItemId = Math.max(maxItemId, item.id);
      for (const opt of item.options) {
        maxOptionId = Math.max(maxOptionId, opt.id);
      }
      items.push({
        ...item,
        imageUrl: item.imageUrl || VERIFIED_DISH_PHOTOS[item.slug] || '',
        options: item.options.map((o) => ({ ...o })),
      });
    }
  }

  const gallery = DEFAULT_GALLERY_IMAGES.map((g) => ({
    ...g,
    createdAt: new Date().toISOString(),
  }));
  const maxGalleryId = gallery.reduce((acc, g) => Math.max(acc, g.id), 0);

  return {
    adminAccount: null,
    settings: {
      cafeName: DEFAULT_PUBLIC_SETTINGS.cafeName,
      logoUrl: DEFAULT_PUBLIC_SETTINGS.logoUrl,
      heroImageUrl: DEFAULT_PUBLIC_SETTINGS.heroImageUrl,
      aboutImageUrl: DEFAULT_PUBLIC_SETTINGS.aboutImageUrl,
      contactNumber: DEFAULT_PUBLIC_SETTINGS.contactNumber,
      whatsappNumber: DEFAULT_PUBLIC_SETTINGS.whatsappNumber,
      address: DEFAULT_PUBLIC_SETTINGS.address,
      googleMapsUrl: DEFAULT_PUBLIC_SETTINGS.googleMapsUrl,
      openingHours: DEFAULT_PUBLIC_SETTINGS.openingHours,
      snacksTiming: DEFAULT_PUBLIC_SETTINGS.snacksTiming,
      ordersPaused: DEFAULT_PUBLIC_SETTINGS.ordersPaused,
      pauseMessage: DEFAULT_PUBLIC_SETTINGS.pauseMessage,
      dineInEnabled: DEFAULT_PUBLIC_SETTINGS.dineInEnabled,
      takeawayEnabled: DEFAULT_PUBLIC_SETTINGS.takeawayEnabled,
      deliveryEnabled: DEFAULT_PUBLIC_SETTINGS.deliveryEnabled,
      guestCheckoutEnabled: true,
      loyaltyEarnPerRupees: DEFAULT_PUBLIC_SETTINGS.loyaltyEarnPerRupees,
      loyaltyPointsPerUnit: DEFAULT_PUBLIC_SETTINGS.loyaltyPointsPerUnit,
      loyaltyRedemptionRupeesPerPoint: DEFAULT_PUBLIC_SETTINGS.loyaltyRedemptionRupeesPerPoint,
      loyaltyMinRedeemPoints: DEFAULT_PUBLIC_SETTINGS.loyaltyMinRedeemPoints,
      loyaltyRewards: DEFAULT_PUBLIC_SETTINGS.loyaltyRewards.map((r) => ({ ...r })),
      soundAlertsEnabled: true,
      waPhoneNumberId: '',
      waBusinessAccountId: '',
      waOwnerCountryCode: '+91',
      waOwnerNumber: process.env['WHATSAPP_OWNER_NUMBER'] || '8595326853',
      waAccessToken: '',
      waTemplateNewOrder: '',
      waTemplateStatusUpdate: '',
      waTemplateThankYou: '',
      waAutoNotifyOwner: true,
      waAutoNotifyCustomer: true,
      waAutoThankCustomer: true,
    },
    wifi: { ...DEFAULT_WIFI_SETTINGS },
    instagramCard: {
      ...DEFAULT_INSTAGRAM_CARD_SETTINGS,
      backgroundUrls: [...DEFAULT_INSTAGRAM_CARD_SETTINGS.backgroundUrls],
      enabledTemplates: [...DEFAULT_INSTAGRAM_CARD_SETTINGS.enabledTemplates],
    },
    categories,
    items,
    gallery,
    orders: [],
    customers: [],
    loyaltyTransactions: [],
    feedback: [],
    contactMessages: [],
    notificationLogs: [],
    counters: {
      nextOrderSeq: 1001,
      nextOrderId: 1,
      nextOrderItemId: 1,
      nextCategoryId: maxCatId + 1,
      nextItemId: maxItemId + 1,
      nextOptionId: maxOptionId + 1,
      nextGalleryId: maxGalleryId + 1,
      nextCustomerId: 1,
      nextLoyaltyTxId: 1,
      nextFeedbackId: 1,
      nextContactId: 1,
      nextLogId: 1,
    },
  };
}

let cachedDb: CafeDatabase | null = null;
let cachedMtimeMs = 0;
let initPromise: Promise<CafeDatabase> | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function normalizeLoadedDatabase(rawParsed: unknown): CafeDatabase {
  const defaults = createInitialDatabase();
  const parsed =
    rawParsed && typeof rawParsed === 'object' && !Array.isArray(rawParsed)
      ? (rawParsed as Partial<CafeDatabase>)
      : {};

  const db: CafeDatabase = {
    adminAccount:
      parsed.adminAccount &&
      typeof parsed.adminAccount === 'object' &&
      typeof parsed.adminAccount.ownerName === 'string' &&
      typeof parsed.adminAccount.passwordHash === 'string'
        ? parsed.adminAccount
        : null,
    settings: { ...defaults.settings, ...(parsed.settings || {}) },
    wifi: { ...defaults.wifi, ...(parsed.wifi || {}) },
    instagramCard: { ...defaults.instagramCard, ...(parsed.instagramCard || {}) },
    categories: Array.isArray(parsed.categories) && parsed.categories.length > 0
      ? parsed.categories
      : defaults.categories,
    items: Array.isArray(parsed.items) && parsed.items.length > 0
      ? parsed.items
      : defaults.items,
    gallery: Array.isArray(parsed.gallery) ? parsed.gallery : defaults.gallery,
    orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    customers: Array.isArray(parsed.customers) ? parsed.customers : [],
    loyaltyTransactions: Array.isArray(parsed.loyaltyTransactions)
      ? parsed.loyaltyTransactions
      : [],
    feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
    contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
    notificationLogs: Array.isArray(parsed.notificationLogs) ? parsed.notificationLogs : [],
    counters: { ...defaults.counters, ...(parsed.counters || {}) },
  };

  if (!db.settings.googleMapsUrl) {
    db.settings.googleMapsUrl = DEFAULT_PUBLIC_SETTINGS.googleMapsUrl;
  }
  db.settings.guestCheckoutEnabled = true;

  // Normalize orders and repair counters so IDs never collide
  let maxOrderId = 0;
  let maxOrderItemId = 0;
  let maxOrderSeq = 1000;
  for (const ord of db.orders) {
    if ((ord.orderStatus as string) === 'Pending') {
      ord.orderStatus = 'Pending Acceptance';
    }
    if (!Array.isArray(ord.items)) {
      ord.items = [];
    }
    if (!Array.isArray(ord.statusHistory)) {
      ord.statusHistory = [
        {
          status: ord.orderStatus,
          changedBy: 'System',
          timestamp: ord.createdAt || new Date().toISOString(),
        },
      ];
    }
    maxOrderId = Math.max(maxOrderId, Number(ord.id) || 0);
    const seqMatch = /JC-(\d+)/i.exec(String(ord.orderNumber || ''));
    if (seqMatch) {
      maxOrderSeq = Math.max(maxOrderSeq, Number(seqMatch[1]) || 1000);
    }
    for (const it of ord.items) {
      maxOrderItemId = Math.max(maxOrderItemId, Number(it.id) || 0);
    }
  }

  const maxCatId = db.categories.reduce((acc, c) => Math.max(acc, Number(c.id) || 0), 0);
  const maxItemId = db.items.reduce((acc, i) => Math.max(acc, Number(i.id) || 0), 0);
  const maxOptionId = db.items.reduce(
    (acc, i) =>
      Math.max(
        acc,
        (Array.isArray(i.options) ? i.options : []).reduce(
          (oa, o) => Math.max(oa, Number(o.id) || 0),
          0,
        ),
      ),
    0,
  );
  const maxGalleryId = db.gallery.reduce((acc, g) => Math.max(acc, Number(g.id) || 0), 0);
  const maxCustomerId = db.customers.reduce((acc, c) => Math.max(acc, Number(c.id) || 0), 0);
  const maxLoyaltyId = db.loyaltyTransactions.reduce(
    (acc, t) => Math.max(acc, Number(t.id) || 0),
    0,
  );
  const maxFeedbackId = db.feedback.reduce((acc, f) => Math.max(acc, Number(f.id) || 0), 0);
  const maxContactId = db.contactMessages.reduce((acc, m) => Math.max(acc, Number(m.id) || 0), 0);
  const maxLogId = db.notificationLogs.reduce((acc, l) => Math.max(acc, Number(l.id) || 0), 0);

  db.counters = {
    nextOrderSeq: Math.max(Number(db.counters.nextOrderSeq) || 1001, maxOrderSeq + 1),
    nextOrderId: Math.max(Number(db.counters.nextOrderId) || 1, maxOrderId + 1),
    nextOrderItemId: Math.max(Number(db.counters.nextOrderItemId) || 1, maxOrderItemId + 1),
    nextCategoryId: Math.max(Number(db.counters.nextCategoryId) || 1, maxCatId + 1),
    nextItemId: Math.max(Number(db.counters.nextItemId) || 1, maxItemId + 1),
    nextOptionId: Math.max(Number(db.counters.nextOptionId) || 1, maxOptionId + 1),
    nextGalleryId: Math.max(Number(db.counters.nextGalleryId) || 1, maxGalleryId + 1),
    nextCustomerId: Math.max(Number(db.counters.nextCustomerId) || 1, maxCustomerId + 1),
    nextLoyaltyTxId: Math.max(Number(db.counters.nextLoyaltyTxId) || 1, maxLoyaltyId + 1),
    nextFeedbackId: Math.max(Number(db.counters.nextFeedbackId) || 1, maxFeedbackId + 1),
    nextContactId: Math.max(Number(db.counters.nextContactId) || 1, maxContactId + 1),
    nextLogId: Math.max(Number(db.counters.nextLogId) || 1, maxLogId + 1),
  };

  return db;
}

async function cleanupStaleTempFiles(): Promise<void> {
  try {
    const entries = await fs.readdir(DATA_DIR);
    await Promise.all(
      entries
        .filter((name) => name.endsWith('.tmp'))
        .map((name) => fs.unlink(path.join(DATA_DIR, name)).catch(() => {})),
    );
  } catch {
    // Ignore if DATA_DIR does not exist yet
  }
}

async function loadFromDisk(): Promise<CafeDatabase> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await cleanupStaleTempFiles();

  try {
    const [raw, stat] = await Promise.all([fs.readFile(DB_FILE, 'utf8'), fs.stat(DB_FILE)]);
    const parsed = JSON.parse(raw);
    const normalized = normalizeLoadedDatabase(parsed);
    cachedDb = normalized;
    cachedMtimeMs = stat.mtimeMs;
    return normalized;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | null)?.code;
    if (code !== 'ENOENT') {
      console.warn('Recovering .data/cafe-db.json after read/parse error:', err);
    }
    const fresh = createInitialDatabase();
    await persistDb(fresh);
    return fresh;
  }
}

export async function getDb(): Promise<CafeDatabase> {
  if (cachedDb) {
    try {
      const stat = await fs.stat(DB_FILE);
      if (Math.abs(stat.mtimeMs - cachedMtimeMs) > 1) {
        return await loadFromDisk();
      }
      return cachedDb;
    } catch {
      // File may have been removed; re-initialize cleanly
      cachedDb = null;
      cachedMtimeMs = 0;
    }
  }

  if (!initPromise) {
    initPromise = loadFromDisk().finally(() => {
      initPromise = null;
    });
  }
  return initPromise;
}

export async function persistDb(db: CafeDatabase): Promise<void> {
  cachedDb = db;
  const serialized = JSON.stringify(db, null, 2);

  // Chain off a recovered queue so a single transient FS error never poisons future writes
  const nextWrite = writeQueue
    .catch(() => {})
    .then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmpFile = `${DB_FILE}.${process.pid}.${crypto.randomUUID()}.tmp`;
      try {
        await fs.writeFile(tmpFile, serialized, 'utf8');
        await fs.rename(tmpFile, DB_FILE);
      } catch {
        await fs.unlink(tmpFile).catch(() => {});
        await fs.writeFile(DB_FILE, serialized, 'utf8');
      }
      const stat = await fs.stat(DB_FILE).catch(() => null);
      if (stat) {
        cachedMtimeMs = stat.mtimeMs;
      }
    });

  writeQueue = nextWrite;
  await nextWrite;
}

export function buildPublicSettings(db: CafeDatabase): PublicCafeSettings {
  const s = db.settings;
  const waConfigured = true;
  const fallbackWa = s.waOwnerNumber
    ? `${s.waOwnerCountryCode || '+91'} ${s.waOwnerNumber}`.trim()
    : '+91 8595326853';

  return {
    cafeName: s.cafeName,
    logoUrl: s.logoUrl,
    heroImageUrl: s.heroImageUrl,
    aboutImageUrl: s.aboutImageUrl,
    contactNumber: s.contactNumber,
    whatsappNumber: s.whatsappNumber || fallbackWa,
    address: s.address,
    googleMapsUrl: s.googleMapsUrl || DEFAULT_PUBLIC_SETTINGS.googleMapsUrl,
    openingHours: s.openingHours,
    snacksTiming: s.snacksTiming,
    ordersPaused: s.ordersPaused,
    pauseMessage: s.pauseMessage,
    dineInEnabled: s.dineInEnabled,
    takeawayEnabled: s.takeawayEnabled,
    deliveryEnabled: s.deliveryEnabled,
    guestCheckoutEnabled: true,
    loyaltyEarnPerRupees: s.loyaltyEarnPerRupees,
    loyaltyPointsPerUnit: s.loyaltyPointsPerUnit,
    loyaltyRedemptionRupeesPerPoint: s.loyaltyRedemptionRupeesPerPoint,
    loyaltyMinRedeemPoints: s.loyaltyMinRedeemPoints,
    loyaltyRewards: s.loyaltyRewards.filter((r) => r.isActive),
    waConfigured,
    wifi: db.wifi.isEnabled
      ? { ...db.wifi }
      : { ...db.wifi, password: '' },
    instagramCard: { ...db.instagramCard },
  };
}

export function buildPublicMenuCategories(db: CafeDatabase): FoodCategory[] {
  const activeCategories = [...db.categories]
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return activeCategories.map((cat) => ({
    ...cat,
    items: db.items
      .filter((item) => item.categoryId === cat.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => ({
        ...item,
        categoryName: cat.name,
        categorySlug: cat.slug,
      })),
  }));
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `item-${Date.now()}`
  );
}
