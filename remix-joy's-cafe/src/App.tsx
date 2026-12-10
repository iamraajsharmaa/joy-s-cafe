import { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { MessageCircle } from 'lucide-react';
import { apiRequest } from './lib/api';
import { DEFAULT_GALLERY_IMAGES, DEFAULT_MENU_CATEGORIES, DEFAULT_PUBLIC_SETTINGS } from './lib/defaultCatalog';
import type {
  AdminSession,
  CartEntry,
  FeedbackEntry,
  FoodCategory,
  FoodItem,
  FoodItemOption,
  GalleryImageEntry,
  OrderRecord,
  PageRoute,
  PublicCafeSettings,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ThankYouModal } from './components/ThankYouModal';
import { InstagramCardGenerator } from './components/InstagramCardGenerator';
import type { EntertainmentActivity } from './components/PostOrderEntertainment';
import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import { AboutPage } from './pages/AboutPage';
import { GalleryPage } from './pages/GalleryPage';
import { ContactPage } from './pages/ContactPage';
import { WiFiPage } from './pages/WiFiPage';
import { FeedbackPage } from './pages/FeedbackPage';
import { OrdersPage } from './pages/OrdersPage';
import { RewardsPage } from './pages/RewardsPage';
import { CartPage } from './pages/CartPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

const CART_STORAGE_KEY = 'joys_cafe_cart_v1';

function readInitialCart(): CartEntry[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageRoute>('home');
  const [menuCategorySlug, setMenuCategorySlug] = useState<string | undefined>(undefined);
  const [feedbackOrderPrefill, setFeedbackOrderPrefill] = useState<string | undefined>(undefined);

  const [settings, setSettings] = useState<PublicCafeSettings>(DEFAULT_PUBLIC_SETTINGS);
  const [categories, setCategories] = useState<FoodCategory[]>(DEFAULT_MENU_CATEGORIES);
  const [reviews, setReviews] = useState<FeedbackEntry[]>([]);
  const [galleryImages, setGalleryImages] = useState<GalleryImageEntry[]>(DEFAULT_GALLERY_IMAGES);
  const [cart, setCart] = useState<CartEntry[]>(readInitialCart);

  // Admin session held strictly in React memory (never localStorage/sessionStorage)
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);

  // Order tracking, post-order Thank You modal, and Instagram Thank You Card studio
  const [thankYouOrder, setThankYouOrder] = useState<OrderRecord | null>(null);
  const [thankYouWhatsappUrl, setThankYouWhatsappUrl] = useState<string>('');
  const [cardModalOrder, setCardModalOrder] = useState<OrderRecord | null>(null);
  const [activeTrackOrder, setActiveTrackOrder] = useState<OrderRecord | null>(null);
  const [activeTrackToken, setActiveTrackToken] = useState('');
  const [pendingEntertainment, setPendingEntertainment] = useState<EntertainmentActivity>(null);

  // Maps quota banner state & brief cart toast
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [cartToast, setCartToast] = useState<string | null>(null);

  const loadStorefront = useCallback(async () => {
    try {
      const [settingsRes, menuRes, revRes, galRes] = await Promise.all([
        apiRequest<PublicCafeSettings>('/api/settings/public'),
        apiRequest<{ categories: FoodCategory[] }>('/api/menu'),
        apiRequest<{ reviews: FeedbackEntry[] }>('/api/feedback/approved'),
        apiRequest<{ images: GalleryImageEntry[] }>('/api/gallery'),
      ]);
      setSettings(settingsRes);
      setCategories(menuRes.categories);
      setReviews(revRes.reviews);
      setGalleryImages(galRes.images);
    } catch {
      // Keep graceful defaults if offline or initializing
    }
  }, []);

  useEffect(() => {
    void loadStorefront();
  }, [loadStorefront]);

  // Live storefront refresh when Admin updates menu or cafe settings
  useEffect(() => {
    let closed = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    ws.onopen = () => {
      if (closed) {
        ws.close();
      }
    };
    ws.onerror = () => {
      // Ignore transient WebSocket errors
    };
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as { type?: string };
        if (msg.type === 'menu:updated' || msg.type === 'settings:updated') {
          void loadStorefront();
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
  }, [loadStorefront]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const navigate = (page: PageRoute, extra?: string) => {
    if (page === 'menu') {
      setMenuCategorySlug(extra);
    } else if (page === 'feedback' && extra) {
      setFeedbackOrderPrefill(extra);
    }
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (item: FoodItem, option: FoodItemOption | null, quantity: number) => {
    const key = `${item.id}:${option?.id ?? 'base'}`;
    const unitPrice = option ? option.price : item.price;
    const optionLabel = option ? option.label : '';

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) =>
          c.key === key ? { ...c, quantity: Math.min(50, c.quantity + quantity) } : c,
        );
      }
      return [
        ...prev,
        {
          key,
          foodItemId: item.id,
          optionId: option?.id ?? null,
          name: item.name,
          optionLabel,
          unitPrice,
          quantity,
          vegType: item.vegType,
          imageUrl: item.imageUrl,
          illustrationKey: item.illustrationKey,
        },
      ];
    });

    setCartToast(`Added ${item.name}${optionLabel ? ` (${optionLabel})` : ''} to cart`);
    setTimeout(() => setCartToast(null), 2400);
  };

  const handleUpdateQty = (key: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((c) => c.key !== key));
    } else {
      setCart((prev) =>
        prev.map((c) => (c.key === key ? { ...c, quantity: Math.min(50, quantity) } : c)),
      );
    }
  };

  const handleRemoveCartItem = (key: string) => {
    setCart((prev) => prev.filter((c) => c.key !== key));
  };

  const handleOrderConfirmed = (
    order: OrderRecord,
    accessToken: string,
    whatsappOrderUrl?: string,
  ) => {
    setActiveTrackOrder(order);
    setActiveTrackToken(accessToken);
    setPendingEntertainment(null);
    setThankYouWhatsappUrl(whatsappOrderUrl || '');
    setThankYouOrder(order);
  };

  const cartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const waDigits = settings.whatsappNumber.replace(/\D/g, '');
  const waFloatingUrl = waDigits
    ? `https://wa.me/${waDigits.length === 10 ? `91${waDigits}` : waDigits}?text=${encodeURIComponent(
        "Hello JOY'S CAFE! I would like to inquire about an order.",
      )}`
    : null;

  // Render full-bleed Admin Dashboard when authenticated and on admin-dashboard route
  if (currentPage === 'admin-dashboard' && adminSession) {
    return (
      <ErrorBoundary>
        <AdminDashboardPage
          session={adminSession}
          onLogout={() => {
            setAdminSession(null);
            navigate('admin-login');
          }}
          onStorefrontRefresh={() => void loadStorefront()}
          onSessionUpdated={setAdminSession}
        />
      </ErrorBoundary>
    );
  }

  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();

  const storefrontContent = (
    <div className="min-h-screen flex flex-col bg-[#FFF5E9] text-[#292323]">
      {/* Google Maps Platform Case A Quota Exceeded Banner */}
      {gmpQuotaExceeded && (
        <div
          id="gmp-quota-banner"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar
        currentPage={currentPage}
        onNavigate={(p) => navigate(p)}
        cartCount={cartCount}
        cafeName={settings.cafeName}
        logoUrl={settings.logoUrl}
      />

      {settings.ordersPaused && currentPage !== 'admin-login' && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center text-xs sm:text-sm text-amber-950 font-medium">
          {settings.pauseMessage}
        </div>
      )}

      <main className="flex-1">
        {currentPage === 'home' && (
          <HomePage
            settings={settings}
            categories={categories}
            reviews={reviews}
            galleryImages={galleryImages}
            onNavigate={navigate}
            onAddToCart={handleAddToCart}
          />
        )}

        {currentPage === 'menu' && (
          <MenuPage
            categories={categories}
            settings={settings}
            initialCategorySlug={menuCategorySlug}
            onAddToCart={handleAddToCart}
          />
        )}

        {currentPage === 'about' && <AboutPage settings={settings} onNavigate={navigate} />}

        {currentPage === 'gallery' && <GalleryPage images={galleryImages} />}

        {currentPage === 'contact' && <ContactPage settings={settings} />}

        {currentPage === 'wifi' && <WiFiPage settings={settings} />}

        {currentPage === 'feedback' && (
          <FeedbackPage
            settings={settings}
            reviews={reviews}
            initialOrderNumber={feedbackOrderPrefill}
            onSubmitted={() => void loadStorefront()}
          />
        )}

        {currentPage === 'orders' && (
          <OrdersPage
            activeTrackOrder={activeTrackOrder}
            activeTrackToken={activeTrackToken}
            initialEntertainment={pendingEntertainment}
            cardEnabled={settings.instagramCard?.isEnabled ?? true}
            onOpenCard={(ord) => setCardModalOrder(ord)}
            onNavigate={navigate}
          />
        )}

        {currentPage === 'rewards' && (
          <RewardsPage settings={settings} onNavigate={(p) => navigate(p)} />
        )}

        {currentPage === 'cart' && (
          <CartPage
            cart={cart}
            settings={settings}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={() => setCart([])}
            onOrderConfirmed={handleOrderConfirmed}
            onNavigate={(p) => navigate(p)}
          />
        )}

        {currentPage === 'admin-login' && (
          <AdminLoginPage
            cafeName={settings.cafeName}
            logoUrl={settings.logoUrl}
            onLoginSuccess={(sess) => {
              setAdminSession(sess);
              void loadStorefront();
              navigate('admin-dashboard');
            }}
            onNavigate={(p) => navigate(p)}
          />
        )}
      </main>

      <Footer settings={settings} onNavigate={(p) => navigate(p)} />

      {/* Brief Add-to-Cart Feedback Toast */}
      {cartToast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 rounded-lg bg-[#4B101C] text-white px-4 py-2.5 text-xs sm:text-sm font-medium shadow-xl border border-[#C7A36A]/40">
          {cartToast}
        </div>
      )}

      {/* Floating WhatsApp Chat Button */}
      {waFloatingUrl ? (
        <a
          href={waFloatingUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          className="fixed bottom-5 right-5 z-40 w-12 h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105"
        >
          <MessageCircle className="w-6 h-6" />
        </a>
      ) : (
        <button
          type="button"
          onClick={() => navigate('contact')}
          aria-label="Contact JOY'S CAFE"
          className="fixed bottom-5 right-5 z-40 w-12 h-12 rounded-full bg-[#711B2B] hover:bg-[#4B101C] text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}

      {/* Post-Order Thank You Modal */}
      {thankYouOrder && (
        <ThankYouModal
          order={thankYouOrder}
          whatsappOrderUrl={thankYouWhatsappUrl}
          cardEnabled={settings.instagramCard?.isEnabled ?? true}
          onTrackOrder={() => {
            setPendingEntertainment(null);
            setThankYouOrder(null);
            navigate('orders');
          }}
          onBackHome={() => {
            setPendingEntertainment(null);
            setThankYouOrder(null);
            navigate('home');
          }}
          onCreateCard={() => {
            const ord = thankYouOrder;
            setPendingEntertainment(null);
            setThankYouOrder(null);
            navigate('orders');
            setCardModalOrder(ord);
          }}
          onOpenEntertainment={(activity) => {
            setPendingEntertainment(activity);
            setThankYouOrder(null);
            navigate('orders');
          }}
        />
      )}

      {/* Personalized Instagram Thank You Card Studio */}
      {cardModalOrder && (
        <InstagramCardGenerator
          order={cardModalOrder}
          settings={settings}
          onClose={() => setCardModalOrder(null)}
        />
      )}
    </div>
  );

  return (
    <ErrorBoundary>
      {mapsApiKey ? (
        <APIProvider apiKey={mapsApiKey} libraries={['marker']} language="en" region="IN">
          {storefrontContent}
        </APIProvider>
      ) : (
        storefrontContent
      )}
    </ErrorBoundary>
  );
}
