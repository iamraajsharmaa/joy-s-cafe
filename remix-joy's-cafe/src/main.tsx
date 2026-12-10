import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Tier-1 Google Maps Platform Demo Quota Trap (google_maps_platform skill Case A)
(function installGmpQuotaTap() {
  const w = window as unknown as {
    gm_authFailure?: () => void;
    __gmpQuotaTriggered?: boolean;
  };
  const notify = () => {
    if (w.__gmpQuotaTriggered) return;
    w.__gmpQuotaTriggered = true;
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const prevAuthFailure = w.gm_authFailure;
  w.gm_authFailure = () => {
    notify();
    if (typeof prevAuthFailure === 'function') prevAuthFailure();
  };

  const origConsoleError = console.error;
  console.error = function (...args: unknown[]) {
    const joined = args
      .map((a) => (typeof a === 'string' ? a : a instanceof Error ? a.message : ''))
      .join(' ');
    if (
      joined.includes('OverQuotaMapError') ||
      joined.includes('QuotaExceededError') ||
      joined.includes('Quota exceeded') ||
      joined.includes('BillingNotEnabledMapError')
    ) {
      notify();
    }
    origConsoleError.apply(console, args);
  };
})();

createRoot(document.getElementById('root')!).render(<App />);
