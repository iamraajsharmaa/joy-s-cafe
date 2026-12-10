import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Instagram, MessageCircle, RefreshCw, Share2, Sparkles, X } from 'lucide-react';
import type { InstagramCardTemplate, OrderRecord, PublicCafeSettings } from '../types';

interface InstagramCardGeneratorProps {
  order: OrderRecord;
  settings: PublicCafeSettings;
  onClose: () => void;
}

const TEMPLATE_META: Record<
  InstagramCardTemplate,
  { label: string; subtitle: string }
> = {
  'burgundy-luxury': {
    label: 'Burgundy Luxury',
    subtitle: 'Deep burgundy & gold heritage framing',
  },
  'minimal-aesthetic': {
    label: 'Minimal Aesthetic',
    subtitle: 'Warm cream canvas & editorial type',
  },
  'food-lover': {
    label: 'Food Lover',
    subtitle: 'Full-bleed photography & bold overlay',
  },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  const imgRatio = img.width / Math.max(1, img.height);
  const boxRatio = dw / Math.max(1, dh);
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

async function renderCardToCanvas(
  canvas: HTMLCanvasElement,
  options: {
    format: 'story' | 'square';
    template: InstagramCardTemplate;
    photoUrl: string;
    logoUrl: string;
    cafeName: string;
    firstName: string;
    orderDate: string;
    earnedPoints: number | null;
    tagline: string;
    thankYouMessage: string;
    locationText: string;
    instagramUsername: string;
  },
) {
  const W = 1080;
  const H = options.format === 'story' ? 1920 : 1080;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isStory = options.format === 'story';
  const pad = 76;

  const [photoImg, logoImg] = await Promise.all([
    loadCanvasImage(options.photoUrl),
    loadCanvasImage(options.logoUrl),
  ]);

  // Background & Theme Setup
  if (options.template === 'burgundy-luxury') {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#4B101C');
    grad.addColorStop(0.55, '#711B2B');
    grad.addColorStop(1, '#3D0C16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle decorative radial glow
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.3, 40, W * 0.5, H * 0.3, 520);
    glow.addColorStop(0, 'rgba(199, 163, 106, 0.16)');
    glow.addColorStop(1, 'rgba(199, 163, 106, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Gold safe-margin border
    ctx.strokeStyle = 'rgba(199, 163, 106, 0.55)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 34);
    ctx.stroke();

    // Header Logo + Cafe Name
    let cursorY = isStory ? 120 : 88;
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, cursorY + 34, 34, 0, Math.PI * 2);
      ctx.clip();
      drawCoverImage(ctx, logoImg, W / 2 - 34, cursorY, 68, 68);
      ctx.restore();
      cursorY += 90;
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#C7A36A';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText(options.cafeName.toUpperCase(), W / 2, cursorY);

    ctx.fillStyle = '#FFF5E9';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(options.tagline, W / 2, cursorY + 38);

    // Framed Photo
    const photoTop = cursorY + (isStory ? 85 : 54);
    const photoW = W - pad * 2;
    const photoH = isStory ? 660 : 340;

    ctx.save();
    drawRoundedRect(ctx, pad, photoTop, photoW, photoH, 28);
    ctx.clip();
    if (photoImg) {
      drawCoverImage(ctx, photoImg, pad, photoTop, photoW, photoH);
    } else {
      ctx.fillStyle = '#292323';
      ctx.fillRect(pad, photoTop, photoW, photoH);
    }
    ctx.restore();

    ctx.strokeStyle = '#C7A36A';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, pad, photoTop, photoW, photoH, 28);
    ctx.stroke();

    // Main Typography inside safe margins
    let textY = photoTop + photoH + (isStory ? 105 : 70);
    ctx.fillStyle = '#C7A36A';
    ctx.font = `700 ${isStory ? 72 : 52}px Georgia, serif`;
    ctx.fillText('THANK YOU!', W / 2, textY);

    textY += isStory ? 60 : 44;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${isStory ? 38 : 28}px system-ui, sans-serif`;
    ctx.fillText(
      options.firstName ? `For Being Our Guest, ${options.firstName} ❤️` : 'For Being Our Guest ❤️',
      W / 2,
      textY,
    );

    textY += isStory ? 65 : 46;
    ctx.fillStyle = 'rgba(255, 245, 233, 0.9)';
    ctx.font = `400 ${isStory ? 28 : 22}px system-ui, sans-serif`;
    const msgLines = wrapCanvasText(ctx, options.thankYouMessage, W - pad * 2.4);
    for (const ln of msgLines.slice(0, 3)) {
      ctx.fillText(ln, W / 2, textY);
      textY += isStory ? 40 : 30;
    }

    if (options.earnedPoints && options.earnedPoints > 0) {
      textY += 16;
      ctx.fillStyle = 'rgba(199, 163, 106, 0.2)';
      drawRoundedRect(ctx, W / 2 - 210, textY - 30, 420, 48, 12);
      ctx.fill();
      ctx.fillStyle = '#F7DFB3';
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.fillText(`+${options.earnedPoints} Loyalty Points Earned`, W / 2, textY + 2);
      textY += 44;
    }

    // Bottom Footer Band
    const footerY = H - (isStory ? 130 : 88);
    ctx.fillStyle = '#C7A36A';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText(options.locationText.toUpperCase(), W / 2, footerY - 40);

    ctx.fillStyle = 'rgba(255, 245, 233, 0.85)';
    ctx.font = '500 24px system-ui, sans-serif';
    ctx.fillText(`${options.instagramUsername}  ·  ${options.orderDate}`, W / 2, footerY);
  } else if (options.template === 'minimal-aesthetic') {
    ctx.fillStyle = '#FFF5E9';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(113, 27, 43, 0.22)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 28);
    ctx.stroke();

    ctx.textAlign = 'center';
    let cursorY = isStory ? 125 : 88;
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, cursorY + 30, 30, 0, Math.PI * 2);
      ctx.clip();
      drawCoverImage(ctx, logoImg, W / 2 - 30, cursorY, 60, 60);
      ctx.restore();
      cursorY += 86;
    }

    ctx.fillStyle = '#711B2B';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText(options.cafeName.toUpperCase(), W / 2, cursorY);

    ctx.fillStyle = '#292323';
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(options.tagline, W / 2, cursorY + 38);

    const photoTop = cursorY + (isStory ? 80 : 50);
    const photoW = W - pad * 2;
    const photoH = isStory ? 680 : 340;
    ctx.save();
    drawRoundedRect(ctx, pad, photoTop, photoW, photoH, 24);
    ctx.clip();
    if (photoImg) {
      drawCoverImage(ctx, photoImg, pad, photoTop, photoW, photoH);
    } else {
      ctx.fillStyle = '#EBD7C0';
      ctx.fillRect(pad, photoTop, photoW, photoH);
    }
    ctx.restore();

    let textY = photoTop + photoH + (isStory ? 105 : 68);
    ctx.fillStyle = '#711B2B';
    ctx.font = `700 ${isStory ? 70 : 50}px Georgia, serif`;
    ctx.fillText('THANK YOU!', W / 2, textY);

    textY += isStory ? 56 : 42;
    ctx.fillStyle = '#292323';
    ctx.font = `600 ${isStory ? 36 : 26}px system-ui, sans-serif`;
    ctx.fillText(
      options.firstName ? `For Being Our Guest, ${options.firstName} ❤️` : 'For Being Our Guest ❤️',
      W / 2,
      textY,
    );

    textY += isStory ? 60 : 42;
    ctx.fillStyle = 'rgba(41, 35, 35, 0.78)';
    ctx.font = `400 ${isStory ? 28 : 22}px system-ui, sans-serif`;
    const msgLines = wrapCanvasText(ctx, options.thankYouMessage, W - pad * 2.4);
    for (const ln of msgLines.slice(0, 3)) {
      ctx.fillText(ln, W / 2, textY);
      textY += isStory ? 38 : 30;
    }

    if (options.earnedPoints && options.earnedPoints > 0) {
      textY += 16;
      ctx.fillStyle = '#711B2B';
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.fillText(`+${options.earnedPoints} Loyalty Points Credited`, W / 2, textY);
    }

    const footerY = H - (isStory ? 128 : 84);
    ctx.fillStyle = '#711B2B';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(options.locationText.toUpperCase(), W / 2, footerY - 38);

    ctx.fillStyle = 'rgba(41, 35, 35, 0.75)';
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(`${options.instagramUsername}  ·  ${options.orderDate}`, W / 2, footerY);
  } else {
    // Food Lover template: full bleed food photo with burgundy scrim
    if (photoImg) {
      drawCoverImage(ctx, photoImg, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#4B101C';
      ctx.fillRect(0, 0, W, H);
    }

    const scrim = ctx.createLinearGradient(0, 0, 0, H);
    scrim.addColorStop(0, 'rgba(41, 35, 35, 0.65)');
    scrim.addColorStop(0.45, 'rgba(75, 16, 28, 0.35)');
    scrim.addColorStop(1, 'rgba(75, 16, 28, 0.94)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    let topY = isStory ? 120 : 88;
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, topY + 32, 32, 0, Math.PI * 2);
      ctx.clip();
      drawCoverImage(ctx, logoImg, W / 2 - 32, topY, 64, 64);
      ctx.restore();
      topY += 86;
    }

    ctx.fillStyle = '#FFF5E9';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText(options.cafeName.toUpperCase(), W / 2, topY);

    ctx.fillStyle = '#C7A36A';
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillText(options.tagline, W / 2, topY + 38);

    // Bottom Editorial Overlay Box
    const boxH = isStory ? 560 : 410;
    const boxY = H - boxH - 64;
    ctx.fillStyle = 'rgba(75, 16, 28, 0.88)';
    drawRoundedRect(ctx, 56, boxY, W - 112, boxH, 30);
    ctx.fill();
    ctx.strokeStyle = 'rgba(199, 163, 106, 0.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    let textY = boxY + (isStory ? 102 : 80);
    ctx.fillStyle = '#C7A36A';
    ctx.font = `700 ${isStory ? 74 : 56}px Georgia, serif`;
    ctx.fillText('THANK YOU!', W / 2, textY);

    textY += isStory ? 58 : 46;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${isStory ? 36 : 28}px system-ui, sans-serif`;
    ctx.fillText(
      options.firstName ? `For Being Our Guest, ${options.firstName} ❤️` : 'For Being Our Guest ❤️',
      W / 2,
      textY,
    );

    textY += isStory ? 62 : 46;
    ctx.fillStyle = '#FFF5E9';
    ctx.font = `400 ${isStory ? 28 : 22}px system-ui, sans-serif`;
    const msgLines = wrapCanvasText(ctx, options.thankYouMessage, W - pad * 2.6);
    for (const ln of msgLines.slice(0, 3)) {
      ctx.fillText(ln, W / 2, textY);
      textY += isStory ? 38 : 30;
    }

    if (options.earnedPoints && options.earnedPoints > 0) {
      textY += 12;
      ctx.fillStyle = '#F7DFB3';
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.fillText(`+${options.earnedPoints} Loyalty Points Credited`, W / 2, textY);
    }

    ctx.fillStyle = '#C7A36A';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(options.locationText.toUpperCase(), W / 2, boxY + boxH - 82);

    ctx.fillStyle = 'rgba(255, 245, 233, 0.9)';
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(`${options.instagramUsername}  ·  ${options.orderDate}`, W / 2, boxY + boxH - 42);
  }
}

export function InstagramCardGenerator({
  order,
  settings,
  onClose,
}: InstagramCardGeneratorProps) {
  const cardSettings = settings.instagramCard;
  const availableTemplates: InstagramCardTemplate[] = useMemo(() => {
    const enabled = cardSettings.enabledTemplates.filter((t): t is InstagramCardTemplate =>
      t === 'burgundy-luxury' || t === 'minimal-aesthetic' || t === 'food-lover',
    );
    return enabled.length > 0 ? enabled : ['burgundy-luxury'];
  }, [cardSettings.enabledTemplates]);

  const photoChoices = useMemo(() => {
    const defaults = [
      '/src/assets/images/hero_joys_cafe_1796896818326.jpg',
      '/src/assets/images/showcase_snacks_dosa_1796896819338.jpg',
      '/src/assets/images/showcase_combo_meals_1796896818305.jpg',
      '/src/assets/images/showcase_rice_biryani_1796896819898.jpg',
      '/src/assets/images/showcase_beverages_1796896820746.jpg',
    ];
    const combined = [...cardSettings.backgroundUrls, ...defaults].filter(Boolean);
    return Array.from(new Set(combined));
  }, [cardSettings.backgroundUrls]);

  const [template, setTemplate] = useState<InstagramCardTemplate>(availableTemplates[0]);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [previewFormat, setPreviewFormat] = useState<'story' | 'square'>('story');
  const [includeFirstName, setIncludeFirstName] = useState(true);
  const [actionNotice, setActionNotice] = useState('');

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const firstName = useMemo(() => {
    if (!includeFirstName) return '';
    return order.customerName.trim().split(/\s+/)[0] || '';
  }, [includeFirstName, order.customerName]);

  const orderDateText = useMemo(() => {
    return new Date(order.createdAt).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }, [order.createdAt]);

  // Only show earned loyalty points if points were actually credited on a paid order
  const creditedPoints = useMemo(() => {
    if (!order.loyaltyPointsCredited || order.paymentStatus !== 'Paid') return null;
    const pts =
      Math.floor(order.totalAmount / Math.max(1, settings.loyaltyEarnPerRupees)) *
      Math.max(0, settings.loyaltyPointsPerUnit);
    return pts > 0 ? pts : null;
  }, [order, settings.loyaltyEarnPerRupees, settings.loyaltyPointsPerUnit]);

  const renderOptions = useCallback(
    (format: 'story' | 'square') => ({
      format,
      template,
      photoUrl: photoChoices[photoIdx] || photoChoices[0],
      logoUrl: cardSettings.logoUrl || settings.logoUrl || '',
      cafeName: settings.cafeName || "JOY'S CAFE",
      firstName,
      orderDate: orderDateText,
      earnedPoints: creditedPoints,
      tagline: cardSettings.tagline || 'Good Food. Great Moments.',
      thankYouMessage:
        cardSettings.thankYouMessage ||
        'Every meal is special because of people like you. Your next happy meal awaits!',
      locationText: cardSettings.locationText || 'VISIT AGAIN SOON!',
      instagramUsername: cardSettings.instagramUsername || '@joyscafe',
    }),
    [
      template,
      photoChoices,
      photoIdx,
      cardSettings,
      settings.logoUrl,
      settings.cafeName,
      firstName,
      orderDateText,
      creditedPoints,
    ],
  );

  useEffect(() => {
    if (previewCanvasRef.current) {
      void renderCardToCanvas(previewCanvasRef.current, renderOptions(previewFormat));
    }
  }, [previewFormat, renderOptions]);

  const generateExportBlob = async (format: 'story' | 'square'): Promise<Blob | null> => {
    const offscreen = document.createElement('canvas');
    await renderCardToCanvas(offscreen, renderOptions(format));
    return new Promise((resolve) => offscreen.toBlob((blob) => resolve(blob), 'image/png', 1));
  };

  const handleDownload = async (format: 'story' | 'square') => {
    setPreviewFormat(format);
    const blob = await generateExportBlob(format);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `joys-cafe-${format === 'story' ? 'story-1080x1920' : 'square-1080x1080'}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setActionNotice(
      format === 'story'
        ? 'Downloaded 1080×1920 Instagram Story PNG! Open Instagram & upload from your gallery.'
        : 'Downloaded 1080×1080 Instagram Square Post PNG! Open Instagram & upload from your gallery.',
    );
  };

  const handleShareWhatsApp = () => {
    const msg = `Just enjoyed fresh food at ${settings.cafeName}! ${cardSettings.tagline} Tag ${cardSettings.instagramUsername} ❤️`;
    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleNativeShare = async () => {
    setActionNotice('');
    const blob = await generateExportBlob(previewFormat);
    if (!blob) return;
    const filename = `joys-cafe-${previewFormat}.png`;
    const file = new File([blob], filename, { type: 'image/png' });

    if (navigator.share) {
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${settings.cafeName} — Thank You Card`,
            text: `${cardSettings.tagline} ${cardSettings.instagramUsername}`,
            files: [file],
          });
          return;
        }
        await navigator.share({
          title: `${settings.cafeName} — Thank You Card`,
          text: `${cardSettings.tagline} ${cardSettings.instagramUsername}`,
        });
        return;
      } catch {
        // User dismissed or unsupported file share; fall through cleanly
      }
    }
    await handleDownload(previewFormat);
  };

  const handleCreateAnother = () => {
    const nextTemplateIdx =
      (availableTemplates.indexOf(template) + 1) % availableTemplates.length;
    setTemplate(availableTemplates[nextTemplateIdx]);
    setPhotoIdx((prev) => (prev + 1) % photoChoices.length);
    setActionNotice('Switched to a fresh template & photograph!');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ig-card-heading"
    >
      <div className="w-full max-w-4xl bg-[#FFF5E9] rounded-2xl border border-[#C7A36A]/40 shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#4B101C] text-white px-5 py-4 flex items-center justify-between gap-4 shrink-0">
          <div>
            <p className="text-xs font-semibold text-[#C7A36A] flex items-center gap-1.5">
              <Instagram className="w-3.5 h-3.5" />
              YOUR JOY&apos;S CAFE MOMENT ❤️
            </p>
            <h2 id="ig-card-heading" className="font-display text-xl sm:text-2xl font-bold">
              Your order is special. Share the happiness!
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card studio"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Live Card Preview */}
          <div className="lg:col-span-6 flex flex-col items-center space-y-3">
            <div className="flex items-center gap-2 bg-white rounded-lg p-1 border border-[#711B2B]/15">
              <button
                type="button"
                onClick={() => setPreviewFormat('story')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  previewFormat === 'story'
                    ? 'bg-[#711B2B] text-white'
                    : 'text-[#292323]/75 hover:bg-[#FFF5E9]'
                }`}
              >
                Instagram Story (1080×1920)
              </button>
              <button
                type="button"
                onClick={() => setPreviewFormat('square')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  previewFormat === 'square'
                    ? 'bg-[#711B2B] text-white'
                    : 'text-[#292323]/75 hover:bg-[#FFF5E9]'
                }`}
              >
                Square Post (1080×1080)
              </button>
            </div>

            <div className="w-full flex justify-center bg-white/80 rounded-xl border border-[#711B2B]/15 p-3">
              <canvas
                ref={previewCanvasRef}
                className={`rounded-lg shadow-lg max-w-full ${
                  previewFormat === 'story' ? 'max-h-[420px] w-auto' : 'max-h-[360px] w-auto'
                }`}
              />
            </div>
          </div>

          {/* Customization Controls & Share Buttons */}
          <div className="lg:col-span-6 space-y-5">
            {/* Template Selector */}
            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-4 space-y-3">
              <p className="text-xs font-semibold text-[#711B2B] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Choose Card Template
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {availableTemplates.map((tpl) => {
                  const active = template === tpl;
                  return (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => setTemplate(tpl)}
                      className={`text-left p-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#711B2B] text-white border-[#711B2B]'
                          : 'bg-[#FFF5E9]/50 text-[#292323] border-[#711B2B]/15 hover:bg-[#FFF5E9]'
                      }`}
                    >
                      <p className="font-semibold">{TEMPLATE_META[tpl].label}</p>
                      <p
                        className={`text-[10px] mt-0.5 ${
                          active ? 'text-[#FFF5E9]/85' : 'text-[#292323]/60'
                        }`}
                      >
                        {TEMPLATE_META[tpl].subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Photo Selection & Privacy Opt-In */}
            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-4 space-y-3">
              <p className="text-xs font-semibold text-[#292323]">Select Photograph</p>
              <div className="flex flex-wrap gap-2">
                {photoChoices.map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setPhotoIdx(idx)}
                    className={`w-14 h-14 rounded-lg overflow-hidden border-2 cursor-pointer ${
                      photoIdx === idx ? 'border-[#711B2B]' : 'border-transparent opacity-70'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`Card photo ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 pt-2 border-t border-[#292323]/10 text-xs text-[#292323]">
                <input
                  type="checkbox"
                  checked={includeFirstName}
                  onChange={(e) => setIncludeFirstName(e.target.checked)}
                />
                <span>
                  Show my first name ({order.customerName.trim().split(/\s+/)[0]}) on the card
                </span>
              </label>
              <p className="text-[11px] text-[#292323]/60">
                Privacy protected: mobile number, full order items, and payment details are never shown on shareable cards.
              </p>
            </div>

            {actionNotice && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900">
                {actionNotice}
              </div>
            )}

            {/* 5 Required Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void handleDownload('story')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#711B2B] text-white text-xs font-semibold hover:bg-[#4B101C] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download Instagram Story
              </button>
              <button
                type="button"
                onClick={() => void handleDownload('square')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#4B101C] text-white text-xs font-semibold hover:bg-[#711B2B] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download Square Post
              </button>
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                Share on WhatsApp
              </button>
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#711B2B]/25 bg-white text-[#711B2B] text-xs font-semibold hover:bg-[#FFF5E9] cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share Card
              </button>
              <button
                type="button"
                onClick={handleCreateAnother}
                className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#C7A36A] bg-white text-[#292323] text-xs font-semibold hover:bg-[#FFF5E9] cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-[#711B2B]" />
                Create Another Card
              </button>
            </div>

            {/* Honest Manual Instagram Upload Guide */}
            <div className="rounded-xl bg-white border border-[#711B2B]/15 p-3.5 text-xs text-[#292323]/80 space-y-1">
              <p className="font-semibold text-[#711B2B]">How to post on Instagram:</p>
              <p>
                Download your Instagram Story (1080×1920) or Square Post (1080×1080) above, open the Instagram app, select the saved PNG from your photo library, and mention{' '}
                <strong className="font-mono-num">{cardSettings.instagramUsername}</strong>!
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
