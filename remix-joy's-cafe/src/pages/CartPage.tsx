import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Utensils,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { buildDirectWhatsappOrderUrl, saveOrderToRtdb } from '../lib/firebaseRtdb';
import { DishVisual } from '../components/DishVisual';
import type {
  CartEntry,
  OrderRecord,
  PageRoute,
  PublicCafeSettings,
} from '../types';

interface CartPageProps {
  cart: CartEntry[];
  settings: PublicCafeSettings;
  onUpdateQty: (key: string, quantity: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onOrderConfirmed: (order: OrderRecord, accessToken: string, whatsappOrderUrl?: string) => void;
  onNavigate: (page: PageRoute) => void;
}

function openExternalLink(url: string) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function CartPage({
  cart,
  settings,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderConfirmed,
  onNavigate,
}: CartPageProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderType, setOrderType] = useState<'dine_in' | 'takeaway' | 'delivery'>(
    settings.dineInEnabled ? 'dine_in' : 'takeaway',
  );
  const [tableNumber, setTableNumber] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  // Stable idempotency key per cart configuration to prevent duplicate orders on double-click/retry
  const cartSignature = cart.map((c) => `${c.key}:${c.quantity}`).join('|');
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );

  useEffect(() => {
    idempotencyKeyRef.current =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }, [cartSignature]);

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (placing) return;
    setError('');

    const trimmedName = customerName.trim();
    const phoneDigits = customerPhone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');

    if (trimmedName.length < 2) {
      setError('Please enter your name to place your order.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (orderType === 'dine_in' && !tableNumber.trim()) {
      setError('Please enter your Table Number for Dine-in orders.');
      return;
    }
    if (orderType === 'delivery' && deliveryAddress.trim().length < 5) {
      setError('Please enter your delivery address.');
      return;
    }

    setPlacing(true);
    try {
      let confirmedOrder: OrderRecord;
      let accessToken = '';
      let whatsappOrderUrl = '';

      try {
        const res = await apiRequest<{
          order: OrderRecord;
          accessToken: string;
          whatsappOrderUrl?: string;
        }>('/api/orders', {
          method: 'POST',
          body: {
            customerName: trimmedName,
            customerPhone: phoneDigits,
            orderType,
            tableNumber: orderType === 'dine_in' ? tableNumber.trim() : '',
            deliveryAddress: orderType === 'delivery' ? deliveryAddress.trim() : '',
            specialInstructions: specialInstructions.trim(),
            whatsappOptIn: true,
            idempotencyKey: idempotencyKeyRef.current,
            items: cart.map((entry) => ({
              foodItemId: entry.foodItemId,
              optionId: entry.optionId,
              quantity: entry.quantity,
            })),
          },
        });

        confirmedOrder = res.order;
        accessToken = res.accessToken;
        whatsappOrderUrl =
          res.whatsappOrderUrl ||
          buildDirectWhatsappOrderUrl(settings.cafeName, settings.whatsappNumber, res.order);

        // Ensure order is saved into Firebase Realtime Database `orders` node for live multi-device Admin Dashboard
        try {
          await Promise.race([
            saveOrderToRtdb(confirmedOrder),
            new Promise<void>((resolve) => window.setTimeout(resolve, 4000)),
          ]);
        } catch {
          // Server already mirrored to RTDB; keep checkout seamless
        }
      } catch (apiErr) {
        // Fallback: save directly to Firebase Realtime Database `orders` node so orders from any phone still arrive live
        const now = new Date().toISOString();
        const fallbackSeq = Math.floor(1000 + (Date.now() % 8999));
        const fallbackOrder: OrderRecord = {
          id: Date.now(),
          orderNumber: `JC-${fallbackSeq}`,
          customerId: null,
          customerName: trimmedName,
          customerPhone: phoneDigits,
          orderType,
          tableNumber: orderType === 'dine_in' ? tableNumber.trim() : '',
          deliveryAddress: orderType === 'delivery' ? deliveryAddress.trim() : '',
          specialInstructions: specialInstructions.trim(),
          subtotal,
          discountAmount: 0,
          loyaltyPointsRedeemed: 0,
          totalAmount: subtotal,
          paymentMethod: 'Pay at Counter',
          paymentStatus: 'Unpaid',
          orderStatus: 'Pending Acceptance',
          loyaltyPointsCredited: false,
          whatsappOptIn: true,
          items: cart.map((entry, idx) => ({
            id: idx + 1,
            orderId: Date.now(),
            foodItemId: entry.foodItemId,
            foodName: entry.name,
            optionLabel: entry.optionLabel,
            unitPrice: entry.unitPrice,
            quantity: entry.quantity,
            lineTotal: entry.unitPrice * entry.quantity,
          })),
          statusHistory: [
            {
              status: 'Pending Acceptance',
              changedBy: trimmedName,
              note: 'Order placed via Guest Checkout (Pay at Counter)',
              timestamp: now,
            },
          ],
          createdAt: now,
          updatedAt: now,
        };

        try {
          await saveOrderToRtdb(fallbackOrder);
          confirmedOrder = fallbackOrder;
          whatsappOrderUrl = buildDirectWhatsappOrderUrl(
            settings.cafeName,
            settings.whatsappNumber,
            fallbackOrder,
          );
        } catch {
          throw apiErr;
        }
      }

      onClearCart();
      onOrderConfirmed(confirmedOrder, accessToken, whatsappOrderUrl);

      // Automatically open pre-filled WhatsApp order message link so customer can send directly to admin
      if (whatsappOrderUrl) {
        openExternalLink(whatsappOrderUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place your order.');
    } finally {
      setPlacing(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-white border border-[#711B2B]/15 mx-auto flex items-center justify-center">
          <ShoppingBag className="w-8 h-8 text-[#711B2B]" />
        </div>
        <h1 className="font-display text-3xl font-bold text-[#292323]">Your Cart is Empty</h1>
        <p className="text-sm text-[#292323]/70 max-w-md mx-auto">
          Browse our freshly prepared Dosas, Parathas, Combo Meals, Biryanis, and Beverages to start
          your order. No account or login needed!
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className="px-6 py-3 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] transition-colors cursor-pointer"
          >
            Explore Menu
          </button>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="px-6 py-3 rounded-lg border border-[#711B2B]/25 bg-white text-[#711B2B] text-sm font-semibold hover:bg-[#FFF5E9] transition-colors cursor-pointer"
          >
            Track Existing Order
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#711B2B]">Fast Guest Checkout · No Sign-In Needed</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#292323] mt-1">
            Review &amp; Place Order
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('menu')}
          className="text-sm font-semibold text-[#711B2B] hover:underline cursor-pointer"
        >
          + Add More Items
        </button>
      </div>

      {settings.ordersPaused && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 px-5 py-4 text-sm text-amber-950 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" />
          <span>{settings.pauseMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Cart Items Summary */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-xl border border-[#711B2B]/12 divide-y divide-[#292323]/8">
            <div className="px-5 py-3.5 bg-[#FFF5E9]/60 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#711B2B]">
                Order Summary ({totalItems} {totalItems === 1 ? 'Item' : 'Items'})
              </span>
              <span className="font-mono-num text-xs font-semibold text-[#292323]/70">
                Subtotal: ₹{subtotal}
              </span>
            </div>

            {cart.map((entry) => (
              <div key={entry.key} className="p-4 sm:p-5 flex items-center gap-4">
                <div className="w-20 h-16 rounded-lg overflow-hidden shrink-0 border border-[#711B2B]/10">
                  <DishVisual
                    name={entry.name}
                    illustrationKey={entry.illustrationKey}
                    imageUrl={entry.imageUrl}
                    vegType={entry.vegType}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="font-display text-base sm:text-lg font-semibold text-[#292323] truncate">
                    {entry.name}
                  </h3>
                  {entry.optionLabel && (
                    <p className="text-xs text-[#711B2B] font-medium">{entry.optionLabel}</p>
                  )}
                  <p className="text-xs text-[#292323]/65 font-mono-num mt-0.5">
                    ₹{entry.unitPrice} each
                  </p>
                </div>

                <div className="flex items-center gap-1.5 border border-[#711B2B]/20 rounded-lg bg-[#FFF5E9]/60">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(entry.key, entry.quantity - 1)}
                    aria-label={`Decrease quantity of ${entry.name}`}
                    className="p-1.5 text-[#711B2B] hover:bg-[#711B2B]/10 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center text-xs font-mono-num font-semibold">
                    {entry.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQty(entry.key, entry.quantity + 1)}
                    aria-label={`Increase quantity of ${entry.name}`}
                    className="p-1.5 text-[#711B2B] hover:bg-[#711B2B]/10 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-right w-16 shrink-0">
                  <p className="font-mono-num font-bold text-sm text-[#292323]">
                    ₹{entry.unitPrice * entry.quantity}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveItem(entry.key)}
                  aria-label={`Remove ${entry.name}`}
                  className="p-1.5 text-[#292323]/45 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Pay at Counter Info Card */}
          <div className="bg-white rounded-xl border border-[#711B2B]/12 p-5 flex items-start gap-3.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs sm:text-sm">
              <p className="font-semibold text-[#292323]">
                Pay at Counter · Instant Kitchen Confirmation
              </p>
              <p className="text-[#292323]/70">
                No online payment or login required. Place your order directly as a guest and pay by
                cash or UPI at the {settings.cafeName} counter. You&apos;ll receive a unique Order
                ID to track your order status live.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Simple Guest Checkout Form */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handlePlaceOrder}
            className="bg-white rounded-xl border border-[#711B2B]/15 p-6 space-y-5 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-[#292323]/10 pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#292323]">
                  Guest Checkout
                </h2>
                <p className="text-xs text-[#292323]/65 mt-0.5">
                  Enter your details below — no account required.
                </p>
              </div>
              <Utensils className="w-5 h-5 text-[#711B2B]" />
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs sm:text-sm text-red-900">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="guest-name"
                  className="block text-xs font-semibold text-[#292323]/85 mb-1.5"
                >
                  Customer Name *
                </label>
                <input
                  id="guest-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/25 text-sm focus:outline-none focus:border-[#711B2B]"
                />
              </div>

              <div>
                <label
                  htmlFor="guest-phone"
                  className="block text-xs font-semibold text-[#292323]/85 mb-1.5"
                >
                  Mobile Number *
                </label>
                <input
                  id="guest-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/25 text-sm font-mono-num focus:outline-none focus:border-[#711B2B]"
                />
                <p className="text-[11px] text-[#292323]/60 mt-1">
                  Used to track your order status with your Order ID.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#292323]/85 mb-1.5">
                  Order Type *
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {settings.dineInEnabled && (
                    <button
                      type="button"
                      onClick={() => setOrderType('dine_in')}
                      className={`py-2.5 px-3 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                        orderType === 'dine_in'
                          ? 'bg-[#711B2B] text-white border-[#711B2B]'
                          : 'bg-[#FFF5E9]/50 text-[#292323] border-[#711B2B]/20 hover:bg-[#FFF5E9]'
                      }`}
                    >
                      Dine-in
                    </button>
                  )}
                  {settings.takeawayEnabled && (
                    <button
                      type="button"
                      onClick={() => setOrderType('takeaway')}
                      className={`py-2.5 px-3 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                        orderType === 'takeaway'
                          ? 'bg-[#711B2B] text-white border-[#711B2B]'
                          : 'bg-[#FFF5E9]/50 text-[#292323] border-[#711B2B]/20 hover:bg-[#FFF5E9]'
                      }`}
                    >
                      Takeaway
                    </button>
                  )}
                  {settings.deliveryEnabled && (
                    <button
                      type="button"
                      onClick={() => setOrderType('delivery')}
                      className={`col-span-2 py-2.5 px-3 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                        orderType === 'delivery'
                          ? 'bg-[#711B2B] text-white border-[#711B2B]'
                          : 'bg-[#FFF5E9]/50 text-[#292323] border-[#711B2B]/20 hover:bg-[#FFF5E9]'
                      }`}
                    >
                      Delivery
                    </button>
                  )}
                </div>
              </div>

              {orderType === 'dine_in' && (
                <div>
                  <label
                    htmlFor="guest-table"
                    className="block text-xs font-semibold text-[#292323]/85 mb-1.5"
                  >
                    Table Number *
                  </label>
                  <input
                    id="guest-table"
                    type="text"
                    required
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="e.g., Table 4"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/25 text-sm font-mono-num focus:outline-none focus:border-[#711B2B]"
                  />
                </div>
              )}

              {orderType === 'delivery' && (
                <div>
                  <label
                    htmlFor="guest-address"
                    className="block text-xs font-semibold text-[#292323]/85 mb-1.5"
                  >
                    Delivery Address *
                  </label>
                  <textarea
                    id="guest-address"
                    rows={2}
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="House / Flat, Street, Landmark..."
                    className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/25 text-sm focus:outline-none focus:border-[#711B2B]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="guest-notes"
                  className="block text-xs font-semibold text-[#292323]/85 mb-1.5"
                >
                  Special Instructions (Optional)
                </label>
                <textarea
                  id="guest-notes"
                  rows={2}
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Less spicy, extra chutney, no onion, etc."
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/25 text-sm focus:outline-none focus:border-[#711B2B]"
                />
              </div>

              <div className="flex items-start gap-2.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-950">
                <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  After clicking <strong>Place Order</strong>, WhatsApp will open automatically with
                  your pre-filled order details so you can send it directly to {settings.cafeName}.
                </span>
              </div>
            </div>

            {/* Final Bill Summary */}
            <div className="pt-4 border-t border-[#292323]/10 space-y-2 text-sm">
              <div className="space-y-1 max-h-32 overflow-y-auto pb-2 border-b border-[#292323]/8">
                {cart.map((c) => (
                  <div key={c.key} className="flex justify-between text-xs text-[#292323]/75">
                    <span className="truncate pr-2">
                      {c.name}
                      {c.optionLabel ? ` (${c.optionLabel})` : ''} &times; {c.quantity}
                    </span>
                    <span className="font-mono-num font-medium shrink-0">
                      ₹{c.unitPrice * c.quantity}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-[#292323]/75 pt-1">
                <span>Payment Method</span>
                <span className="font-semibold text-[#711B2B]">Pay at Counter</span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-[#292323]/10">
                <span className="font-bold text-[#292323]">Total Amount</span>
                <span className="font-mono-num text-2xl font-bold text-[#711B2B]">
                  ₹{subtotal}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={placing || settings.ordersPaused}
              className="w-full py-3.5 rounded-lg bg-[#711B2B] text-white text-sm font-bold tracking-wide hover:bg-[#4B101C] disabled:opacity-60 transition-colors cursor-pointer shadow-sm"
            >
              {placing ? 'PLACING ORDER...' : `PLACE ORDER · ₹${subtotal}`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
