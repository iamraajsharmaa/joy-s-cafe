import { useState, type FormEvent } from 'react';
import { Clock, MapPin, MessageCircle, Navigation, Phone, Send } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { PublicCafeSettings } from '../types';
import { CafeMap } from '../components/CafeMap';

interface ContactPageProps {
  settings: PublicCafeSettings;
}

export function ContactPage({ settings }: ContactPageProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/contact', {
        method: 'POST',
        body: { name, phone, email, message },
      });
      setStatusMessage({ type: 'success', text: res.message });
      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send message.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappDigits = settings.whatsappNumber.replace(/\D/g, '');
  const whatsappUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits.length === 10 ? `91${whatsappDigits}` : whatsappDigits}`
    : '';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold text-[#711B2B]">Get In Touch</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#292323] mt-1">
          Contact {settings.cafeName}
        </h1>
        <p className="mt-2 text-sm text-[#292323]/75">
          Questions about group dining, takeaway orders, or menu options? Reach out directly or visit us.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Cafe Info + Map */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white rounded-xl border border-[#711B2B]/12 p-6 space-y-5">
            <h2 className="font-display text-2xl font-bold text-[#292323]">
              {settings.cafeName}
            </h2>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-[#711B2B] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#292323]">Opening Hours</p>
                  <p className="text-[#292323]/75">{settings.openingHours}</p>
                  <p className="text-xs text-[#711B2B] mt-1">
                    Snack&apos;s &amp; More: {settings.snacksTiming}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#711B2B] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#292323]">Location</p>
                  <p className="text-[#292323]/75">
                    {settings.address || 'Located via Google Maps pin'}
                  </p>
                </div>
              </div>

              {settings.contactNumber && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-[#711B2B] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#292323]">Contact Number</p>
                    <a
                      href={`tel:${settings.contactNumber}`}
                      className="text-[#711B2B] font-mono-num hover:underline"
                    >
                      {settings.contactNumber}
                    </a>
                  </div>
                </div>
              )}

              {settings.whatsappNumber && (
                <div className="flex items-start gap-3">
                  <MessageCircle className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#292323]">WhatsApp Number</p>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-700 font-mono-num hover:underline"
                    >
                      {settings.whatsappNumber}
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <a
                href={settings.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] transition-colors"
              >
                <Navigation className="w-4 h-4" />
                Get Directions
              </a>
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Chat on WhatsApp
                </a>
              )}
            </div>
          </div>

          <CafeMap
            cafeName={settings.cafeName}
            googleMapsUrl={settings.googleMapsUrl}
            openingHours={settings.openingHours}
          />
        </div>

        {/* Right: Contact Form */}
        <div className="lg:col-span-6">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl border border-[#711B2B]/12 p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-[#292323]">
                Send Us a Message
              </h2>
              <p className="text-sm text-[#292323]/70 mt-1">
                Leave your contact details and message below. No sign-in needed.
              </p>
            </div>

            {statusMessage && (
              <div
                className={`rounded-lg px-4 py-3 text-sm border ${
                  statusMessage.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {statusMessage.text}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#292323]/80 mb-1.5">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/20 text-sm focus:outline-none focus:border-[#711B2B]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#292323]/80 mb-1.5">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num focus:outline-none focus:border-[#711B2B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#292323]/80 mb-1.5">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/20 text-sm focus:outline-none focus:border-[#711B2B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#292323]/80 mb-1.5">
                Message *
              </label>
              <textarea
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="How can we help you?"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/20 text-sm focus:outline-none focus:border-[#711B2B]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Sending...' : 'Send Message'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
