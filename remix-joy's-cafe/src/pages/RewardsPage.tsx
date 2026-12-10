import { useState, type FormEvent } from 'react';
import { Award, Gift, History, Search } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { PageRoute, PublicCafeSettings } from '../types';

interface RewardsPageProps {
  settings: PublicCafeSettings;
  onNavigate: (page: PageRoute) => void;
}

interface LoyaltyTransaction {
  id: number;
  pointsDelta: number;
  type: string;
  description: string;
  createdAt: string;
}

interface CustomerPointsData {
  name: string;
  pointsBalance: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  transactions: LoyaltyTransaction[];
}

export function RewardsPage({ settings, onNavigate }: RewardsPageProps) {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [pointsData, setPointsData] = useState<CustomerPointsData | null>(null);

  const handleCheckPoints = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const orderNum = orderNumber.trim().toUpperCase();
    const phoneDigits = phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (!orderNum || !/^[6-9]\d{9}$/.test(phoneDigits)) {
      setError('Enter any recent Order ID (e.g., JC-1001) and your 10-digit mobile number.');
      return;
    }

    setChecking(true);
    try {
      const res = await apiRequest<{ customerPoints: CustomerPointsData | null }>(
        `/api/orders/track/${encodeURIComponent(orderNum)}?phone=${encodeURIComponent(phoneDigits)}`,
      );
      if (!res.customerPoints) {
        setError('No loyalty balance found for that order.');
        setPointsData(null);
      } else {
        setPointsData(res.customerPoints);
      }
    } catch (err) {
      setPointsData(null);
      setError(
        err instanceof Error
          ? err.message
          : 'No order found matching that Order ID and mobile number.',
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="bg-[#711B2B] text-white rounded-2xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-semibold text-[#C7A36A] tracking-wide">
            {settings.cafeName} Loyalty Program
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold">
            Earn Points Every Time You Dine
          </h1>
          <p className="text-sm sm:text-base text-[#FFF5E9]/85 leading-relaxed max-w-xl">
            Earn <span className="font-semibold text-white">{settings.loyaltyPointsPerUnit} point</span> for every{' '}
            <span className="font-mono-num font-semibold text-white">
              ₹{settings.loyaltyEarnPerRupees}
            </span>{' '}
            of completed and paid orders. Points are credited automatically to your mobile number once
            your Pay at Counter bill is confirmed — no account signup needed!
          </p>
        </div>

        <div className="lg:col-span-5 bg-white/10 rounded-xl p-6 border border-white/15">
          {pointsData ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#FFF5E9]/85">
                  Rewards Balance for <strong className="text-white">{pointsData.name}</strong>
                </p>
                <button
                  type="button"
                  onClick={() => setPointsData(null)}
                  className="text-xs underline text-[#C7A36A] cursor-pointer"
                >
                  Check Another
                </button>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono-num text-4xl font-bold text-[#C7A36A]">
                  {pointsData.pointsBalance}
                </span>
                <span className="text-sm text-[#FFF5E9]">Available Points</span>
              </div>
              <div className="flex gap-6 text-xs text-[#FFF5E9]/80 pt-2 border-t border-white/15">
                <span>Earned: {pointsData.lifetimeEarned} pts</span>
                <span>Redeemed: {pointsData.lifetimeRedeemed} pts</span>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCheckPoints} className="space-y-3">
              <p className="text-xs font-semibold text-[#C7A36A]">
                Check Your Points (No Login Needed)
              </p>
              {error && (
                <p className="text-xs text-red-100 bg-red-900/50 rounded px-2.5 py-1.5">{error}</p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="Order ID (JC-1001)"
                  className="px-3 py-2 rounded-lg bg-white text-[#292323] text-xs font-mono-num uppercase"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit Mobile"
                  className="px-3 py-2 rounded-lg bg-white text-[#292323] text-xs font-mono-num"
                />
              </div>
              <button
                type="submit"
                disabled={checking}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C7A36A] text-[#292323] text-xs font-bold hover:bg-[#D4B47E] cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                {checking ? 'Checking...' : 'Check Loyalty Points'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Configurable Rewards */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#711B2B]">Redeemable Treats</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#292323] mt-1">
              Available Cafe Rewards
            </h2>
            <p className="text-xs text-[#292323]/70 mt-1">
              Minimum {settings.loyaltyMinRedeemPoints} points required. Show your points balance at the counter to redeem!
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className="px-4 py-2 rounded-lg bg-[#711B2B] text-white text-xs font-semibold hover:bg-[#4B101C] cursor-pointer"
          >
            Order &amp; Earn Points
          </button>
        </div>

        {settings.loyaltyRewards.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#711B2B]/12 p-8 text-center text-sm text-[#292323]/70">
            No active rewards are configured right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {settings.loyaltyRewards.map((reward) => {
              const unlocked =
                pointsData !== null &&
                pointsData.pointsBalance >= reward.pointsRequired &&
                pointsData.pointsBalance >= settings.loyaltyMinRedeemPoints;
              return (
                <div
                  key={reward.id}
                  className="bg-white rounded-xl border border-[#711B2B]/12 p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <Gift className="w-5 h-5 text-[#711B2B]" />
                      <span className="font-mono-num text-xs font-semibold text-[#711B2B]">
                        {reward.pointsRequired} pts
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[#292323]">
                      {reward.title}
                    </h3>
                    <p className="text-sm text-[#292323]/75 mt-2">{reward.description}</p>
                  </div>
                  <div className="mt-5 pt-3 border-t border-[#292323]/8 flex items-center justify-between text-xs">
                    <span className="font-mono-num font-semibold text-emerald-700">
                      Save ₹{reward.discountAmount}
                    </span>
                    <span className={unlocked ? 'text-[#711B2B] font-semibold' : 'text-[#292323]/55'}>
                      {pointsData
                        ? unlocked
                          ? 'Unlocked — Redeem at Counter'
                          : 'Keep earning'
                        : 'Redeem at Counter'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Transaction Ledger */}
      {pointsData && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[#711B2B]" />
            <h2 className="font-display text-2xl font-bold text-[#292323]">
              Loyalty Points History
            </h2>
          </div>

          {pointsData.transactions.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-8 text-center text-sm text-[#292323]/70">
              <Award className="w-8 h-8 text-[#711B2B]/40 mx-auto mb-2" />
              No points transactions yet. Complete and pay for an order at the counter to earn points!
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-[#711B2B]/12 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#292323]/10 text-xs text-[#292323]/65">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#292323]/8">
                  {pointsData.transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-3 px-4 text-xs text-[#292323]/70 whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-xs capitalize">{tx.type.replace('_', ' ')}</td>
                      <td className="py-3 px-4">{tx.description}</td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num font-semibold ${
                          tx.pointsDelta >= 0 ? 'text-emerald-700' : 'text-[#711B2B]'
                        }`}
                      >
                        {tx.pointsDelta >= 0 ? `+${tx.pointsDelta}` : tx.pointsDelta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
