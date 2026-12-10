import { useState } from 'react';
import { Check, Copy, HelpCircle, QrCode, Smartphone, Wifi, WifiOff } from 'lucide-react';
import { WifiQrCode } from '../components/WifiQrCode';
import type { PublicCafeSettings } from '../types';

interface WiFiPageProps {
  settings: PublicCafeSettings;
}

export function WiFiPage({ settings }: WiFiPageProps) {
  const [copied, setCopied] = useState(false);
  const wifi = settings.wifi;

  const handleCopyPassword = async () => {
    if (!wifi.isEnabled || !wifi.password) return;
    try {
      await navigator.clipboard.writeText(wifi.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard fallback not needed if blocked
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-[#711B2B] text-[#C7A36A] flex items-center justify-center mx-auto shadow-sm">
          {wifi.isEnabled ? <Wifi className="w-7 h-7" /> : <WifiOff className="w-7 h-7" />}
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#711B2B] tracking-tight">
          FREE WI-FI FOR OUR CUSTOMERS
        </h1>
        <p className="text-base sm:text-lg font-medium text-[#292323]/80">
          Stay Connected While You Enjoy Your Food!
        </p>
      </div>

      {wifi.isEnabled ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Credentials Card */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#711B2B]/15 p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-xs">
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#292323]/10 pb-4">
                <div>
                  <p className="text-xs font-semibold text-[#711B2B]">
                    Enjoy Free Wi-Fi at {settings.cafeName} ❤️
                  </p>
                  <p className="text-xs text-[#292323]/70 mt-0.5">
                    Ask our staff if you need any assistance.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                  <span className="w-2 h-2 rounded-full bg-emerald-600" />
                  Wi-Fi Available
                </span>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl bg-[#FFF5E9]/70 border border-[#711B2B]/12 p-4">
                  <p className="text-xs font-medium text-[#292323]/65">Wi-Fi Network Name (SSID)</p>
                  <p className="font-display text-xl sm:text-2xl font-bold text-[#292323] mt-1">
                    {wifi.ssid}
                  </p>
                  <p className="text-xs text-[#292323]/60 mt-1">
                    Security:{' '}
                    <span className="font-mono-num font-semibold">
                      {wifi.securityType === 'nopass' ? 'Open Network' : wifi.securityType}
                    </span>
                  </p>
                </div>

                {wifi.securityType !== 'nopass' && wifi.password && (
                  <div className="rounded-xl bg-[#FFF5E9]/70 border border-[#711B2B]/12 p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#292323]/65">Wi-Fi Password</p>
                      <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#711B2B] mt-1 select-all">
                        {wifi.password}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyPassword()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#711B2B] text-white text-xs sm:text-sm font-semibold hover:bg-[#4B101C] transition-colors cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-4 h-4 text-[#C7A36A]" />
                          Password Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          Copy Password
                        </>
                      )}
                    </button>
                  </div>
                )}

                {wifi.securityType === 'nopass' && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900">
                    This cafe Wi-Fi network is open — no password is required to connect.
                  </div>
                )}
              </div>
            </div>

            {/* Instructions to Connect */}
            <div className="pt-4 border-t border-[#292323]/10 space-y-2.5">
              <h2 className="font-semibold text-sm text-[#292323] flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#711B2B]" />
                How to Connect
              </h2>
              <ol className="text-xs sm:text-sm text-[#292323]/80 space-y-1.5 list-decimal list-inside">
                <li>
                  Point your phone&apos;s camera at the QR code to join automatically, or open{' '}
                  <strong>Settings &rarr; Wi-Fi</strong>.
                </li>
                <li>
                  Select network <strong>{wifi.ssid}</strong>.
                </li>
                {wifi.securityType !== 'nopass' && wifi.password && (
                  <li>Tap &ldquo;Copy Password&rdquo; above and paste it when prompted.</li>
                )}
              </ol>
            </div>
          </div>

          {/* Scannable QR Code Card */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#711B2B]/15 p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-4 shadow-xs">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#711B2B]">
              <QrCode className="w-4 h-4" />
              Instant Scan &amp; Connect
            </div>
            <WifiQrCode wifi={wifi} size={220} showDownload />
            <p className="text-xs text-[#292323]/70 max-w-xs leading-relaxed">
              Compatible with iPhone Camera, Android Camera, and Google Lens. Scanning automatically prompts your device to join <strong>{wifi.ssid}</strong>.
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#711B2B]/15 p-10 text-center max-w-xl mx-auto space-y-3">
          <WifiOff className="w-10 h-10 text-[#711B2B]/50 mx-auto" />
          <h2 className="font-display text-2xl font-bold text-[#292323]">
            Wi-Fi Temporarily Unavailable
          </h2>
          <p className="text-sm text-[#292323]/75">
            Customer Wi-Fi is currently disabled by cafe management. Ask our staff if you need any assistance.
          </p>
        </div>
      )}

      {/* Helpful footer banner */}
      <div className="rounded-xl bg-[#4B101C] text-[#FFF5E9] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <HelpCircle className="w-5 h-5 text-[#C7A36A] shrink-0" />
          <p className="text-sm">
            Enjoy Free Wi-Fi at {settings.cafeName} ❤️ — Ask our staff if you need any assistance.
          </p>
        </div>
        <span className="text-xs text-[#C7A36A] font-medium">{settings.openingHours}</span>
      </div>
    </div>
  );
}
