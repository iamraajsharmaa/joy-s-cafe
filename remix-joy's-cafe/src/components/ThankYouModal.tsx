import { CheckCircle2, Gamepad2, Instagram, MessageCircle, Music, Sparkles } from 'lucide-react';
import type { OrderRecord } from '../types';

interface ThankYouModalProps {
  order: OrderRecord;
  whatsappOrderUrl?: string;
  cardEnabled?: boolean;
  onTrackOrder: () => void;
  onBackHome: () => void;
  onCreateCard: () => void;
  onOpenEntertainment: (activity: 'music' | 'game') => void;
}

export function ThankYouModal({
  order,
  whatsappOrderUrl,
  cardEnabled = true,
  onTrackOrder,
  onBackHome,
  onCreateCard,
  onOpenEntertainment,
}: ThankYouModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="thank-you-heading"
    >
      <div className="w-full max-w-xl rounded-2xl bg-white border border-[#711B2B]/15 shadow-2xl overflow-hidden my-auto max-h-[92vh] overflow-y-auto">
        <div className="bg-[#711B2B] text-white px-6 py-5 text-center">
          <CheckCircle2 className="w-10 h-10 text-[#C7A36A] mx-auto mb-2" />
          <h2 id="thank-you-heading" className="font-display text-2xl sm:text-3xl font-bold">
            Thank You for Ordering! ❤️
          </h2>
          <p className="text-sm text-[#FFF5E9]/90 mt-1">
            Your order has been received successfully.
          </p>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm border-b border-[#292323]/10 pb-4">
            <div>
              <p className="text-xs text-[#292323]/60">Order ID</p>
              <p className="font-mono-num font-semibold text-[#711B2B] text-base">
                {order.orderNumber}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#292323]/60">Customer Name</p>
              <p className="font-semibold text-[#292323]">{order.customerName}</p>
            </div>
            <div>
              <p className="text-xs text-[#292323]/60">Order Type</p>
              <p className="font-medium text-[#292323]">
                {order.orderType === 'dine_in'
                  ? `Dine-in (Table ${order.tableNumber})`
                  : order.orderType === 'delivery'
                    ? 'Delivery'
                    : 'Takeaway'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#292323]/60">Mobile Number</p>
              <p className="font-mono-num font-medium text-[#292323]">{order.customerPhone}</p>
            </div>
            <div>
              <p className="text-xs text-[#292323]/60">Payment Method</p>
              <p className="font-semibold text-[#711B2B]">{order.paymentMethod}</p>
            </div>
            <div>
              <p className="text-xs text-[#292323]/60">Order Status</p>
              <p className="font-semibold text-amber-700">{order.orderStatus}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#292323]/70 mb-2">Ordered Food</p>
            <div className="max-h-36 overflow-y-auto divide-y divide-[#292323]/8">
              {order.items.map((item) => (
                <div key={item.id} className="py-2 flex items-center justify-between text-sm">
                  <span>
                    {item.foodName}
                    {item.optionLabel ? ` (${item.optionLabel})` : ''} &times;{' '}
                    <span className="font-mono-num">{item.quantity}</span>
                  </span>
                  <span className="font-mono-num font-medium">₹{item.lineTotal}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#292323]/10">
            <span className="font-semibold text-[#292323]">Total Amount</span>
            <span className="font-mono-num text-xl font-bold text-[#711B2B]">
              ₹{order.totalAmount}
            </span>
          </div>

          {whatsappOrderUrl && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-2">
              <p className="text-xs text-emerald-950">
                Send your pre-filled order details directly to <strong>JOY&apos;S CAFE</strong> on
                WhatsApp:
              </p>
              <a
                href={whatsappOrderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold transition-colors shadow-xs"
              >
                <MessageCircle className="w-4 h-4" />
                SEND ORDER ON WHATSAPP
              </a>
            </div>
          )}

          {/* 1. Existing Personalized JOY'S CAFE Thank You Card (Shown First) */}
          {cardEnabled && (
            <div className="rounded-xl bg-gradient-to-br from-[#4B101C] to-[#711B2B] text-white p-4 text-center space-y-2 border border-[#C7A36A]/40">
              <p className="text-xs font-bold tracking-wide text-[#C7A36A] flex items-center justify-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                YOUR JOY&apos;S CAFE MOMENT ❤️
              </p>
              <p className="text-xs sm:text-sm text-[#FFF5E9]">
                Your order is special. Share the happiness!
              </p>
              <button
                type="button"
                onClick={onCreateCard}
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#C7A36A] text-[#292323] text-xs font-bold hover:bg-[#D4B47E] transition-colors cursor-pointer"
              >
                <Instagram className="w-4 h-4" />
                CREATE MY THANK YOU CARD
              </button>
            </div>
          )}

          {/* 2. Post-Order Entertainment Section (Shown Below Thank You Card) */}
          <div className="rounded-xl bg-[#FFF5E9] border border-[#711B2B]/15 p-4 space-y-3">
            <div className="text-center">
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#292323]">
                While You Wait, Enjoy Your Time! ❤️
              </h3>
              <p className="text-xs text-[#292323]/70 mt-0.5">
                Free cafe music &amp; games while we freshly prepare your order
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-white border border-[#711B2B]/12 p-3.5 flex flex-col justify-between gap-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#FFF5E9] text-[#711B2B] flex items-center justify-center shrink-0">
                    <Music className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#292323]">🎵 LISTEN TO MUSIC</p>
                    <p className="text-[11px] text-[#292323]/65 mt-0.5">
                      Relaxing lo-fi &amp; acoustic cafe tracks
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenEntertainment('music')}
                  className="w-full py-2 px-3 rounded-lg bg-[#711B2B] text-white text-xs font-semibold hover:bg-[#4B101C] transition-colors cursor-pointer"
                >
                  Listen to Music
                </button>
              </div>

              <div className="rounded-xl bg-white border border-[#711B2B]/12 p-3.5 flex flex-col justify-between gap-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#FFF5E9] text-[#711B2B] flex items-center justify-center shrink-0">
                    <Gamepad2 className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#292323]">🎮 PLAY TIC TAC TOE</p>
                    <p className="text-[11px] text-[#292323]/65 mt-0.5">
                      Play vs Computer or 2 Players (X vs O)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenEntertainment('game')}
                  className="w-full py-2 px-3 rounded-lg bg-[#711B2B] text-white text-xs font-semibold hover:bg-[#4B101C] transition-colors cursor-pointer"
                >
                  Play Tic Tac Toe
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onTrackOrder}
              className="w-full px-4 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] transition-colors cursor-pointer"
            >
              Track My Order
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="w-full px-4 py-2.5 rounded-lg border border-[#711B2B]/25 bg-[#FFF5E9] text-[#711B2B] text-sm font-semibold hover:bg-[#F5E6D3] transition-colors cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
