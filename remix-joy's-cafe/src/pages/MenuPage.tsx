import { useEffect, useState } from 'react';
import { Clock, Search } from 'lucide-react';
import type { FoodCategory, FoodItem, FoodItemOption, PublicCafeSettings } from '../types';
import { FoodCard } from '../components/FoodCard';

interface MenuPageProps {
  categories: FoodCategory[];
  settings: PublicCafeSettings;
  initialCategorySlug?: string;
  onAddToCart: (item: FoodItem, option: FoodItemOption | null, quantity: number) => void;
}

export function MenuPage({
  categories,
  settings,
  initialCategorySlug,
  onAddToCart,
}: MenuPageProps) {
  const [selectedSlug, setSelectedSlug] = useState<string>(initialCategorySlug || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState<'all' | 'veg' | 'egg'>('all');
  const [tagFilter, setTagFilter] = useState<'all' | 'popular' | 'best_seller'>('all');

  useEffect(() => {
    if (initialCategorySlug) {
      setSelectedSlug(initialCategorySlug);
    }
  }, [initialCategorySlug]);

  const query = searchQuery.trim().toLowerCase();

  const visibleCategories = categories
    .filter((cat) => selectedSlug === 'all' || cat.slug === selectedSlug)
    .map((cat) => ({
      ...cat,
      items: cat.items.filter((item) => {
        if (dietaryFilter !== 'all' && item.vegType !== dietaryFilter) return false;
        if (tagFilter === 'popular' && !item.isPopular) return false;
        if (tagFilter === 'best_seller' && !item.isBestSeller) return false;
        if (
          query &&
          !item.name.toLowerCase().includes(query) &&
          !item.description.toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      }),
    }))
    .filter((cat) => cat.items.length > 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold text-[#711B2B]">Fresh Kitchen Menu</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#292323] mt-1">
          {settings.cafeName} Menu
        </h1>
        <p className="mt-2 text-sm text-[#292323]/75">
          All prices are in Indian Rupees (₹) with zero hidden charges. Pay conveniently at the counter.
        </p>
      </div>

      {settings.ordersPaused && (
        <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 font-medium">
          {settings.pauseMessage}
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="mt-6 bg-white rounded-xl border border-[#711B2B]/12 p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#292323]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes (e.g., Masala Dosa, Paneer, Biryani, Filter Coffee)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#711B2B]/20 bg-[#FFF5E9]/40 text-sm focus:outline-none focus:border-[#711B2B]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-[#FFF5E9] p-1 border border-[#711B2B]/15">
              {(
                [
                  ['all', 'All'],
                  ['veg', 'Pure Veg'],
                  ['egg', 'Egg'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setDietaryFilter(val)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    dietaryFilter === val
                      ? 'bg-[#711B2B] text-white'
                      : 'text-[#292323]/75 hover:text-[#711B2B]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-lg bg-[#FFF5E9] p-1 border border-[#711B2B]/15">
              {(
                [
                  ['all', 'All Items'],
                  ['best_seller', 'Best Sellers'],
                  ['popular', 'Popular'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTagFilter(val)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    tagFilter === val
                      ? 'bg-[#711B2B] text-white'
                      : 'text-[#292323]/75 hover:text-[#711B2B]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Scrollable Category Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedSlug('all')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              selectedSlug === 'all'
                ? 'bg-[#711B2B] text-white border-[#711B2B]'
                : 'bg-white text-[#292323] border-[#711B2B]/20 hover:border-[#711B2B]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedSlug(cat.slug)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                selectedSlug === cat.slug
                  ? 'bg-[#711B2B] text-white border-[#711B2B]'
                  : 'bg-white text-[#292323] border-[#711B2B]/20 hover:border-[#711B2B]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Category Sections */}
      {visibleCategories.length === 0 ? (
        <div className="mt-10 bg-white rounded-xl border border-[#711B2B]/12 p-12 text-center">
          <p className="font-display text-xl font-semibold text-[#292323]">
            No matching dishes found
          </p>
          <p className="text-sm text-[#292323]/70 mt-1">
            Try clearing your search or switching category filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedSlug('all');
              setSearchQuery('');
              setDietaryFilter('all');
              setTagFilter('all');
            }}
            className="mt-4 px-5 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-10 space-y-14">
          {visibleCategories.map((category) => (
            <section key={category.id} id={category.slug}>
              <div className="border-b border-[#711B2B]/15 pb-4 mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#711B2B]">
                    {category.name}
                  </h2>
                  {category.description && (
                    <p className="text-sm text-[#292323]/75 mt-1">{category.description}</p>
                  )}
                </div>

                {category.slug === 'snacks-and-more' && (
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#711B2B] bg-white px-3.5 py-2 rounded-lg border border-[#711B2B]/15 shrink-0">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>{category.timingNotice || settings.snacksTiming}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {category.items.map((item) => (
                  <FoodCard
                    key={item.id}
                    item={item}
                    onAddToCart={onAddToCart}
                    ordersPaused={settings.ordersPaused}
                  />
                ))}
              </div>

              {category.footerNotice && (
                <div className="mt-6 rounded-lg bg-white border border-[#C7A36A]/40 px-4 py-3 text-sm font-medium text-[#4B101C]">
                  {category.footerNotice}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
