import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AdminSession, PageRoute } from '../types';

interface AdminLoginPageProps {
  cafeName: string;
  logoUrl: string;
  onLoginSuccess: (session: AdminSession) => void;
  onNavigate: (page: PageRoute) => void;
}

export function AdminLoginPage({
  cafeName,
  logoUrl,
  onLoginSuccess,
  onNavigate,
}: AdminLoginPageProps) {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const [ownerName, setOwnerName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<{ needsSetup: boolean }>('/api/admin/auth/status')
      .then((res) => {
        setNeedsSetup(res.needsSetup);
      })
      .catch(() => {
        setNeedsSetup(false);
      })
      .finally(() => {
        setCheckingStatus(false);
      });
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedOwner = ownerName.trim();
    if (trimmedOwner.length < 2) {
      setError('Please enter your Owner Name (at least 2 characters).');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    if (needsSetup) {
      if (password.length < 6) {
        setError('Please choose a password with at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match. Please re-enter carefully.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const res = await apiRequest<{
        token: string;
        admin: { id: number; displayName: string; username: string; email: string };
      }>(endpoint, {
        method: 'POST',
        body: {
          ownerName: trimmedOwner,
          password,
        },
      });

      onLoginSuccess({
        token: res.token,
        ...res.admin,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#711B2B]/15 shadow-lg overflow-hidden">
        <div className="bg-[#4B101C] text-white px-7 py-6 text-center space-y-2">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={cafeName}
              className="w-12 h-12 rounded-xl object-cover mx-auto border border-[#C7A36A]/40"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-[#711B2B] border border-[#C7A36A]/40 mx-auto flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-[#C7A36A]" />
            </div>
          )}
          <h1 className="font-display text-2xl font-bold">{cafeName} Admin</h1>
          <p className="text-xs text-[#FFF5E9]/80">
            {needsSetup
              ? 'First-Time Owner Setup · Create Your Admin Credentials'
              : 'Owner Portal · Sign in with Owner Name & Password'}
          </p>
        </div>

        <div className="p-7 space-y-5">
          {checkingStatus ? (
            <p className="text-center text-sm text-[#292323]/65 py-6">
              Checking admin portal status...
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {needsSetup && (
                <div className="rounded-lg bg-[#FFF5E9] border border-[#C7A36A]/50 px-4 py-3 text-xs text-[#4B101C] space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#711B2B]" />
                    Set Up Cafe Owner Credentials
                  </p>
                  <p>
                    Choose your Owner Name and Password below to lock and protect the admin
                    dashboard. You can update these anytime from Owner Account Settings.
                  </p>
                </div>
              )}

              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs sm:text-sm text-red-900">
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-owner-name"
                  className="block text-xs font-semibold text-[#292323]/85 mb-1.5"
                >
                  Owner Name *
                </label>
                <input
                  id="admin-owner-name"
                  type="text"
                  required
                  autoComplete="username"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Enter Owner Name"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/25 text-sm focus:outline-none focus:border-[#711B2B]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold text-[#292323]/85 mb-1.5"
                >
                  Password *
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={needsSetup ? 'Create password (min 6 characters)' : 'Enter password'}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-[#711B2B]/25 text-sm focus:outline-none focus:border-[#711B2B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#292323]/55 hover:text-[#711B2B] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {needsSetup && (
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-xs font-semibold text-[#292323]/85 mb-1.5"
                  >
                    Confirm Password *
                  </label>
                  <input
                    id="admin-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#711B2B]/25 text-sm focus:outline-none focus:border-[#711B2B]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {submitting
                  ? needsSetup
                    ? 'Creating Owner Account...'
                    : 'Signing In...'
                  : needsSetup
                    ? 'Create Owner Account & Open Dashboard'
                    : 'Login to Admin Dashboard'}
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-[#292323]/10 text-center">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#711B2B] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Customer Website
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
