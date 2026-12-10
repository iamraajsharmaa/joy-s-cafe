import { useState, type FormEvent } from 'react';
import { Star } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { FeedbackEntry, PublicCafeSettings } from '../types';

interface FeedbackPageProps {
  settings: PublicCafeSettings;
  reviews: FeedbackEntry[];
  initialOrderNumber?: string;
  onSubmitted?: () => void;
}

function StarInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 border-b border-[#292323]/8">
      <span className="text-sm font-medium text-[#292323]">{label}</span>
      <div className="flex items-center gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`${label}: ${n} stars`}
            className="p-1 cursor-pointer"
          >
            <Star
              className={`w-5 h-5 transition-colors ${
                n <= value
                  ? 'fill-[#C7A36A] text-[#C7A36A]'
                  : 'text-[#292323]/25 hover:text-[#C7A36A]'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function FeedbackPage({
  settings,
  reviews,
  initialOrderNumber,
  onSubmitted,
}: FeedbackPageProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber || '');
  const [overallRating, setOverallRating] = useState(5);
  const [foodRating, setFoodRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [staffRating, setStaffRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/feedback', {
        method: 'POST',
        body: {
          customerName,
          customerPhone,
          orderNumber,
          overallRating,
          foodRating,
          serviceRating,
          staffRating,
          comment,
        },
      });
      setFeedbackMsg({ type: 'success', text: res.message });
      setComment('');
      setOrderNumber('');
      onSubmitted?.();
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit feedback.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Feedback Submission Form */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl border border-[#711B2B]/12 p-6 sm:p-8 space-y-4"
          >
            <div>
              <p className="text-xs font-semibold text-[#711B2B]">Your Experience</p>
              <h1 className="font-display text-3xl font-bold text-[#292323] mt-1">
                Leave Feedback
              </h1>
              <p className="text-sm text-[#292323]/70 mt-1">
                Tell us about your food, service, and visit to {settings.cafeName}. No sign-in required.
              </p>
            </div>

            {feedbackMsg && (
              <div
                className={`rounded-lg px-4 py-3 text-sm border ${
                  feedbackMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {feedbackMsg.text}
              </div>
            )}

            <div className="space-y-1">
              <StarInput label="Overall Rating" value={overallRating} onChange={setOverallRating} />
              <StarInput label="Food Quality" value={foodRating} onChange={setFoodRating} />
              <StarInput label="Service Speed" value={serviceRating} onChange={setServiceRating} />
              <StarInput label="Staff Behaviour" value={staffRating} onChange={setStaffRating} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs font-semibold text-[#292323]/80 mb-1">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm focus:outline-none focus:border-[#711B2B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#292323]/80 mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Optional 10-digit"
                  className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num focus:outline-none focus:border-[#711B2B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#292323]/80 mb-1">
                Order ID (Optional)
              </label>
              <input
                type="text"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g., JC-1001"
                className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num focus:outline-none focus:border-[#711B2B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#292323]/80 mb-1">
                Written Feedback
              </label>
              <textarea
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="What did you enjoy, or what can we make even better?"
                className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm focus:outline-none focus:border-[#711B2B]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </form>
        </div>

        {/* Approved Customer Reviews */}
        <div className="lg:col-span-7 space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#711B2B]">Verified Reviews</p>
            <h2 className="font-display text-3xl font-bold text-[#292323] mt-1">
              What Guests Say
            </h2>
          </div>

          {reviews.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-10 text-center">
              <p className="text-sm text-[#292323]/75">
                No approved reviews yet. Your review will appear here once approved by the cafe team.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="bg-white rounded-xl border border-[#711B2B]/12 p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-[#292323]">{rev.customerName}</h3>
                      <p className="text-xs text-[#292323]/60 mt-0.5">
                        Food {rev.foodRating}/5 · Service {rev.serviceRating}/5 · Staff{' '}
                        {rev.staffRating}/5
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`w-4 h-4 ${
                            idx < rev.overallRating
                              ? 'fill-[#C7A36A] text-[#C7A36A]'
                              : 'text-[#292323]/20'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {rev.comment && (
                    <p className="mt-3 text-sm text-[#292323]/85 leading-relaxed">
                      {rev.comment}
                    </p>
                  )}
                  {rev.adminReply && (
                    <div className="mt-4 rounded-lg bg-[#FFF5E9] border border-[#711B2B]/10 p-3 text-xs text-[#4B101C]">
                      <span className="font-semibold">Reply from {settings.cafeName}: </span>
                      {rev.adminReply}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
