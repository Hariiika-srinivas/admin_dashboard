import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';

interface PortalAccessCardProps {
  signingIn: boolean;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (email: string, password: string, displayName: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onForgotPassword: (email: string) => Promise<void>;
}

export function PortalAccessCard({
  signingIn,
  onEmailSignIn,
  onEmailSignUp,
  onGoogleSignIn,
  onForgotPassword,
}: PortalAccessCardProps) {
  const [view, setView] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setLocalError('Please enter your authorized administrator email address.');
      return;
    }
    if (!password || password.length < 6) {
      setLocalError('Please enter your password (at least 6 characters).');
      return;
    }
    await onEmailSignIn(cleanEmail, password);
  };

  const handleSignUp = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setLocalError('Please enter an authorized administrator email address.');
      return;
    }
    if (displayName.trim().length < 2) {
      setLocalError('Please enter your full name.');
      return;
    }
    if (!password || password.length < 6) {
      setLocalError('Choose a strong password with at least 6 characters.');
      return;
    }
    await onEmailSignUp(cleanEmail, password, displayName.trim());
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetSent(false);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setLocalError('Please enter your administrator email address.');
      return;
    }
    setSendingReset(true);
    try {
      await onForgotPassword(cleanEmail);
      setResetSent(true);
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-6 sm:p-8 shadow-2xl shadow-black/40">
      {view === 'signin' && (
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-400">
              <ShieldCheck className="w-4 h-4" />
              Protected Administrator Access
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Admin Sign In
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Sign in with your verified administrator email to manage students, faculty, timetables, and attendance across all portals.
            </p>
          </div>

          {localError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200">
              {localError}
            </div>
          )}

          <form onSubmit={(e) => void handleSignIn(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-email-input" className="block text-xs font-medium text-slate-300">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-email-input"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@college.edu"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setLocalError(null);
                  }}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl bg-[#0B1325] border border-slate-700 focus:border-blue-500 focus:outline-none text-sm text-white placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="admin-password-input" className="block text-xs font-medium text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setView('forgot');
                    setLocalError(null);
                    setResetSent(false);
                  }}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-password-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setLocalError(null);
                  }}
                  className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl bg-[#0B1325] border border-slate-700 focus:border-blue-500 focus:outline-none text-sm text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={signingIn}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {signingIn && <Loader2 className="w-4 h-4 animate-spin" />}
              {signingIn ? 'Signing in...' : 'Sign In to Admin Portal'}
            </button>
          </form>

          <div className="relative flex items-center gap-3 text-[11px] text-slate-500">
            <div className="h-px flex-1 bg-slate-800" />
            <span>or</span>
            <div className="h-px flex-1 bg-slate-800" />
          </div>

          <button
            type="button"
            disabled={signingIn}
            onClick={() => void onGoogleSignIn()}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 disabled:opacity-60 text-slate-100 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            Continue with Google
          </button>

          <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-400">
            <span>First time setting up your admin email?</span>
            <button
              type="button"
              onClick={() => {
                setView('signup');
                setLocalError(null);
              }}
              className="font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
            >
              First-Time Setup
            </button>
          </div>
        </div>
      )}

      {view === 'signup' && (
        <div className="space-y-6">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setView('signin');
                setLocalError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </button>
            <div className="flex items-center gap-2 pt-1 text-blue-400">
              <UserPlus className="w-4 h-4" />
              <span className="text-xs font-medium">Authorized Admin Setup</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Create Admin Login
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Only authorized administrator emails can access the console after email verification.
            </p>
          </div>

          {localError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200">
              {localError}
            </div>
          )}

          <form onSubmit={(e) => void handleSignUp(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-signup-name" className="block text-xs font-medium text-slate-300">
                Full Name
              </label>
              <input
                id="admin-signup-name"
                type="text"
                placeholder="Administrator Name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B1325] border border-slate-700 focus:border-blue-500 focus:outline-none text-sm text-white placeholder:text-slate-500"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="admin-signup-email" className="block text-xs font-medium text-slate-300">
                Authorized Admin Email
              </label>
              <input
                id="admin-signup-email"
                type="email"
                placeholder="admin@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B1325] border border-slate-700 focus:border-blue-500 focus:outline-none text-sm text-white placeholder:text-slate-500"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="admin-signup-password" className="block text-xs font-medium text-slate-300">
                Create Password
              </label>
              <input
                id="admin-signup-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B1325] border border-slate-700 focus:border-blue-500 focus:outline-none text-sm text-white placeholder:text-slate-500"
              />
            </div>
            <button
              type="submit"
              disabled={signingIn}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {signingIn && <Loader2 className="w-4 h-4 animate-spin" />}
              Create &amp; Send Verification Link
            </button>
          </form>
        </div>
      )}

      {view === 'forgot' && (
        <div className="space-y-6">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setView('signin');
                setLocalError(null);
                setResetSent(false);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </button>
            <div className="flex items-center gap-2 pt-1 text-blue-400">
              <KeyRound className="w-4 h-4" />
              <span className="text-xs font-medium">Password Recovery</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Forgot Password
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Enter your administrator email address to receive a password reset link.
            </p>
          </div>

          {localError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200">
              {localError}
            </div>
          )}

          {resetSent && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-200">
              Password reset link requested. Check your inbox and Spam/Junk folder.
            </div>
          )}

          <form onSubmit={(e) => void handleReset(e)} className="space-y-4">
            <input
              type="email"
              placeholder="admin@college.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B1325] border border-slate-700 focus:border-blue-500 focus:outline-none text-sm text-white placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={sendingReset}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {sendingReset && <Loader2 className="w-4 h-4 animate-spin" />}
              Send Reset Link
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
