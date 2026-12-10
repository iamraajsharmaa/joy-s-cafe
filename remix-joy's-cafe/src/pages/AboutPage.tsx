import { Coffee, Heart, Sparkles, UtensilsCrossed } from 'lucide-react';
import type { PageRoute, PublicCafeSettings } from '../types';

interface AboutPageProps {
  settings: PublicCafeSettings;
  onNavigate: (page: PageRoute) => void;
}

export function AboutPage({ settings, onNavigate }: AboutPageProps) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-semibold text-[#711B2B]">Our Cafe Story</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#292323] leading-tight text-balance">
            Welcome to {settings.cafeName}
          </h1>
          <p className="text-base text-[#292323]/80 leading-relaxed">
            {settings.cafeName} is built around a simple belief: everyday dining should feel warm, unhurried, and genuinely satisfying. Whether you stop by for a crisp morning Masala Dosa and brass cup of Filter Coffee, a hearty Dal Tadka combo for lunch, or an evening plate of Maggi and grilled sandwiches with friends, every meal is prepared fresh to order.
          </p>
          <p className="text-base text-[#292323]/80 leading-relaxed">
            We focus on clean kitchen standards, balanced spices, and welcoming counter-side hospitality — offering seamless Dine-in table service and quick Takeaway pickup without complicated steps or hidden charges.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('menu')}
              className="px-6 py-3 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] transition-colors cursor-pointer"
            >
              Browse Our Menu
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="px-6 py-3 rounded-lg border border-[#711B2B]/25 bg-white text-[#711B2B] text-sm font-semibold hover:bg-[#FFF5E9] transition-colors cursor-pointer"
            >
              Visit Us
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-2xl overflow-hidden border border-[#711B2B]/15 bg-white shadow-sm aspect-[16/10]">
            <img
              src={
                settings.aboutImageUrl ||
                '/src/assets/images/cafe_interior_atmosphere_1796896821515.jpg'
              }
              alt={`${settings.cafeName} dining atmosphere`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Culinary Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-[#711B2B]/12 p-6">
          <UtensilsCrossed className="w-6 h-6 text-[#711B2B] mb-3" />
          <h2 className="font-display text-xl font-semibold text-[#292323]">
            Freshly Prepared Meals
          </h2>
          <p className="mt-2 text-sm text-[#292323]/75 leading-relaxed">
            From fermented dosa batters and lacy appams to whole-wheat parathas and slow-simmered curries, dishes are cooked fresh upon your order.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#711B2B]/12 p-6">
          <Coffee className="w-6 h-6 text-[#711B2B] mb-3" />
          <h2 className="font-display text-xl font-semibold text-[#292323]">
            Cozy Cafe Atmosphere
          </h2>
          <p className="mt-2 text-sm text-[#292323]/75 leading-relaxed">
            Designed as an inviting neighborhood space for relaxed conversations, quick lunches, and comforting evening tea breaks.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#711B2B]/12 p-6">
          <Heart className="w-6 h-6 text-[#711B2B] mb-3" />
          <h2 className="font-display text-xl font-semibold text-[#292323]">
            Guest-First Hospitality
          </h2>
          <p className="mt-2 text-sm text-[#292323]/75 leading-relaxed">
            Live order status tracking, transparent Pay at Counter billing, and loyalty points that reward every visit.
          </p>
        </div>
      </div>

      {/* Gallery Strip of Generated Food Photos */}
      <div>
        <div className="mb-6">
          <p className="text-xs font-semibold text-[#711B2B]">From Our Kitchen</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#292323] mt-1">
            Signature Moments
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              img: '/src/assets/images/showcase_snacks_dosa_1796896819338.jpg',
              caption: 'Golden Masala Dosa & Chutneys',
            },
            {
              img: '/src/assets/images/showcase_combo_meals_1796896818305.jpg',
              caption: 'Wholesome Dal & Paneer Combos',
            },
            {
              img: '/src/assets/images/showcase_rice_biryani_1796896819898.jpg',
              caption: 'Aromatic Biryanis & Raita',
            },
            {
              img: '/src/assets/images/showcase_beverages_1796896820746.jpg',
              caption: 'Filter Coffee & Fresh Coolers',
            },
          ].map((item) => (
            <div
              key={item.caption}
              className="bg-white rounded-xl border border-[#711B2B]/12 overflow-hidden"
            >
              <div className="aspect-[4/3] overflow-hidden">
                <img
                  src={item.img}
                  alt={item.caption}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="p-3.5 text-sm font-medium text-[#292323] flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#C7A36A] shrink-0" />
                <span>{item.caption}</span>
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
