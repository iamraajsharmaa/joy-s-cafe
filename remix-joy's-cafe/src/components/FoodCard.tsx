import { useState } from 'react';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import type { FoodItem, FoodItemOption } from '../types';
import { DishVisual } from './DishVisual';

interface FoodCardProps {
  item: FoodItem;
  onAddToCart: (item: FoodItem, option: FoodItemOption | null, quantity: number) => void;
  ordersPaused?: boolean;
}

export function FoodCard({ item, onAddToCart, ordersPaused }: FoodCardProps) {
  const defaultOption =
    item.options.find((o) => o.isDefault) || item.options[0] || null;
  const [selectedOption, setSelectedOption] = useState<FoodItemOption | null>(
    defaultOption,
  );
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const activeOption =
    item.options.find((o) => o.id === selectedOption?.id) || defaultOption;
  const activePrice = activeOption ? activeOption.price : item.price;

  const handleAdd = () => {
    if (!item.isAvailable || ordersPaused) return;
    onAddToCart(item, activeOption, quantity);
    setQuantity(1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  const tags: string[] = [];
  if (item.isBestSeller) tags.push('Best Seller');
  if (item.isPopular) tags.push('Popular');
  if (!item.isAvailable) tags.push('Unavailable');

  return (
    <article className="group bg-white rounded-2xl border border-[#711B2B]/12 overflow-hidden flex flex-col shadow-xs transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg hover:border-[#711B2B]/25">
      <DishVisual
        imageUrl={item.imageUrl}
        illustrationKey={item.illustrationKey}
        name={item.name}
        vegType={item.vegType}
      />

      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        {/* Unboxed dietary + quiet editorial metadata */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#292323]/65 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              title={item.vegType === 'veg' ? 'Vegetarian' : 'Contains Egg'}
              className={`w-3.5 h-3.5 rounded-[2px] border flex items-center justify-center shrink-0 ${
                item.vegType === 'veg' ? 'border-emerald-700' : 'border-amber-700'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  item.vegType === 'veg' ? 'bg-emerald-700' : 'bg-amber-700'
                }`}
              />
            </span>
            <span className="truncate">
              {item.vegType === 'veg' ? 'Veg' : 'Egg'}
              {tags.length > 0 ? ` · ${tags.join(' · ')}` : ''}
            </span>
          </div>
          <span className="font-mono-num font-semibold text-base text-[#711B2B] shrink-0">
            ₹{activePrice}
          </span>
        </div>

        <h3 className="font-display text-lg font-semibold text-[#292323] leading-snug">
          {item.name}
        </h3>

        <p className="mt-1.5 text-sm text-[#292323]/70 leading-relaxed line-clamp-2 flex-1">
          {item.description}
        </p>

        {/* Option Selector (Portion / Taste / Beverage Choice) */}
        {item.options.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[#292323]/8">
            <p className="text-xs font-medium text-[#292323]/70 mb-1.5">
              Select {item.options[0].optionGroup}:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {item.options.map((opt) => {
                const isSelected = activeOption?.id === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedOption(opt)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-[#711B2B] text-white border-[#711B2B]'
                        : 'bg-[#FFF5E9]/70 text-[#292323] border-[#711B2B]/20 hover:border-[#711B2B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quantity + Add to Cart Controls */}
        <div className="mt-4 pt-3 border-t border-[#292323]/8 flex items-center justify-between gap-2">
          <div className="inline-flex items-center border border-[#711B2B]/20 rounded-lg bg-[#FFF5E9]/50">
            <button
              type="button"
              aria-label={`Decrease quantity for ${item.name}`}
              disabled={!item.isAvailable || quantity <= 1}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-8 h-9 flex items-center justify-center text-[#711B2B] disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-7 text-center font-mono-num text-sm font-semibold">
              {quantity}
            </span>
            <button
              type="button"
              aria-label={`Increase quantity for ${item.name}`}
              disabled={!item.isAvailable || quantity >= 20}
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              className="w-8 h-9 flex items-center justify-center text-[#711B2B] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            disabled={!item.isAvailable || ordersPaused}
            onClick={handleAdd}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              !item.isAvailable || ordersPaused
                ? 'bg-[#292323]/10 text-[#292323]/45 cursor-not-allowed'
                : justAdded
                  ? 'bg-emerald-700 text-white'
                  : 'bg-[#711B2B] text-white hover:bg-[#4B101C]'
            }`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>
              {!item.isAvailable
                ? 'Unavailable'
                : ordersPaused
                  ? 'Paused'
                  : justAdded
                    ? 'Added'
                    : 'Add to Cart'}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}
