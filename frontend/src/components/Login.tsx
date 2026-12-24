import { useState } from 'react';
import {
  AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, LockKeyhole,
  Mail, Satellite, ShieldCheck, Sparkles, User,
} from 'lucide-react';
import { config } from '../config';
import { useApp } from '../store/AppContext';
import { Button, Input, cx } from './ui';
import { friendlyError } from '../lib/errors';
import logo from '../assets/logo.svg';
import hero from '../assets/login-hero.svg';

type Mode = 'signin' | 'signup' | 'reset';

const INPUT_ICON = 'pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400';
const EYE_BTN = 'absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-navy-900 dark:hover:bg-white/10 dark:hover:text-white';

const FEATURES = [
  { icon: <Satellite size={17} />, title: 'Live GPS & ETA', text: 'Throttled bus pings on a live map with route-relative arrival estimates.' },
  { icon: <Sparkles size={17} />, title: 'AI incident triage', text: 'Reports are classified by an edge function with a transparent rule fallback.' },
  { icon: <ShieldCheck size={17} />, title: 'Role-based privacy', text: 'Parents see only their children; drivers see only their assigned trips.' },
];

export default function Login() {
  const { signIn, signUp, resetPassword } = useApp();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const switchMode = (next: Mode) => {
    setMode(next); setError(null); setInfo(null); setPassword(''); setShowPw(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setInfo(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setError('Enter a valid email address.');
    if (mode === 'reset') {
      setBusy(true);
      try {
        await resetPassword(cleanEmail);
        setInfo('If an account exists for that email, a reset link is on its way. Open the link to choose a new password.');
      } catch (err) { setError(friendlyError(err, 'Could not send the reset email.')); }
      finally { setBusy(false); }
      return;
    }
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (mode === 'signup' && fullName.trim().length < 2) return setError('Enter your full name.');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const hasSession = await signUp(cleanEmail, password, fullName.trim());
        if (!hasSession) {
          setInfo('Account created. Check your inbox to confirm your email, then sign in.');
          setMode('signin'); setPassword('');
        }
      } else {
        await signIn(cleanEmail, password);
      }
    } catch (err) {
      setError(friendlyError(err, 'Authentication failed. Please try again.'));
    } finally { setBusy(false); }
  };

  return (
    <div className="app-bg min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* ------------------------------- Brand panel ------------------------------ */}
      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-navy-950 p-10 text-white lg:flex xl:p-14 lg:rounded-r-[2.5rem]">
        <img src={hero} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-95" />
        <div className="absolute inset-0 bg-gradient-to-br from-navy-950 via-navy-950/80 to-navy-950/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-navy-950/70" />
        <div className="pointer-events-none absolute -left-24 top-1/3 h-80 w-80 animate-drift rounded-full bg-brand-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-10 h-72 w-72 animate-drift-slow rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-grid-light opacity-50" />

        <div className="relative flex items-center gap-3">
          <img src={logo} alt="SafeRoute AI logo" className="h-11 w-11 rounded-2xl shadow-glow" />
          <div>
            <p className="font-display text-lg font-extrabold leading-none tracking-tight">SafeRoute <span className="text-gradient">AI</span></p>
            <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">Intelligent school bus safety</p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-semibold text-emerald-200">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Live platform
          </span>
        </div>

        <div className="relative max-w-xl py-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/30 bg-brand-500/10 px-3 py-1.5 text-[11px] font-semibold text-blue-200 backdrop-blur">
            <Sparkles size={13} /> AI-assisted transit safety platform
          </span>
          <h1 className="font-display mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight xl:text-5xl">
            Every child accounted for.<br />
            <span className="text-gradient">Every mile monitored.</span>
          </h1>
          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-slate-300">
            Real-time GPS tracking, predictive arrival estimates, route deviation alerts and incident intelligence — one unified workspace for schools, drivers and parents.
          </p>

          <div className="mt-8 space-y-3">
            {FEATURES.map(f => (
              <div key={f.title} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 backdrop-blur-md transition hover:border-white/20 hover:bg-white/[0.08]">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500/30 to-cyan-400/20 text-blue-200 ring-1 ring-inset ring-white/10">{f.icon}</span>
                <div>
                  <p className="text-sm font-bold">{f.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500">
          <span>© {new Date().getFullYear()} SafeRoute AI · School transportation safety</span>
          <span className="inline-flex items-center gap-1.5"><ShieldCheck size={13} className="text-emerald-400" /> Protected by PostgreSQL RLS</span>
        </div>
      </section>

      {/* --------------------------------- Form --------------------------------- */}
      <section className="flex min-h-screen items-center justify-center px-5 py-8 sm:px-8">
        <div className="w-full max-w-[420px]">
          {/* Mobile hero */}
          <div className="mb-7 lg:hidden">
            <div className="flex items-center gap-2.5">
              <img src={logo} alt="SafeRoute AI logo" className="h-10 w-10 rounded-2xl shadow-lg" />
              <div>
                <p className="font-display text-lg font-extrabold leading-none tracking-tight text-navy-900 dark:text-white">SafeRoute <span className="bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">AI</span></p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">School transit safety</p>
              </div>
            </div>
            <div className="relative mt-5 h-36 overflow-hidden rounded-3xl border border-navy-700/50 shadow-lift">
              <img src={hero} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/75 to-navy-950/20" />
              <div className="relative flex h-full flex-col justify-end p-4">
                <p className="font-display max-w-[240px] text-lg font-extrabold leading-tight text-white">Every child accounted for. Every mile monitored.</p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white/85 p-6 shadow-soft backdrop-blur-xl sm:p-8 dark:border-white/[0.08] dark:bg-navy-900/70">
            {mode !== 'reset' && (
              <div className="mb-6 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100/90 p-1 dark:bg-white/[0.05]" role="tablist" aria-label="Authentication mode">
                {(['signin', 'signup'] as const).map(m => (
                  <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchMode(m)}
                    className={cx(
                      'rounded-xl px-3 py-2 text-xs font-bold transition-all duration-200',
                      mode === m ? 'bg-white text-navy-900 shadow-sm dark:bg-navy-700 dark:text-white' : 'text-slate-500 hover:text-navy-900 dark:text-slate-400 dark:hover:text-white',
                    )}>
                    {m === 'signin' ? 'Sign in' : 'Create account'}
                  </button>
                ))}
              </div>
            )}

            <h2 className="font-display text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">
              {mode === 'signin' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : 'Reset your password'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              {mode === 'signin' ? 'Sign in to see live buses, students and safety alerts.'
                : mode === 'signup' ? 'New accounts start with parent access. School admins assign other roles.'
                  : 'Enter your account email and we will send you a secure reset link.'}
            </p>

            {!config.isLive && (
              <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                Supabase is not configured. Set <code className="font-mono">VITE_SUPABASE_URL</code> and <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in <code className="font-mono">frontend/.env</code>, then rebuild.
              </p>
            )}

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              {mode === 'signup' && (
                <div>
                  <label htmlFor="sr-name" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Full name</label>
                  <div className="relative">
                    <User size={16} className={INPUT_ICON} />
                    <Input id="sr-name" className="pl-10" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Priya Sharma" autoComplete="name" required />
                  </div>
                </div>
              )}
              <div>
                <label htmlFor="sr-email" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Email address</label>
                <div className="relative">
                  <Mail size={16} className={INPUT_ICON} />
                  <Input id="sr-email" className="pl-10" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@school.edu" autoComplete="email" required />
                </div>
              </div>
              {mode !== 'reset' && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="sr-password" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Password</label>
                    {mode === 'signin' && (
                      <button type="button" onClick={() => switchMode('reset')} className="text-[11px] font-semibold text-brand-600 transition hover:text-brand-700 hover:underline dark:text-blue-300">
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <LockKeyhole size={16} className={INPUT_ICON} />
                    <Input id="sr-password" className="pl-10 pr-10" type={showPassword ? 'text' : 'password'} value={password}
                      onChange={e => setPassword(e.target.value)} placeholder={mode === 'signup' ? 'At least 6 characters' : '••••••••'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={6} />
                    <button type="button" className={EYE_BTN} onClick={() => setShowPw(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium leading-relaxed text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" /> {error}
                </p>
              )}
              {info && (
                <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium leading-relaxed text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0" /> {info}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={busy || !config.isLive}>
                {busy ? <Loader2 size={17} className="animate-spin" /> : null}
                {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in to SafeRoute AI' : mode === 'signup' ? 'Create my account' : 'Send reset link'}
                {!busy && <ArrowRight size={16} />}
              </Button>
            </form>

            {mode === 'reset' ? (
              <button type="button" onClick={() => switchMode('signin')}
                className="mx-auto mt-5 flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-navy-900 dark:text-slate-400 dark:hover:text-white">
                <ArrowLeft size={14} /> Back to sign in
              </button>
            ) : (
              <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
                {mode === 'signin' ? 'New to SafeRoute AI?' : 'Already have an account?'}{' '}
                <button type="button" onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
                  className="font-bold text-brand-600 transition hover:underline dark:text-blue-300">
                  {mode === 'signin' ? 'Create an account' : 'Sign in instead'}
                </button>
              </p>
            )}
          </div>

          <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck size={13} className="text-emerald-500" /> Secure sign-in by Supabase Auth · roles enforced by row-level security
          </p>
        </div>
      </section>
    </div>
  );
}

/* --------------------- Password recovery (email link) --------------------- */

export function PasswordRecovery() {
  const { updatePassword, signOut, session } = useApp();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (password !== confirm) return setError('The two passwords do not match.');
    setBusy(true);
    try {
      await updatePassword(password);
    } catch (err) {
      setError(friendlyError(err, 'Could not update your password. Please try again.'));
    } finally { setBusy(false); }
  };

  return (
    <div className="app-bg flex min-h-screen items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <img src={logo} alt="SafeRoute AI logo" className="h-10 w-10 rounded-2xl shadow-lg" />
          <span className="font-display text-lg font-extrabold tracking-tight text-navy-900 dark:text-white">SafeRoute AI</span>
        </div>
        <div className="rounded-3xl border border-slate-200/80 bg-white/85 p-6 shadow-soft backdrop-blur-xl sm:p-8 dark:border-white/[0.08] dark:bg-navy-900/70">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-500 text-white shadow-glow"><KeyRound size={20} /></span>
          <h1 className="font-display mt-4 text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white">Set a new password</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            You opened a secure reset link{session?.email ? <> for <strong className="font-semibold text-navy-900 dark:text-slate-200">{session.email}</strong></> : ''}. Choose a new password to continue.
          </p>
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="sr-new-pw" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">New password</label>
              <div className="relative">
                <LockKeyhole size={16} className={INPUT_ICON} />
                <Input id="sr-new-pw" className="pl-10 pr-10" type={show ? 'text' : 'password'} value={password}
                  onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete="new-password" minLength={6} required />
                <button type="button" className={EYE_BTN} onClick={() => setShow(v => !v)} aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="sr-confirm-pw" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Confirm new password</label>
              <div className="relative">
                <LockKeyhole size={16} className={INPUT_ICON} />
                <Input id="sr-confirm-pw" className="pl-10" type={show ? 'text' : 'password'} value={confirm}
                  onChange={e => setConfirm(e.target.value)} placeholder="Repeat your new password" autoComplete="new-password" minLength={6} required />
              </div>
            </div>
            {error && (
              <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium leading-relaxed text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">
                <AlertCircle size={15} className="mt-0.5 shrink-0" /> {error}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? <Loader2 size={17} className="animate-spin" /> : <ShieldCheck size={16} />}
              {busy ? 'Updating password…' : 'Update password & continue'}
            </Button>
            <button type="button" onClick={() => void signOut()} disabled={busy}
              className="mx-auto flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-navy-900 disabled:opacity-50 dark:text-slate-400 dark:hover:text-white">
              <ArrowLeft size={14} /> Cancel and sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
