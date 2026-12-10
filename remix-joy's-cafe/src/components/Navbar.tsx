import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import type { PageRoute } from '../types';

interface NavbarProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
  cartCount: number;
  cafeName: string;
  logoUrl?: string;
}

const NAV_LINKS: Array<{ page: PageRoute; label: string }> = [
  { page: 'home', label: 'Home' },
  { page: 'menu', label: 'Menu' },
  { page: 'about', label: 'About' },
  { page: 'gallery', label: 'Gallery' },
  { page: 'contact', label: 'Contact' },
  { page: 'wifi', label: 'Wi-Fi' },
  { page: 'feedback', label: 'Feedback' },
  { page: 'orders', label: 'My Orders' },
  { page: 'rewards', label: 'Loyalty Rewards' },
];

export function Navbar({ currentPage, onNavigate, cartCount, cafeName, logoUrl }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (page: PageRoute) => {
    setMobileOpen(false);
    onNavigate(page);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFF5E9]/95 backdrop-blur-md border-b border-[#711B2B]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Logo & Wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-[#711B2B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {logoUrl && (
            <img
              src={logoUrl}
              alt={cafeName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-[#C7A36A]/50"
            />
          )}
          <span>{cafeName}</span>
        </button>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav className="hidden xl:flex items-center gap-4 text-[13px] font-medium text-[#292323]/80">
          {NAV_LINKS.map((link) => {
            const active = currentPage === link.page;
            return (
              <button
                key={link.page}
                type="button"
                onClick={() => handleSelect(link.page)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#711B2B] text-[#711B2B] font-semibold'
                    : 'border-transparent hover:text-[#711B2B] hover:border-[#C7A36A]'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Cart + Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('cart')}
            aria-label={`Open cart (${cartCount} items)`}
            className="relative inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#711B2B]/20 bg-white text-[#292323] hover:border-[#711B2B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-[#711B2B]" />
            <span className="text-xs sm:text-sm font-medium hidden sm:inline">Cart</span>
            {cartCount > 0 && (
              <span className="font-mono-num text-xs font-semibold text-[#711B2B]">
                ({cartCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleSelect('menu')}
            className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-[#711B2B] text-white text-xs sm:text-sm font-semibold hover:bg-[#4B101C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Order Now
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#711B2B]/20 bg-white text-[#292323]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile & Tablet Navigation Drawer */}
      {mobileOpen && (
        <div className="xl:hidden border-t border-[#711B2B]/10 bg-white px-4 py-4 space-y-1 max-h-[80vh] overflow-y-auto">
          {NAV_LINKS.map((link) => (
            <button
              key={link.page}
              type="button"
              onClick={() => handleSelect(link.page)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                currentPage === link.page
                  ? 'bg-[#FFF5E9] text-[#711B2B] font-semibold'
                  : 'text-[#292323] hover:bg-[#FFF5E9]/60'
              }`}
            >
              {link.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleSelect('cart')}
            className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              currentPage === 'cart'
                ? 'bg-[#FFF5E9] text-[#711B2B] font-semibold'
                : 'text-[#292323] hover:bg-[#FFF5E9]/60'
            }`}
          >
            Cart ({cartCount})
          </button>
          <button
            type="button"
            onClick={() => handleSelect('admin-login')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#711B2B] hover:bg-[#FFF5E9]/60 border-t border-[#292323]/10 mt-2 pt-3"
          >
            Admin Login
          </button>
        </div>
      )}
    </header>
  );
}
