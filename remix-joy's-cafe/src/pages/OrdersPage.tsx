import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Instagram,
  Search,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { lookupOrderInRtdb, subscribeToRtdbOrderByNumber } from '../lib/firebaseRtdb';
import {
  PostOrderEntertainment,
  type EntertainmentActivity,
} from '../components/PostOrderEntertainment';
import type { OrderRecord, OrderStatus, PageRoute } from '../types';

interface OrdersPageProps {
  activeTrackOrder: OrderRecord | null;
  activeTrackToken: string;
  initialEntertainment?: EntertainmentActivity;
  cardEnabled?: boolean;
  onOpenCard: (order: OrderRecord) => void;
  onNavigate: (page: PageRoute, extra?: string) => void;
}

interface CustomerPointsSummary {
  name: string;
  pointsBalance: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
}

const STATUS_STEPS: OrderStatus[] = [
  'Pending Acceptance',
  'Accepted',
  'Preparing',
  'Ready',
  'Completed',
];

export function OrdersPage({
  activeTrackOrder,
  activeTrackToken,
  initialEntertainment = null,
  cardEnabled = true,
  onOpenCard,
  onNavigate,
}: OrdersPageProps) {
  const orderStatusAnchorRef = useRef<HTMLDivElement | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(activeTrackOrder);
  const [trackToken, setTrackToken] = useState(activeTrackToken);
  const [customerPoints, setCustomerPoints] = useState<CustomerPointsSummary | null>(null);
  const [trackIdInput, setTrackIdInput] = useState(activeTrackOrder?.orderNumber || '');
  const [trackPhoneInput, setTrackPhoneInput] = useState(activeTrackOrder?.customerPhone || '');
  const [trackError, setTrackError] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);

  // Sync if user just placed an order in CartPage
  useEffect(() => {
    if (activeTrackOrder) {
      setTrackedOrder(activeTrackOrder);
      setTrackIdInput(activeTrackOrder.orderNumber);
      setTrackPhoneInput(activeTrackOrder.customerPhone);
    }
    if (activeTrackToken) {
      setTrackToken(activeTrackToken);
    }
  }, [activeTrackOrder, activeTrackToken]);

  // Live WebSocket subscription for the tracked order
  useEffect(() => {
    if (!trackedOrder?.orderNumber || !trackToken) return;

    let closed = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    ws.onopen = () => {
      if (closed) {
        ws.close();
        return;
      }
      ws.send(
        JSON.stringify({
          type: 'order:subscribe',
          orderNumber: trackedOrder.orderNumber,
          token: trackToken,
        }),
      );
    };

    ws.onerror = () => {
      // Ignore transient WebSocket errors
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as {
          type?: string;
          orderNumber?: string;
          payload?: { order?: OrderRecord };
        };
        if (
          msg.type === 'order:updated' &&
          msg.payload?.order &&
          msg.payload.order.orderNumber.toUpperCase() === trackedOrder.orderNumber.toUpperCase()
        ) {
          setTrackedOrder(msg.payload.order);
        }
      } catch {
        // Ignore non-JSON frames
      }
    };

    return () => {
      closed = true;
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [trackedOrder?.orderNumber, trackToken]);

  // Live Firebase Realtime Database subscription for the tracked order
  useEffect(() => {
    if (!trackedOrder?.orderNumber || !trackedOrder.customerPhone) return;
    return subscribeToRtdbOrderByNumber(
      trackedOrder.orderNumber,
      trackedOrder.customerPhone,
      (liveOrder) => {
        setTrackedOrder(liveOrder);
      },
    );
  }, [trackedOrder?.orderNumber, trackedOrder?.customerPhone]);

  const handleTrackLookup = async (e: FormEvent) => {
    e.preventDefault();
    setTrackError('');

    const orderNum = trackIdInput.trim().toUpperCase();
    const phoneDigits = trackPhoneInput.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');

    if (!orderNum) {
      setTrackError('Please enter your Order ID (e.g., JC-1001).');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      setTrackError('Please enter the 10-digit mobile number used when placing the order.');
      return;
    }

    setTrackLoading(true);
    try {
      const res = await apiRequest<{
        order: OrderRecord;
        accessToken: string;
        customerPoints: CustomerPointsSummary | null;
      }>(
        `/api/orders/track/${encodeURIComponent(orderNum)}?phone=${encodeURIComponent(phoneDigits)}`,
      );
      setTrackedOrder(res.order);
      setTrackToken(res.accessToken);
      setCustomerPoints(res.customerPoints);
    } catch (err) {
      try {
        const rtdbMatch = await lookupOrderInRtdb(orderNum, phoneDigits);
        if (rtdbMatch) {
          setTrackedOrder(rtdbMatch);
          setTrackToken('');
          setCustomerPoints(null);
          return;
        }
      } catch {
        // Fall through to show error
      }
      setTrackedOrder(null);
      setCustomerPoints(null);
      setTrackError(
        err instanceof Error
          ? err.message
          : 'No order found matching that Order ID and mobile number.',
      );
    } finally {
      setTrackLoading(false);
    }
  };

  const scrollToOrderStatus = () => {
    orderStatusAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const currentStepIdx = trackedOrder ? STATUS_STEPS.indexOf(trackedOrder.orderStatus) : -1;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold text-[#711B2B]">Live Kitchen Status · No Sign-In Required</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#292323] mt-1">
          Track Your Order
        </h1>
        <p className="text-sm text-[#292323]/75 mt-1.5">
          Enter your unique Order ID and mobile number to check live preparation progress and
          counter payment status.
        </p>
      </div>

      {/* Order ID + Mobile Number Lookup Form */}
      <form
        onSubmit={handleTrackLookup}
        className="bg-white rounded-2xl border border-[#711B2B]/15 p-6 sm:p-8 space-y-5 shadow-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
          <div className="sm:col-span-5">
            <label
              htmlFor="track-order-id"
              className="block text-xs font-semibold text-[#292323]/80 mb-1.5"
            >
              Order ID *
            </label>
            <input
              id="track-order-id"
              type="text"
              required
              value={trackIdInput}
              onChange={(e) => setTrackIdInput(e.target.value)}
              placeholder="e.g., JC-1001"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/25 text-sm font-mono-num uppercase focus:outline-none focus:border-[#711B2B]"
            />
          </div>
          <div className="sm:col-span-5">
            <label
              htmlFor="track-phone"
              className="block text-xs font-semibold text-[#292323]/80 mb-1.5"
            >
              Mobile Number *
            </label>
            <input
              id="track-phone"
              type="tel"
              required
              value={trackPhoneInput}
              onChange={(e) => setTrackPhoneInput(e.target.value)}
              placeholder="10-digit mobile number"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/25 text-sm font-mono-num focus:outline-none focus:border-[#711B2B]"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={trackLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              {trackLoading ? 'Checking...' : 'Track'}
            </button>
          </div>
        </div>

        {trackError && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-900">
            {trackError}
          </div>
        )}
      </form>

      {/* Active Order Status Card + Personalized Thank You Card + Post-Order Entertainment */}
      {trackedOrder ? (
        <div className="space-y-8">
          <div
            ref={orderStatusAnchorRef}
            className="scroll-mt-24 bg-white rounded-2xl border border-[#711B2B]/15 p-6 sm:p-8 space-y-6 shadow-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#292323]/10 pb-5">
              <div>
                <p className="text-xs text-[#292323]/60">Order ID</p>
                <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#711B2B]">
                  {trackedOrder.orderNumber}
                </p>
                <p className="text-xs sm:text-sm text-[#292323]/75 mt-1">
                  {trackedOrder.customerName} ·{' '}
                  {trackedOrder.orderType === 'dine_in'
                    ? `Dine-in (Table ${trackedOrder.tableNumber})`
                    : trackedOrder.orderType === 'takeaway'
                      ? 'Takeaway'
                      : 'Delivery'}
                </p>
              </div>
              <div className="text-left sm:text-right space-y-1">
                <p className="text-xs text-[#292323]/60">Total Amount</p>
                <p className="font-mono-num text-2xl font-bold text-[#292323]">
                  ₹{trackedOrder.totalAmount}
                </p>
                <p className="text-xs font-semibold">
                  <span className="text-[#292323]/70">{trackedOrder.paymentMethod}: </span>
                  <span
                    className={
                      trackedOrder.paymentStatus === 'Paid'
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }
                  >
                    {trackedOrder.paymentStatus}
                  </span>
                </p>
              </div>
            </div>

            {/* Live Progress Bar */}
            {trackedOrder.orderStatus === 'Rejected' ? (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-950 space-y-1">
                <p className="font-bold">We&apos;re sorry — your order could not be accepted.</p>
                <p className="text-xs text-rose-900/85">
                  Please check with our counter staff or try ordering another freshly prepared dish.
                  No payment has been charged.
                </p>
                {trackedOrder.statusHistory
                  ?.slice()
                  .reverse()
                  .find((h) => h.status === 'Rejected' && h.note)?.note && (
                  <p className="text-xs font-medium text-rose-900 pt-1">
                    Note from JOY&apos;S CAFE:{' '}
                    {
                      trackedOrder.statusHistory
                        .slice()
                        .reverse()
                        .find((h) => h.status === 'Rejected' && h.note)?.note
                    }
                  </p>
                )}
              </div>
            ) : trackedOrder.orderStatus === 'Cancelled' ? (
              <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-900 font-medium">
                This order was cancelled. Please contact the counter if you need assistance.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[#292323]/70">
                  <span className="font-semibold text-[#711B2B] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Current Status: {trackedOrder.orderStatus}
                  </span>
                  <span>Updates automatically in real time</span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {STATUS_STEPS.map((step, idx) => {
                    const reached = idx <= currentStepIdx;
                    return (
                      <div key={step} className="space-y-1.5 text-center">
                        <div
                          className={`h-2 rounded-full transition-colors ${
                            reached ? 'bg-[#711B2B]' : 'bg-[#711B2B]/15'
                          }`}
                        />
                        <div className="flex items-center justify-center gap-1">
                          {reached && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#711B2B] hidden sm:inline shrink-0" />
                          )}
                          <span
                            className={`text-[10px] sm:text-xs font-semibold leading-tight ${
                              reached ? 'text-[#711B2B]' : 'text-[#292323]/45'
                            }`}
                          >
                            {step === 'Pending Acceptance' ? 'Pending' : step}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Ordered Items */}
            <div className="pt-2">
              <p className="text-xs font-semibold text-[#292323]/70 mb-2">Ordered Items</p>
              <div className="divide-y divide-[#292323]/8 border-t border-b border-[#292323]/10">
                {trackedOrder.items.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between text-sm"
                  >
                    <span>
                      {item.foodName}
                      {item.optionLabel ? ` (${item.optionLabel})` : ''} &times;{' '}
                      <span className="font-mono-num font-semibold">{item.quantity}</span>
                    </span>
                    <span className="font-mono-num font-semibold">₹{item.lineTotal}</span>
                  </div>
                ))}
              </div>
              {trackedOrder.specialInstructions && (
                <p className="mt-3 text-xs text-[#4B101C] bg-[#FFF5E9] rounded-lg px-3.5 py-2.5 border border-[#711B2B]/10">
                  <strong>Special Instructions:</strong> {trackedOrder.specialInstructions}
                </p>
              )}

              {trackedOrder.statusHistory && trackedOrder.statusHistory.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#292323]/8 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#292323]/55">
                    Order Timeline
                  </p>
                  <div className="space-y-1">
                    {trackedOrder.statusHistory.map((h, idx) => (
                      <div
                        key={`${h.timestamp}-${idx}`}
                        className="flex items-center justify-between text-xs text-[#292323]/75"
                      >
                        <span>
                          <strong className="text-[#711B2B]">{h.status}</strong>
                          {h.note ? ` — ${h.note}` : ''}
                        </span>
                        <span className="font-mono-num text-[11px] text-[#292323]/50">
                          {new Date(h.timestamp).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Personalized JOY'S CAFE Thank You Card CTA (Shown Before Entertainment) */}
            {cardEnabled && (
              <div className="rounded-xl bg-gradient-to-br from-[#4B101C] to-[#711B2B] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#C7A36A]/40">
                <div className="space-y-1">
                  <p className="text-xs font-bold tracking-wide text-[#C7A36A] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    YOUR JOY&apos;S CAFE THANK YOU CARD ❤️
                  </p>
                  <p className="text-xs sm:text-sm text-[#FFF5E9]">
                    Create and download your personalized Instagram Thank You Card for Order{' '}
                    <span className="font-mono-num font-semibold">{trackedOrder.orderNumber}</span>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCard(trackedOrder)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C7A36A] text-[#292323] text-xs font-bold hover:bg-[#D4B47E] transition-colors shrink-0 cursor-pointer"
                >
                  <Instagram className="w-4 h-4" />
                  CREATE MY THANK YOU CARD
                </button>
              </div>
            )}

            {/* Footer Meta & Feedback */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('feedback', trackedOrder.orderNumber)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#711B2B]/25 bg-[#FFF5E9] text-[#711B2B] text-xs font-semibold hover:bg-[#F5E6D3] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Rate Your Experience
              </button>
              <span className="text-xs font-mono-num text-[#292323]/55">
                Placed {new Date(trackedOrder.createdAt).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Post-Order Entertainment Hub (Strictly Shown Only After Successful Order Placement) */}
          <PostOrderEntertainment
            orderNumber={trackedOrder.orderNumber}
            orderStatus={trackedOrder.orderStatus}
            initialActivity={initialEntertainment}
            onBackToOrderStatus={scrollToOrderStatus}
          />

          {/* Loyalty Balance Snapshot (if earned) */}
          {customerPoints && (
            <div className="bg-[#4B101C] text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Award className="w-7 h-7 text-[#C7A36A] shrink-0" />
                <div>
                  <p className="text-xs text-[#C7A36A] font-semibold">
                    JOY&apos;S CAFE Loyalty Balance for {customerPoints.name}
                  </p>
                  <p className="text-sm text-[#FFF5E9]/85 mt-0.5">
                    Points are credited automatically when your Pay at Counter order is confirmed.
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono-num text-3xl font-bold text-[#C7A36A]">
                  {customerPoints.pointsBalance}
                </span>
                <span className="text-xs text-[#FFF5E9] ml-1.5">pts</span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#711B2B]/12 p-10 text-center space-y-3">
          <UtensilsCrossed className="w-10 h-10 text-[#711B2B]/35 mx-auto" />
          <h2 className="font-display text-xl font-bold text-[#292323]">
            Have an Order ID?
          </h2>
          <p className="text-sm text-[#292323]/70 max-w-md mx-auto">
            Enter your Order ID (for example <span className="font-mono-num font-semibold">JC-1001</span>)
            and mobile number above to view live updates from our kitchen.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className="inline-flex items-center gap-2 mt-2 px-5 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] transition-colors cursor-pointer"
          >
            Browse Menu &amp; Order Now
          </button>
        </div>
      )}
    </div>
  );
}
