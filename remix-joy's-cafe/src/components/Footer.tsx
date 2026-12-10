import type { PageRoute, PublicCafeSettings } from '../types';

interface FooterProps {
  settings: PublicCafeSettings;
  onNavigate: (page: PageRoute) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#4B101C] text-[#FFF5E9] mt-20 border-t border-[#C7A36A]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div>
          <h3 className="font-display text-2xl font-bold tracking-tight text-white">
            {settings.cafeName}
          </h3>
          <p className="mt-3 text-sm text-[#FFF5E9]/80 leading-relaxed">
            Good Food, Great Moments. Freshly prepared South Indian tiffins, comforting Indian combos, rice bowls, and handcrafted beverages.
          </p>
          {settings.instagramCard?.instagramUsername && (
            <p className="mt-3 text-xs text-[#C7A36A] font-medium">
              Instagram: {settings.instagramCard.instagramUsername}
            </p>
          )}
        </div>

        <div>
          <h4 className="text-sm font-semibold text-[#C7A36A] tracking-wide mb-3">
            Explore
          </h4>
          <ul className="space-y-2 text-sm text-[#FFF5E9]/85">
            <li>
              <button type="button" onClick={() => onNavigate('menu')} className="hover:text-white cursor-pointer">
                Full Menu
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('about')} className="hover:text-white cursor-pointer">
                About Us
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('gallery')} className="hover:text-white cursor-pointer">
                Cafe Gallery
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('wifi')} className="hover:text-white cursor-pointer">
                Free Customer Wi-Fi
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('orders')} className="hover:text-white cursor-pointer">
                Track My Order
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('rewards')} className="hover:text-white cursor-pointer">
                Loyalty Rewards
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('feedback')} className="hover:text-white cursor-pointer">
                Customer Feedback
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-[#C7A36A] tracking-wide mb-3">
            Hours & Timings
          </h4>
          <p className="text-sm text-[#FFF5E9]/85">{settings.openingHours}</p>
          <p className="mt-2 text-xs text-[#FFF5E9]/70">
            Snack&apos;s &amp; More Timings: {settings.snacksTiming}
          </p>
          <p className="mt-3 text-xs text-[#FFF5E9]/75">
            Payment Method: Pay at Counter
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-[#C7A36A] tracking-wide mb-3">
            Visit & Management
          </h4>
          {settings.contactNumber && (
            <p className="text-sm text-[#FFF5E9]/85 mb-1">
              Phone: {settings.contactNumber}
            </p>
          )}
          <a
            href={settings.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-sm text-[#C7A36A] hover:underline mb-4"
          >
            View Location on Google Maps
          </a>
          <div className="pt-3 border-t border-[#FFF5E9]/15 flex items-center gap-4 text-xs text-[#FFF5E9]/75">
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="hover:text-white cursor-pointer"
            >
              Contact Us
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onNavigate('admin-login')}
              className="hover:text-white cursor-pointer"
            >
              Admin Portal
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-[#FFF5E9]/10 py-5 px-4 text-center text-xs text-[#FFF5E9]/65">
        &copy; {new Date().getFullYear()} {settings.cafeName}. Freshly Prepared, Served With Love.
      </div>
    </footer>
  );
}
