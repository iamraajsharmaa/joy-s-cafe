import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { clearOrdersInRtdb } from '../../lib/firebaseRtdb';
import type { LoyaltyReward } from '../../types';

interface AdminSettingsSectionProps {
  token: string;
  tab: 'cafe' | 'whatsapp' | 'loyalty';
  refreshKey?: number;
  onSettingsSaved: () => void;
  onOpenWhatsappTab?: () => void;
}

interface AdminSettingsData {
  cafeName: string;
  logoUrl: string;
  heroImageUrl: string;
  aboutImageUrl: string;
  contactNumber: string;
  whatsappNumber: string;
  address: string;
  googleMapsUrl: string;
  openingHours: string;
  snacksTiming: string;
  ordersPaused: boolean;
  pauseMessage: string;
  dineInEnabled: boolean;
  takeawayEnabled: boolean;
  deliveryEnabled: boolean;
  guestCheckoutEnabled: boolean;
  loyaltyEarnPerRupees: number;
  loyaltyPointsPerUnit: number;
  loyaltyRedemptionRupeesPerPoint: number;
  loyaltyMinRedeemPoints: number;
  loyaltyRewards: LoyaltyReward[];
  soundAlertsEnabled: boolean;
  waOwnerCountryCode: string;
  waOwnerNumber: string;
  waOwnerDisplay: string;
  waOwnerE164?: string;
}

const COUNTRY_CODES = [
  { code: '+91', label: '+91 (India)' },
  { code: '+1', label: '+1 (US / Canada)' },
  { code: '+44', label: '+44 (UK)' },
  { code: '+971', label: '+971 (UAE)' },
  { code: '+65', label: '+65 (Singapore)' },
  { code: '+61', label: '+61 (Australia)' },
  { code: '+977', label: '+977 (Nepal)' },
];

function validateAdminWhatsappInput(countryCode: string, localNumber: string): string | null {
  const trimmed = localNumber.trim();
  if (!trimmed) {
    return 'Please enter the Admin WhatsApp Number.';
  }
  const ccDigits = countryCode.replace(/\D/g, '') || '91';
  let digits = trimmed.replace(/\D/g, '');
  if (digits.startsWith(ccDigits) && digits.length > 10) {
    digits = digits.slice(ccDigits.length);
  }
  digits = digits.replace(/^0+/, '');
  if (ccDigits === '91') {
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return 'Please enter a valid 10-digit Indian mobile number starting with 6–9.';
    }
  } else if (digits.length < 7 || digits.length > 14) {
    return 'Please enter a valid WhatsApp phone number (7 to 14 digits).';
  }
  return null;
}

function openExternalLink(url: string) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function AdminSettingsSection({
  token,
  tab,
  refreshKey = 0,
  onSettingsSaved,
  onOpenWhatsappTab,
}: AdminSettingsSectionProps) {
  const [settings, setSettings] = useState<AdminSettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingWa, setTestingWa] = useState(false);
  const [testWaUrl, setTestWaUrl] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resettingData, setResettingData] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const sRes = await apiRequest<{ settings: AdminSettingsData }>('/api/admin/settings', {
        token,
      });
      setSettings(sRes.settings);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load settings.',
      });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshKey]);

  const handleResetOrdersData = async () => {
    setResettingData(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>('/api/admin/data/reset', {
        method: 'POST',
        token,
      });
      await clearOrdersInRtdb().catch(() => {});
      setShowResetConfirm(false);
      setFeedback({
        type: 'ok',
        text: res.message || 'Orders, sales stats, customers, and messages have been reset.',
      });
      onSettingsSaved();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to reset admin data.',
      });
    } finally {
      setResettingData(false);
    }
  };

  const handleUploadSettingImage = async (
    e: ChangeEvent<HTMLInputElement>,
    field: 'heroImageUrl' | 'aboutImageUrl' | 'logoUrl',
  ) => {
    const file = e.target.files?.[0];
    if (!file || !settings) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiRequest<{ imageUrl: string }>('/api/admin/upload', {
          method: 'POST',
          token,
          body: { filename: file.name, dataUrl: reader.result },
        });
        setSettings({ ...settings, [field]: res.imageUrl });
        setFeedback({ type: 'ok', text: 'Image uploaded. Click Save Changes to publish.' });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Upload failed.',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setFeedback(null);

    if (tab === 'whatsapp') {
      const validationErr = validateAdminWhatsappInput(
        settings.waOwnerCountryCode || '+91',
        settings.waOwnerNumber || '',
      );
      if (validationErr) {
        setFeedback({ type: 'err', text: validationErr });
        return;
      }
    }

    setSaving(true);
    setTestWaUrl('');
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        token,
        body: settings,
      });
      setFeedback({
        type: 'ok',
        text:
          tab === 'whatsapp'
            ? 'Admin WhatsApp Number saved! All new customer orders will automatically open WhatsApp to this updated number.'
            : 'Settings saved and published to storefront.',
      });
      await loadData();
      onSettingsSaved();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestNotification = async () => {
    if (!settings) return;
    setFeedback(null);
    setTestWaUrl('');

    const validationErr = validateAdminWhatsappInput(
      settings.waOwnerCountryCode || '+91',
      settings.waOwnerNumber || '',
    );
    if (validationErr) {
      setFeedback({ type: 'err', text: validationErr });
      return;
    }

    setTestingWa(true);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        token,
        body: settings,
      });

      const res = await apiRequest<{
        ok: boolean;
        whatsappUrl: string;
        recipientPhone: string;
        message: string;
      }>('/api/admin/whatsapp/test', {
        method: 'POST',
        token,
      });

      setTestWaUrl(res.whatsappUrl);
      setFeedback({
        type: 'ok',
        text: res.message || `Opening pre-filled WhatsApp message for ${res.recipientPhone}.`,
      });
      if (res.whatsappUrl) {
        openExternalLink(res.whatsappUrl);
      }
      await loadData();
      onSettingsSaved();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to prepare test WhatsApp link.',
      });
    } finally {
      setTestingWa(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="bg-white rounded-xl border border-[#711B2B]/12 p-10 text-center text-sm text-[#292323]/65">
        Loading configuration...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#292323]">
          {tab === 'cafe'
            ? 'Cafe Settings & Operations'
            : tab === 'whatsapp'
              ? 'WhatsApp Notification Settings'
              : 'Loyalty Rewards & Earning Rules'}
        </h2>
        <p className="text-xs text-[#292323]/65">
          {tab === 'cafe'
            ? 'Configure cafe timings, contact channels, ordering modes, sound alerts, and pause switches.'
            : tab === 'whatsapp'
              ? 'Manage the Admin WhatsApp Number that receives pre-filled customer order messages via direct WhatsApp links — no Meta Cloud API required.'
              : 'Set points earned per ₹100 paid and configure redeemable rewards.'}
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-lg px-4 py-3 text-sm border flex flex-wrap items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{feedback.text}</span>
          {testWaUrl && (
            <a
              href={testWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Test WhatsApp Chat
            </a>
          )}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white rounded-xl border border-[#711B2B]/12 p-6 space-y-5">
        {tab === 'cafe' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Cafe Brand Name</label>
                <input
                  type="text"
                  required
                  value={settings.cafeName}
                  onChange={(e) => setSettings({ ...settings, cafeName: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Cafe Logo URL / Upload</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={settings.logoUrl}
                    onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
                    placeholder="Optional logo URL"
                    className="flex-1 px-3 py-2 rounded-lg border border-[#711B2B]/20 text-xs"
                  />
                  <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#FFF5E9] border border-[#711B2B]/20 text-xs font-semibold text-[#711B2B] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleUploadSettingImage(e, 'logoUrl')}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Contact Phone Number</label>
                <input
                  type="tel"
                  value={settings.contactNumber}
                  onChange={(e) => setSettings({ ...settings, contactNumber: e.target.value })}
                  placeholder="e.g., +91 98XXXXXXXX"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Public WhatsApp Number</label>
                <input
                  type="tel"
                  value={settings.whatsappNumber}
                  onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                  placeholder="9198XXXXXXXX (for customer chat button)"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Opening Hours</label>
                <input
                  type="text"
                  value={settings.openingHours}
                  onChange={(e) => setSettings({ ...settings, openingHours: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Snack&apos;s &amp; More Timings</label>
                <input
                  type="text"
                  value={settings.snacksTiming}
                  onChange={(e) => setSettings({ ...settings, snacksTiming: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Cafe Street Address</label>
                <input
                  type="text"
                  value={settings.address}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  placeholder="Optional street address"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#292323]/10">
              <div>
                <label className="block text-xs font-semibold mb-1">Hero Banner Photo URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={settings.heroImageUrl}
                    onChange={(e) => setSettings({ ...settings, heroImageUrl: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-lg border border-[#711B2B]/20 text-xs"
                  />
                  <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#FFF5E9] border border-[#711B2B]/20 text-xs font-semibold text-[#711B2B] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleUploadSettingImage(e, 'heroImageUrl')}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">About Page Photo URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={settings.aboutImageUrl}
                    onChange={(e) => setSettings({ ...settings, aboutImageUrl: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-lg border border-[#711B2B]/20 text-xs"
                  />
                  <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#FFF5E9] border border-[#711B2B]/20 text-xs font-semibold text-[#711B2B] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleUploadSettingImage(e, 'aboutImageUrl')}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-[#292323]/10 text-sm">
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={settings.dineInEnabled}
                  onChange={(e) => setSettings({ ...settings, dineInEnabled: e.target.checked })}
                />
                <span>Enable Dine-In (Table Number)</span>
              </label>
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={settings.takeawayEnabled}
                  onChange={(e) => setSettings({ ...settings, takeawayEnabled: e.target.checked })}
                />
                <span>Enable Takeaway</span>
              </label>
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={settings.deliveryEnabled}
                  onChange={(e) => setSettings({ ...settings, deliveryEnabled: e.target.checked })}
                />
                <span>Enable Home Delivery</span>
              </label>
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={settings.guestCheckoutEnabled}
                  onChange={(e) =>
                    setSettings({ ...settings, guestCheckoutEnabled: e.target.checked })
                  }
                />
                <span>Allow Guest Ordering</span>
              </label>
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={settings.soundAlertsEnabled}
                  onChange={(e) =>
                    setSettings({ ...settings, soundAlertsEnabled: e.target.checked })
                  }
                />
                <span>Play New Order Sound Chime</span>
              </label>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
              <label className="flex items-center gap-2.5 font-semibold text-sm text-amber-950">
                <input
                  type="checkbox"
                  checked={settings.ordersPaused}
                  onChange={(e) => setSettings({ ...settings, ordersPaused: e.target.checked })}
                />
                <span>Temporarily Pause New Online Orders</span>
              </label>
              <input
                type="text"
                value={settings.pauseMessage}
                onChange={(e) => setSettings({ ...settings, pauseMessage: e.target.value })}
                placeholder="Message displayed when orders are paused..."
                className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-white text-xs"
              />
            </div>

            {onOpenWhatsappTab && (
              <div className="rounded-xl border border-[#711B2B]/15 bg-[#FFF5E9]/70 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[#711B2B] flex items-center gap-1.5">
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp Order Link Settings
                  </p>
                  <p className="text-xs text-[#292323]/75">
                    Saved Admin WhatsApp Number:{' '}
                    <strong className="font-mono-num text-[#292323]">
                      {settings.waOwnerDisplay || '+91 8595326853'}
                    </strong>{' '}
                    · <strong className="text-emerald-700">Direct WhatsApp Link Active</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenWhatsappTab}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#711B2B] text-white text-xs font-semibold hover:bg-[#4B101C] cursor-pointer"
                >
                  Edit Admin WhatsApp Number
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </>
        )}

        {tab === 'whatsapp' && (
          <>
            {/* Status Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#711B2B]/15 bg-[#FFF5E9]/70 p-4 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#711B2B]">
                  Currently Saved Admin WhatsApp Number
                </p>
                <p className="font-mono-num text-lg font-bold text-[#292323]">
                  {settings.waOwnerDisplay || '+91 8595326853'}
                </p>
                <p className="text-xs text-[#292323]/65">
                  Pre-filled order messages automatically open WhatsApp to this number.
                </p>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  Direct WhatsApp Link Mode
                </p>
                <p className="text-base font-bold flex items-center gap-1.5 text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  Active &amp; Ready (No API Required)
                </p>
                <p className="text-xs text-emerald-950/75 font-mono-num truncate">
                  https://wa.me/{settings.waOwnerE164 || '918595326853'}?text=...
                </p>
              </div>
            </div>

            {/* Editable Admin WhatsApp Number Card */}
            <div className="rounded-xl border border-[#711B2B]/20 bg-[#FFF5E9]/35 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#711B2B]">
                    Admin WhatsApp Number (Dynamic &amp; Editable)
                  </h3>
                  <p className="text-xs text-[#292323]/70">
                    Updating this number takes effect immediately for every new customer order
                    without any API keys or code changes.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#711B2B]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin Protected
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label
                    htmlFor="wa-country-code"
                    className="block text-xs font-semibold text-[#292323] mb-1"
                  >
                    Country Code
                  </label>
                  <select
                    id="wa-country-code"
                    value={settings.waOwnerCountryCode || '+91'}
                    onChange={(e) =>
                      setSettings({ ...settings, waOwnerCountryCode: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-lg border border-[#711B2B]/25 bg-white text-sm font-mono-num"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-8">
                  <label
                    htmlFor="wa-owner-number"
                    className="block text-xs font-semibold text-[#292323] mb-1"
                  >
                    Admin WhatsApp Number
                  </label>
                  <input
                    id="wa-owner-number"
                    type="tel"
                    required
                    value={settings.waOwnerNumber}
                    onChange={(e) => setSettings({ ...settings, waOwnerNumber: e.target.value })}
                    placeholder={
                      (settings.waOwnerCountryCode || '+91') === '+91'
                        ? 'Enter 10-digit WhatsApp mobile number (e.g., 8595326853)'
                        : 'Enter WhatsApp number without country code'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/25 bg-white text-sm font-mono-num focus:outline-none focus:border-[#711B2B]"
                  />
                </div>
              </div>
            </div>

            {/* Pre-filled Message Preview */}
            <div className="rounded-xl border border-[#292323]/12 bg-[#FFF5E9]/30 p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#292323]/65">
                How Customer Order WhatsApp Messages Work
              </p>
              <p className="text-xs text-[#292323]/75">
                When a guest clicks <strong>Place Order</strong>, their order is saved immediately
                in your Admin Panel (under <strong>New Orders</strong>) and a pre-filled WhatsApp
                chat opens automatically with their Order ID, Name, Mobile, Items &amp; Quantities,
                Total Amount, Order Type / Table Number, and Special Instructions so they can hit
                Send directly to{' '}
                <strong className="font-mono-num">
                  {settings.waOwnerDisplay || '+91 8595326853'}
                </strong>
                .
              </p>
            </div>
          </>
        )}

        {tab === 'loyalty' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Spend Unit (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={settings.loyaltyEarnPerRupees}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      loyaltyEarnPerRupees: Math.max(1, Number(e.target.value) || 100),
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Points per Unit</label>
                <input
                  type="number"
                  min={0}
                  value={settings.loyaltyPointsPerUnit}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      loyaltyPointsPerUnit: Math.max(0, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Value per Point (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={settings.loyaltyRedemptionRupeesPerPoint}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      loyaltyRedemptionRupeesPerPoint: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Minimum Redeem Points</label>
                <input
                  type="number"
                  min={1}
                  value={settings.loyaltyMinRedeemPoints}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      loyaltyMinRedeemPoints: Math.max(1, Number(e.target.value) || 10),
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#292323]/10 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm text-[#292323]">Redeemable Rewards Catalog</h3>
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      loyaltyRewards: [
                        ...settings.loyaltyRewards,
                        {
                          id: `reward-${Date.now().toString(36)}`,
                          title: 'New Reward',
                          description: 'Discount on your order',
                          pointsRequired: 10,
                          discountAmount: 50,
                          isActive: true,
                        },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#711B2B] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Reward
                </button>
              </div>

              {settings.loyaltyRewards.map((rw, idx) => (
                <div
                  key={rw.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-lg border border-[#711B2B]/15 bg-[#FFF5E9]/30 items-center"
                >
                  <input
                    type="text"
                    value={rw.title}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        loyaltyRewards: settings.loyaltyRewards.map((r, i) =>
                          i === idx ? { ...r, title: e.target.value } : r,
                        ),
                      })
                    }
                    placeholder="Title"
                    className="sm:col-span-3 px-2.5 py-1.5 rounded border border-[#711B2B]/20 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={rw.description}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        loyaltyRewards: settings.loyaltyRewards.map((r, i) =>
                          i === idx ? { ...r, description: e.target.value } : r,
                        ),
                      })
                    }
                    placeholder="Description"
                    className="sm:col-span-4 px-2.5 py-1.5 rounded border border-[#711B2B]/20 bg-white text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={rw.pointsRequired}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        loyaltyRewards: settings.loyaltyRewards.map((r, i) =>
                          i === idx ? { ...r, pointsRequired: Number(e.target.value) || 1 } : r,
                        ),
                      })
                    }
                    title="Points Required"
                    className="sm:col-span-2 px-2.5 py-1.5 rounded border border-[#711B2B]/20 bg-white text-xs font-mono-num"
                  />
                  <input
                    type="number"
                    min={1}
                    value={rw.discountAmount}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        loyaltyRewards: settings.loyaltyRewards.map((r, i) =>
                          i === idx ? { ...r, discountAmount: Number(e.target.value) || 1 } : r,
                        ),
                      })
                    }
                    title="Discount ₹"
                    className="sm:col-span-1 px-2 py-1.5 rounded border border-[#711B2B]/20 bg-white text-xs font-mono-num"
                  />
                  <label className="sm:col-span-1 flex items-center gap-1 text-xs">
                    <input
                      type="checkbox"
                      checked={rw.isActive}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          loyaltyRewards: settings.loyaltyRewards.map((r, i) =>
                            i === idx ? { ...r, isActive: e.target.checked } : r,
                          ),
                        })
                      }
                    />
                    On
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        loyaltyRewards: settings.loyaltyRewards.filter((_, i) => i !== idx),
                      })
                    }
                    className="sm:col-span-1 text-red-700 flex justify-end cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving || testingWa}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>

          {tab === 'whatsapp' && (
            <button
              type="button"
              disabled={saving || testingWa}
              onClick={() => void handleTestNotification()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-emerald-700/35 bg-emerald-50 text-emerald-800 text-sm font-semibold hover:bg-emerald-100 disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {testingWa ? 'Opening WhatsApp...' : 'Test WhatsApp Link'}
            </button>
          )}
        </div>
      </form>

      {tab === 'cafe' && (
        <div className="bg-white rounded-xl border border-red-200 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <h3 className="font-display text-lg font-bold text-red-900">
              Reset Orders &amp; Sales Data
            </h3>
            <p className="text-xs text-[#292323]/70 mt-1">
              Clear all test or old orders, sales totals, customer order history, loyalty logs,
              feedback, and contact messages, and restart order IDs from JC-1001. Your food menu,
              categories, gallery photos, cafe settings, and owner login remain untouched.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-300 bg-red-50 text-red-800 text-xs font-semibold hover:bg-red-100 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Reset Orders &amp; Sales
          </button>
        </div>
      )}

      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-red-200 shadow-xl">
            <h3 className="font-display text-xl font-bold text-red-900">
              Reset All Orders &amp; Sales Data?
            </h3>
            <p className="text-sm text-[#292323]/80">
              This permanently clears all orders, sales counters, customer records, feedback, and
              contact messages. Your menu items, gallery, WhatsApp number, and owner account will
              stay saved.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={resettingData}
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-lg border border-[#292323]/20 text-xs font-semibold text-[#292323] hover:bg-[#FFF5E9] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resettingData}
                onClick={() => void handleResetOrdersData()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {resettingData ? 'Resetting...' : 'Yes, Reset Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
