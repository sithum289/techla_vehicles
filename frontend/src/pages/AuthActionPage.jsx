import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch } from '../constants/api';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState('verifying');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setStatus('error');
      setMsg('Verification token is missing.');
      return;
    }
    apiFetch('/auth/verify-email', { method: 'POST', body: { token } })
      .then((res) => {
        setStatus('ok');
        setMsg(res.message || 'Email verified successfully!');
      })
      .catch((err) => {
        setStatus('error');
        setMsg(err.message || 'Verification failed.');
      });
  }, [params]);

  return (
    <div className="max-w-md mx-auto px-4 py-16 text-center">
      <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-8">
        {status === 'verifying' && <p className="text-sm text-slate-500">Verifying your email...</p>}
        {status === 'ok' && (
          <>
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
            <h1 className="font-heading font-bold text-xl mb-2">Email Verified</h1>
            <p className="text-sm text-slate-500 mb-6">{msg}</p>
            <Link to="/dashboard" className="px-5 py-2.5 rounded-xl bg-techla-600 text-white font-bold text-sm">Go to Dashboard</Link>
          </>
        )}
        {status === 'error' && (
          <>
            <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
            <h1 className="font-heading font-bold text-xl mb-2">Verification Failed</h1>
            <p className="text-sm text-slate-500 mb-6">{msg}</p>
            <Link to="/" className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm">Return Home</Link>
          </>
        )}
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: { token: params.get('token'), newPassword },
      });
      setMsg(res.message);
    } catch (e2) {
      setErr(e2.message || 'Reset failed');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <form onSubmit={handleSubmit} className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-8 space-y-4">
        <h1 className="font-heading font-extrabold text-2xl">Set New Password</h1>
        {msg && <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold">{msg}</div>}
        {err && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">{err}</div>}
        <input
          type="password"
          required
          minLength={6}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New password (min 6 characters)"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm"
        />
        <button type="submit" className="w-full py-2.5 rounded-xl bg-techla-600 text-white font-bold text-sm">
          Reset Password
        </button>
      </form>
    </div>
  );
}
