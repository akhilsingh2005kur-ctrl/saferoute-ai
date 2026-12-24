import { useState } from 'react';
import { LockKeyhole, Mail, Sparkles, User } from 'lucide-react';
import { config } from '../config';
import { useApp } from '../store/AppContext';
import { Button, Input } from './ui';
import logo from '../assets/logo.svg';
import hero from '../assets/login-hero.svg';
import banner from '../assets/app-banner.svg';

export default function Login() {
  const { signIn, signUp } = useApp();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null); setInfo(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setLocalError('Enter a valid email address.');
    if (password.length < 6) return setLocalError('Password must be at least 6 characters.');
    if (mode === 'signup' && fullName.trim().length < 2) return setLocalError('Enter your full name.');
    setBusy(true);
    try {
      if (mode === 'signup') {
        await signUp(email, password, fullName.trim());
        setInfo('Account created. Check your email to confirm, then sign in.');
        setMode('signin');
      } else await signIn(email, password);
    } catch (err) { setLocalError(err instanceof Error ? err.message : 'Authentication failed'); }
    finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950 grid lg:grid-cols-2">
      <div className="hidden lg:flex relative flex-col justify-between p-12 bg-navy-950 text-white overflow-hidden">
        <img src={hero} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/80 to-navy-950/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-navy-950/50" />
        <div className="relative flex items-center gap-3">
          <img src={logo} alt="SafeRoute AI logo" className="w-11 h-11 rounded-2xl shadow-lg" />
          <div><p className="font-bold text-lg leading-none">SafeRoute AI</p><p className="text-xs text-slate-400 mt-1">Intelligent School Bus Safety</p></div>
        </div>
        <div className="relative max-w-lg space-y-6 rounded-3xl border border-white/10 bg-navy-950/50 p-6 backdrop-blur-md">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/40 bg-brand-500/10 px-3 py-1 text-xs text-blue-200">
            <Sparkles size={13} /> AI-assisted transit safety platform
          </span>
          <h1 className="text-4xl font-bold leading-tight tracking-tight">Every child accounted for, every mile monitored.</h1>
          <p className="text-slate-300 leading-relaxed">Real-time GPS tracking, predictive arrival times, route anomaly alerts and incident intelligence — in one unified operations platform for schools, drivers and parents.</p>
          <div className="grid grid-cols-3 gap-3 pt-2">
            {[['Live GPS', 'Throttled updates'], ['AI Alerts', 'Deviation & triage'], ['RLS', 'Role-based privacy']].map(([t, d]) =>
              <div key={t} className="rounded-xl border border-white/10 bg-white/5 p-3"><p className="font-semibold text-sm">{t}</p><p className="text-[11px] text-slate-400 mt-0.5">{d}</p></div>)}
          </div>
        </div>
        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} SafeRoute AI · School transportation safety</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 mb-6">
            <img src={logo} alt="SafeRoute AI logo" className="w-9 h-9 rounded-xl shadow-lg" />
            <span className="font-bold text-lg">SafeRoute AI</span>
          </div>
          <img src={banner} alt="" aria-hidden="true" className="lg:hidden mb-6 h-32 w-full rounded-2xl object-cover shadow-card" />

          <>
              <h2 className="text-2xl font-bold tracking-tight">{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Sign in with your SafeRoute AI account. Roles are enforced by database RLS.</p>
              {!config.isLive && <p className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                Supabase is not configured. Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in <code>frontend/.env</code>, then restart the app. Authentication and data are unavailable until connected.
              </p>}
              <form onSubmit={submit} className="mt-6 space-y-4">
                {mode === 'signup' && <div><label className="block text-xs font-medium mb-1.5">Full name</label><div className="relative"><User size={16} className="absolute left-3 top-3 text-slate-400" /><Input className="pl-9" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Priya Sharma" required /></div></div>}
                <div><label className="block text-xs font-medium mb-1.5">Email</label><div className="relative"><Mail size={16} className="absolute left-3 top-3 text-slate-400" /><Input className="pl-9" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@school.edu" required /></div></div>
                <div><label className="block text-xs font-medium mb-1.5">Password</label><div className="relative"><LockKeyhole size={16} className="absolute left-3 top-3 text-slate-400" /><Input className="pl-9" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required /></div></div>
                {localError && <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 rounded-lg px-3 py-2">{localError}</p>}
                {info && <p className="text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 rounded-lg px-3 py-2">{info}</p>}
                <Button className="w-full" disabled={busy || !config.isLive}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</Button>
              </form>
              <p className="mt-5 text-center text-xs text-slate-500">
                {mode === 'signin' ? 'New to SafeRoute AI?' : 'Already have an account?'}{' '}
                <button disabled={!config.isLive} className="font-semibold text-brand-600 hover:underline disabled:opacity-50" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setLocalError(null); }}>
                  {mode === 'signin' ? 'Create an account' : 'Sign in'}
                </button>
              </p>
          </>
        </div>
      </div>
    </div>
  );
}
