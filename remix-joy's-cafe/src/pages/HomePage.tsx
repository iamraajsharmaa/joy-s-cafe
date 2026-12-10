import { useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Clock,
  Coffee,
  Copy,
  MapPin,
  Phone,
  Star,
  Utensils,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  FeedbackEntry,
  FoodCategory,
  FoodItem,
  FoodItemOption,
  GalleryImageEntry,
  PageRoute,
  PublicCafeSettings,
} from '../types';
import { FoodCard } from '../components/FoodCard';
import { CafeMap } from '../components/CafeMap';
import { WifiQrCode } from '../components/WifiQrCode';

interface HomePageProps {
  settings: PublicCafeSettings;
  categories: FoodCategory[];
  reviews: FeedbackEntry[];
  galleryImages: GalleryImageEntry[];
  onNavigate: (page: PageRoute, categorySlug?: string) => void;
  onAddToCart: (item: FoodItem, option: FoodItemOption | null, quantity: number) => void;
}

const CATEGORY_SHOWCASE = [
  {
    slug: 'snacks-and-more',
    title: "Snack's & More",
    subtitle: 'Crisp Dosas, Appams, Parathas & Sandwiches',
    image: '/src/assets/images/showcase_snacks_dosa_1796896819338.jpg',
  },
  {
    slug: 'combo-meals',
    title: 'Special Combos',
    subtitle: 'Dal Tadka, Paneer & Egg Meals with Mint Chutney',
    image: '/src/assets/images/showcase_combo_meals_1796896818305.jpg',
  },
  {
    slug: 'rice-and-indian-meals',
    title: 'Rice & Biryanis',
    subtitle: 'Veg & Egg Biryani, Curd Rice & Pulao',
    image: '/src/assets/images/showcase_rice_biryani_1796896819898.jpg',
  },
  {
    slug: 'beverages',
    title: 'Fresh Beverages',
    subtitle: 'Filter Coffee, Cold Coffee, Mojito & Shakes',
    image: '/src/assets/images/showcase_beverages_1796896820746.jpg',
  },
];

export function HomePage({
  settings,
  categories,
  reviews,
  galleryImages,
  onNavigate,
  onAddToCart,
}: HomePageProps) {
  const [wifiCopied, setWifiCopied] = useState(false);

  const handleCopyWifi = async () => {
    if (!settings.wifi?.isEnabled || !settings.wifi?.password) return;
    try {
      await navigator.clipboard.writeText(settings.wifi.password);
      setWifiCopied(true);
      setTimeout(() => setWifiCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const allItems = categories.flatMap((c) => c.items);
  const popularItems = allItems.filter((i) => i.isPopular).slice(0, 4);
  const bestSellerItems = allItems.filter((i) => i.isBestSeller).slice(0, 4);
  const comboItems =
    categories.find((c) => c.slug === 'combo-meals')?.items.slice(0, 3) || [];
  const beverageItems =
    categories.find((c) => c.slug === 'beverages')?.items.slice(0, 4) || [];

  return (
    <div>
      {/* Hero Section */}
      <section className="relative min-h-[540px] lg:min-h-[620px] flex items-center overflow-hidden bg-[#292323]">
        <img
          src={settings.heroImageUrl || '/src/assets/images/hero_joys_cafe_1796896818326.jpg'}
          alt="JOY'S CAFE culinary spread"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#292323]/90 via-[#4B101C]/70 to-[#292323]/35" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-wide text-[#C7A36A] mb-3">
              {settings.cafeName} · Fresh Indian Cafe &amp; Kitchen
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.1] text-balance">
              Good Food, Great Moments.
            </h1>
            <p className="mt-4 text-lg sm:text-xl text-[#FFF5E9]/90 leading-relaxed max-w-xl">
              Freshly Prepared, Served With Love. Enjoy authentic South Indian tiffins, comforting Indian combos, biryanis, and chilled beverages — dine-in or takeaway with easy Pay at Counter.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] transition-colors cursor-pointer"
              >
                <span>Order Now</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-white/95 text-[#292323] text-sm font-semibold hover:bg-white transition-colors cursor-pointer"
              >
                Explore Menu
              </button>
            </div>
          </div>
        </div>
      </section>

      {settings.ordersPaused && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-3 text-center text-sm text-amber-950 font-medium">
          {settings.pauseMessage}
        </div>
      )}

      {/* 4 Signature Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#711B2B]">
              Crafted Daily
            </p>
            <h2 className="font-display text-3xl font-bold text-[#292323] mt-1">
              Explore Our Kitchen
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className="text-sm font-semibold text-[#711B2B] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            View Complete 58-Item Menu <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {CATEGORY_SHOWCASE.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => onNavigate('menu', cat.slug)}
              className="group text-left bg-white rounded-xl border border-[#711B2B]/12 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#F7EBDC]">
                <img
                  src={cat.image}
                  alt={cat.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-4">
                <h3 className="font-display text-lg font-semibold text-[#292323]">
                  {cat.title}
                </h3>
                <p className="text-xs text-[#292323]/70 mt-1">{cat.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Popular Dishes */}
      {popularItems.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-xs font-semibold text-[#711B2B]">Guest Favorites</p>
              <h2 className="font-display text-3xl font-bold text-[#292323] mt-1">
                Popular Dishes
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('menu')}
              className="text-sm font-semibold text-[#711B2B] hover:underline cursor-pointer"
            >
              See All
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {popularItems.map((item) => (
              <FoodCard
                key={item.id}
                item={item}
                onAddToCart={onAddToCart}
                ordersPaused={settings.ordersPaused}
              />
            ))}
          </div>
        </section>
      )}

      {/* Best Sellers */}
      {bestSellerItems.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-xs font-semibold text-[#711B2B]">Most Ordered</p>
              <h2 className="font-display text-3xl font-bold text-[#292323] mt-1">
                Best Sellers
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('menu')}
              className="text-sm font-semibold text-[#711B2B] hover:underline cursor-pointer"
            >
              Order Now
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {bestSellerItems.map((item) => (
              <FoodCard
                key={item.id}
                item={item}
                onAddToCart={onAddToCart}
                ordersPaused={settings.ordersPaused}
              />
            ))}
          </div>
        </section>
      )}

      {/* Our Special Combos */}
      {comboItems.length > 0 && (
        <section className="bg-white border-y border-[#711B2B]/10 py-14 my-6">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-semibold text-[#711B2B]">Wholesome Thalis</p>
                <h2 className="font-display text-3xl font-bold text-[#292323] mt-1">
                  Our Special Combos
                </h2>
                <p className="text-sm text-[#711B2B] font-medium mt-1">
                  Combo Meal Served With Mint Chutney &amp; Cucumber Salad.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('menu', 'combo-meals')}
                className="text-sm font-semibold text-[#711B2B] hover:underline cursor-pointer"
              >
                All Combo Meals
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {comboItems.map((item) => (
                <FoodCard
                  key={item.id}
                  item={item}
                  onAddToCart={onAddToCart}
                  ordersPaused={settings.ordersPaused}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Fresh Beverages */}
      {beverageItems.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-xs font-semibold text-[#711B2B]">Brewed &amp; Chilled</p>
              <h2 className="font-display text-3xl font-bold text-[#292323] mt-1">
                Fresh Beverages
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('menu', 'beverages')}
              className="text-sm font-semibold text-[#711B2B] hover:underline cursor-pointer"
            >
              View All Drinks
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {beverageItems.map((item) => (
              <FoodCard
                key={item.id}
                item={item}
                onAddToCart={onAddToCart}
                ordersPaused={settings.ordersPaused}
              />
            ))}
          </div>
        </section>
      )}

      {/* Why Choose JOY'S CAFE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold text-[#711B2B]">Our Promise</p>
          <h2 className="font-display text-3xl font-bold text-[#292323] mt-1">
            Why Choose {settings.cafeName}?
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl border border-[#711B2B]/12 p-6">
            <Utensils className="w-6 h-6 text-[#711B2B] mb-3" />
            <h3 className="font-display text-xl font-semibold text-[#292323]">
              Freshly Prepared to Order
            </h3>
            <p className="mt-2 text-sm text-[#292323]/75 leading-relaxed">
              Every dosa, paratha, combo curry, and biryani is cooked fresh when you place your order — never reheated from bulk trays.
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#711B2B]/12 p-6">
            <Coffee className="w-6 h-6 text-[#711B2B] mb-3" />
            <h3 className="font-display text-xl font-semibold text-[#292323]">
              Honest Prices, Zero Hidden Fees
            </h3>
            <p className="mt-2 text-sm text-[#292323]/75 leading-relaxed">
              Transparent cafe pricing in Indian Rupees with straightforward Pay at Counter checkout for Dine-in and Takeaway.
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#711B2B]/12 p-6">
            <Star className="w-6 h-6 text-[#711B2B] mb-3" />
            <h3 className="font-display text-xl font-semibold text-[#292323]">
              Earn Loyalty Points Every Visit
            </h3>
            <p className="mt-2 text-sm text-[#292323]/75 leading-relaxed">
              Collect 1 loyalty point for every ₹100 on paid orders and redeem them for complimentary treats and meal savings.
            </p>
          </div>
        </div>
      </section>

      {/* Customer Reviews */}
      <section className="bg-white border-y border-[#711B2B]/10 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold text-[#711B2B]">Guest Voices</p>
              <h2 className="font-display text-3xl font-bold text-[#292323] mt-1">
                Customer Reviews
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('feedback')}
              className="px-4 py-2 rounded-lg border border-[#711B2B]/25 text-sm font-semibold text-[#711B2B] hover:bg-[#FFF5E9] transition-colors cursor-pointer"
            >
              Share Your Feedback
            </button>
          </div>

          {reviews.length === 0 ? (
            <div className="rounded-xl border border-[#711B2B]/12 bg-[#FFF5E9]/60 p-8 text-center">
              <p className="text-sm text-[#292323]/75">
                Be the first guest to share a review of your meal at {settings.cafeName}.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {reviews.slice(0, 6).map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-xl border border-[#711B2B]/12 bg-[#FFF5E9]/45 p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-1 text-[#C7A36A] mb-3">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`w-4 h-4 ${
                            idx < rev.overallRating ? 'fill-[#C7A36A] text-[#C7A36A]' : 'text-[#292323]/20'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-sm text-[#292323]/85 leading-relaxed">
                      &ldquo;{rev.comment || 'Wonderful food and warm hospitality.'}&rdquo;
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#711B2B]/10">
                    <p className="text-sm font-semibold text-[#292323]">{rev.customerName}</p>
                    <p className="text-xs text-[#292323]/60">
                      Food {rev.foodRating}/5 · Service {rev.serviceRating}/5
                    </p>
                    {rev.adminReply && (
                      <p className="mt-2 text-xs text-[#711B2B] bg-white rounded-md p-2 border border-[#711B2B]/10">
                        Reply from {settings.cafeName}: {rev.adminReply}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Cafe Gallery Preview */}
      {galleryImages.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold text-[#711B2B]">Inside {settings.cafeName}</p>
              <h2 className="font-display text-3xl font-bold text-[#292323] mt-1">
                Cafe Gallery
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#711B2B] hover:underline cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              Explore Full Gallery <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
            {galleryImages.slice(0, 6).map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => onNavigate('gallery')}
                className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#F7EBDC] border border-[#711B2B]/12 text-left cursor-pointer"
              >
                <img
                  src={photo.imageUrl}
                  alt={photo.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3 sm:p-4">
                  <p className="text-[11px] font-medium text-[#C7A36A]">{photo.category}</p>
                  <p className="font-display text-sm sm:text-base font-semibold text-white">
                    {photo.title}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Free Customer Wi-Fi */}
      <section className="bg-[#4B101C] text-[#FFF5E9] py-14 border-y border-[#C7A36A]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#C7A36A]">
              {settings.wifi?.isEnabled ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
              Enjoy Free Wi-Fi at {settings.cafeName} ❤️
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
              FREE WI-FI FOR OUR CUSTOMERS
            </h2>
            <p className="text-base text-[#FFF5E9]/85">
              Stay Connected While You Enjoy Your Food! Ask our staff if you need any assistance.
            </p>

            {settings.wifi?.isEnabled ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="rounded-xl bg-white/10 border border-[#C7A36A]/30 p-4">
                  <p className="text-xs text-[#C7A36A]">Network Name (SSID)</p>
                  <p className="font-display text-lg font-bold text-white mt-0.5">
                    {settings.wifi.ssid}
                  </p>
                </div>
                {settings.wifi.securityType !== 'nopass' && settings.wifi.password && (
                  <div className="rounded-xl bg-white/10 border border-[#C7A36A]/30 p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#C7A36A]">Password</p>
                      <p className="font-mono-num text-lg font-bold text-white mt-0.5">
                        {settings.wifi.password}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyWifi()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C7A36A] text-[#292323] text-xs font-bold hover:bg-[#D4B47E] cursor-pointer"
                    >
                      {wifiCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {wifiCopied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#FFF5E9]/75 pt-2">
                Customer Wi-Fi is temporarily unavailable right now.
              </p>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('wifi')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-[#4B101C] text-xs sm:text-sm font-semibold hover:bg-[#FFF5E9] transition-colors cursor-pointer"
              >
                View Wi-Fi Details &amp; QR Code <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            {settings.wifi?.isEnabled && <WifiQrCode wifi={settings.wifi} size={185} />}
          </div>
        </div>
      </section>

      {/* Opening Hours, Contact & Google Maps Location */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 bg-white rounded-xl border border-[#711B2B]/12 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-[#711B2B]">Visit Us</p>
              <h2 className="font-display text-3xl font-bold text-[#292323] mt-1">
                Opening Hours &amp; Location
              </h2>

              <div className="mt-6 space-y-5 text-sm">
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#711B2B] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#292323]">Cafe Opening Hours</p>
                    <p className="text-[#292323]/75 mt-0.5">{settings.openingHours}</p>
                    <p className="text-xs text-[#711B2B] mt-1">
                      Snack&apos;s &amp; More: {settings.snacksTiming}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#711B2B] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#292323]">{settings.cafeName}</p>
                    <p className="text-[#292323]/75 mt-0.5">
                      {settings.address || 'View exact location pin on Google Maps'}
                    </p>
                  </div>
                </div>

                {settings.contactNumber && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-5 h-5 text-[#711B2B] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#292323]">Phone</p>
                      <p className="text-[#292323]/75 mt-0.5 font-mono-num">
                        {settings.contactNumber}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={settings.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] transition-colors"
              >
                Get Directions
              </a>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#711B2B]/25 text-[#711B2B] text-sm font-semibold hover:bg-[#FFF5E9] transition-colors cursor-pointer"
              >
                Contact Us
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <CafeMap
              cafeName={settings.cafeName}
              googleMapsUrl={settings.googleMapsUrl}
              openingHours={settings.openingHours}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
