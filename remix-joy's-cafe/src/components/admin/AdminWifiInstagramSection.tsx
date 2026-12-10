import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Instagram,
  KeyRound,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  Wifi,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { WifiQrCode } from '../WifiQrCode';
import type {
  AdminSession,
  InstagramCardTemplate,
  PublicInstagramCardSettings,
  PublicWifiInfo,
} from '../../types';

interface AdminWifiInstagramSectionProps {
  token: string;
  session: AdminSession;
  tab: 'wifi' | 'instagram-card' | 'owner-account';
  onSettingsSaved: () => void;
  onSessionUpdated: (next: AdminSession) => void;
}

const ALL_TEMPLATES: Array<{ id: InstagramCardTemplate; label: string }> = [
  { id: 'burgundy-luxury', label: 'Burgundy Luxury (Burgundy & Gold)' },
  { id: 'minimal-aesthetic', label: 'Minimal Aesthetic (Warm Cream)' },
  { id: 'food-lover', label: 'Food Lover (Full Photography)' },
];

export function AdminWifiInstagramSection({
  token,
  session,
  tab,
  onSettingsSaved,
  onSessionUpdated,
}: AdminWifiInstagramSectionProps) {
  const [loading, setLoading] = useState(tab !== 'owner-account');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Wi-Fi State
  const [wifi, setWifi] = useState<PublicWifiInfo>({
    isEnabled: true,
    ssid: "JOY'S CAFE Guest Wi-Fi",
    password: '',
    securityType: 'WPA',
    qrVersion: 1,
  });

  // Instagram Card State
  const [card, setCard] = useState<PublicInstagramCardSettings>({
    isEnabled: true,
    instagramUsername: '@joyscafe',
    tagline: 'Good Food. Great Moments.',
    thankYouMessage:
      'Every meal is special because of people like you. Your next happy meal awaits!',
    locationText: 'VISIT AGAIN SOON!',
    logoUrl: '',
    backgroundUrls: [],
    enabledTemplates: ['burgundy-luxury', 'minimal-aesthetic', 'food-lover'],
  });
  const [newBgUrl, setNewBgUrl] = useState('');

  // Owner Account State
  const [ownerName, setOwnerName] = useState(session.displayName);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const loadTab = useCallback(async () => {
    setFeedback(null);
    if (tab === 'owner-account') {
      setOwnerName(session.displayName);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (tab === 'wifi') {
        const res = await apiRequest<{ wifi: PublicWifiInfo }>('/api/admin/wifi', { token });
        if (res.wifi) setWifi(res.wifi);
      } else if (tab === 'instagram-card') {
        const res = await apiRequest<{ settings: PublicInstagramCardSettings }>(
          '/api/admin/instagram-card',
          { token },
        );
        if (res.settings) setCard(res.settings);
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load settings.',
      });
    } finally {
      setLoading(false);
    }
  }, [session.displayName, tab, token]);

  useEffect(() => {
    void loadTab();
  }, [loadTab]);

  const handleSaveWifi = async (e: FormEvent, regenerateQr = false) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ wifi: PublicWifiInfo }>('/api/admin/wifi', {
        method: 'PUT',
        token,
        body: {
          ...wifi,
          regenerateQr,
        },
      });
      setWifi(res.wifi);
      setFeedback({
        type: 'ok',
        text: regenerateQr
          ? 'Wi-Fi QR code regenerated and published to customer website!'
          : 'Wi-Fi settings saved and published to customer website!',
      });
      onSettingsSaved();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update Wi-Fi settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImage = async (
    e: ChangeEvent<HTMLInputElement>,
    target: 'logo' | 'bg',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiRequest<{ imageUrl: string }>('/api/admin/upload', {
          method: 'POST',
          token,
          body: { filename: file.name, dataUrl: reader.result },
        });
        if (target === 'logo') {
          setCard((prev) => ({ ...prev, logoUrl: res.imageUrl }));
        } else {
          setCard((prev) => ({
            ...prev,
            backgroundUrls: [...prev.backgroundUrls, res.imageUrl],
          }));
        }
        setFeedback({ type: 'ok', text: 'Image uploaded. Click Save Card Settings to publish.' });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Upload failed.',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCard = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest('/api/admin/instagram-card', {
        method: 'PUT',
        token,
        body: card,
      });
      setFeedback({
        type: 'ok',
        text: 'Instagram Thank You Card settings saved and published!',
      });
      onSettingsSaved();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save Instagram Card settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOwnerAccount = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (newPassword && newPassword !== confirmNewPassword) {
      setFeedback({ type: 'err', text: 'New password and confirmation do not match.' });
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest<{
        token: string;
        admin: { id: number; displayName: string; username: string; email: string };
      }>('/api/admin/owner-account', {
        method: 'PUT',
        token,
        body: {
          ownerName,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        },
      });
      onSessionUpdated({ token: res.token, ...res.admin });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setFeedback({
        type: 'ok',
        text: newPassword
          ? 'Owner Name and Password updated cleanly.'
          : 'Owner Name updated cleanly.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update owner account.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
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
          {tab === 'wifi'
            ? 'Customer Wi-Fi & QR Settings'
            : tab === 'instagram-card'
              ? 'Instagram Thank You Card Settings'
              : 'Owner Account Settings'}
        </h2>
        <p className="text-xs text-[#292323]/65">
          {tab === 'wifi'
            ? 'Manage guest Wi-Fi SSID, password, security mode, availability toggle, and scannable QR code.'
            : tab === 'instagram-card'
              ? 'Customize branding, tagline, thank-you text, card templates, and food photography backgrounds.'
              : 'Update your JOY’S CAFE Owner Name and Owner Login Password.'}
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-lg px-4 py-3 text-sm border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {tab === 'wifi' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleSaveWifi(e, false)}
            className="lg:col-span-7 bg-white rounded-xl border border-[#711B2B]/12 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#292323]/10 pb-3">
              <span className="font-semibold text-sm text-[#292323] flex items-center gap-2">
                <Wifi className="w-4 h-4 text-[#711B2B]" />
                Guest Wi-Fi Credentials
              </span>
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={wifi.isEnabled}
                  onChange={(e) => setWifi({ ...wifi, isEnabled: e.target.checked })}
                />
                <span>Enable Customer Wi-Fi</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Wi-Fi Network Name (SSID) *
              </label>
              <input
                type="text"
                required
                value={wifi.ssid}
                onChange={(e) => setWifi({ ...wifi, ssid: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Security Type</label>
                <select
                  value={wifi.securityType}
                  onChange={(e) =>
                    setWifi({
                      ...wifi,
                      securityType: e.target.value as PublicWifiInfo['securityType'],
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm bg-white"
                >
                  <option value="WPA">WPA / WPA2 (Recommended)</option>
                  <option value="WPA2">WPA2</option>
                  <option value="WPA3">WPA3</option>
                  <option value="nopass">Open (No Password)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Wi-Fi Password</label>
                <input
                  type="text"
                  disabled={wifi.securityType === 'nopass'}
                  value={wifi.securityType === 'nopass' ? '' : wifi.password}
                  onChange={(e) => setWifi({ ...wifi, password: e.target.value })}
                  placeholder={wifi.securityType === 'nopass' ? 'Open network' : 'Customer password'}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num disabled:bg-gray-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#711B2B] text-white text-xs sm:text-sm font-semibold hover:bg-[#4B101C] cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={(e) => void handleSaveWifi(e as unknown as FormEvent, true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#711B2B]/25 bg-[#FFF5E9] text-[#711B2B] text-xs sm:text-sm font-semibold hover:bg-[#F5E6D3] cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Regenerate QR Code
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 bg-white rounded-xl border border-[#711B2B]/12 p-6 flex flex-col items-center text-center space-y-3">
            <p className="text-xs font-semibold text-[#711B2B]">
              Live Customer QR Preview (v{wifi.qrVersion})
            </p>
            <WifiQrCode wifi={wifi} size={200} showDownload />
            <p className="text-xs text-[#292323]/65">
              {wifi.isEnabled
                ? 'Customers see this QR code and SSID on the Homepage and Wi-Fi page.'
                : 'Disabled: password and QR code are hidden from the customer website.'}
            </p>
          </div>
        </div>
      )}

      {tab === 'instagram-card' && (
        <form
          onSubmit={handleSaveCard}
          className="bg-white rounded-xl border border-[#711B2B]/12 p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[#292323]/10 pb-3">
            <span className="font-semibold text-sm text-[#292323] flex items-center gap-2">
              <Instagram className="w-4 h-4 text-[#711B2B]" />
              Thank You Card Configuration
            </span>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={card.isEnabled}
                onChange={(e) => setCard({ ...card, isEnabled: e.target.checked })}
              />
              <span>Enable Instagram Card Generator</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Instagram Username</label>
              <input
                type="text"
                value={card.instagramUsername}
                onChange={(e) => setCard({ ...card, instagramUsername: e.target.value })}
                placeholder="@joyscafe"
                className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Cafe Tagline</label>
              <input
                type="text"
                value={card.tagline}
                onChange={(e) => setCard({ ...card, tagline: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Location / Visit Text</label>
              <input
                type="text"
                value={card.locationText}
                onChange={(e) => setCard({ ...card, locationText: e.target.value })}
                placeholder="VISIT AGAIN SOON!"
                className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Cafe Logo URL / Upload</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={card.logoUrl}
                  onChange={(e) => setCard({ ...card, logoUrl: e.target.value })}
                  placeholder="Optional cafe logo URL"
                  className="flex-1 px-3 py-2 rounded-lg border border-[#711B2B]/20 text-xs"
                />
                <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#FFF5E9] border border-[#711B2B]/20 text-xs font-semibold text-[#711B2B] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleUploadImage(e, 'logo')}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Thank-You Card Message</label>
            <textarea
              rows={2}
              value={card.thankYouMessage}
              onChange={(e) => setCard({ ...card, thankYouMessage: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
            />
          </div>

          <div className="pt-2 border-t border-[#292323]/10 space-y-2">
            <p className="text-xs font-semibold text-[#292323]">Enabled Card Templates</p>
            <div className="flex flex-wrap gap-4 text-xs sm:text-sm">
              {ALL_TEMPLATES.map((tpl) => {
                const checked = card.enabledTemplates.includes(tpl.id);
                return (
                  <label key={tpl.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...card.enabledTemplates, tpl.id]
                          : card.enabledTemplates.filter((x) => x !== tpl.id);
                        setCard({
                          ...card,
                          enabledTemplates: next.length > 0 ? next : ['burgundy-luxury'],
                        });
                      }}
                    />
                    <span>{tpl.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[#292323]/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#292323]">
                Card Background Photographs ({card.backgroundUrls.length})
              </p>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF5E9] border border-[#711B2B]/20 text-xs font-semibold text-[#711B2B] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Background Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadImage(e, 'bg')}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newBgUrl}
                onChange={(e) => setNewBgUrl(e.target.value)}
                placeholder="Paste image URL to add..."
                className="flex-1 px-3 py-2 rounded-lg border border-[#711B2B]/20 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newBgUrl.trim()) return;
                  setCard((prev) => ({
                    ...prev,
                    backgroundUrls: [...prev.backgroundUrls, newBgUrl.trim()],
                  }));
                  setNewBgUrl('');
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#711B2B]/25 text-xs font-semibold text-[#711B2B] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add URL
              </button>
            </div>

            <div className="flex flex-wrap gap-3">
              {card.backgroundUrls.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="relative w-20 h-20 rounded-lg overflow-hidden border border-[#711B2B]/15"
                >
                  <img
                    src={url}
                    alt={`Card background ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCard((prev) => ({
                        ...prev,
                        backgroundUrls: prev.backgroundUrls.filter((_, i) => i !== idx),
                      }))
                    }
                    aria-label="Remove background photo"
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Card Settings'}
          </button>
        </form>
      )}

      {tab === 'owner-account' && (
        <form
          onSubmit={handleSaveOwnerAccount}
          className="bg-white rounded-xl border border-[#711B2B]/12 p-6 max-w-xl space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-[#292323]/10 pb-3">
            <KeyRound className="w-4 h-4 text-[#711B2B]" />
            <span className="font-semibold text-sm text-[#292323]">
              Owner Login Credentials (Name &amp; Password)
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Owner Name *</label>
            <input
              type="text"
              required
              minLength={2}
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
            />
          </div>

          <div className="pt-2 border-t border-[#292323]/10 space-y-3">
            <p className="text-xs font-semibold text-[#292323]/75">
              Change Password (leave blank to keep current password)
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Required only if changing password"
                className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">New Password</label>
                <input
                  type="password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Confirm New Password</label>
                <input
                  type="password"
                  minLength={6}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Updating...' : 'Save Owner Credentials'}
          </button>
        </form>
      )}
    </div>
  );
}
