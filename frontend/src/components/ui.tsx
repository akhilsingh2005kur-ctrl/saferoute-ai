import type { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import type { Priority, StudentStatus, TripStatus } from '../types';
import appBanner from '../assets/app-banner.svg';

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export function AppBanner({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-navy-700/60 shadow-card">
      <img src={appBanner} alt="" aria-hidden="true" className="h-36 w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-navy-950/90 via-navy-950/45 to-transparent" />
      <div className="absolute inset-0 flex flex-col justify-end p-4">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-blue-200">{eyebrow}</p>
        <p className="text-lg font-bold leading-tight text-white">{title}</p>
      </div>
    </div>
  );
}

export function Card({ title, subtitle, actions, children, className }: {
  title?: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={cx('rounded-2xl border border-slate-200/80 dark:border-navy-700 bg-white dark:bg-navy-900 shadow-card p-5', className)}>
      {(title || actions) && (
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            {title && <h2 className="text-base font-semibold text-navy-900 dark:text-white tracking-tight">{title}</h2>}
            {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md';
};
export function Button({ variant = 'primary', size = 'md', className, children, ...rest }: ButtonProps) {
  const styles = {
    primary: 'bg-brand-600 hover:bg-brand-700 text-white shadow-sm',
    secondary: 'bg-slate-100 hover:bg-slate-200 text-navy-900 dark:bg-navy-800 dark:hover:bg-navy-700 dark:text-slate-100',
    ghost: 'hover:bg-slate-100 dark:hover:bg-navy-800 text-slate-600 dark:text-slate-300',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white',
  };
  return (
    <button {...rest} className={cx(
      'inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-brand-500/50',
      size === 'sm' ? 'text-xs px-3 py-1.5' : 'text-sm px-4 py-2.5',
      styles[variant], className,
    )}>{children}</button>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx(
    'w-full rounded-xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950/60 px-3 py-2 text-sm text-navy-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40',
    className,
  )} />;
}

export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...rest} className={cx(
    'rounded-xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950/60 px-3 py-2 text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/40',
    className,
  )}>{children}</select>;
}

export function Badge({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'green' | 'amber' | 'red' | 'slate' }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
    green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    red: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-700/40 dark:text-slate-300',
  };
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold', tones[tone])}>{children}</span>;
}

export const PriorityBadge = ({ p }: { p: Priority }) =>
  <Badge tone={p === 'high' ? 'red' : p === 'medium' ? 'amber' : 'slate'}>{p}</Badge>;

export const TripBadge = ({ s }: { s: TripStatus }) =>
  <Badge tone={s === 'active' ? 'green' : s === 'completed' ? 'blue' : 'slate'}>{s}</Badge>;

export const StudentBadge = ({ s }: { s?: StudentStatus }) =>
  <Badge tone={s === 'on_board' ? 'blue' : s === 'dropped' ? 'green' : s === 'absent' ? 'red' : 'slate'}>
    {s ? s.replace('_', ' ') : 'waiting'}
  </Badge>;

export function StatCard({ label, value, hint, icon, tone = 'blue' }: {
  label: string; value: string | number; hint?: string; icon: ReactNode; tone?: 'blue' | 'green' | 'amber' | 'red';
}) {
  const bg = {
    blue: 'bg-blue-50 text-brand-600 dark:bg-blue-500/15 dark:text-blue-300',
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
    red: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  };
  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-navy-700 bg-white dark:bg-navy-900 p-5 shadow-card">
      <div className="flex items-start justify-between">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
        <span className={cx('p-2 rounded-xl', bg[tone])}>{icon}</span>
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight text-navy-900 dark:text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl bg-slate-200/80 dark:bg-navy-800', className)} />;
}

export function DashboardSkeleton() {
  return <div className="space-y-5" aria-label="Loading dashboard">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-28" />)}
    </div>
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
      <Skeleton className="h-80 xl:col-span-2" />
      <Skeleton className="h-80" />
    </div>
  </div>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4">
      <div className="p-3 rounded-2xl bg-slate-100 dark:bg-navy-800 text-slate-400 mb-3"><Info size={20} /></div>
      <p className="font-semibold text-sm text-navy-900 dark:text-white">{title}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({ open, title, onClose, children }: {
  open: boolean; title: string; onClose: () => void; children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-navy-900 dark:text-white">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ToastBanner({ toast, error }: {
  toast: { text: string; tone: 'info' | 'success' | 'error' } | null; error: string | null;
}) {
  if (!toast && !error) return null;
  const tone = error || toast?.tone === 'error' ? 'error' : toast?.tone ?? 'info';
  return (
    <div className={cx(
      'fixed bottom-5 right-5 z-50 flex items-start gap-2.5 max-w-sm rounded-xl px-4 py-3 text-sm shadow-lg border',
      tone === 'error' ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-200 dark:border-rose-800'
        : tone === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-800'
          : 'bg-white text-navy-900 border-slate-200 dark:bg-navy-800 dark:text-white dark:border-navy-700',
    )} role="status">
      {tone === 'error' ? <AlertCircle size={18} className="shrink-0 mt-0.5" />
        : tone === 'success' ? <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
          : <Loader2 size={18} className="shrink-0 mt-0.5" />}
      <span>{error || toast?.text}</span>
    </div>
  );
}

export const time = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';

export const dateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
