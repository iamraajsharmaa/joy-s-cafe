import { useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Eye,
  MessageCircle,
  Printer,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { updateOrderInRtdb } from '../../lib/firebaseRtdb';
import type { OrderRecord, OrderStatus } from '../../types';

interface AdminOrdersSectionProps {
  token: string;
  orders: OrderRecord[];
  ownerWhatsappNumber: string;
  viewMode: 'new' | 'all';
  onRefresh: () => void;
}

const ALL_STATUSES: OrderStatus[] = [
  'Pending Acceptance',
  'Accepted',
  'Preparing',
  'Ready',
  'Completed',
  'Rejected',
  'Cancelled',
];

function formatOrderType(o: OrderRecord): string {
  if (o.orderType === 'dine_in') {
    return o.tableNumber ? `Dine-in (Table ${o.tableNumber})` : 'Dine-in';
  }
  if (o.orderType === 'delivery') return 'Delivery';
  return 'Takeaway';
}

function getStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'Pending Acceptance':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'Accepted':
      return 'bg-blue-100 text-blue-900 border-blue-300';
    case 'Preparing':
      return 'bg-orange-100 text-orange-900 border-orange-300';
    case 'Ready':
      return 'bg-teal-100 text-teal-900 border-teal-300';
    case 'Completed':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    case 'Rejected':
      return 'bg-rose-100 text-rose-900 border-rose-300';
    case 'Cancelled':
      return 'bg-red-100 text-red-900 border-red-300';
  }
}

export function AdminOrdersSection({
  token,
  orders,
  ownerWhatsappNumber,
  viewMode,
  onRefresh,
}: AdminOrdersSectionProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<OrderRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [toast, setToast] = useState<{
    type: 'ok' | 'err';
    text: string;
    whatsappUrl?: string | null;
  } | null>(null);

  const newOrders = orders.filter((o) => o.orderStatus === 'Pending Acceptance');
  const activeKitchenOrders = orders.filter(
    (o) => o.orderStatus === 'Accepted' || o.orderStatus === 'Preparing' || o.orderStatus === 'Ready',
  );

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'All' && o.orderStatus !== statusFilter) return false;
    if (paymentFilter !== 'All' && o.paymentStatus !== paymentFilter) return false;
    if (dateFilter) {
      const orderDay = new Date(o.createdAt).toISOString().slice(0, 10);
      if (orderDay !== dateFilter) return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (
        !o.orderNumber.toLowerCase().includes(q) &&
        !o.customerName.toLowerCase().includes(q) &&
        !o.customerPhone.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const handleStatusChange = async (
    orderId: number,
    orderStatus: OrderStatus,
    note?: string,
  ) => {
    setBusyId(orderId);
    setToast(null);
    const targetOrder = orders.find((o) => o.id === orderId) || null;
    try {
      let updatedOrder: OrderRecord;
      let customerWhatsappUrl: string | null = null;

      try {
        const res = await apiRequest<{
          order: OrderRecord;
          customerWhatsappUrl?: string | null;
        }>(`/api/admin/orders/${orderId}/status`, {
          method: 'PATCH',
          token,
          body: {
            orderStatus,
            ...(targetOrder?.orderNumber ? { orderNumber: targetOrder.orderNumber } : {}),
            ...(note && note.trim() ? { note: note.trim() } : {}),
          },
        });
        updatedOrder = res.order;
        customerWhatsappUrl = res.customerWhatsappUrl || null;
      } catch (apiErr) {
        if (!targetOrder) throw apiErr;
        const now = new Date().toISOString();
        updatedOrder = {
          ...targetOrder,
          orderStatus,
          updatedAt: now,
          ...(orderStatus === 'Accepted' ? { acceptedAt: now } : {}),
          ...(orderStatus === 'Rejected'
            ? { rejectedAt: now, ...(note?.trim() ? { rejectionReason: note.trim() } : {}) }
            : {}),
          statusHistory: [
            ...(Array.isArray(targetOrder.statusHistory) ? targetOrder.statusHistory : []),
            {
              status: orderStatus,
              changedBy: 'Admin',
              ...(note?.trim() ? { note: note.trim() } : {}),
              timestamp: now,
            },
          ],
        };
        customerWhatsappUrl = buildCustomerWhatsAppLink(updatedOrder);
      }

      // Mirror status update directly to Firebase Realtime Database so customers & other devices sync live
      await updateOrderInRtdb(updatedOrder).catch(() => {});

      setToast({
        type: 'ok',
        text: `Order ${updatedOrder.orderNumber} updated to "${orderStatus}" (Payment: ${updatedOrder.paymentStatus}).`,
        whatsappUrl: customerWhatsappUrl || buildCustomerWhatsAppLink(updatedOrder),
      });

      if (selectedOrder?.id === orderId) setSelectedOrder(updatedOrder);
      onRefresh();
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Status update failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    const target = rejectTarget;
    const reason = rejectReason.trim();
    setRejectTarget(null);
    setRejectReason('');
    await handleStatusChange(target.id, 'Rejected', reason || 'Order could not be accepted at this time');
  };

  const handleConfirmPayment = async (orderId: number) => {
    setBusyId(orderId);
    setToast(null);
    const targetOrder = orders.find((o) => o.id === orderId) || null;
    try {
      let updatedOrder: OrderRecord;
      let pointsEarned = 0;
      let customerWhatsappUrl: string | null = null;

      try {
        const res = await apiRequest<{
          order: OrderRecord;
          pointsEarned: number;
          customerWhatsappUrl?: string | null;
        }>(`/api/admin/orders/${orderId}/confirm-payment`, {
          method: 'POST',
          token,
          body: {
            notes: 'Collected at counter',
            ...(targetOrder?.orderNumber ? { orderNumber: targetOrder.orderNumber } : {}),
          },
        });
        updatedOrder = res.order;
        pointsEarned = res.pointsEarned;
        customerWhatsappUrl = res.customerWhatsappUrl || null;
      } catch (apiErr) {
        if (!targetOrder) throw apiErr;
        const now = new Date().toISOString();
        updatedOrder = {
          ...targetOrder,
          paymentStatus: 'Paid',
          updatedAt: now,
          statusHistory: [
            ...(Array.isArray(targetOrder.statusHistory) ? targetOrder.statusHistory : []),
            {
              status: 'Payment Confirmed (Paid)',
              changedBy: 'Admin',
              note: 'Collected at counter',
              timestamp: now,
            },
          ],
        };
      }

      await updateOrderInRtdb(updatedOrder).catch(() => {});

      const base = `Counter payment confirmed for ${updatedOrder.orderNumber} (₹${updatedOrder.totalAmount}).${
        pointsEarned > 0 ? ` +${pointsEarned} loyalty pts credited.` : ''
      }`;
      setToast({
        type: 'ok',
        text: base,
        whatsappUrl: customerWhatsappUrl || null,
      });
      if (selectedOrder?.id === orderId) setSelectedOrder(updatedOrder);
      onRefresh();
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Payment confirmation failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const buildCustomerWhatsAppLink = (o: OrderRecord) => {
    const digits = o.customerPhone.replace(/\D/g, '');
    const intl = digits.length === 10 ? `91${digits}` : digits;
    const msg = encodeURIComponent(
      `JOY'S CAFE – Order Update (${o.orderNumber})\n\nHi ${o.customerName}, your order status is now: ${o.orderStatus}.\nPayment: ${o.paymentMethod} (${o.paymentStatus})\n\nThank you for choosing JOY'S CAFE! ❤️`,
    );
    return `https://wa.me/${intl}?text=${msg}`;
  };

  const buildOwnerWhatsAppLink = (o: OrderRecord) => {
    const digits = ownerWhatsappNumber.replace(/\D/g, '');
    const intl = digits.length === 10 ? `91${digits}` : digits;
    const itemsText = o.items
      .map((i) => `${i.foodName}${i.optionLabel ? ` (${i.optionLabel})` : ''} × ${i.quantity}`)
      .join(', ');
    const msg = encodeURIComponent(
      `JOY'S CAFE – NEW ORDER RECEIVED!\n\nOrder ID: ${o.orderNumber}\nCustomer: ${o.customerName}\nMobile: ${o.customerPhone}\nItems: ${itemsText}\nTotal: ₹${o.totalAmount}\nOrder Type: ${formatOrderType(o)}\nPayment: ${o.paymentMethod}\nStatus: ${o.orderStatus}`,
    );
    return intl ? `https://wa.me/${intl}?text=${msg}` : `https://wa.me/?text=${msg}`;
  };

  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const handlePrintReceipt = (o: OrderRecord) => {
    const lines = o.items
      .map(
        (i) =>
          `<tr><td>${escapeHtml(i.foodName)}${
            i.optionLabel ? ` (${escapeHtml(i.optionLabel)})` : ''
          }</td><td style="text-align:center">${i.quantity}</td><td style="text-align:right">₹${i.lineTotal}</td></tr>`,
      )
      .join('');
    const html = `
      <!doctype html>
      <html><head><title>Receipt ${escapeHtml(o.orderNumber)}</title>
      <style>body{font-family:monospace;padding:20px;color:#222}h2{margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{padding:4px 0;border-bottom:1px dashed #ccc;font-size:12px}</style>
      </head><body>
      <h2>JOY'S CAFE</h2>
      <p style="font-size:12px;margin:0">Order ID: <strong>${escapeHtml(o.orderNumber)}</strong><br/>
      Date: ${escapeHtml(new Date(o.createdAt).toLocaleString('en-IN'))}<br/>
      Customer: ${escapeHtml(o.customerName)} (${escapeHtml(o.customerPhone)})<br/>
      Type: ${escapeHtml(formatOrderType(o))}<br/>
      Status: ${escapeHtml(o.orderStatus)}</p>
      <table><thead><tr><th align="left">Item</th><th>Qty</th><th align="right">Amt</th></tr></thead><tbody>${lines}</tbody></table>
      <p style="font-size:13px"><strong>Total: ₹${o.totalAmount}</strong><br/>
      Payment: ${escapeHtml(o.paymentMethod)} (${escapeHtml(o.paymentStatus)})</p>
      <p style="font-size:11px;text-align:center;margin-top:20px">Thank you for dining with JOY'S CAFE!</p>
      </body></html>
    `;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => iframe.remove(), 1500);
      }
    }, 150);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#292323]">
            {viewMode === 'new' ? 'New Orders & Live Kitchen Queue' : 'All Orders & History'}
          </h2>
          <p className="text-xs text-[#292323]/65">
            {viewMode === 'new'
              ? 'New orders arrive automatically in real time. Accept or reject pending orders, then advance accepted orders through Preparing → Ready → Completed.'
              : 'Search, filter, update order stages, view history logs, and confirm Pay at Counter payments separately.'}
          </p>
        </div>
        <span className="font-mono-num text-xs font-semibold text-[#711B2B]">
          {viewMode === 'new'
            ? `${newOrders.length} pending acceptance · ${activeKitchenOrders.length} in kitchen`
            : `Showing ${filtered.length} of ${orders.length} orders`}
        </span>
      </div>

      {/* Toast Notice */}
      {toast && (
        <div
          className={`rounded-lg px-4 py-3 text-sm border flex flex-wrap items-center justify-between gap-2 ${
            toast.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{toast.text}</span>
          {toast.whatsappUrl && (
            <a
              href={toast.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Send WhatsApp Update to Customer
            </a>
          )}
        </div>
      )}

      {/* DEDICATED NEW ORDERS QUEUE VIEW */}
      {viewMode === 'new' ? (
        <div className="space-y-8">
          {/* Section 1: Pending Acceptance */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#711B2B] flex items-center gap-2">
                <BellRing className="w-5 h-5" />
                Pending Acceptance ({newOrders.length})
              </h3>
              <span className="text-xs text-[#292323]/60">
                Accepting an order keeps payment as Unpaid until collected at counter
              </span>
            </div>

            {newOrders.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#711B2B]/12 p-10 text-center space-y-2">
                <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
                <p className="font-semibold text-sm text-[#292323]">
                  All caught up! No orders waiting for acceptance.
                </p>
                <p className="text-xs text-[#292323]/65">
                  New guest orders will appear here automatically in real time with sound &amp;
                  WhatsApp alerts.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {newOrders.map((o) => {
                  const isBusy = busyId === o.id;
                  return (
                    <div
                      key={o.id}
                      className="bg-white rounded-xl border-2 border-amber-300 shadow-xs p-5 space-y-4 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3 border-b border-[#292323]/10 pb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono-num text-lg font-bold text-[#711B2B]">
                                {o.orderNumber}
                              </span>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${getStatusBadgeClass(
                                  o.orderStatus,
                                )}`}
                              >
                                {o.orderStatus}
                              </span>
                            </div>
                            <p className="text-xs text-[#292323]/65 font-mono-num mt-0.5">
                              {new Date(o.createdAt).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono-num text-xl font-bold text-[#292323]">
                              ₹{o.totalAmount}
                            </p>
                            <p className="text-xs font-semibold text-amber-800">
                              {o.paymentMethod} · {o.paymentStatus}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="text-[#292323]/60 block">Customer</span>
                            <span className="font-semibold text-[#292323]">{o.customerName}</span>
                            <span className="font-mono-num text-[#292323]/75 block">
                              {o.customerPhone}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#292323]/60 block">Order Type</span>
                            <span className="font-semibold text-[#292323]">
                              {formatOrderType(o)}
                            </span>
                            {o.orderType === 'delivery' && o.deliveryAddress && (
                              <span className="text-[#292323]/70 block truncate">
                                {o.deliveryAddress}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="rounded-lg bg-[#FFF5E9]/60 border border-[#711B2B]/10 p-3 space-y-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#711B2B]">
                            Ordered Items
                          </p>
                          {o.items.map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between text-xs text-[#292323]"
                            >
                              <span>
                                {it.foodName}
                                {it.optionLabel ? ` (${it.optionLabel})` : ''} &times;{' '}
                                <strong className="font-mono-num">{it.quantity}</strong>
                              </span>
                              <span className="font-mono-num font-semibold">₹{it.lineTotal}</span>
                            </div>
                          ))}
                        </div>

                        {o.specialInstructions && (
                          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950">
                            <strong>Special Instructions:</strong> {o.specialInstructions}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#292323]/10">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(o.id, 'Accepted')}
                          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Accept Order
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectTarget(o);
                            setRejectReason('');
                          }}
                          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-red-700 text-white text-sm font-bold hover:bg-red-800 disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          Reject Order
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section 2: Accepted & Preparing Kitchen Queue */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#292323] flex items-center gap-2">
                <ChefHat className="w-5 h-5 text-[#711B2B]" />
                Preparing &amp; Active Kitchen Queue ({activeKitchenOrders.length})
              </h3>
            </div>

            {activeKitchenOrders.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#711B2B]/12 p-8 text-center text-sm text-[#292323]/65">
                Accepted orders appear here immediately so the kitchen can mark them Preparing,
                Ready, and Completed.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {activeKitchenOrders.map((o) => {
                  const isBusy = busyId === o.id;
                  const nextStatus: OrderStatus =
                    o.orderStatus === 'Accepted'
                      ? 'Preparing'
                      : o.orderStatus === 'Preparing'
                        ? 'Ready'
                        : 'Completed';
                  const nextLabel =
                    o.orderStatus === 'Accepted'
                      ? 'Start Preparing'
                      : o.orderStatus === 'Preparing'
                        ? 'Mark Ready'
                        : 'Mark Completed';

                  return (
                    <div
                      key={o.id}
                      className="bg-white rounded-xl border border-[#711B2B]/15 p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num font-bold text-base text-[#711B2B]">
                              {o.orderNumber}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${getStatusBadgeClass(
                                o.orderStatus,
                              )}`}
                            >
                              {o.orderStatus}
                            </span>
                          </div>
                          <p className="text-xs text-[#292323]/75 mt-0.5">
                            {o.customerName} · {o.customerPhone} · {formatOrderType(o)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono-num font-bold text-base text-[#292323]">
                            ₹{o.totalAmount}
                          </p>
                          <p
                            className={`text-xs font-semibold ${
                              o.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {o.paymentMethod}: {o.paymentStatus}
                          </p>
                        </div>
                      </div>

                      <div className="text-xs text-[#292323]/85 space-y-0.5 border-y border-[#292323]/8 py-2">
                        {o.items.map((it) => (
                          <div key={it.id}>
                            {it.foodName}
                            {it.optionLabel ? ` (${it.optionLabel})` : ''} &times;{' '}
                            <strong className="font-mono-num">{it.quantity}</strong>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(o.id, nextStatus)}
                            className="px-3.5 py-2 rounded-lg bg-[#711B2B] text-white text-xs font-semibold hover:bg-[#4B101C] disabled:opacity-60 cursor-pointer"
                          >
                            {nextLabel}
                          </button>
                          {o.paymentStatus === 'Unpaid' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleConfirmPayment(o.id)}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-emerald-700 text-emerald-800 text-xs font-semibold hover:bg-emerald-50 disabled:opacity-60 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Confirm Counter Paid
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(o)}
                            title="View History & Details"
                            className="p-2 rounded-lg border border-[#711B2B]/20 text-[#711B2B] hover:bg-[#FFF5E9] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintReceipt(o)}
                            title="Print Receipt"
                            className="p-2 rounded-lg border border-[#711B2B]/20 text-[#292323] hover:bg-[#FFF5E9] cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* ALL ORDERS & HISTORY TABLE VIEW */
        <>
          <div className="bg-white rounded-xl border border-[#711B2B]/12 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#292323]/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Order ID, name, phone..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm focus:outline-none focus:border-[#711B2B]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm bg-white"
            >
              <option value="All">All Order Statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm bg-white"
            >
              <option value="All">All Payment Statuses</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Paid">Paid</option>
              <option value="Refunded">Refunded</option>
            </select>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num"
            />
          </div>

          <div className="bg-white rounded-xl border border-[#711B2B]/12 overflow-x-auto">
            {filtered.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#292323]/70">
                No orders match your current filters.
              </div>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm min-w-[1060px]">
                <thead className="border-b border-[#292323]/10 text-xs text-[#292323]/65 bg-[#FFF5E9]/45">
                  <tr>
                    <th className="py-3 px-3">Order ID</th>
                    <th className="py-3 px-3">Customer</th>
                    <th className="py-3 px-3">Food Items &amp; Qty</th>
                    <th className="py-3 px-3">Total</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Time</th>
                    <th className="py-3 px-3">Payment</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#292323]/8">
                  {filtered.map((o) => {
                    const isBusy = busyId === o.id;
                    return (
                      <tr key={o.id} className="hover:bg-[#FFF5E9]/30 align-top">
                        <td className="py-3 px-3 font-mono-num font-semibold text-[#711B2B] whitespace-nowrap">
                          {o.orderNumber}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-[#292323]">{o.customerName}</p>
                          <p className="text-xs text-[#292323]/65 font-mono-num">
                            {o.customerPhone}
                          </p>
                        </td>
                        <td className="py-3 px-3 max-w-[240px]">
                          {o.items.map((it) => (
                            <div key={it.id} className="text-xs leading-snug">
                              {it.foodName}
                              {it.optionLabel ? ` (${it.optionLabel})` : ''} &times;{' '}
                              <span className="font-mono-num font-semibold">{it.quantity}</span>
                            </div>
                          ))}
                        </td>
                        <td className="py-3 px-3 font-mono-num font-bold whitespace-nowrap">
                          ₹{o.totalAmount}
                        </td>
                        <td className="py-3 px-3 text-xs whitespace-nowrap">
                          {formatOrderType(o)}
                        </td>
                        <td className="py-3 px-3 text-xs text-[#292323]/70 font-mono-num whitespace-nowrap">
                          {new Date(o.createdAt).toLocaleString('en-IN', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3 px-3 text-xs whitespace-nowrap">
                          <div className="font-medium text-[#292323]">{o.paymentMethod}</div>
                          <div
                            className={`font-semibold ${
                              o.paymentStatus === 'Paid'
                                ? 'text-emerald-700'
                                : o.paymentStatus === 'Refunded'
                                  ? 'text-slate-600'
                                  : 'text-amber-700'
                            }`}
                          >
                            {o.paymentStatus}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <select
                            disabled={isBusy}
                            value={o.orderStatus}
                            onChange={(e) => {
                              const next = e.target.value as OrderStatus;
                              if (next === 'Rejected') {
                                setRejectTarget(o);
                                setRejectReason('');
                              } else {
                                void handleStatusChange(o.id, next);
                              }
                            }}
                            className="px-2 py-1 rounded border border-[#711B2B]/20 bg-white text-xs font-semibold"
                          >
                            {ALL_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap space-x-1.5">
                          {o.orderStatus === 'Pending Acceptance' && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleStatusChange(o.id, 'Accepted')}
                                className="px-2.5 py-1 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectTarget(o);
                                  setRejectReason('');
                                }}
                                className="px-2.5 py-1 rounded bg-red-700 text-white text-xs font-semibold hover:bg-red-800 cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {o.paymentStatus === 'Unpaid' &&
                            o.orderStatus !== 'Cancelled' &&
                            o.orderStatus !== 'Rejected' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleConfirmPayment(o.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#711B2B] text-white text-xs font-semibold hover:bg-[#4B101C] cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                Confirm Paid
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(o)}
                            title="Order Details & History"
                            className="inline-flex items-center justify-center p-1.5 rounded border border-[#711B2B]/20 text-[#711B2B] hover:bg-[#FFF5E9] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintReceipt(o)}
                            title="Print Receipt"
                            className="inline-flex items-center justify-center p-1.5 rounded border border-[#711B2B]/20 text-[#292323] hover:bg-[#FFF5E9] cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* Reject Confirmation Modal (Optional Polite Note) */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-[#711B2B]/15 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-red-800">
                  Reject Order {rejectTarget.orderNumber}?
                </h3>
                <p className="text-xs text-[#292323]/70 mt-0.5">
                  {rejectTarget.customerName} · ₹{rejectTarget.totalAmount}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1 rounded hover:bg-[#FFF5E9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#292323]/80">
              The order status will be marked <strong>Rejected</strong>, recorded in order history,
              and the customer will be notified politely via live tracking and WhatsApp.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#292323] mb-1">
                Optional Reason (shown in history)
              </label>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Item currently sold out / Kitchen closed"
                className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#292323]/20 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReject()}
                className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 cursor-pointer"
              >
                Confirm Reject Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Detail & History Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 border border-[#711B2B]/15 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-mono-num text-xl font-bold text-[#711B2B]">
                    {selectedOrder.orderNumber}
                  </p>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${getStatusBadgeClass(
                      selectedOrder.orderStatus,
                    )}`}
                  >
                    {selectedOrder.orderStatus}
                  </span>
                </div>
                <p className="text-xs text-[#292323]/65 mt-0.5">
                  {selectedOrder.customerName} · {selectedOrder.customerPhone} ·{' '}
                  {formatOrderType(selectedOrder)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg hover:bg-[#FFF5E9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedOrder.specialInstructions && (
              <div className="rounded-lg bg-[#FFF5E9] p-3 text-xs text-[#4B101C]">
                <span className="font-semibold">Special Instructions:</span>{' '}
                {selectedOrder.specialInstructions}
              </div>
            )}

            <div className="divide-y divide-[#292323]/8 text-sm">
              {selectedOrder.items.map((i) => (
                <div key={i.id} className="py-2 flex justify-between">
                  <span>
                    {i.foodName}
                    {i.optionLabel ? ` (${i.optionLabel})` : ''} &times; {i.quantity}
                  </span>
                  <span className="font-mono-num font-semibold">₹{i.lineTotal}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-[#292323]/10">
              <div>
                <span className="font-semibold block">Total</span>
                <span className="text-xs text-[#292323]/65">
                  {selectedOrder.paymentMethod} ({selectedOrder.paymentStatus})
                </span>
              </div>
              <span className="font-mono-num text-xl font-bold text-[#711B2B]">
                ₹{selectedOrder.totalAmount}
              </span>
            </div>

            {/* Order Status & Action History */}
            {selectedOrder.statusHistory && selectedOrder.statusHistory.length > 0 && (
              <div className="pt-3 border-t border-[#292323]/10 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#292323]/65 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Order History
                </p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {selectedOrder.statusHistory.map((h, idx) => (
                    <div
                      key={`${h.timestamp}-${idx}`}
                      className="text-xs rounded-lg bg-[#FFF5E9]/50 border border-[#711B2B]/10 px-3 py-2 flex items-start justify-between gap-2"
                    >
                      <div>
                        <span className="font-semibold text-[#711B2B]">{h.status}</span>
                        <span className="text-[#292323]/60"> · {h.changedBy}</span>
                        {h.note && <p className="text-[#292323]/80 mt-0.5">{h.note}</p>}
                      </div>
                      <span className="font-mono-num text-[11px] text-[#292323]/55 shrink-0">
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

            <div className="pt-3 border-t border-[#292323]/10 space-y-2">
              <p className="text-xs text-[#292323]/70">
                Direct WhatsApp quick actions (pre-filled message links):
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={buildCustomerWhatsAppLink(selectedOrder)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Send Status Update to Customer
                </a>
                {ownerWhatsappNumber && (
                  <a
                    href={buildOwnerWhatsAppLink(selectedOrder)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-700 text-emerald-800 text-xs font-semibold hover:bg-emerald-50"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Forward Order to Admin WhatsApp
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
