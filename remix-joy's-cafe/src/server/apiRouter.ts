import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { VERIFIED_DISH_PHOTOS } from '../lib/defaultCatalog.ts';
import {
  hashPassword,
  normalizeIndianPhone,
  rateLimit,
  sanitizeText,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from '../lib/security.ts';
import { realtimeHub } from '../realtime/wsHub.ts';
import type {
  FeedbackEntry,
  FoodItemOption,
  InstagramCardTemplate,
  LoyaltyReward,
  OrderItem,
  OrderRecord,
  OrderStatus,
} from '../types.ts';
import {
  buildPublicMenuCategories,
  buildPublicSettings,
  getDb,
  persistDb,
  slugify,
} from './cafeStore.ts';
import {
  clearRtdbOrders,
  fetchRtdbOrderByNumber,
  mirrorOrderToRtdb,
  syncOrdersWithRtdb,
} from './rtdbSync.ts';
import {
  buildAdminTestWhatsAppUrl,
  buildCustomerStatusWhatsAppUrl,
  buildOwnerNewOrderWhatsAppUrl,
  getEffectiveAdminWhatsAppRecipient,
  normalizeWhatsAppNumber,
} from './whatsappService.ts';

interface AdminRequest extends Request {
  admin?: {
    id: number;
    displayName: string;
    username: string;
    email: string;
  };
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireAdmin(req: AdminRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload || payload['role'] !== 'admin') {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.admin = {
    id: Number(payload.sub) || 1,
    displayName: payload.name || 'Owner',
    username: payload.username || 'owner',
    email: payload.email || '',
  };
  next();
}

function csvEscape(val: unknown): string {
  let str = String(val ?? '');
  // Neutralize CSV formula injection (Excel / Sheets)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getLocalDayKey(iso: string): string {
  const d = new Date(iso);
  const ist = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function getTodayKey(): string {
  return getLocalDayKey(new Date().toISOString());
}

function getYesterdayKey(): string {
  const d = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return getLocalDayKey(d.toISOString());
}

function normalizeOrderIdForCompare(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function createApiRouter() {
  const router = express.Router();

  // =========================================================================
  // PUBLIC STOREFRONT ENDPOINTS (No Google Sign-In Required)
  // =========================================================================

  router.get('/settings/public', async (_req: Request, res: Response) => {
    const db = await getDb();
    res.json(buildPublicSettings(db));
  });

  router.get('/menu', async (_req: Request, res: Response) => {
    const db = await getDb();
    res.json({ categories: buildPublicMenuCategories(db) });
  });

  router.get('/gallery', async (_req: Request, res: Response) => {
    const db = await getDb();
    const images = db.gallery
      .filter((img) => img.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    res.json({ images });
  });

  router.get('/wifi', async (_req: Request, res: Response) => {
    const db = await getDb();
    res.json({
      wifi: db.wifi.isEnabled ? db.wifi : { ...db.wifi, password: '' },
    });
  });

  router.get('/feedback/approved', async (_req: Request, res: Response) => {
    const db = await getDb();
    const reviews = db.feedback
      .filter((f) => f.status === 'approved')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ customerPhone: _omitPhone, ...pub }) => pub);
    res.json({ reviews });
  });

  // =========================================================================
  // GUEST CHECKOUT — PLACE ORDER (NO GOOGLE SIGN-IN REQUIRED)
  // =========================================================================

  router.post(
    '/orders',
    rateLimit(60_000, 30),
    async (req: Request, res: Response) => {
      try {
        const db = await getDb();
        if (db.settings.ordersPaused) {
          res.status(400).json({ error: db.settings.pauseMessage || 'Orders are currently paused.' });
          return;
        }

        const customerName = sanitizeText(req.body?.customerName, 80);
        const normalizedPhone = normalizeIndianPhone(req.body?.customerPhone);
        const rawOrderType = String(req.body?.orderType || 'dine_in');
        const tableNumber = sanitizeText(req.body?.tableNumber, 20);
        const deliveryAddress = sanitizeText(req.body?.deliveryAddress, 240);
        const specialInstructions = sanitizeText(req.body?.specialInstructions, 300);
        const idempotencyKey = sanitizeText(req.body?.idempotencyKey, 80);
        const whatsappOptIn = req.body?.whatsappOptIn !== false;
        const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

        // Deduplicate accidental double-submissions using idempotency key
        if (idempotencyKey) {
          const existingOrder = db.orders.find(
            (o) => o.idempotencyKey && o.idempotencyKey === idempotencyKey,
          );
          if (existingOrder) {
            const existingToken = signSessionToken(
              {
                sub: existingOrder.orderNumber,
                role: 'order_tracker',
                name: existingOrder.customerName,
                orderNumber: existingOrder.orderNumber,
                phone: existingOrder.customerPhone,
              },
              7 * 24 * 60 * 60,
            );
            const waLink = buildOwnerNewOrderWhatsAppUrl(db, existingOrder);
            res.status(200).json({
              order: existingOrder,
              accessToken: existingToken,
              whatsappOrderUrl: waLink.url,
              duplicate: true,
            });
            return;
          }
        }

        if (customerName.length < 2) {
          res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
          return;
        }
        if (!normalizedPhone) {
          res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
          return;
        }
        if (!['dine_in', 'takeaway', 'delivery'].includes(rawOrderType)) {
          res.status(400).json({ error: 'Please select Dine-in or Takeaway.' });
          return;
        }
        const orderType = rawOrderType as 'dine_in' | 'takeaway' | 'delivery';

        if (orderType === 'dine_in' && !db.settings.dineInEnabled) {
          res.status(400).json({ error: 'Dine-in ordering is currently unavailable.' });
          return;
        }
        if (orderType === 'takeaway' && !db.settings.takeawayEnabled) {
          res.status(400).json({ error: 'Takeaway ordering is currently unavailable.' });
          return;
        }
        if (orderType === 'delivery' && !db.settings.deliveryEnabled) {
          res.status(400).json({ error: 'Delivery ordering is currently unavailable.' });
          return;
        }
        if (orderType === 'dine_in' && !tableNumber) {
          res.status(400).json({ error: 'Please enter your Table Number for Dine-in orders.' });
          return;
        }
        if (orderType === 'delivery' && deliveryAddress.length < 5) {
          res.status(400).json({ error: 'Please enter your delivery address.' });
          return;
        }
        if (rawItems.length === 0 || rawItems.length > 40) {
          res.status(400).json({ error: 'Your cart is empty. Please add at least one item.' });
          return;
        }

        // Authoritative server-side pricing from catalog
        const orderId = db.counters.nextOrderId++;
        const resolvedItems: OrderItem[] = [];
        let subtotal = 0;

        for (const entry of rawItems) {
          const foodItemId = Number(entry?.foodItemId);
          const optionId =
            entry?.optionId !== null && entry?.optionId !== undefined
              ? Number(entry.optionId)
              : null;
          const quantity = Math.floor(Number(entry?.quantity));

          if (!Number.isInteger(foodItemId) || quantity < 1 || quantity > 50) {
            res.status(400).json({ error: 'Invalid item or quantity in cart.' });
            return;
          }

          const menuItem = db.items.find((it) => it.id === foodItemId);
          if (!menuItem || !menuItem.isAvailable) {
            res.status(400).json({
              error: menuItem
                ? `"${menuItem.name}" is currently unavailable.`
                : 'One or more menu items are no longer available.',
            });
            return;
          }

          let unitPrice = menuItem.price;
          let optionLabel = '';
          if (optionId !== null) {
            const opt = menuItem.options.find((o) => o.id === optionId);
            if (!opt) {
              res.status(400).json({ error: `Invalid portion option selected for "${menuItem.name}".` });
              return;
            }
            unitPrice = opt.price;
            optionLabel = opt.label;
          }

          const lineTotal = unitPrice * quantity;
          subtotal += lineTotal;
          resolvedItems.push({
            id: db.counters.nextOrderItemId++,
            orderId,
            foodItemId: menuItem.id,
            foodName: menuItem.name,
            optionLabel,
            unitPrice,
            quantity,
            lineTotal,
          });
        }

        // Upsert guest customer profile by normalized phone
        const now = new Date().toISOString();
        let customer = db.customers.find((c) => c.phone === normalizedPhone);
        if (!customer) {
          customer = {
            id: db.counters.nextCustomerId++,
            name: customerName,
            phone: normalizedPhone,
            email: '',
            totalOrders: 0,
            totalSpent: 0,
            lastOrderAt: now,
            pointsBalance: 0,
            lifetimeEarned: 0,
            lifetimeRedeemed: 0,
            createdAt: now,
          };
          db.customers.push(customer);
        } else {
          customer.name = customerName;
          customer.lastOrderAt = now;
        }
        customer.totalOrders += 1;

        // Sync sequence counter with Firebase RTDB before assigning Order ID so phones never collide
        await syncOrdersWithRtdb(db, { force: true });
        const orderNumber = `JC-${db.counters.nextOrderSeq++}`;
        const order: OrderRecord = {
          id: orderId,
          orderNumber,
          customerId: customer.id,
          customerName,
          customerPhone: normalizedPhone,
          orderType,
          tableNumber: orderType === 'dine_in' ? tableNumber : '',
          deliveryAddress: orderType === 'delivery' ? deliveryAddress : '',
          specialInstructions,
          subtotal,
          discountAmount: 0,
          loyaltyPointsRedeemed: 0,
          totalAmount: subtotal,
          paymentMethod: 'Pay at Counter',
          paymentStatus: 'Unpaid',
          orderStatus: 'Pending Acceptance',
          loyaltyPointsCredited: false,
          whatsappOptIn,
          idempotencyKey: idempotencyKey || undefined,
          statusHistory: [
            {
              status: 'Pending Acceptance',
              changedBy: customerName,
              note: 'Order placed via Guest Checkout (Pay at Counter)',
              timestamp: now,
            },
          ],
          createdAt: now,
          updatedAt: now,
          items: resolvedItems,
        };

        db.orders.unshift(order);
        await persistDb(db);
        await mirrorOrderToRtdb(order);

        // Broadcast live new order notification to Admin Dashboard immediately
        realtimeHub.broadcastAdmin('order:new', { order });

        // Build direct pre-filled WhatsApp link (https://wa.me/918595326853?text=...) using the active Admin WhatsApp Number
        const waLink = buildOwnerNewOrderWhatsAppUrl(db, order);

        const accessToken = signSessionToken(
          {
            sub: order.orderNumber,
            role: 'order_tracker',
            name: customerName,
            orderNumber: order.orderNumber,
            phone: normalizedPhone,
          },
          7 * 24 * 60 * 60,
        );

        res.status(201).json({
          order,
          accessToken,
          whatsappOrderUrl: waLink.url,
        });
      } catch (err) {
        console.error('Guest order placement failed:', err);
        res.status(500).json({ error: 'Unable to place your order right now. Please try again.' });
      }
    },
  );

  // =========================================================================
  // GUEST ORDER STATUS TRACKING (Order ID + Mobile Number OR Access Token)
  // =========================================================================

  router.get(
    '/orders/track/:orderNumber',
    rateLimit(60_000, 60),
    async (req: Request, res: Response) => {
      const db = await getDb();
      const rawOrderNum = sanitizeText(req.params['orderNumber'], 30).toUpperCase();
      const normalizedTarget = normalizeOrderIdForCompare(rawOrderNum);
      const rawPhone = String(req.query['phone'] || '');
      const rawToken = String(req.query['token'] || '');

      let order = db.orders.find(
        (o) => normalizeOrderIdForCompare(o.orderNumber) === normalizedTarget,
      );
      if (!order) {
        const rtdbOrder = await fetchRtdbOrderByNumber(rawOrderNum);
        if (rtdbOrder) {
          order = rtdbOrder;
        }
      }
      if (!order) {
        res.status(404).json({ error: 'No order found matching that Order ID and mobile number.' });
        return;
      }

      let authorized = false;
      if (rawToken) {
        const verified = verifySessionToken(rawToken);
        if (
          verified &&
          verified.role === 'order_tracker' &&
          String(verified.orderNumber || '').toUpperCase() === order.orderNumber.toUpperCase()
        ) {
          authorized = true;
        }
      }
      if (!authorized && rawPhone) {
        const normPhone = normalizeIndianPhone(rawPhone);
        if (normPhone && normPhone === order.customerPhone) {
          authorized = true;
        }
      }

      if (!authorized) {
        res.status(404).json({ error: 'No order found matching that Order ID and mobile number.' });
        return;
      }

      const accessToken = signSessionToken(
        {
          sub: order.orderNumber,
          role: 'order_tracker',
          name: order.customerName,
          orderNumber: order.orderNumber,
          phone: order.customerPhone,
        },
        7 * 24 * 60 * 60,
      );

      const customer = db.customers.find((c) => c.phone === order.customerPhone) || null;
      const customerTransactions = customer
        ? db.loyaltyTransactions
            .filter((t) => t.customerId === customer.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [];

      const waLink = buildOwnerNewOrderWhatsAppUrl(db, order);

      res.json({
        order,
        accessToken,
        whatsappOrderUrl: waLink.url,
        customerPoints: customer
          ? {
              name: customer.name,
              pointsBalance: customer.pointsBalance,
              lifetimeEarned: customer.lifetimeEarned,
              lifetimeRedeemed: customer.lifetimeRedeemed,
              transactions: customerTransactions,
            }
          : null,
      });
    },
  );

  // =========================================================================
  // GUEST FEEDBACK & CONTACT MESSAGES (NO GOOGLE SIGN-IN REQUIRED)
  // =========================================================================

  router.post(
    '/feedback',
    rateLimit(60_000, 15),
    async (req: Request, res: Response) => {
      const db = await getDb();
      const customerName = sanitizeText(req.body?.customerName, 80);
      const rawPhone = String(req.body?.customerPhone || '').trim();
      const customerPhone = rawPhone ? normalizeIndianPhone(rawPhone) || '' : '';
      const orderNumber = sanitizeText(req.body?.orderNumber, 30).toUpperCase();
      const comment = sanitizeText(req.body?.comment, 800);

      const clampRating = (v: unknown) => Math.min(5, Math.max(1, Math.round(Number(v) || 5)));
      const overallRating = clampRating(req.body?.overallRating);
      const foodRating = clampRating(req.body?.foodRating);
      const serviceRating = clampRating(req.body?.serviceRating);
      const staffRating = clampRating(req.body?.staffRating);

      if (customerName.length < 2) {
        res.status(400).json({ error: 'Please enter your name.' });
        return;
      }

      const matchedOrder = orderNumber
        ? db.orders.find((o) => o.orderNumber.toUpperCase() === orderNumber)
        : undefined;

      const entry: FeedbackEntry = {
        id: db.counters.nextFeedbackId++,
        orderId: matchedOrder?.id ?? null,
        customerName,
        customerPhone,
        overallRating,
        foodRating,
        serviceRating,
        staffRating,
        comment,
        status: 'pending',
        adminReply: '',
        repliedAt: null,
        createdAt: new Date().toISOString(),
      };

      db.feedback.unshift(entry);
      await persistDb(db);

      res.status(201).json({
        message: "Thank you for your feedback! It has been sent to the JOY'S CAFE team for review.",
      });
    },
  );

  router.post(
    '/contact',
    rateLimit(60_000, 15),
    async (req: Request, res: Response) => {
      const db = await getDb();
      const name = sanitizeText(req.body?.name, 80);
      const rawPhone = sanitizeText(req.body?.phone, 24);
      const phone = normalizeIndianPhone(rawPhone) || rawPhone;
      const email = sanitizeText(req.body?.email, 120);
      const message = sanitizeText(req.body?.message, 1000);

      if (name.length < 2) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (!phone || phone.length < 7) {
        res.status(400).json({ error: 'Please enter a valid mobile number.' });
        return;
      }
      if (message.length < 5) {
        res.status(400).json({ error: 'Please write a brief message.' });
        return;
      }

      db.contactMessages.unshift({
        id: db.counters.nextContactId++,
        name,
        phone,
        email,
        message,
        createdAt: new Date().toISOString(),
      });
      await persistDb(db);

      res.status(201).json({
        message: "Message sent! Our JOY'S CAFE team will get back to you shortly.",
      });
    },
  );

  // =========================================================================
  // ADMIN AUTHENTICATION — OWNER NAME & PASSWORD ONLY (NO GOOGLE SIGN-IN)
  // =========================================================================

  router.get('/admin/auth/status', async (_req: Request, res: Response) => {
    const db = await getDb();
    const envPasscode = (process.env['ADMIN_PASSCODE'] || '').trim();
    const envOwnerName = (process.env['ADMIN_OWNER_NAME'] || '').trim();
    const hasStoredAccount = Boolean(db.adminAccount?.passwordHash);
    const needsSetup = !hasStoredAccount && !envPasscode;
    res.json({
      needsSetup,
      envPasscodeActive: !hasStoredAccount && Boolean(envPasscode),
      ownerHint: hasStoredAccount ? undefined : envOwnerName ? undefined : undefined,
    });
  });

  router.post(
    '/admin/auth/setup',
    rateLimit(60_000, 10),
    async (req: Request, res: Response) => {
      const db = await getDb();
      const envPasscode = (process.env['ADMIN_PASSCODE'] || '').trim();
      if (db.adminAccount?.passwordHash || envPasscode) {
        res.status(409).json({
          error: 'Owner account is already configured. Please sign in with your Owner Name and Password.',
        });
        return;
      }

      const ownerName = sanitizeText(req.body?.ownerName, 60);
      const password = String(req.body?.password || '');

      if (ownerName.length < 2) {
        res.status(400).json({ error: 'Owner Name must be at least 2 characters.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
        return;
      }

      db.adminAccount = {
        ownerName,
        passwordHash: hashPassword(password),
        updatedAt: new Date().toISOString(),
      };
      await persistDb(db);

      const username = slugify(ownerName);
      const token = signSessionToken(
        {
          role: 'admin',
          sub: '1',
          name: ownerName,
          username,
          email: '',
        },
        12 * 60 * 60,
      );

      res.status(201).json({
        token,
        admin: {
          id: 1,
          displayName: ownerName,
          username,
          email: '',
        },
      });
    },
  );

  router.post(
    '/admin/auth/login',
    rateLimit(60_000, 15),
    async (req: Request, res: Response) => {
      const db = await getDb();
      const ownerName = sanitizeText(req.body?.ownerName, 60);
      const password = String(req.body?.password || '');

      if (!ownerName || !password) {
        res.status(400).json({ error: 'Please enter both Owner Name and Password.' });
        return;
      }

      const envPasscode = (process.env['ADMIN_PASSCODE'] || '').trim();
      const envOwnerName = (process.env['ADMIN_OWNER_NAME'] || '').trim();

      if (db.adminAccount?.passwordHash) {
        const nameMatches =
          ownerName.toLowerCase() === db.adminAccount.ownerName.trim().toLowerCase();
        const passwordMatches = verifyPassword(password, db.adminAccount.passwordHash);
        if (!nameMatches || !passwordMatches) {
          res.status(401).json({ error: 'Invalid Owner Name or Password.' });
          return;
        }

        const displayName = db.adminAccount.ownerName;
        const username = slugify(displayName);
        const token = signSessionToken(
          {
            role: 'admin',
            sub: '1',
            name: displayName,
            username,
            email: '',
          },
          12 * 60 * 60,
        );

        res.json({
          token,
          admin: {
            id: 1,
            displayName,
            username,
            email: '',
          },
        });
        return;
      }

      if (envPasscode) {
        const nameOk = envOwnerName
          ? ownerName.toLowerCase() === envOwnerName.toLowerCase()
          : ownerName.length >= 2;
        const passOk = constantTimeEquals(password, envPasscode);
        if (!nameOk || !passOk) {
          res.status(401).json({ error: 'Invalid Owner Name or Password.' });
          return;
        }

        const displayName = envOwnerName || ownerName;
        const username = slugify(displayName);
        const token = signSessionToken(
          {
            role: 'admin',
            sub: '1',
            name: displayName,
            username,
            email: '',
          },
          12 * 60 * 60,
        );

        res.json({
          token,
          admin: {
            id: 1,
            displayName,
            username,
            email: '',
          },
        });
        return;
      }

      res.status(400).json({
        error: 'No owner account exists yet. Please complete First-Time Owner Setup.',
      });
    },
  );

  // =========================================================================
  // PROTECTED ADMIN ROUTES
  // =========================================================================

  router.put('/admin/owner-account', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const ownerName = sanitizeText(req.body?.ownerName, 60);
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (ownerName.length < 2) {
      res.status(400).json({ error: 'Owner Name must be at least 2 characters.' });
      return;
    }

    let nextPasswordHash = db.adminAccount?.passwordHash || '';

    if (newPassword) {
      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
        return;
      }
      if (db.adminAccount?.passwordHash) {
        if (!currentPassword || !verifyPassword(currentPassword, db.adminAccount.passwordHash)) {
          res.status(400).json({ error: 'Current password is incorrect.' });
          return;
        }
      } else {
        const envPasscode = (process.env['ADMIN_PASSCODE'] || '').trim();
        if (envPasscode && (!currentPassword || !constantTimeEquals(currentPassword, envPasscode))) {
          res.status(400).json({ error: 'Current password is incorrect.' });
          return;
        }
      }
      nextPasswordHash = hashPassword(newPassword);
    }

    if (nextPasswordHash) {
      db.adminAccount = {
        ownerName,
        passwordHash: nextPasswordHash,
        updatedAt: new Date().toISOString(),
      };
      await persistDb(db);
    }

    const username = slugify(ownerName);
    const token = signSessionToken(
      {
        role: 'admin',
        sub: '1',
        name: ownerName,
        username,
        email: '',
      },
      12 * 60 * 60,
    );

    res.json({
      token,
      admin: {
        id: 1,
        displayName: ownerName,
        username,
        email: '',
      },
    });
  });

  // Dashboard Stats
  router.get('/admin/dashboard', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const db = await getDb();
    if (await syncOrdersWithRtdb(db)) {
      await persistDb(db);
    }
    const today = getTodayKey();
    const yesterday = getYesterdayKey();

    let todaySales = 0;
    let yesterdaySales = 0;
    let totalSales = 0;
    let todayOrders = 0;
    let pendingOrders = 0;
    let acceptedOrders = 0;
    let preparingOrders = 0;
    let readyOrders = 0;
    let completedOrders = 0;
    let rejectedOrders = 0;
    let cancelledOrders = 0;
    let unpaidOrders = 0;
    let unpaidAmount = 0;

    for (const o of db.orders) {
      const day = getLocalDayKey(o.createdAt);
      if (day === today) todayOrders += 1;

      if (o.orderStatus === 'Pending Acceptance') pendingOrders += 1;
      else if (o.orderStatus === 'Accepted') acceptedOrders += 1;
      else if (o.orderStatus === 'Preparing') preparingOrders += 1;
      else if (o.orderStatus === 'Ready') readyOrders += 1;
      else if (o.orderStatus === 'Completed') completedOrders += 1;
      else if (o.orderStatus === 'Rejected') rejectedOrders += 1;
      else if (o.orderStatus === 'Cancelled') cancelledOrders += 1;

      const isActiveOrder = o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Rejected';
      if (o.paymentStatus === 'Paid' && isActiveOrder) {
        totalSales += o.totalAmount;
        if (day === today) todaySales += o.totalAmount;
        if (day === yesterday) yesterdaySales += o.totalAmount;
      } else if (o.paymentStatus === 'Unpaid' && isActiveOrder) {
        unpaidOrders += 1;
        unpaidAmount += o.totalAmount;
      }
    }

    res.json({
      stats: {
        todaySales,
        yesterdaySales,
        totalSales,
        todayOrders,
        totalOrders: db.orders.length,
        pendingOrders,
        acceptedOrders,
        preparingOrders,
        readyOrders,
        completedOrders,
        rejectedOrders,
        cancelledOrders,
        unpaidOrders,
        unpaidAmount,
        totalCustomers: db.customers.length,
      },
      recentOrders: db.orders.slice(0, 8),
    });
  });

  // Admin Orders
  router.get('/admin/orders', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const db = await getDb();
    if (await syncOrdersWithRtdb(db)) {
      await persistDb(db);
    }
    res.json({ orders: db.orders });
  });

  router.patch('/admin/orders/:id/status', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const id = Number(req.params['id']);
    const nextStatus = String(req.body?.orderStatus || '') as OrderStatus;
    const note = sanitizeText(req.body?.note || req.body?.rejectionReason || '', 240);
    const validStatuses: OrderStatus[] = [
      'Pending Acceptance',
      'Accepted',
      'Preparing',
      'Ready',
      'Completed',
      'Rejected',
      'Cancelled',
    ];
    if (!validStatuses.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    const reqOrderNumber = sanitizeText(req.body?.orderNumber || '', 30).toUpperCase();
    let order = db.orders.find(
      (o) =>
        o.id === id ||
        (reqOrderNumber &&
          normalizeOrderIdForCompare(o.orderNumber) === normalizeOrderIdForCompare(reqOrderNumber)),
    );
    if (!order && reqOrderNumber) {
      const rtdbOrder = await fetchRtdbOrderByNumber(reqOrderNumber);
      if (rtdbOrder) {
        const imported: OrderRecord = {
          ...rtdbOrder,
          id: db.counters.nextOrderId++,
        };
        db.orders.unshift(imported);
        order = imported;
      }
    }
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const now = new Date().toISOString();
    const statusChanged = order.orderStatus !== nextStatus;
    order.orderStatus = nextStatus;
    order.updatedAt = now;
    if (nextStatus === 'Accepted') {
      order.acceptedAt = now;
    }
    if (nextStatus === 'Rejected') {
      order.rejectedAt = now;
      if (note) order.rejectionReason = note;
    }
    if (!Array.isArray(order.statusHistory)) {
      order.statusHistory = [];
    }
    if (statusChanged) {
      order.statusHistory.push({
        status: nextStatus,
        changedBy: req.admin?.displayName || 'Admin',
        ...(note ? { note } : {}),
        timestamp: now,
      });
    }
    await persistDb(db);
    await mirrorOrderToRtdb(order);

    realtimeHub.broadcastOrderUpdate(order.orderNumber, { order });
    realtimeHub.broadcastAdmin('order:updated', { order });

    // Build direct pre-filled WhatsApp update link for the customer (no Meta Cloud API required)
    const customerWhatsappUrl = buildCustomerStatusWhatsAppUrl(
      db.settings.cafeName,
      order,
      nextStatus,
      nextStatus === 'Rejected' ? note : undefined,
    );

    res.json({ order, customerWhatsappUrl });
  });

  router.post(
    '/admin/orders/:id/confirm-payment',
    requireAdmin,
    async (req: AdminRequest, res: Response) => {
      const db = await getDb();
      const id = Number(req.params['id']);
      const reqOrderNumber = sanitizeText(req.body?.orderNumber || '', 30).toUpperCase();
      let order = db.orders.find(
        (o) =>
          o.id === id ||
          (reqOrderNumber &&
            normalizeOrderIdForCompare(o.orderNumber) ===
              normalizeOrderIdForCompare(reqOrderNumber)),
      );
      if (!order && reqOrderNumber) {
        const rtdbOrder = await fetchRtdbOrderByNumber(reqOrderNumber);
        if (rtdbOrder) {
          const imported: OrderRecord = {
            ...rtdbOrder,
            id: db.counters.nextOrderId++,
          };
          db.orders.unshift(imported);
          order = imported;
        }
      }
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (order.orderStatus === 'Cancelled' || order.orderStatus === 'Rejected') {
        res.status(400).json({
          error: `Cannot confirm payment for a ${order.orderStatus.toLowerCase()} order.`,
        });
        return;
      }

      const now = new Date().toISOString();
      let pointsEarned = 0;
      const wasUnpaid = order.paymentStatus !== 'Paid';
      order.paymentStatus = 'Paid';
      order.updatedAt = now;

      if (wasUnpaid) {
        if (!Array.isArray(order.statusHistory)) {
          order.statusHistory = [];
        }
        order.statusHistory.push({
          status: 'Payment Confirmed (Paid)',
          changedBy: req.admin?.displayName || 'Admin',
          note: sanitizeText(req.body?.notes || 'Collected at counter', 160),
          timestamp: now,
        });
      }

      if (wasUnpaid && !order.loyaltyPointsCredited) {
        const customer = db.customers.find(
          (c) => c.id === order.customerId || c.phone === order.customerPhone,
        );
        if (customer) {
          customer.totalSpent += order.totalAmount;
          const unit = Math.max(1, db.settings.loyaltyEarnPerRupees || 100);
          const ptsPerUnit = Math.max(0, db.settings.loyaltyPointsPerUnit || 1);
          pointsEarned = Math.floor(order.totalAmount / unit) * ptsPerUnit;
          if (pointsEarned > 0) {
            customer.pointsBalance += pointsEarned;
            customer.lifetimeEarned += pointsEarned;
            db.loyaltyTransactions.unshift({
              id: db.counters.nextLoyaltyTxId++,
              customerId: customer.id,
              orderId: order.id,
              pointsDelta: pointsEarned,
              type: 'earned',
              description: `Earned on Order ${order.orderNumber} (₹${order.totalAmount})`,
              createdAt: now,
            });
          }
          order.loyaltyPointsCredited = true;
        }
      }

      await persistDb(db);
      await mirrorOrderToRtdb(order);
      realtimeHub.broadcastOrderUpdate(order.orderNumber, { order });
      realtimeHub.broadcastAdmin('order:updated', { order });

      const customerWhatsappUrl =
        order.orderStatus === 'Completed'
          ? buildCustomerStatusWhatsAppUrl(db.settings.cafeName, order, 'Completed')
          : null;

      res.json({ order, pointsEarned, customerWhatsappUrl });
    },
  );

  // Analytics & CSV Export
  router.get('/admin/analytics', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    if (await syncOrdersWithRtdb(db)) {
      await persistDb(db);
    }
    const dateFrom = String(req.query['dateFrom'] || '');
    const dateTo = String(req.query['dateTo'] || '');

    const today = getTodayKey();
    const yesterday = getYesterdayKey();
    const nowMs = Date.now();
    const weekAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;
    const currentMonthPrefix = today.slice(0, 7);

    const paidOrders = db.orders.filter(
      (o) =>
        o.paymentStatus === 'Paid' &&
        o.orderStatus !== 'Cancelled' &&
        o.orderStatus !== 'Rejected',
    );
    const unpaidOrders = db.orders.filter(
      (o) =>
        o.paymentStatus === 'Unpaid' &&
        o.orderStatus !== 'Cancelled' &&
        o.orderStatus !== 'Rejected',
    );

    const filteredPaid = paidOrders.filter((o) => {
      const day = getLocalDayKey(o.createdAt);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      return true;
    });

    let todayCollectedSales = 0;
    let yesterdayCollectedSales = 0;
    let weeklyCollectedSales = 0;
    let monthlyCollectedSales = 0;
    let totalCollectedRevenue = 0;

    for (const o of paidOrders) {
      const day = getLocalDayKey(o.createdAt);
      totalCollectedRevenue += o.totalAmount;
      if (day === today) todayCollectedSales += o.totalAmount;
      if (day === yesterday) yesterdayCollectedSales += o.totalAmount;
      if (new Date(o.createdAt).getTime() >= weekAgoMs) weeklyCollectedSales += o.totalAmount;
      if (day.startsWith(currentMonthPrefix)) monthlyCollectedSales += o.totalAmount;
    }

    const pendingUnpaidAmount = unpaidOrders.reduce((s, o) => s + o.totalAmount, 0);
    const filteredRevenue = filteredPaid.reduce((s, o) => s + o.totalAmount, 0);
    const averageOrderValue =
      paidOrders.length > 0 ? Math.round(totalCollectedRevenue / paidOrders.length) : 0;

    // Category & Item aggregations
    const itemCategoryMap = new Map<number, string>();
    for (const item of db.items) {
      const cat = db.categories.find((c) => c.id === item.categoryId);
      itemCategoryMap.set(item.id, cat?.name || 'Menu');
    }

    const foodAgg = new Map<string, { name: string; category: string; quantity: number; revenue: number }>();
    const catAgg = new Map<string, { category: string; revenue: number; quantity: number }>();

    for (const o of filteredPaid) {
      for (const it of o.items) {
        const catName =
          (it.foodItemId ? itemCategoryMap.get(it.foodItemId) : undefined) || 'Menu';
        const fKey = it.foodName;
        const prevF = foodAgg.get(fKey) || { name: it.foodName, category: catName, quantity: 0, revenue: 0 };
        prevF.quantity += it.quantity;
        prevF.revenue += it.lineTotal;
        foodAgg.set(fKey, prevF);

        const prevC = catAgg.get(catName) || { category: catName, revenue: 0, quantity: 0 };
        prevC.revenue += it.lineTotal;
        prevC.quantity += it.quantity;
        catAgg.set(catName, prevC);
      }
    }

    const sortedFoods = Array.from(foodAgg.values()).sort((a, b) => b.quantity - a.quantity);
    const bestSellingFoods = sortedFoods.slice(0, 8);
    const leastSellingFoods = [...sortedFoods].reverse().slice(0, 8);
    const categorySales = Array.from(catAgg.values()).sort((a, b) => b.revenue - a.revenue);

    // 14-day daily trend
    const dailyTrends: Array<{ date: string; revenue: number; orders: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const key = getLocalDayKey(new Date(nowMs - i * 24 * 60 * 60 * 1000).toISOString());
      let revenue = 0;
      let count = 0;
      for (const o of paidOrders) {
        if (getLocalDayKey(o.createdAt) === key) {
          revenue += o.totalAmount;
          count += 1;
        }
      }
      dailyTrends.push({ date: key, revenue, orders: count });
    }

    // 6-month trend
    const monthlyTrends: Array<{ month: string; revenue: number; orders: number }> = [];
    const nowDate = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      let revenue = 0;
      let count = 0;
      for (const o of paidOrders) {
        if (getLocalDayKey(o.createdAt).startsWith(ym)) {
          revenue += o.totalAmount;
          count += 1;
        }
      }
      monthlyTrends.push({ month: ym, revenue, orders: count });
    }

    res.json({
      summary: {
        todayCollectedSales,
        yesterdayCollectedSales,
        weeklyCollectedSales,
        monthlyCollectedSales,
        totalCollectedRevenue,
        totalPaidOrders: paidOrders.length,
        pendingUnpaidAmount,
        averageOrderValue,
        filteredRevenue,
        filteredPaidCount: filteredPaid.length,
      },
      bestSellingFoods,
      leastSellingFoods,
      categorySales,
      dailyTrends,
      monthlyTrends,
    });
  });

  router.get('/admin/reports/export', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    if (await syncOrdersWithRtdb(db)) {
      await persistDb(db);
    }
    const type = String(req.query['type'] || 'orders');
    const paidOrders = db.orders.filter(
      (o) =>
        o.paymentStatus === 'Paid' &&
        o.orderStatus !== 'Cancelled' &&
        o.orderStatus !== 'Rejected',
    );

    let rows: string[][] = [];
    if (type === 'orders') {
      rows = [
        ['Order ID', 'Date', 'Customer', 'Phone', 'Type', 'Table', 'Status', 'Payment', 'Total (INR)'],
        ...db.orders.map((o) => [
          o.orderNumber,
          o.createdAt,
          o.customerName,
          o.customerPhone,
          o.orderType,
          o.tableNumber,
          o.orderStatus,
          o.paymentStatus,
          String(o.totalAmount),
        ]),
      ];
    } else if (type === 'food_sales') {
      const agg = new Map<string, { qty: number; rev: number }>();
      for (const o of paidOrders) {
        for (const it of o.items) {
          const prev = agg.get(it.foodName) || { qty: 0, rev: 0 };
          prev.qty += it.quantity;
          prev.rev += it.lineTotal;
          agg.set(it.foodName, prev);
        }
      }
      rows = [
        ['Food Item', 'Quantity Sold', 'Collected Revenue (INR)'],
        ...Array.from(agg.entries()).map(([name, d]) => [name, String(d.qty), String(d.rev)]),
      ];
    } else {
      const nowMs = Date.now();
      const cutoff =
        type === 'daily'
          ? nowMs - 24 * 60 * 60 * 1000
          : type === 'weekly'
            ? nowMs - 7 * 24 * 60 * 60 * 1000
            : nowMs - 31 * 24 * 60 * 60 * 1000;
      const scoped = paidOrders.filter((o) => new Date(o.createdAt).getTime() >= cutoff);
      rows = [
        ['Order ID', 'Date', 'Customer', 'Phone', 'Order Status', 'Collected Amount (INR)'],
        ...scoped.map((o) => [
          o.orderNumber,
          o.createdAt,
          o.customerName,
          o.customerPhone,
          o.orderStatus,
          String(o.totalAmount),
        ]),
      ];
    }

    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="joys-cafe-${type}-report.csv"`);
    res.send(csv);
  });

  // Admin Menu & Categories
  router.get('/admin/menu', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const db = await getDb();
    const cats = [...db.categories]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((cat) => ({
        ...cat,
        items: db.items
          .filter((i) => i.categoryId === cat.id)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      }));
    const catNameById = new Map(db.categories.map((c) => [c.id, c]));
    const items = [...db.items]
      .sort((a, b) => a.categoryId - b.categoryId || a.sortOrder - b.sortOrder)
      .map((item) => ({
        ...item,
        categoryName: catNameById.get(item.categoryId)?.name || '',
        categorySlug: catNameById.get(item.categoryId)?.slug || '',
      }));
    res.json({ categories: cats, items });
  });

  router.post('/admin/items/sync-verified-photos', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const db = await getDb();
    let updatedCount = 0;
    for (const item of db.items) {
      const verified = VERIFIED_DISH_PHOTOS[item.slug];
      if (verified && item.imageUrl !== verified) {
        item.imageUrl = verified;
        updatedCount += 1;
      }
    }
    if (updatedCount > 0) {
      await persistDb(db);
      realtimeHub.broadcastStorefront('menu:updated', { at: Date.now() });
    }
    res.json({ updatedCount });
  });

  router.post('/admin/categories', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const name = sanitizeText(req.body?.name, 80);
    if (!name) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const id = db.counters.nextCategoryId++;
    const cat = {
      id,
      slug: slugify(req.body?.slug || name),
      name,
      description: sanitizeText(req.body?.description, 240),
      timingNotice: sanitizeText(req.body?.timingNotice, 160),
      footerNotice: sanitizeText(req.body?.footerNotice, 200),
      sortOrder: Number(req.body?.sortOrder) || db.categories.length + 1,
      isActive: req.body?.isActive !== false,
    };
    db.categories.push(cat);
    await persistDb(db);
    realtimeHub.broadcastStorefront('menu:updated', { at: Date.now() });
    res.status(201).json({ category: cat });
  });

  router.patch('/admin/categories/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const id = Number(req.params['id']);
    const cat = db.categories.find((c) => c.id === id);
    if (!cat) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    if (req.body?.name !== undefined) cat.name = sanitizeText(req.body.name, 80) || cat.name;
    if (req.body?.description !== undefined) cat.description = sanitizeText(req.body.description, 240);
    if (req.body?.timingNotice !== undefined) cat.timingNotice = sanitizeText(req.body.timingNotice, 160);
    if (req.body?.footerNotice !== undefined) cat.footerNotice = sanitizeText(req.body.footerNotice, 200);
    if (req.body?.sortOrder !== undefined) cat.sortOrder = Number(req.body.sortOrder) || cat.sortOrder;
    if (req.body?.isActive !== undefined) cat.isActive = Boolean(req.body.isActive);
    await persistDb(db);
    realtimeHub.broadcastStorefront('menu:updated', { at: Date.now() });
    res.json({ category: cat });
  });

  router.post('/admin/categories/reorder', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const ids = Array.isArray(req.body?.categoryIds) ? req.body.categoryIds.map(Number) : [];
    ids.forEach((cid: number, idx: number) => {
      const cat = db.categories.find((c) => c.id === cid);
      if (cat) cat.sortOrder = idx + 1;
    });
    await persistDb(db);
    realtimeHub.broadcastStorefront('menu:updated', { at: Date.now() });
    res.json({ ok: true });
  });

  router.post('/admin/items', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const name = sanitizeText(req.body?.name, 100);
    const categoryId = Number(req.body?.categoryId);
    const price = Math.max(0, Math.round(Number(req.body?.price) || 0));
    if (!name || !db.categories.some((c) => c.id === categoryId)) {
      res.status(400).json({ error: 'Valid dish name and category are required.' });
      return;
    }
    const id = db.counters.nextItemId++;
    const rawOptions = Array.isArray(req.body?.options) ? req.body.options : [];
    const options: FoodItemOption[] = rawOptions.map((o: Record<string, unknown>, idx: number) => ({
      id: db.counters.nextOptionId++,
      foodItemId: id,
      optionGroup: sanitizeText(o['optionGroup'] || 'Portion', 40),
      label: sanitizeText(o['label'], 60),
      price: Math.max(0, Math.round(Number(o['price']) || price)),
      isDefault: Boolean(o['isDefault'] ?? idx === 0),
      sortOrder: idx + 1,
    }));

    const vegType = ['veg', 'egg', 'non_veg'].includes(String(req.body?.vegType))
      ? (req.body.vegType as 'veg' | 'egg' | 'non_veg')
      : 'veg';

    const item = {
      id,
      categoryId,
      name,
      slug: slugify(req.body?.slug || name),
      description: sanitizeText(req.body?.description, 260),
      price,
      imageUrl: sanitizeText(req.body?.imageUrl, 500),
      illustrationKey: sanitizeText(req.body?.illustrationKey || 'dosa', 40),
      vegType,
      isAvailable: req.body?.isAvailable !== false,
      isPopular: Boolean(req.body?.isPopular),
      isBestSeller: Boolean(req.body?.isBestSeller),
      sortOrder: Number(req.body?.sortOrder) || db.items.length + 1,
      options,
    };
    db.items.push(item);
    await persistDb(db);
    realtimeHub.broadcastStorefront('menu:updated', { at: Date.now() });
    res.status(201).json({ item });
  });

  router.patch('/admin/items/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const id = Number(req.params['id']);
    const item = db.items.find((i) => i.id === id);
    if (!item) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    if (req.body?.categoryId !== undefined) {
      const nextCat = Number(req.body.categoryId);
      if (db.categories.some((c) => c.id === nextCat)) item.categoryId = nextCat;
    }
    if (req.body?.name !== undefined) item.name = sanitizeText(req.body.name, 100) || item.name;
    if (req.body?.description !== undefined) item.description = sanitizeText(req.body.description, 260);
    if (req.body?.price !== undefined) item.price = Math.max(0, Math.round(Number(req.body.price) || 0));
    if (req.body?.imageUrl !== undefined) item.imageUrl = sanitizeText(req.body.imageUrl, 500);
    if (req.body?.illustrationKey !== undefined) {
      item.illustrationKey = sanitizeText(req.body.illustrationKey, 40) || item.illustrationKey;
    }
    if (req.body?.vegType && ['veg', 'egg', 'non_veg'].includes(String(req.body.vegType))) {
      item.vegType = req.body.vegType;
    }
    if (req.body?.isAvailable !== undefined) item.isAvailable = Boolean(req.body.isAvailable);
    if (req.body?.isPopular !== undefined) item.isPopular = Boolean(req.body.isPopular);
    if (req.body?.isBestSeller !== undefined) item.isBestSeller = Boolean(req.body.isBestSeller);
    if (req.body?.sortOrder !== undefined) item.sortOrder = Number(req.body.sortOrder) || item.sortOrder;

    if (Array.isArray(req.body?.options)) {
      item.options = req.body.options.map((o: Record<string, unknown>, idx: number) => ({
        id: Number(o['id']) > 0 ? Number(o['id']) : db.counters.nextOptionId++,
        foodItemId: item.id,
        optionGroup: sanitizeText(o['optionGroup'] || 'Portion', 40),
        label: sanitizeText(o['label'], 60),
        price: Math.max(0, Math.round(Number(o['price']) || item.price)),
        isDefault: Boolean(o['isDefault'] ?? idx === 0),
        sortOrder: idx + 1,
      }));
    }

    await persistDb(db);
    realtimeHub.broadcastStorefront('menu:updated', { at: Date.now() });
    res.json({ item });
  });

  router.delete('/admin/items/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const id = Number(req.params['id']);
    const before = db.items.length;
    db.items = db.items.filter((i) => i.id !== id);
    if (db.items.length === before) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    await persistDb(db);
    realtimeHub.broadcastStorefront('menu:updated', { at: Date.now() });
    res.json({ ok: true });
  });

  // Customers & Loyalty
  router.get('/admin/customers', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    if (await syncOrdersWithRtdb(db)) {
      await persistDb(db);
    }
    const search = String(req.query['search'] || '').trim().toLowerCase();
    const filtered = db.customers
      .filter((c) => {
        if (!search) return true;
        return (
          c.name.toLowerCase().includes(search) ||
          c.phone.toLowerCase().includes(search) ||
          c.email.toLowerCase().includes(search)
        );
      })
      .sort((a, b) => (b.lastOrderAt || '').localeCompare(a.lastOrderAt || ''))
      .map((c) => ({
        ...c,
        orders: db.orders.filter((o) => o.customerId === c.id || o.customerPhone === c.phone),
      }));
    res.json({ customers: filtered });
  });

  router.post('/admin/loyalty/adjust', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const customerId = Number(req.body?.customerId);
    const pointsDelta = Math.round(Number(req.body?.pointsDelta));
    const description = sanitizeText(req.body?.description || 'Admin loyalty adjustment', 160);

    if (!Number.isInteger(customerId) || !Number.isFinite(pointsDelta) || pointsDelta === 0) {
      res.status(400).json({ error: 'Valid customer and non-zero points delta required.' });
      return;
    }
    const customer = db.customers.find((c) => c.id === customerId);
    if (!customer) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    const nextBalance = Math.max(0, customer.pointsBalance + pointsDelta);
    const appliedDelta = nextBalance - customer.pointsBalance;
    customer.pointsBalance = nextBalance;
    if (appliedDelta > 0) customer.lifetimeEarned += appliedDelta;
    else customer.lifetimeRedeemed += Math.abs(appliedDelta);

    db.loyaltyTransactions.unshift({
      id: db.counters.nextLoyaltyTxId++,
      customerId: customer.id,
      orderId: null,
      pointsDelta: appliedDelta,
      type: 'admin_adjustment',
      description,
      createdAt: new Date().toISOString(),
    });
    await persistDb(db);
    res.json({ customer });
  });

  // Feedback Moderation
  router.get('/admin/feedback', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const status = String(req.query['status'] || 'all');
    const rating = String(req.query['rating'] || 'all');
    const list = db.feedback.filter((f) => {
      if (status !== 'all' && f.status !== status) return false;
      if (rating !== 'all' && f.overallRating !== Number(rating)) return false;
      return true;
    });
    res.json({ feedback: list });
  });

  router.patch('/admin/feedback/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const id = Number(req.params['id']);
    const fb = db.feedback.find((f) => f.id === id);
    if (!fb) {
      res.status(404).json({ error: 'Feedback entry not found.' });
      return;
    }
    if (req.body?.status && ['pending', 'approved', 'rejected'].includes(String(req.body.status))) {
      fb.status = req.body.status;
    }
    if (req.body?.adminReply !== undefined) {
      fb.adminReply = sanitizeText(req.body.adminReply, 500);
      fb.repliedAt = fb.adminReply ? new Date().toISOString() : null;
    }
    await persistDb(db);
    realtimeHub.broadcastStorefront('settings:updated', { at: Date.now() });
    res.json({ feedback: fb });
  });

  // Cafe & WhatsApp Settings
  router.get('/admin/settings', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const db = await getDb();
    const { waAccessToken: _omitTok, ...rest } = db.settings;
    const recipient = getEffectiveAdminWhatsAppRecipient(db);
    res.json({
      settings: {
        ...rest,
        waOwnerCountryCode: rest.waOwnerCountryCode || '+91',
        waOwnerNumber: rest.waOwnerNumber || '8595326853',
        waOwnerDisplay: recipient.display,
        waOwnerE164: recipient.e164Digits,
        waOwnerSource: recipient.source,
        waApiConfigured: true,
        hasWaAccessToken: false,
        waAccessTokenPreview: '',
      },
    });
  });

  router.put('/admin/settings', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const b = req.body || {};
    const s = db.settings;

    if (b.cafeName !== undefined) s.cafeName = sanitizeText(b.cafeName, 80) || s.cafeName;
    if (b.logoUrl !== undefined) s.logoUrl = sanitizeText(b.logoUrl, 500);
    if (b.heroImageUrl !== undefined) s.heroImageUrl = sanitizeText(b.heroImageUrl, 500);
    if (b.aboutImageUrl !== undefined) s.aboutImageUrl = sanitizeText(b.aboutImageUrl, 500);
    if (b.contactNumber !== undefined) s.contactNumber = sanitizeText(b.contactNumber, 30);
    if (b.whatsappNumber !== undefined) s.whatsappNumber = sanitizeText(b.whatsappNumber, 30);
    if (b.address !== undefined) s.address = sanitizeText(b.address, 240);
    if (b.googleMapsUrl !== undefined) {
      const nextMapUrl = sanitizeText(b.googleMapsUrl, 600);
      if (nextMapUrl) s.googleMapsUrl = nextMapUrl;
    }
    if (b.openingHours !== undefined) s.openingHours = sanitizeText(b.openingHours, 120);
    if (b.snacksTiming !== undefined) s.snacksTiming = sanitizeText(b.snacksTiming, 160);
    if (b.ordersPaused !== undefined) s.ordersPaused = Boolean(b.ordersPaused);
    if (b.pauseMessage !== undefined) s.pauseMessage = sanitizeText(b.pauseMessage, 240);
    if (b.dineInEnabled !== undefined) s.dineInEnabled = Boolean(b.dineInEnabled);
    if (b.takeawayEnabled !== undefined) s.takeawayEnabled = Boolean(b.takeawayEnabled);
    if (b.deliveryEnabled !== undefined) s.deliveryEnabled = Boolean(b.deliveryEnabled);
    if (b.guestCheckoutEnabled !== undefined) s.guestCheckoutEnabled = Boolean(b.guestCheckoutEnabled);
    if (b.soundAlertsEnabled !== undefined) s.soundAlertsEnabled = Boolean(b.soundAlertsEnabled);

    if (b.loyaltyEarnPerRupees !== undefined) {
      s.loyaltyEarnPerRupees = Math.max(1, Math.round(Number(b.loyaltyEarnPerRupees) || 100));
    }
    if (b.loyaltyPointsPerUnit !== undefined) {
      s.loyaltyPointsPerUnit = Math.max(0, Math.round(Number(b.loyaltyPointsPerUnit) || 1));
    }
    if (b.loyaltyRedemptionRupeesPerPoint !== undefined) {
      s.loyaltyRedemptionRupeesPerPoint = Math.max(
        0,
        Math.round(Number(b.loyaltyRedemptionRupeesPerPoint) || 0),
      );
    }
    if (b.loyaltyMinRedeemPoints !== undefined) {
      s.loyaltyMinRedeemPoints = Math.max(1, Math.round(Number(b.loyaltyMinRedeemPoints) || 10));
    }
    if (Array.isArray(b.loyaltyRewards)) {
      s.loyaltyRewards = b.loyaltyRewards.map((r: Partial<LoyaltyReward>, idx: number) => ({
        id: sanitizeText(r.id || `reward-${idx + 1}`, 60),
        title: sanitizeText(r.title || 'Reward', 80),
        description: sanitizeText(r.description || '', 180),
        pointsRequired: Math.max(1, Math.round(Number(r.pointsRequired) || 10)),
        discountAmount: Math.max(1, Math.round(Number(r.discountAmount) || 50)),
        isActive: r.isActive !== false,
      }));
    }

    // Validate & update dynamic Admin WhatsApp Number when provided
    if (b.waOwnerNumber !== undefined || b.waOwnerCountryCode !== undefined) {
      const nextCc = sanitizeText(b.waOwnerCountryCode ?? s.waOwnerCountryCode ?? '+91', 8) || '+91';
      const rawNum = sanitizeText(b.waOwnerNumber ?? '', 30);
      if (rawNum) {
        const parsed = normalizeWhatsAppNumber(nextCc, rawNum);
        if (!parsed.valid) {
          res.status(400).json({ error: parsed.error });
          return;
        }
        s.waOwnerCountryCode = parsed.countryCode;
        s.waOwnerNumber = parsed.localNumber;
      } else if (b.waOwnerNumber !== undefined) {
        s.waOwnerCountryCode = nextCc;
        s.waOwnerNumber = '';
      }
    }

    if (b.waPhoneNumberId !== undefined) s.waPhoneNumberId = sanitizeText(b.waPhoneNumberId, 80);
    if (b.waBusinessAccountId !== undefined) s.waBusinessAccountId = sanitizeText(b.waBusinessAccountId, 80);
    if (b.waTemplateNewOrder !== undefined) s.waTemplateNewOrder = sanitizeText(b.waTemplateNewOrder, 80);
    if (b.waTemplateStatusUpdate !== undefined) {
      s.waTemplateStatusUpdate = sanitizeText(b.waTemplateStatusUpdate, 80);
    }
    if (b.waTemplateThankYou !== undefined) s.waTemplateThankYou = sanitizeText(b.waTemplateThankYou, 80);
    if (b.waAutoNotifyOwner !== undefined) s.waAutoNotifyOwner = Boolean(b.waAutoNotifyOwner);
    if (b.waAutoNotifyCustomer !== undefined) s.waAutoNotifyCustomer = Boolean(b.waAutoNotifyCustomer);
    if (b.waAutoThankCustomer !== undefined) s.waAutoThankCustomer = Boolean(b.waAutoThankCustomer);
    if (typeof b.waAccessToken === 'string' && b.waAccessToken.trim()) {
      s.waAccessToken = b.waAccessToken.trim();
    }

    await persistDb(db);
    realtimeHub.broadcastStorefront('settings:updated', { at: Date.now() });
    const recipient = getEffectiveAdminWhatsAppRecipient(db);
    res.json({
      ok: true,
      waOwnerDisplay: recipient.display,
      waOwnerE164: recipient.e164Digits,
      waApiConfigured: true,
    });
  });

  // Reset transactional data (orders, customers, loyalty history, feedback, messages)
  // while keeping menu, categories, gallery, settings, Wi-Fi, Instagram card, and admin account intact.
  router.post('/admin/data/reset', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const db = await getDb();
    db.orders = [];
    db.customers = [];
    db.loyaltyTransactions = [];
    db.feedback = [];
    db.contactMessages = [];
    db.notificationLogs = [];
    db.counters.nextOrderSeq = 1001;
    db.counters.nextOrderId = 1;
    db.counters.nextOrderItemId = 1;
    db.counters.nextCustomerId = 1;
    db.counters.nextLoyaltyTxId = 1;
    db.counters.nextFeedbackId = 1;
    db.counters.nextContactId = 1;
    db.counters.nextLogId = 1;

    await persistDb(db);
    await clearRtdbOrders();
    realtimeHub.broadcastAdmin('order:updated', { reset: true, at: Date.now() });
    realtimeHub.broadcastStorefront('settings:updated', { at: Date.now() });
    res.json({
      ok: true,
      message: 'All orders, sales stats, customer records, feedback, and messages have been reset.',
    });
  });

  // Wi-Fi Settings
  router.get('/admin/wifi', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const db = await getDb();
    res.json({ wifi: db.wifi });
  });

  router.put('/admin/wifi', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const b = req.body || {};
    const validSec = ['WPA', 'WPA2', 'WPA3', 'nopass'];
    db.wifi = {
      isEnabled: b.isEnabled !== false,
      ssid: sanitizeText(b.ssid, 64) || db.wifi.ssid,
      password: b.securityType === 'nopass' ? '' : sanitizeText(b.password, 64),
      securityType: validSec.includes(String(b.securityType)) ? b.securityType : 'WPA',
      qrVersion: b.regenerateQr ? db.wifi.qrVersion + 1 : db.wifi.qrVersion,
    };
    await persistDb(db);
    realtimeHub.broadcastStorefront('settings:updated', { at: Date.now() });
    res.json({ wifi: db.wifi });
  });

  // Instagram Card Settings
  router.get('/admin/instagram-card', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const db = await getDb();
    res.json({ settings: db.instagramCard });
  });

  router.put('/admin/instagram-card', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const b = req.body || {};
    const allowedTemplates: InstagramCardTemplate[] = [
      'burgundy-luxury',
      'minimal-aesthetic',
      'food-lover',
    ];
    const enabledTemplates = Array.isArray(b.enabledTemplates)
      ? (b.enabledTemplates.filter((t: string) =>
          allowedTemplates.includes(t as InstagramCardTemplate),
        ) as InstagramCardTemplate[])
      : db.instagramCard.enabledTemplates;

    db.instagramCard = {
      isEnabled: b.isEnabled !== false,
      instagramUsername: sanitizeText(b.instagramUsername, 60) || '@joyscafe',
      tagline: sanitizeText(b.tagline, 120),
      thankYouMessage: sanitizeText(b.thankYouMessage, 240),
      locationText: sanitizeText(b.locationText, 120),
      logoUrl: sanitizeText(b.logoUrl, 500),
      backgroundUrls: Array.isArray(b.backgroundUrls)
        ? b.backgroundUrls.map((u: unknown) => sanitizeText(u, 500)).filter(Boolean)
        : db.instagramCard.backgroundUrls,
      enabledTemplates: enabledTemplates.length > 0 ? enabledTemplates : ['burgundy-luxury'],
    };
    await persistDb(db);
    realtimeHub.broadcastStorefront('settings:updated', { at: Date.now() });
    res.json({ settings: db.instagramCard });
  });

  // Gallery Management
  router.get('/admin/gallery', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const db = await getDb();
    const images = [...db.gallery].sort((a, b) => a.sortOrder - b.sortOrder);
    res.json({ images });
  });

  router.post('/admin/gallery', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const title = sanitizeText(req.body?.title, 100);
    const imageUrl = sanitizeText(req.body?.imageUrl, 500);
    if (!title || !imageUrl) {
      res.status(400).json({ error: 'Title and image URL are required.' });
      return;
    }
    const entry = {
      id: db.counters.nextGalleryId++,
      title,
      category: sanitizeText(req.body?.category || 'Cafe Interior', 60),
      imageUrl,
      caption: sanitizeText(req.body?.caption, 200),
      sortOrder: Number(req.body?.sortOrder) || db.gallery.length + 1,
      isActive: req.body?.isActive !== false,
      createdAt: new Date().toISOString(),
    };
    db.gallery.push(entry);
    await persistDb(db);
    realtimeHub.broadcastStorefront('settings:updated', { at: Date.now() });
    res.status(201).json({ image: entry });
  });

  router.patch('/admin/gallery/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const id = Number(req.params['id']);
    const img = db.gallery.find((g) => g.id === id);
    if (!img) {
      res.status(404).json({ error: 'Gallery photo not found.' });
      return;
    }
    if (req.body?.title !== undefined) img.title = sanitizeText(req.body.title, 100) || img.title;
    if (req.body?.category !== undefined) img.category = sanitizeText(req.body.category, 60) || img.category;
    if (req.body?.imageUrl !== undefined) img.imageUrl = sanitizeText(req.body.imageUrl, 500) || img.imageUrl;
    if (req.body?.caption !== undefined) img.caption = sanitizeText(req.body.caption, 200);
    if (req.body?.sortOrder !== undefined) img.sortOrder = Number(req.body.sortOrder) || img.sortOrder;
    if (req.body?.isActive !== undefined) img.isActive = Boolean(req.body.isActive);
    await persistDb(db);
    realtimeHub.broadcastStorefront('settings:updated', { at: Date.now() });
    res.json({ image: img });
  });

  router.delete('/admin/gallery/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
    const db = await getDb();
    const id = Number(req.params['id']);
    db.gallery = db.gallery.filter((g) => g.id !== id);
    await persistDb(db);
    realtimeHub.broadcastStorefront('settings:updated', { at: Date.now() });
    res.json({ ok: true });
  });

  // Contact Messages & WhatsApp Logs
  router.get('/admin/contact-messages', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const db = await getDb();
    res.json({ messages: db.contactMessages });
  });

  router.get('/admin/whatsapp/logs', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const db = await getDb();
    res.json({ logs: db.notificationLogs });
  });

  router.post(
    '/admin/whatsapp/test',
    requireAdmin,
    rateLimit(60_000, 20),
    async (_req: AdminRequest, res: Response) => {
      const db = await getDb();
      const testLink = buildAdminTestWhatsAppUrl(db);
      res.json({
        ok: true,
        whatsappUrl: testLink.url,
        recipientPhone: testLink.recipientDisplay,
        message: `Direct WhatsApp test link ready for ${testLink.recipientDisplay}.`,
      });
    },
  );

  return router;
}
