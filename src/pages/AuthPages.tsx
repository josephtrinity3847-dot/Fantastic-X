import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import type { UserProfile } from '../types';

export function LoginPage() {
  const { setSession, notify } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { token?: string; user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        notify(data.error || 'Sign in failed.', 'error');
        return;
      }
      setSession(data.token || null, data.user);
      notify(`Welcome back, ${data.user.name}`, 'success');
      navigate('/dashboard');
    } catch {
      notify('Network error during sign in.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <SeoHead title="Customer Login" description="Sign in to access your FANTASTIC X downloads, orders, and support tickets." />
      <div className="p-8 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-6">
        <div className="space-y-2">
          <BrandMark />
          <h1 className="font-display text-2xl font-semibold text-[#F4F4F8] pt-2">Customer Sign In</h1>
          <p className="text-xs text-[#A1A1AA]">
            Access your downloads library, Tebex order history, and support tickets.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#D4D4DF]">Email Address</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#D4D4DF]">Password</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between text-xs text-[#A1A1AA]">
          <Link to="/reset-password" className="hover:text-white">
            Forgot password?
          </Link>
          <Link to="/register" className="text-[#A78BFA] hover:text-white">
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { setSession, notify } = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [discordHandle, setDiscordHandle] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, email, discordHandle, password }),
      });
      const data = (await res.json()) as { token?: string; user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        notify(data.error || 'Registration failed.', 'error');
        return;
      }
      setSession(data.token || null, data.user);
      notify('Account created cleanly.', 'success');
      navigate('/dashboard');
    } catch {
      notify('Network error during registration.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <SeoHead title="Create Account" description="Register a FANTASTIC X customer account for downloads, license keys, and support." />
      <div className="p-8 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-6">
        <div className="space-y-2">
          <BrandMark />
          <h1 className="font-display text-2xl font-semibold text-[#F4F4F8] pt-2">Customer Registration</h1>
          <p className="text-xs text-[#A1A1AA]">
            Create your FANTASTIC X account to track purchases, wishlist items, and server licenses.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#D4D4DF]">Display Name / Server Owner *</span>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Apex Roleplay Lead"
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#D4D4DF]">Email Address *</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#D4D4DF]">Discord Handle (Optional)</span>
            <input
              type="text"
              value={discordHandle}
              onChange={(e) => setDiscordHandle(e.target.value)}
              placeholder="@username"
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#D4D4DF]">Password (min. 8 characters) *</span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="pt-2 border-t border-white/[0.07] text-center text-xs text-[#A1A1AA]">
          Already registered?{' '}
          <Link to="/login" className="text-[#A78BFA] hover:text-white">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PasswordResetPage() {
  const { notify } = useStore();
  const navigate = useNavigate();
  const [step, setStep] = useState<'request' | 'confirm'>('request');
  const [email, setEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/password-reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        notify(data.error || 'Could not request reset.', 'error');
        return;
      }
      notify(data.message || 'Reset queued.', 'info');
      setStep('confirm');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/password-reset/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, resetCode, newPassword }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        notify(data.error || 'Reset verification failed.', 'error');
        return;
      }
      notify(data.message || 'Password updated.', 'success');
      navigate('/login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <SeoHead title="Reset Password" description="Reset your FANTASTIC X customer account password." />
      <div className="p-8 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-6">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F4F4F8]">Reset Password</h1>
          <p className="text-xs text-[#A1A1AA] mt-1">
            {step === 'request'
              ? 'Request a password reset code for your account email.'
              : 'Enter the reset code and choose a new password.'}
          </p>
        </div>

        {step === 'request' ? (
          <form onSubmit={handleRequest} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#D4D4DF]">Account Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer"
            >
              {loading ? 'Sending...' : 'Request Reset Code'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#D4D4DF]">Reset Code</span>
              <input
                type="text"
                required
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                placeholder="8-character code"
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] font-mono uppercase"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#D4D4DF]">New Password (min. 8 characters)</span>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer"
            >
              {loading ? 'Updating...' : 'Confirm Password Reset'}
            </button>
          </form>
        )}

        <div className="flex justify-between text-xs text-[#A1A1AA] pt-2 border-t border-white/[0.07]">
          <button
            type="button"
            onClick={() => setStep(step === 'request' ? 'confirm' : 'request')}
            className="hover:text-white cursor-pointer"
          >
            {step === 'request' ? 'Already have a code?' : 'Back to email request'}
          </button>
          <Link to="/login" className="text-[#A78BFA] hover:text-white">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
