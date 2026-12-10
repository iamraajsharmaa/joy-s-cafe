import type { OrderRecord, OrderStatus } from '../types.ts';
import type { CafeDatabase } from './cafeStore.ts';

export const DEFAULT_ADMIN_WHATSAPP_COUNTRY_CODE = '+91';
export const DEFAULT_ADMIN_WHATSAPP_LOCAL = '8595326853';
export const DEFAULT_ADMIN_WHATSAPP_E164 = '918595326853';

export const SUPPORTED_COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+1', label: 'USA / Canada (+1)' },
  { code: '+44', label: 'United Kingdom (+44)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+65', label: 'Singapore (+65)' },
  { code: '+61', label: 'Australia (+61)' },
  { code: '+977', label: 'Nepal (+977)' },
] as const;

/**
 * Validates and formats an admin WhatsApp number with its country code into E.164 digits (no leading +).
 */
export function normalizeWhatsAppNumber(
  countryCodeRaw: string,
  localNumberRaw: string,
):
  | {
      valid: true;
      countryCode: string;
      localNumber: string;
      e164Digits: string;
      display: string;
    }
  | { valid: false; error: string } {
  const countryDigits = String(countryCodeRaw || '+91').replace(/\D/g, '');
  if (!countryDigits || countryDigits.length < 1 || countryDigits.length > 4) {
    return { valid: false, error: 'Please select a valid country code.' };
  }
  const countryCode = `+${countryDigits}`;

  let localDigits = String(localNumberRaw || '').replace(/\D/g, '');
  if (
    countryDigits === '91' &&
    localDigits.length === 12 &&
    localDigits.startsWith('91') &&
    /^[6-9]\d{9}$/.test(localDigits.slice(2))
  ) {
    localDigits = localDigits.slice(2);
  } else if (localDigits.length > 10 && localDigits.startsWith(countryDigits)) {
    localDigits = localDigits.slice(countryDigits.length);
  }

  if (countryDigits === '91') {
    if (!/^[6-9]\d{9}$/.test(localDigits)) {
      return {
        valid: false,
        error: 'Please enter a valid 10-digit Indian WhatsApp number (starting with 6–9).',
      };
    }
  } else if (localDigits.length < 7 || localDigits.length > 14) {
    return {
      valid: false,
      error: 'Please enter a valid mobile number (7 to 14 digits without spaces).',
    };
  }

  return {
    valid: true,
    countryCode,
    localNumber: localDigits,
    e164Digits: `${countryDigits}${localDigits}`,
    display: `${countryCode} ${localDigits}`,
  };
}

/**
 * Resolves the currently active Admin WhatsApp recipient (database first, env second, default 918595326853).
 */
export function getEffectiveAdminWhatsAppRecipient(db: CafeDatabase): {
  e164Digits: string;
  display: string;
  source: 'database' | 'env' | 'default';
} {
  const dbLocal = (db.settings.waOwnerNumber || '').trim();
  const dbCc = (db.settings.waOwnerCountryCode || '+91').trim();
  if (dbLocal) {
    const parsed = normalizeWhatsAppNumber(dbCc, dbLocal);
    if (parsed.valid) {
      return { e164Digits: parsed.e164Digits, display: parsed.display, source: 'database' };
    }
    const fallbackDigits = dbLocal.replace(/\D/g, '');
    if (fallbackDigits.length >= 10) {
      const full = fallbackDigits.length === 10 ? `91${fallbackDigits}` : fallbackDigits;
      return { e164Digits: full, display: `+${full}`, source: 'database' };
    }
  }

  const envRaw = (process.env['WHATSAPP_OWNER_NUMBER'] || '').replace(/\D/g, '');
  if (envRaw.length >= 10) {
    const full = envRaw.length === 10 ? `91${envRaw}` : envRaw;
    return { e164Digits: full, display: `+${full}`, source: 'env' };
  }

  return {
    e164Digits: DEFAULT_ADMIN_WHATSAPP_E164,
    display: `${DEFAULT_ADMIN_WHATSAPP_COUNTRY_CODE} ${DEFAULT_ADMIN_WHATSAPP_LOCAL}`,
    source: 'default',
  };
}

export function buildOwnerNewOrderMessage(cafeName: string, order: OrderRecord): string {
  const itemsText = order.items
    .map((i) => `${i.foodName}${i.optionLabel ? ` (${i.optionLabel})` : ''} × ${i.quantity}`)
    .join('\n- ');

  const orderTypeLine =
    order.orderType === 'dine_in'
      ? `Dine-in (Table ${order.tableNumber})`
      : order.orderType === 'delivery'
        ? `Delivery (${order.deliveryAddress})`
        : 'Takeaway';

  const lines = [
    `*${cafeName} – NEW ORDER RECEIVED!*`,
    '',
    `Order ID: ${order.orderNumber}`,
    `Customer: ${order.customerName}`,
    `Mobile: ${order.customerPhone}`,
    `Order Type: ${orderTypeLine}`,
    `Items:\n- ${itemsText}`,
    `Total: ₹${order.totalAmount}`,
  ];

  if (order.specialInstructions) {
    lines.push(`Special Instructions: ${order.specialInstructions}`);
  }

  lines.push(
    `Payment: ${order.paymentMethod}`,
    `Status: ${order.orderStatus}`,
  );

  return lines.join('\n');
}

export function buildOwnerNewOrderWhatsAppUrl(
  db: CafeDatabase,
  order: OrderRecord,
): { url: string; recipientDisplay: string; e164Digits: string; message: string } {
  const recipient = getEffectiveAdminWhatsAppRecipient(db);
  const message = buildOwnerNewOrderMessage(db.settings.cafeName, order);
  const url = `https://wa.me/${recipient.e164Digits}?text=${encodeURIComponent(message)}`;
  return {
    url,
    recipientDisplay: recipient.display,
    e164Digits: recipient.e164Digits,
    message,
  };
}

export function buildCustomerStatusMessage(
  cafeName: string,
  order: OrderRecord,
  status: OrderStatus,
  rejectionReason?: string,
): string | null {
  switch (status) {
    case 'Accepted':
      return `*${cafeName} – Order Accepted*\n\nHi ${order.customerName}, your order *${order.orderNumber}* (₹${order.totalAmount}) has been accepted!\n\nPayment: Pay at Counter. We will start preparing your food shortly.`;
    case 'Preparing':
      return `*${cafeName} – Order Preparing*\n\nHi ${order.customerName}, your food for order *${order.orderNumber}* is now being freshly prepared in our kitchen.`;
    case 'Ready':
      return `*${cafeName} – Order Ready*\n\nHi ${order.customerName}, your order *${order.orderNumber}* is ready!${
        order.orderType === 'dine_in'
          ? ` Serving shortly to Table ${order.tableNumber}.`
          : ' Please collect your order at the counter.'
      }`;
    case 'Completed':
      return `*${cafeName} – Order Completed*\n\nThank you for ordering from ${cafeName}, ${order.customerName}! ❤️\n\nWe hope you enjoyed your meal (Order ${order.orderNumber}). Visit again soon!`;
    case 'Rejected':
      return `*${cafeName} – Order Update*\n\nHi ${order.customerName}, sorry — we cannot accept your order *${order.orderNumber}* at this time.${
        rejectionReason ? `\nNote: ${rejectionReason}` : ''
      }\n\nPlease check with the counter or try again shortly. Apologies for the inconvenience!`;
    case 'Cancelled':
      return `*${cafeName} – Order Cancelled*\n\nHi ${order.customerName}, your order *${order.orderNumber}* has been cancelled. Please reach out to our counter if you need any assistance.`;
    default:
      return null;
  }
}

export function buildCustomerStatusWhatsAppUrl(
  cafeName: string,
  order: OrderRecord,
  status: OrderStatus,
  rejectionReason?: string,
): string | null {
  const message = buildCustomerStatusMessage(cafeName, order, status, rejectionReason);
  if (!message) return null;
  const digits = order.customerPhone.replace(/\D/g, '');
  if (!digits) return null;
  const e164 = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${e164}?text=${encodeURIComponent(message)}`;
}

export function buildAdminTestWhatsAppUrl(db: CafeDatabase): {
  url: string;
  recipientDisplay: string;
  message: string;
} {
  const recipient = getEffectiveAdminWhatsAppRecipient(db);
  const message = `*${db.settings.cafeName} – TEST WHATSAPP ORDER LINK*\n\nDirect WhatsApp order link is active for ${recipient.display}. Customers placing orders will automatically open a pre-filled WhatsApp message to this number.`;
  const url = `https://wa.me/${recipient.e164Digits}?text=${encodeURIComponent(message)}`;
  return { url, recipientDisplay: recipient.display, message };
}
