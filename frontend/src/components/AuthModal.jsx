import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  Phone,
  Store,
  MapPin,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../constants/api';
import { SRI_LANKA_DISTRICTS } from '../utils/formatters';
import TechlaLogo from './TechlaLogo';

export default function AuthModal() {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    authModalMode,
    setAuthModalMode,
    login,
    register,
    loginWithGoogle,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [nicNumber, setNicNumber] = useState('');
  const [acceptedResponsibility, setAcceptedResponsibility] = useState(true);
  const [district, setDistrict] = useState('Colombo');
  const [accountType, setAccountType] = useState('INDIVIDUAL');
  const [businessName, setBusinessName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const googleBtnRef = useRef(null);

  useEffect(() => {
    setError('');
    setSuccess('');
  }, [authModalMode, isAuthModalOpen]);

  useEffect(() => {
    if (!isAuthModalOpen || authModalMode === 'forgot') return;
    let cancelled = false;
    apiFetch('/auth/google-config')
      .then((cfg) => {
        if (cancelled || !cfg.clientId || !window.google?.accounts?.id || !googleBtnRef.current) return;
        window.google.accounts.id.initialize({
          client_id: cfg.clientId,
          callback: async (response) => {
            try {
              setSubmitting(true);
              setError('');
              await loginWithGoogle(response.credential);
            } catch (err) {
              setError(err.message || 'Google sign-in failed');
            } finally {
              setSubmitting(false);
            }
          },
        });
        googleBtnRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          width: 340,
          text: authModalMode === 'register' ? 'signup_with' : 'signin_with',
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthModalOpen, authModalMode, loginWithGoogle]);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      if (authModalMode === 'login') {
        await login(email, password);
      } else if (authModalMode === 'register') {
        if (!acceptedResponsibility) {
          setError('Please confirm that your NIC and vehicle details are genuine.');
          setSubmitting(false);
          return;
        }
        await register({
          email,
          password,
          name,
          phone,
          nicNumber,
          district,
          accountType,
          businessName: accountType === 'DEALER' ? businessName : undefined,
          businessAddress: accountType === 'DEALER' ? businessAddress : undefined,
        });
      } else if (authModalMode === 'forgot') {
        const res = await apiFetch('/auth/forgot-password', {
          method: 'POST',
          body: { email },
        });
        setSuccess(res.message || 'Password reset instructions sent.');
      }
    } catch (err) {
      setError(err.message || 'Action failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-md bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy shadow-2xl p-6 sm:p-7 my-4 sm:my-6 max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={() => setIsAuthModalOpen(false)}
          className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-5">
          <TechlaLogo className="w-8 h-8" />
          <div>
            <h2 className="font-heading font-extrabold text-xl text-slate-900 dark:text-white">
              {authModalMode === 'login' && 'Sign in to Techla Vehicles'}
              {authModalMode === 'register' && 'Create your account'}
              {authModalMode === 'forgot' && 'Reset your password'}
            </h2>
            <p className="text-xs text-slate-500">Buy, sell &amp; manage vehicles across Sri Lanka</p>
          </div>
        </div>

        {/* Mode Switch Tabs */}
        {authModalMode !== 'forgot' && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 mb-5">
            <button
              type="button"
              onClick={() => setAuthModalMode('login')}
              className={`py-2 rounded-lg text-sm font-semibold transition ${
                authModalMode === 'login'
                  ? 'bg-white dark:bg-cardNavy text-techla-600 shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setAuthModalMode('register')}
              className={`py-2 rounded-lg text-sm font-semibold transition ${
                authModalMode === 'register'
                  ? 'bg-white dark:bg-cardNavy text-techla-600 shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              Register
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {authModalMode === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAccountType('INDIVIDUAL')}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                    accountType === 'INDIVIDUAL'
                      ? 'border-techla-500 bg-techla-50 dark:bg-techla-900/30 text-techla-600'
                      : 'border-slate-200 dark:border-borderNavy text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <User className="w-3.5 h-3.5" /> Individual Seller
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType('DEALER')}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                    accountType === 'DEALER'
                      ? 'border-techla-500 bg-techla-50 dark:bg-techla-900/30 text-techla-600'
                      : 'border-slate-200 dark:border-borderNavy text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" /> Vehicle Dealer
                </button>
              </div>

              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name (as per NIC)"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-techla-500"
                />
              </div>

              <div>
                <div className="relative">
                  <CreditCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={nicNumber}
                    onChange={(e) => setNicNumber(e.target.value.toUpperCase())}
                    placeholder="Sri Lankan NIC (e.g. 951234567V / 199512345678)"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm uppercase focus:outline-none focus:border-techla-500"
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  Kept strictly private — used only for seller accountability &amp; fraud prevention.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="077 123 4567"
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-techla-500"
                  />
                </div>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-techla-500"
                  >
                    {SRI_LANKA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              {accountType === 'DEALER' && (
                <div className="space-y-2.5 p-3 rounded-xl bg-techla-50/60 dark:bg-techla-950/30 border border-techla-200 dark:border-techla-800/50">
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Dealer / Car Sale Business Name"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-borderNavy bg-white dark:bg-slate-900 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={businessAddress}
                    onChange={(e) => setBusinessAddress(e.target.value)}
                    placeholder="Showroom / Business Address"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-borderNavy bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              )}
            </>
          )}

          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-techla-500"
            />
          </div>

          {authModalMode !== 'forgot' && (
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 characters)"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-techla-500"
              />
            </div>
          )}

          {authModalMode === 'login' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setAuthModalMode('forgot')}
                className="text-xs font-medium text-techla-600 hover:underline"
              >
                Forgot password?
              </button>
            </div>
          )}

          {authModalMode === 'register' && (
            <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedResponsibility}
                onChange={(e) => setAcceptedResponsibility(e.target.checked)}
                className="mt-0.5 rounded"
              />
              <span>
                I confirm my NIC number and vehicle details are genuine, and I take full legal responsibility for my listings on Techla Vehicles.
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-techla-600 to-techla-500 hover:from-techla-700 hover:to-techla-600 text-white font-bold text-sm shadow-lg shadow-techla-500/25 disabled:opacity-60 transition"
          >
            {submitting
              ? 'Please wait...'
              : authModalMode === 'login'
              ? 'Sign In'
              : authModalMode === 'register'
              ? 'Create Account'
              : 'Send Reset Link'}
          </button>

          {authModalMode === 'forgot' && (
            <button
              type="button"
              onClick={() => setAuthModalMode('login')}
              className="w-full text-center text-xs text-slate-500 hover:text-techla-600 pt-1"
            >
              Back to Login
            </button>
          )}
        </form>

        {authModalMode !== 'forgot' && (
          <div className="mt-5">
            <div className="relative flex items-center justify-center mb-4">
              <div className="border-t border-slate-200 dark:border-borderNavy w-full" />
              <span className="px-3 text-xs text-slate-400 bg-white dark:bg-cardNavy shrink-0">or continue with</span>
              <div className="border-t border-slate-200 dark:border-borderNavy w-full" />
            </div>
            <div ref={googleBtnRef} className="flex justify-center min-h-[42px]" />
          </div>
        )}
      </div>
    </div>
  );
}
