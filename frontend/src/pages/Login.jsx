import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Activity, Check, Eye, EyeOff, Info, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Field, Input, Panel } from '../components/ui';

const FEATURES = [
  'Real-time player auctions',
  'Live scores & match centre',
  'Team management & squads',
  'Deep player statistics',
];

const DEMO = [
  { label: 'Administrator', email: 'admin@sports.io', password: 'admin123' },
  { label: 'Team Manager', email: 'manager@sports.io', password: 'manager123' },
  { label: 'Player', email: 'player@sports.io', password: 'player123' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const redirect = searchParams.get('redirect') || '';
  const expired = searchParams.get('expired') === '1';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Already signed in → bounce back into the app.
  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirect || '/', { replace: true });
    }
  }, [isAuthenticated, navigate, redirect]);

  const fillDemo = (entry) => {
    setEmail(entry.email);
    setPassword(entry.password);
    setErrors({});
    setFormError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!EMAIL_RE.test(email)) nextErrors.email = 'Enter a valid email address';
    if (password.length < 6) nextErrors.password = 'Password must be at least 6 characters';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    setFormError('');
    try {
      await login(email, password);
      toast.success('Signed in successfully');
      navigate(redirect || '/', { replace: true });
    } catch (err) {
      const message = err?.message || 'Unable to sign in. Please try again.';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 py-2 lg:grid-cols-2 lg:items-center">
      {/* Branding panel */}
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand/25 via-navy-900 to-navy-950 p-8 ring-1 ring-white/10 sm:p-10">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand/20 blur-3xl" aria-hidden />
        <div className="absolute -bottom-20 -left-10 h-52 w-52 rounded-full bg-accent/10 blur-3xl" aria-hidden />

        <div className="relative">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand to-accent text-white shadow-[0_14px_40px_-12px_rgba(37,99,235,0.9)]">
            <Activity size={26} />
          </span>

          <h1 className="mt-6 font-display text-4xl font-bold uppercase tracking-wide text-white sm:text-5xl">
            League Control Room
          </h1>
          <p className="mt-3 max-w-md text-sm text-slate-300">
            Sign in to orchestrate auctions, track live scores and manage every team across the SportsHub league.
          </p>

          <ul className="mt-8 space-y-3">
            {FEATURES.map((feature) => (
              <li key={feature} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-pitch/20 text-green-300 ring-1 ring-pitch/40">
                  <Check size={14} />
                </span>
                {feature}
              </li>
            ))}
          </ul>

          <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-glow">Season 2026 · Live data</p>
        </div>
      </div>

      {/* Login form */}
      <Panel className="p-6 sm:p-8">
        <div className="mx-auto w-full max-w-md">
          <h2 className="font-display text-2xl font-bold uppercase text-white">Sign in</h2>
          <p className="mt-1 text-sm text-slate-400">Access the administrator control centre.</p>

          {expired ? (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-brand/40 bg-brand/10 px-4 py-3 text-sm text-blue-100">
              <Info size={16} className="mt-0.5 shrink-0" />
              <p>Your session expired, please sign in again.</p>
            </div>
          ) : null}

          {formError ? (
            <div className="mt-5 rounded-xl border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-red-100">
              {formError}
            </div>
          ) : null}

          <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            <Field label="Email" required error={errors.email}>
              <div className="relative">
                <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <Input
                  type="email"
                  className="pl-10"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@sports.io"
                  autoComplete="email"
                />
              </div>
            </Field>

            <Field label="Password" required error={errors.password}>
              <div className="relative">
                <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <Input
                  type={showPassword ? 'text' : 'password'}
                  className="pl-10 pr-11"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>

            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => setShowDemo((v) => !v)}
              className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-300 transition hover:border-brand/40 hover:bg-brand/10"
            >
              <span>Demo credentials</span>
              <Info size={14} />
            </button>

            {showDemo ? (
              <div className="mt-2 space-y-2">
                {DEMO.map((entry) => (
                  <div
                    key={entry.email}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">
                        {entry.email} / {entry.password}
                      </p>
                      <p className="text-[11px] text-slate-400">{entry.label}</p>
                    </div>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => fillDemo(entry)}>
                      Use
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            <Link to="/" className="text-brand-glow hover:underline">
              Back to dashboard
            </Link>
          </p>
        </div>
      </Panel>
    </div>
  );
}
