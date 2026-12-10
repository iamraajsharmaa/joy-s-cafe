import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, WifiOff } from 'lucide-react';
import type { PublicWifiInfo } from '../types';

interface WifiQrCodeProps {
  wifi: PublicWifiInfo;
  size?: number;
  showDownload?: boolean;
}

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiQrPayload(wifi: PublicWifiInfo): string {
  const ssid = escapeWifiField(wifi.ssid.trim());
  if (wifi.securityType === 'nopass' || !wifi.password) {
    return `WIFI:T:nopass;S:${ssid};;`;
  }
  // Standard WIFI: URI uses T:WPA for WPA/WPA2/WPA3 personal networks across iOS & Android cameras
  const authType = wifi.securityType === 'WPA3' ? 'SAE' : 'WPA';
  const password = escapeWifiField(wifi.password);
  return `WIFI:T:${authType};S:${ssid};P:${password};;`;
}

export function WifiQrCode({ wifi, size = 220, showDownload = false }: WifiQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!wifi.isEnabled || !wifi.ssid.trim()) {
      setDataUrl('');
      return;
    }

    let cancelled = false;
    const payload = buildWifiQrPayload(wifi);
    QRCode.toDataURL(payload, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#4B101C',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setError('');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Unable to generate Wi-Fi QR code.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [wifi.isEnabled, wifi.ssid, wifi.password, wifi.securityType, wifi.qrVersion, size]);

  if (!wifi.isEnabled) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-xl border border-dashed border-[#711B2B]/25 bg-[#FFF5E9]/70 flex flex-col items-center justify-center p-4 text-center"
      >
        <WifiOff className="w-8 h-8 text-[#711B2B]/50 mb-2" />
        <p className="text-xs font-medium text-[#292323]/70">Wi-Fi QR hidden while disabled</p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-xl border border-red-200 bg-red-50 flex items-center justify-center p-4 text-xs text-red-900 text-center"
      >
        {error}
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-3">
      <div className="rounded-2xl bg-white p-3.5 border border-[#711B2B]/15 shadow-xs">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`Scan to join ${wifi.ssid}`}
            width={size}
            height={size}
            className="block rounded-lg"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="bg-[#FFF5E9] rounded-lg flex items-center justify-center text-xs text-[#292323]/60"
          >
            Generating QR...
          </div>
        )}
      </div>

      {showDownload && dataUrl && (
        <a
          href={dataUrl}
          download={`joys-cafe-wifi-qr-v${wifi.qrVersion}.png`}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#711B2B]/25 bg-white text-xs font-semibold text-[#711B2B] hover:bg-[#FFF5E9] transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Download Wi-Fi QR
        </a>
      )}
    </div>
  );
}
