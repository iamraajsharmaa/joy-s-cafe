import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BellRing,
  Camera,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileSpreadsheet,
  FolderTree,
  Instagram,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Settings,
  Users,
  UtensilsCrossed,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { subscribeToRtdbOrders } from '../lib/firebaseRtdb';
import {
  playOrderChime,
  requestBrowserNotificationPermission,
  showBrowserOrderNotification,
} from '../lib/notifications';
import type {
  AdminSession,
  FeedbackEntry,
  FoodCategory,
  FoodItem,
  OrderRecord,
} from '../types';
import { AdminOrdersSection } from '../components/admin/AdminOrdersSection';
import { AdminMenuSection } from '../components/admin/AdminMenuSection';
import { AdminAnalyticsSection } from '../components/admin/AdminAnalyticsSection';
import { AdminSettingsSection } from '../components/admin/AdminSettingsSection';
import { AdminGallerySection } from '../components/admin/AdminGallerySection';
import { AdminWifiInstagramSection } from '../components/admin/AdminWifiInstagramSection';

type AdminTab =
  | 'dashboard'
  | 'new-orders'
  | 'orders'
  | 'menu'
  | 'categories'
  | 'gallery'
  | 'customers'
  | 'reports'
  | 'analytics'
  | 'feedback'
  | 'loyalty'
  | 'whatsapp'
  | 'wifi'
  | 'instagram-card'
  | 'settings'
  | 'owner-account'
  | 'messages';

interface AdminDashboardPageProps {
  session: AdminSession;
  onLogout: () => void;
  onStorefrontRefresh: () => void;
  onSessionUpdated: (next: AdminSession) => void;
}

interface DashboardStats {
  todaySales: number;
  yesterdaySales: number;
  totalSales: number;
  todayOrders: number;
  totalOrders: number;
  pendingOrders: number;
  acceptedOrders: number;
  preparingOrders: number;
  readyOrders: number;
  completedOrders: number;
  rejectedOrders: number;
  cancelledOrders: number;
  unpaidOrders: number;
  unpaidAmount: number;
  totalCustomers: number;
}

interface AdminCustomerRow {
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
  orders: OrderRecord[];
}

interface ContactMessageRow {
  id: number;
  name: string;
  phone: string;
  email: string;
  message: string;
  createdAt: string;
}

const SIDEBAR_ITEMS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new-orders', label: 'New Orders', icon: BellRing },
  { id: 'orders', label: 'All Orders', icon: ClipboardList },
  { id: 'menu', label: 'Food Menu', icon: UtensilsCrossed },
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'gallery', label: 'Gallery', icon: Camera },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'reports', label: 'Sales Reports', icon: FileSpreadsheet },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'feedback', label: 'Feedback', icon: MessageSquare },
  { id: 'loyalty', label: 'Loyalty Points', icon: Award },
  { id: 'whatsapp', label: 'WhatsApp Settings', icon: MessageCircle },
  { id: 'wifi', label: 'Wi-Fi Settings', icon: Wifi },
  { id: 'instagram-card', label: 'Instagram Card Settings', icon: Instagram },
  { id: 'settings', label: 'Cafe Settings', icon: Settings },
  { id: 'owner-account', label: 'Owner Account Settings', icon: KeyRound },
  { id: 'messages', label: 'Contact Messages', icon: Mail },
];

export function AdminDashboardPage({
  session,
  onLogout,
  onStorefrontRefresh,
  onSessionUpdated,
}: AdminDashboardPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [rtdbOrders, setRtdbOrders] = useState<OrderRecord[]>([]);
  const [rtdbHasSnapshot, setRtdbHasSnapshot] = useState(false);
  const knownRtdbOrderNumbersRef = useRef<Set<string> | null>(null);
  const [menuCategories, setMenuCategories] = useState<FoodCategory[]>([]);
  const [menuItems, setMenuItems] = useState<FoodItem[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [feedbackList, setFeedbackList] = useState<FeedbackEntry[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessageRow[]>([]);
  const [soundAlertsEnabled, setSoundAlertsEnabled] = useState(true);
  const [ownerWaNumber, setOwnerWaNumber] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);

  // Alerts & Permissions
  const [liveAlert, setLiveAlert] = useState<OrderRecord | null>(null);
  const [notifPermission, setNotifPermission] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported',
  );

  // Customers UI
  const [customerSearch, setCustomerSearch] = useState('');
  const [expandedCustomerId, setExpandedCustomerId] = useState<number | null>(null);
  const [adjustCustomer, setAdjustCustomer] = useState<AdminCustomerRow | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('10');
  const [adjustReason, setAdjustReason] = useState('Bonus points from cafe');
  const [customerNotice, setCustomerNotice] = useState('');

  // Feedback UI
  const [fbStatusFilter, setFbStatusFilter] = useState('all');
  const [fbRatingFilter, setFbRatingFilter] = useState('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  const loadCoreData = useCallback(async () => {
    try {
      const [dashRes, ordersRes, menuRes, settingsRes] = await Promise.all([
        apiRequest<{ stats: DashboardStats; recentOrders: OrderRecord[] }>(
          '/api/admin/dashboard',
          { token: session.token },
        ),
        apiRequest<{ orders: OrderRecord[] }>('/api/admin/orders', { token: session.token }),
        apiRequest<{ categories: FoodCategory[]; items: FoodItem[] }>('/api/admin/menu', {
          token: session.token,
        }),
        apiRequest<{
          settings: {
            soundAlertsEnabled: boolean;
            waOwnerNumber: string;
            waOwnerDisplay?: string;
            waApiConfigured?: boolean;
          };
        }>('/api/admin/settings', { token: session.token }),
      ]);
      setStats(dashRes.stats);
      setOrders(ordersRes.orders);
      setMenuCategories(menuRes.categories);
      setMenuItems(menuRes.items);
      setSoundAlertsEnabled(settingsRes.settings.soundAlertsEnabled);
      setOwnerWaNumber(
        settingsRes.settings.waOwnerDisplay || settingsRes.settings.waOwnerNumber || '',
      );
    } catch (err) {
      if (err instanceof Error && err.message.includes('401')) {
        onLogout();
      }
    }
  }, [onLogout, session.token]);

  const loadCustomers = useCallback(async () => {
    try {
      const qs = customerSearch.trim()
        ? `?search=${encodeURIComponent(customerSearch.trim())}`
        : '';
      const res = await apiRequest<{ customers: AdminCustomerRow[] }>(
        `/api/admin/customers${qs}`,
        { token: session.token },
      );
      setCustomers(res.customers);
    } catch (err) {
      if (err instanceof Error && err.message.includes('401')) {
        onLogout();
      }
    }
  }, [customerSearch, onLogout, session.token]);

  const loadFeedback = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (fbStatusFilter !== 'all') qs.set('status', fbStatusFilter);
      if (fbRatingFilter !== 'all') qs.set('rating', fbRatingFilter);
      const str = qs.toString();
      const res = await apiRequest<{ feedback: FeedbackEntry[] }>(
        `/api/admin/feedback${str ? `?${str}` : ''}`,
        { token: session.token },
      );
      setFeedbackList(res.feedback);
    } catch (err) {
      if (err instanceof Error && err.message.includes('401')) {
        onLogout();
      }
    }
  }, [fbRatingFilter, fbStatusFilter, onLogout, session.token]);

  const loadMessages = useCallback(async () => {
    try {
      const res = await apiRequest<{ messages: ContactMessageRow[] }>(
        '/api/admin/contact-messages',
        { token: session.token },
      );
      setContactMessages(res.messages);
    } catch (err) {
      if (err instanceof Error && err.message.includes('401')) {
        onLogout();
      }
    }
  }, [onLogout, session.token]);

  const handleRefreshAllData = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        loadCoreData(),
        loadCustomers(),
        loadFeedback(),
        loadMessages(),
      ]);
      setRefreshVersion((v) => v + 1);
      onStorefrontRefresh();
    } finally {
      setRefreshing(false);
    }
  }, [loadCoreData, loadCustomers, loadFeedback, loadMessages, onStorefrontRefresh]);

  useEffect(() => {
    void loadCoreData();
  }, [loadCoreData]);

  useEffect(() => {
    if (activeTab === 'customers') void loadCustomers();
    if (activeTab === 'feedback') void loadFeedback();
    if (activeTab === 'messages') void loadMessages();
  }, [activeTab, loadCustomers, loadFeedback, loadMessages]);

  // Automatic background refresh every 15s + on tab focus so orders stay fresh even if WS drops
  useEffect(() => {
    const syncVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadCoreData();
        if (activeTab === 'customers') void loadCustomers();
        if (activeTab === 'feedback') void loadFeedback();
        if (activeTab === 'messages') void loadMessages();
      }
    };

    const intervalId = window.setInterval(syncVisible, 15000);
    window.addEventListener('focus', syncVisible);
    document.addEventListener('visibilitychange', syncVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncVisible);
      document.removeEventListener('visibilitychange', syncVisible);
    };
  }, [activeTab, loadCoreData, loadCustomers, loadFeedback, loadMessages]);

  // Real-time Firebase Realtime Database `orders` listener (all phones -> single Admin Dashboard)
  useEffect(() => {
    const unsubscribe = subscribeToRtdbOrders((liveList) => {
      setRtdbOrders(liveList);
      setRtdbHasSnapshot(true);

      const seen = knownRtdbOrderNumbersRef.current;
      if (seen === null) {
        knownRtdbOrderNumbersRef.current = new Set(
          liveList.map((o) => o.orderNumber.toUpperCase()),
        );
        return;
      }

      for (const ord of liveList) {
        const key = ord.orderNumber.toUpperCase();
        if (!seen.has(key)) {
          seen.add(key);
          if (ord.orderStatus === 'Pending Acceptance') {
            setLiveAlert(ord);
            if (soundAlertsEnabled) {
              playOrderChime();
            }
            showBrowserOrderNotification(
              `New Order ${ord.orderNumber} – JOY'S CAFE`,
              `${ord.customerName} · ₹${ord.totalAmount} (Pending Acceptance)`,
            );
          }
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [soundAlertsEnabled]);

  // Real-time WebSocket Admin Orders Subscription
  useEffect(() => {
    if (!session.token) return;

    let closed = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    ws.onopen = () => {
      if (closed) {
        ws.close();
        return;
      }
      ws.send(JSON.stringify({ type: 'auth:admin', token: session.token }));
    };

    ws.onerror = () => {
      // Ignore transient WebSocket errors; polling keeps data synced
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as {
          type?: string;
          payload?: {
            order?: OrderRecord;
            orderNumber?: string;
            channel?: string;
            error?: string;
          };
        };
        if (msg.type === 'order:new' && msg.payload?.order) {
          const order = msg.payload.order;
          setLiveAlert(order);
          if (soundAlertsEnabled) {
            playOrderChime();
          }
          showBrowserOrderNotification(
            `New Order ${order.orderNumber} – JOY'S CAFE`,
            `${order.customerName} · ₹${order.totalAmount} (Pending Acceptance)`,
          );
          void loadCoreData();
        } else if (msg.type === 'order:updated') {
          void loadCoreData();
        }
      } catch {
        // Ignore malformed frames
      }
    };

    return () => {
      closed = true;
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [loadCoreData, session.token, soundAlertsEnabled]);

  const handleEnableBrowserNotif = async () => {
    const perm = await requestBrowserNotificationPermission();
    setNotifPermission(perm);
  };

  const handleAdjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustCustomer) return;
    setCustomerNotice('');
    try {
      await apiRequest('/api/admin/loyalty/adjust', {
        method: 'POST',
        token: session.token,
        body: {
          customerId: adjustCustomer.id,
          pointsDelta: Number(adjustDelta),
          description: adjustReason,
        },
      });
      setCustomerNotice(`Adjusted points for ${adjustCustomer.name}.`);
      setAdjustCustomer(null);
      await loadCustomers();
    } catch (err) {
      setCustomerNotice(err instanceof Error ? err.message : 'Unable to adjust points.');
    }
  };

  const handleModerateFeedback = async (
    id: number,
    status?: 'approved' | 'rejected',
    adminReply?: string,
  ) => {
    try {
      await apiRequest(`/api/admin/feedback/${id}`, {
        method: 'PATCH',
        token: session.token,
        body: {
          ...(status ? { status } : {}),
          ...(adminReply !== undefined ? { adminReply } : {}),
        },
      });
      await loadFeedback();
    } catch {
      // Reload latest feedback state if update fails
      await loadFeedback();
    }
  };

  // Merge Firebase Realtime Database orders with server orders (freshest updatedAt wins)
  const mergedOrders = useMemo<OrderRecord[]>(() => {
    const byKey = new Map<string, OrderRecord>();
    for (const o of orders) {
      byKey.set(o.orderNumber.toUpperCase(), o);
    }
    for (const ro of rtdbOrders) {
      const key = ro.orderNumber.toUpperCase();
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, ro);
      } else {
        const rtdbTs = new Date(ro.updatedAt || ro.createdAt).getTime();
        const srvTs = new Date(existing.updatedAt || existing.createdAt).getTime();
        if (rtdbTs >= srvTs) {
          byKey.set(key, { ...existing, ...ro, id: existing.id });
        }
      }
    }
    return Array.from(byKey.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [orders, rtdbOrders]);

  const recentOrders = useMemo(() => mergedOrders.slice(0, 10), [mergedOrders]);

  const liveStats = useMemo<DashboardStats | null>(() => {
    if (!stats && !rtdbHasSnapshot && mergedOrders.length === 0) return null;

    const toLocalDayKey = (iso: string) => {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const now = new Date();
    const todayKey = toLocalDayKey(now.toISOString());
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    const yesterdayKey = toLocalDayKey(yest.toISOString());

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
    const uniquePhones = new Set<string>();

    for (const o of mergedOrders) {
      if (o.customerPhone) uniquePhones.add(o.customerPhone.replace(/\D/g, ''));
      const dayKey = toLocalDayKey(o.createdAt);
      if (dayKey === todayKey) todayOrders += 1;

      if (o.orderStatus === 'Pending Acceptance') pendingOrders += 1;
      else if (o.orderStatus === 'Accepted') acceptedOrders += 1;
      else if (o.orderStatus === 'Preparing') preparingOrders += 1;
      else if (o.orderStatus === 'Ready') readyOrders += 1;
      else if (o.orderStatus === 'Completed') completedOrders += 1;
      else if (o.orderStatus === 'Rejected') rejectedOrders += 1;
      else if (o.orderStatus === 'Cancelled') cancelledOrders += 1;

      const isActive = o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Rejected';
      if (o.paymentStatus === 'Paid' && isActive) {
        totalSales += o.totalAmount;
        if (dayKey === todayKey) todaySales += o.totalAmount;
        if (dayKey === yesterdayKey) yesterdaySales += o.totalAmount;
      } else if (o.paymentStatus === 'Unpaid' && isActive) {
        unpaidOrders += 1;
        unpaidAmount += o.totalAmount;
      }
    }

    return {
      todaySales,
      yesterdaySales,
      totalSales,
      todayOrders,
      totalOrders: mergedOrders.length,
      pendingOrders,
      acceptedOrders,
      preparingOrders,
      readyOrders,
      completedOrders,
      rejectedOrders,
      cancelledOrders,
      unpaidOrders,
      unpaidAmount,
      totalCustomers: Math.max(stats?.totalCustomers ?? 0, uniquePhones.size),
    };
  }, [mergedOrders, rtdbHasSnapshot, stats]);

  const kpiCards = liveStats
    ? [
        { label: "Today's Sales", value: `₹${liveStats.todaySales.toLocaleString('en-IN')}`, tone: 'text-[#711B2B]' },
        { label: "Yesterday's Sales", value: `₹${(liveStats.yesterdaySales ?? 0).toLocaleString('en-IN')}`, tone: 'text-[#4B101C]' },
        { label: 'Total Sales', value: `₹${liveStats.totalSales.toLocaleString('en-IN')}`, tone: 'text-emerald-700' },
        { label: "Today's Orders", value: String(liveStats.todayOrders), tone: 'text-[#292323]' },
        { label: 'Total Orders', value: String(liveStats.totalOrders), tone: 'text-[#292323]' },
        { label: 'Pending Acceptance', value: String(liveStats.pendingOrders), tone: 'text-amber-700' },
        { label: 'Accepted Orders', value: String(liveStats.acceptedOrders), tone: 'text-blue-700' },
        { label: 'Preparing Orders', value: String(liveStats.preparingOrders), tone: 'text-orange-700' },
        { label: 'Ready Orders', value: String(liveStats.readyOrders), tone: 'text-teal-700' },
        { label: 'Completed Orders', value: String(liveStats.completedOrders), tone: 'text-emerald-700' },
        { label: 'Rejected Orders', value: String(liveStats.rejectedOrders ?? 0), tone: 'text-rose-700' },
        { label: 'Cancelled Orders', value: String(liveStats.cancelledOrders), tone: 'text-red-700' },
        { label: 'Unpaid Orders', value: `${liveStats.unpaidOrders} (₹${liveStats.unpaidAmount})`, tone: 'text-amber-800' },
        { label: 'Total Customers', value: String(liveStats.totalCustomers), tone: 'text-[#711B2B]' },
      ]
    : [];

  const pendingAcceptanceCount = liveStats?.pendingOrders ?? 0;

  return (
    <div className="min-h-screen bg-[#FFF5E9]/45 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#4B101C] text-[#FFF5E9] shrink-0">
        <div className="p-6 border-b border-[#C7A36A]/25">
          <p className="font-display text-xl font-bold text-white">JOY&apos;S CAFE</p>
          <p className="text-xs text-[#C7A36A] mt-0.5">Admin Control Panel</p>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#711B2B] text-white border border-[#C7A36A]/40'
                    : 'text-[#FFF5E9]/80 hover:bg-[#711B2B]/50 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'new-orders' && pendingAcceptanceCount > 0 && (
                  <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded bg-[#C7A36A] text-[#292323] shrink-0">
                    {pendingAcceptanceCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-[#C7A36A]/20">
          <p className="text-xs text-[#FFF5E9]/70 truncate mb-2">
            Signed in as <strong className="text-white">{session.displayName}</strong>
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 bg-[#4B101C] text-[#FFF5E9] flex flex-col h-full">
            <div className="p-5 border-b border-[#C7A36A]/25 flex items-center justify-between">
              <span className="font-display text-lg font-bold text-white">JOY&apos;S CAFE</span>
              <button type="button" onClick={() => setSidebarOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      activeTab === item.id ? 'bg-[#711B2B] text-white' : 'text-[#FFF5E9]/85'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'new-orders' && pendingAcceptanceCount > 0 && (
                      <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded bg-[#C7A36A] text-[#292323]">
                        {pendingAcceptanceCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#C7A36A]/20">
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 text-xs font-semibold text-white"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="bg-white border-b border-[#711B2B]/12 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#711B2B]/20 text-[#711B2B]"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#292323]">
              {SIDEBAR_ITEMS.find((s) => s.id === activeTab)?.label || 'Dashboard'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void handleRefreshAllData()}
              title="Refresh all admin panel data"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#711B2B]/25 bg-[#FFF5E9] text-xs font-semibold text-[#711B2B] hover:bg-[#711B2B] hover:text-white transition-colors disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh Data'}</span>
            </button>
            {notifPermission === 'default' && (
              <button
                type="button"
                onClick={() => void handleEnableBrowserNotif()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#711B2B]/25 bg-[#FFF5E9] text-xs font-semibold text-[#711B2B] cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                Enable Alerts
              </button>
            )}
            <button
              type="button"
              onClick={() => playOrderChime()}
              title="Test order chime sound"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#711B2B]/20 text-xs font-medium text-[#292323] hover:bg-[#FFF5E9] cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#711B2B]" />
              <span className="hidden sm:inline">Test Sound</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#711B2B] text-white text-xs font-semibold hover:bg-[#4B101C] cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Sales Reports
            </button>
          </div>
        </header>

        {/* Live New Order Banner */}
        {liveAlert && (
          <div className="mx-4 sm:mx-6 mt-4 rounded-xl bg-[#711B2B] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-lg">
            <div className="text-sm">
              <span className="font-bold text-[#C7A36A] mr-2">NEW LIVE ORDER:</span>
              <span className="font-mono-num font-semibold">{liveAlert.orderNumber}</span> ·{' '}
              {liveAlert.customerName} ·{' '}
              <span className="font-mono-num font-bold">₹{liveAlert.totalAmount}</span> (
              {liveAlert.paymentMethod} · Pending Acceptance)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('new-orders');
                  setLiveAlert(null);
                }}
                className="px-3 py-1 rounded bg-white text-[#711B2B] text-xs font-bold cursor-pointer"
              >
                Review New Order
              </button>
              <button
                type="button"
                onClick={() => setLiveAlert(null)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Active View Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {pendingAcceptanceCount > 0 && (
                <div className="rounded-xl bg-[#FFF5E9] border border-[#711B2B]/25 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <BellRing className="w-5 h-5 text-[#711B2B]" />
                    <p className="text-sm font-semibold text-[#292323]">
                      You have{' '}
                      <span className="font-mono-num text-[#711B2B]">
                        {pendingAcceptanceCount}
                      </span>{' '}
                      new {pendingAcceptanceCount === 1 ? 'order' : 'orders'} waiting for
                      acceptance.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('new-orders')}
                    className="px-4 py-2 rounded-lg bg-[#711B2B] text-white text-xs font-semibold hover:bg-[#4B101C] cursor-pointer"
                  >
                    Open New Orders Queue
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {kpiCards.map((card) => (
                  <div
                    key={card.label}
                    className="bg-white rounded-xl border border-[#711B2B]/12 p-4 sm:p-5"
                  >
                    <p className="text-xs text-[#292323]/65">{card.label}</p>
                    <p className={`font-mono-num text-xl sm:text-2xl font-bold mt-1.5 ${card.tone}`}>
                      {card.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-xl border border-[#711B2B]/12 p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-xl font-bold text-[#292323]">
                    Recent Orders
                  </h2>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setActiveTab('new-orders')}
                      className="text-xs font-semibold text-[#711B2B] hover:underline cursor-pointer"
                    >
                      New Orders Queue
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-xs font-semibold text-[#711B2B] hover:underline cursor-pointer"
                    >
                      Manage All Orders &rarr;
                    </button>
                  </div>
                </div>
                {recentOrders.length === 0 ? (
                  <p className="text-sm text-[#292323]/65 py-6 text-center">
                    No customer orders placed yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#292323]/8">
                    {recentOrders.map((o) => (
                      <div
                        key={o.id}
                        className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                      >
                        <div>
                          <span className="font-mono-num font-bold text-[#711B2B] mr-2">
                            {o.orderNumber}
                          </span>
                          <span className="font-semibold text-[#292323]">{o.customerName}</span>
                          <span className="text-xs text-[#292323]/60 ml-2 font-mono-num">
                            {o.customerPhone}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs">
                          <span className="font-mono-num font-bold text-[#292323]">
                            ₹{o.totalAmount}
                          </span>
                          <span
                            className={`font-semibold ${
                              o.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {o.paymentStatus}
                          </span>
                          <span className="font-semibold text-[#711B2B]">{o.orderStatus}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {(activeTab === 'new-orders' || activeTab === 'orders') && (
            <AdminOrdersSection
              token={session.token}
              orders={mergedOrders}
              ownerWhatsappNumber={ownerWaNumber}
              viewMode={activeTab === 'new-orders' ? 'new' : 'all'}
              onRefresh={() => void loadCoreData()}
            />
          )}

          {(activeTab === 'menu' || activeTab === 'categories') && (
            <AdminMenuSection
              token={session.token}
              mode={activeTab === 'categories' ? 'categories' : 'items'}
              categories={menuCategories}
              items={menuItems}
              onRefresh={() => {
                void loadCoreData();
                onStorefrontRefresh();
              }}
            />
          )}

          {activeTab === 'gallery' && (
            <AdminGallerySection
              token={session.token}
              refreshKey={refreshVersion}
              onRefresh={() => {
                void loadCoreData();
                onStorefrontRefresh();
              }}
            />
          )}

          {(activeTab === 'analytics' || activeTab === 'reports') && (
            <AdminAnalyticsSection token={session.token} refreshKey={refreshVersion} />
          )}

          {activeTab === 'customers' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#292323]">
                    Customer Directory &amp; Loyalty Balances
                  </h2>
                  <p className="text-xs text-[#292323]/65">
                    Inspect customer order history and manually award or deduct loyalty points.
                  </p>
                </div>
                <input
                  type="search"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search name or phone..."
                  className="px-3.5 py-2 rounded-lg border border-[#711B2B]/20 bg-white text-sm w-64"
                />
              </div>

              {customerNotice && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-900">
                  {customerNotice}
                </div>
              )}

              <div className="bg-white rounded-xl border border-[#711B2B]/12 overflow-x-auto">
                {customers.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#292323]/65">
                    No customer records yet.
                  </p>
                ) : (
                  <table className="w-full text-left text-xs sm:text-sm min-w-[760px]">
                    <thead className="bg-[#FFF5E9]/45 text-[#292323]/65 border-b border-[#292323]/10 text-xs">
                      <tr>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Orders</th>
                        <th className="py-3 px-4">Paid Spend</th>
                        <th className="py-3 px-4">Loyalty Points</th>
                        <th className="py-3 px-4">Last Order</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#292323]/8">
                      {customers.map((c) => {
                        const expanded = expandedCustomerId === c.id;
                        return (
                          <tr key={c.id} className="align-top">
                            <td colSpan={6} className="p-0">
                              <div className="grid grid-cols-6 items-center px-4 py-3">
                                <div>
                                  <p className="font-semibold text-[#292323]">{c.name}</p>
                                  <p className="text-xs text-[#292323]/65 font-mono-num">
                                    {c.phone}
                                  </p>
                                </div>
                                <div className="font-mono-num">{c.totalOrders}</div>
                                <div className="font-mono-num font-semibold text-emerald-700">
                                  ₹{c.totalSpent}
                                </div>
                                <div className="font-mono-num font-bold text-[#711B2B]">
                                  {c.pointsBalance} pts
                                </div>
                                <div className="text-xs font-mono-num text-[#292323]/70">
                                  {c.lastOrderAt
                                    ? new Date(c.lastOrderAt).toLocaleDateString('en-IN')
                                    : '—'}
                                </div>
                                <div className="text-right space-x-2">
                                  <button
                                    type="button"
                                    onClick={() => setAdjustCustomer(c)}
                                    className="px-2.5 py-1 rounded border border-[#711B2B]/25 text-xs font-semibold text-[#711B2B] hover:bg-[#FFF5E9] cursor-pointer"
                                  >
                                    Adjust Points
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedCustomerId(expanded ? null : c.id)
                                    }
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#292323]/15 text-xs cursor-pointer"
                                  >
                                    {expanded ? (
                                      <ChevronUp className="w-3.5 h-3.5" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    )}
                                    History
                                  </button>
                                </div>
                              </div>
                              {expanded && (
                                <div className="bg-[#FFF5E9]/45 px-6 py-3 border-t border-[#711B2B]/10 space-y-1.5">
                                  {c.orders.length === 0 ? (
                                    <p className="text-xs text-[#292323]/60">No orders found.</p>
                                  ) : (
                                    c.orders.map((ord) => (
                                      <div
                                        key={ord.id}
                                        className="flex items-center justify-between text-xs py-1"
                                      >
                                        <span className="font-mono-num font-semibold text-[#711B2B]">
                                          {ord.orderNumber}
                                        </span>
                                        <span className="font-mono-num text-[#292323]/70">
                                          {new Date(ord.createdAt).toLocaleString('en-IN')}
                                        </span>
                                        <span>{ord.orderStatus}</span>
                                        <span>{ord.paymentStatus}</span>
                                        <span className="font-mono-num font-bold">
                                          ₹{ord.totalAmount}
                                        </span>
                                      </div>
                                    ))
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {adjustCustomer && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                  <form
                    onSubmit={handleAdjustPoints}
                    className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-[#711B2B]/15"
                  >
                    <h3 className="font-display text-xl font-bold text-[#711B2B]">
                      Adjust Loyalty Points — {adjustCustomer.name}
                    </h3>
                    <p className="text-xs text-[#292323]/70">
                      Current Balance:{' '}
                      <strong className="font-mono-num">{adjustCustomer.pointsBalance} pts</strong>
                    </p>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Points Delta (use negative to deduct)
                      </label>
                      <input
                        type="number"
                        required
                        value={adjustDelta}
                        onChange={(e) => setAdjustDelta(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Reason / Note</label>
                      <input
                        type="text"
                        required
                        value={adjustReason}
                        onChange={(e) => setAdjustReason(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setAdjustCustomer(null)}
                        className="px-4 py-2 rounded-lg border border-[#292323]/20 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-[#711B2B] text-white text-xs font-semibold cursor-pointer"
                      >
                        Apply Adjustment
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {activeTab === 'feedback' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#292323]">
                    Customer Feedback Moderation
                  </h2>
                  <p className="text-xs text-[#292323]/65">
                    Approve verified customer reviews to display them on the homepage and feedback wall, or reply directly.
                  </p>
                </div>
                <div className="flex gap-2">
                  <select
                    value={fbStatusFilter}
                    onChange={(e) => setFbStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#711B2B]/20 bg-white text-xs"
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending Review</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                  <select
                    value={fbRatingFilter}
                    onChange={(e) => setFbRatingFilter(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#711B2B]/20 bg-white text-xs"
                  >
                    <option value="all">All Ratings</option>
                    <option value="5">5 Stars</option>
                    <option value="4">4 Stars</option>
                    <option value="3">3 Stars</option>
                    <option value="2">2 Stars</option>
                    <option value="1">1 Star</option>
                  </select>
                </div>
              </div>

              {feedbackList.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#711B2B]/12 p-10 text-center text-sm text-[#292323]/65">
                  No customer feedback matching these filters.
                </div>
              ) : (
                <div className="space-y-4">
                  {feedbackList.map((fb) => (
                    <div
                      key={fb.id}
                      className="bg-white rounded-xl border border-[#711B2B]/12 p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#292323]">
                            {fb.customerName}{' '}
                            {fb.customerPhone && (
                              <span className="text-xs font-mono-num text-[#292323]/60 ml-1">
                                ({fb.customerPhone})
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-[#292323]/65 mt-0.5">
                            Overall: {fb.overallRating}/5 · Food: {fb.foodRating}/5 · Service:{' '}
                            {fb.serviceRating}/5 · Staff: {fb.staffRating}/5
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-semibold ${
                              fb.status === 'approved'
                                ? 'text-emerald-700'
                                : fb.status === 'rejected'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {fb.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleModerateFeedback(fb.id, 'approved')}
                            className="px-2.5 py-1 rounded bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleModerateFeedback(fb.id, 'rejected')}
                            className="px-2.5 py-1 rounded bg-red-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                      {fb.comment && <p className="text-sm text-[#292323]/85">{fb.comment}</p>}
                      <div className="flex gap-2 pt-2 border-t border-[#292323]/8">
                        <input
                          type="text"
                          value={replyDrafts[fb.id] ?? fb.adminReply ?? ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [fb.id]: e.target.value }))
                          }
                          placeholder="Write an official response from JOY'S CAFE..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#711B2B]/20 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void handleModerateFeedback(
                              fb.id,
                              undefined,
                              replyDrafts[fb.id] ?? fb.adminReply ?? '',
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#711B2B] text-white text-xs font-semibold cursor-pointer"
                        >
                          Save Reply
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'loyalty' && (
            <AdminSettingsSection
              token={session.token}
              tab="loyalty"
              refreshKey={refreshVersion}
              onSettingsSaved={onStorefrontRefresh}
            />
          )}

          {activeTab === 'whatsapp' && (
            <AdminSettingsSection
              token={session.token}
              tab="whatsapp"
              refreshKey={refreshVersion}
              onSettingsSaved={() => {
                void loadCoreData();
                onStorefrontRefresh();
              }}
            />
          )}

          {(activeTab === 'wifi' ||
            activeTab === 'instagram-card' ||
            activeTab === 'owner-account') && (
            <AdminWifiInstagramSection
              token={session.token}
              session={session}
              tab={activeTab}
              onSettingsSaved={onStorefrontRefresh}
              onSessionUpdated={onSessionUpdated}
            />
          )}

          {activeTab === 'settings' && (
            <AdminSettingsSection
              token={session.token}
              tab="cafe"
              refreshKey={refreshVersion}
              onSettingsSaved={() => {
                void handleRefreshAllData();
              }}
              onOpenWhatsappTab={() => setActiveTab('whatsapp')}
            />
          )}

          {activeTab === 'messages' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#292323]">
                Contact Form Messages
              </h2>
              {contactMessages.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#711B2B]/12 p-10 text-center text-sm text-[#292323]/65">
                  No contact inquiries received yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {contactMessages.map((m) => (
                    <div
                      key={m.id}
                      className="bg-white rounded-xl border border-[#711B2B]/12 p-5 space-y-1.5"
                    >
                      <div className="flex flex-wrap justify-between gap-2 text-xs text-[#292323]/65">
                        <span className="font-semibold text-sm text-[#292323]">
                          {m.name} · <span className="font-mono-num">{m.phone}</span>
                          {m.email ? ` · ${m.email}` : ''}
                        </span>
                        <span className="font-mono-num">
                          {new Date(m.createdAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-sm text-[#292323]/85 pt-1">{m.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
