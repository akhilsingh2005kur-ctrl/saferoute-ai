import { useEffect } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle, CheckCircle2, Info, Loader2, Sparkles, X,
} from 'lucide-react';
import type { Priority, StudentStatus, TripStatus } from '../types';
import appBanner from '../assets/app-banner.svg';
import logo from '../assets/logo.svg';

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

/* ------------------------------- Page hero ------------------------------- */

export function AppBanner({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-navy-700/50 shadow-lift">
      <img src={appBanner} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/85 to-navy-900/20" />
      <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full bg-brand-500/30 blur-3xl" />
      <div className="absolute inset-0 bg-grid-light opacity-60" />
      <div className="relative px-6 py-7 sm:px-8 sm:py-9">
        <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-blue-200">
          <Sparkles size={12} /> {eyebrow}
        </p>
        <h2 className="font-display mt-2 max-w-xl text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">{title}</h2>
        {description && <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">{description}</p>}
      </div>
    </div>
  );
}

/* --------------------------------- Card ---------------------------------- */

export function Card({ title, subtitle, actions, children, className, contentClassName }: {
  title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; contentClassName?: string;
}) {
  const hasHeader = Boolean(title || subtitle || actions);
  return (
    <section className={cx(
      'relative rounded-2xl border border-slate-200/80 bg-white shadow-card dark:border-white/[0.07] dark:bg-navy-900/80 dark:backdrop-blur-sm',
      className,
    )}>
      {hasHeader && (
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            {title && <h2 className="font-display text-base font-bold tracking-tight text-navy-900 dark:text-white">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cx('p-5 sm:p-6', hasHeader && 'pt-4 sm:pt-4', contentClassName)}>{children}</div>
    </section>
  );
}

/* -------------------------------- Buttons -------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg' | 'icon';
};

const BUTTON_BASE =
  'inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold transition-all duration-200 active:scale-[.97] disabled:pointer-events-none disabled:opacity-45 focus-visible:ring-4 focus-visible:ring-brand-500/25';
const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-[0_10px_22px_-10px_rgba(37,99,235,.85)] hover:from-brand-500 hover:to-indigo-500 hover:shadow-[0_14px_28px_-10px_rgba(37,99,235,.9)]',
  secondary: 'border border-slate-200 bg-white text-navy-900 shadow-sm hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:hover:bg-white/[0.08]',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-white/[0.07] dark:hover:text-white',
  danger: 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-[0_10px_22px_-10px_rgba(225,29,72,.85)] hover:from-rose-500 hover:to-red-500',
  success: 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-[0_10px_22px_-10px_rgba(5,150,105,.85)] hover:from-emerald-500 hover:to-teal-500',
};
const BUTTON_SIZES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-xs',
  md: 'h-10 gap-2 rounded-xl px-4 text-sm',
  lg: 'h-12 gap-2 rounded-xl px-6 text-sm',
  icon: 'h-10 w-10 rounded-xl',
};

export function Button({ variant = 'primary', size = 'md', className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} {...rest} className={cx(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className)}>
      {children}
    </button>
  );
}

/* --------------------------------- Form ---------------------------------- */

const FIELD_BASE =
  'w-full rounded-xl border border-slate-200 bg-white text-sm text-navy-900 shadow-sm shadow-slate-900/[0.02] transition placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-navy-950/60 dark:text-white dark:placeholder:text-slate-500 dark:hover:border-white/20 dark:focus:border-brand-500/70';

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx(FIELD_BASE, 'h-10 px-3.5', className)} />;
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cx(FIELD_BASE, 'min-h-[96px] resize-y px-3.5 py-2.5 leading-relaxed', className)} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...rest} className={cx(FIELD_BASE, 'h-10 cursor-pointer px-3.5 pr-8', className)}>{children}</select>;
}

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{hint}</span>}
    </label>
  );
}

/* -------------------------------- Badges --------------------------------- */

export type BadgeTone = 'blue' | 'green' | 'amber' | 'red' | 'slate' | 'violet';
const BADGE_TONES: Record<BadgeTone, string> = {
  blue: 'bg-blue-50 text-blue-700 ring-blue-600/10 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/20',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/20',
  red: 'bg-rose-50 text-rose-700 ring-rose-600/10 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/20',
  slate: 'bg-slate-100 text-slate-600 ring-slate-600/10 dark:bg-white/[0.06] dark:text-slate-300 dark:ring-white/10',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/10 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-400/20',
};

export function Badge({ children, tone = 'blue', dot = false, className }: {
  children: ReactNode; tone?: BadgeTone; dot?: boolean; className?: string;
}) {
  return (
    <span className={cx(
      'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none ring-1 ring-inset',
      BADGE_TONES[tone], className,
    )}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export const PriorityBadge = ({ p }: { p: Priority }) => (
  <Badge tone={p === 'high' ? 'red' : p === 'medium' ? 'amber' : 'slate'} dot>{p}</Badge>
);

const TRIP_TONES: Record<TripStatus, BadgeTone> = { active: 'green', completed: 'blue', scheduled: 'amber', cancelled: 'slate' };
export const TripBadge = ({ s }: { s: TripStatus }) => (
  <Badge tone={TRIP_TONES[s]} dot>{s === 'active' ? 'Active' : s === 'completed' ? 'Completed' : s === 'scheduled' ? 'Scheduled' : 'Cancelled'}</Badge>
);

export const StudentBadge = ({ s }: { s?: StudentStatus }) => {
  const status = s ?? 'waiting';
  const tone: BadgeTone = status === 'on_board' ? 'blue' : status === 'dropped' ? 'green' : status === 'absent' ? 'red' : 'slate';
  const label = status === 'on_board' ? 'On board' : status === 'dropped' ? 'Dropped' : status === 'absent' ? 'Absent' : 'Waiting';
  return <Badge tone={tone} dot>{label}</Badge>;
};

/* -------------------------------- Stat card ------------------------------- */

type StatTone = 'blue' | 'green' | 'amber' | 'red' | 'violet';
const STAT_TONES: Record<StatTone, { icon: string; glow: string }> = {
  blue: { icon: 'bg-blue-50 text-brand-600 dark:bg-blue-500/15 dark:text-blue-300', glow: 'from-blue-500/15' },
  green: { icon: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300', glow: 'from-emerald-500/15' },
  amber: { icon: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300', glow: 'from-amber-500/15' },
  red: { icon: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300', glow: 'from-rose-500/15' },
  violet: { icon: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300', glow: 'from-violet-500/15' },
};

export function StatCard({ label, value, hint, icon, tone = 'blue', className }: {
  label: string; value: ReactNode; hint?: ReactNode; icon: ReactNode; tone?: StatTone; className?: string;
}) {
  const t = STAT_TONES[tone];
  return (
    <div className={cx(
      'group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-soft dark:border-white/[0.07] dark:bg-navy-900/80',
      className,
    )}>
      <div className={cx('pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-gradient-to-br to-transparent blur-2xl', t.glow)} />
      <div className="relative flex items-start justify-between gap-3">
        <span className="pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</span>
        <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl', t.icon)}>{icon}</span>
      </div>
      <p className="font-display tabular relative mt-2.5 text-3xl font-extrabold tracking-tight text-navy-900 dark:text-white">{value}</p>
      {hint && <p className="relative mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

/* ------------------------------- Segmented ------------------------------- */

export function Segmented<T extends string>({ value, onChange, options, className }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; className?: string;
}) {
  return (
    <div className={cx('inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/90 p-1 dark:bg-white/[0.05]', className)} role="tablist">
      {options.map(o => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cx(
            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
            value === o.value
              ? 'bg-white text-navy-900 shadow-sm dark:bg-navy-700 dark:text-white'
              : 'text-slate-500 hover:text-navy-900 dark:text-slate-400 dark:hover:text-white',
          )}>
          {o.label}
          {typeof o.count === 'number' && (
            <span className={cx(
              'tabular rounded-full px-1.5 py-0.5 text-[10px] leading-none',
              value === o.value ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-blue-200' : 'bg-slate-200/80 text-slate-500 dark:bg-white/10 dark:text-slate-400',
            )}>{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ Loading bits ------------------------------ */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/[0.06]', className)} />;
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-label="Loading dashboard">
      <Skeleton className="h-28" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        {[0, 1, 2, 3, 4].map(i => <Skeleton key={i} className="h-28" />)}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Skeleton className="h-96 xl:col-span-2" />
        <Skeleton className="h-96" />
      </div>
    </div>
  );
}

export function SplashScreen({ label = 'Loading your workspace' }: { label?: string }) {
  return (
    <div className="app-bg fixed inset-0 z-50 grid place-items-center px-6">
      <div className="flex flex-col items-center gap-5">
        <div className="relative">
          <div className="absolute -inset-5 animate-pulse-soft rounded-[30px] bg-brand-500/25 blur-2xl" />
          <img src={logo} alt="SafeRoute AI" className="relative h-16 w-16 animate-float rounded-2xl shadow-glow" />
        </div>
        <div className="text-center">
          <p className="font-display text-xl font-extrabold tracking-tight text-navy-900 dark:text-white">SafeRoute AI</p>
          <p className="mt-1.5 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Loader2 size={13} className="animate-spin" /> {label}…
          </p>
        </div>
        <div className="h-1 w-44 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
          <div className="h-full w-1/2 animate-shimmer rounded-full bg-gradient-to-r from-brand-500 via-cyan-400 to-brand-500 bg-[length:200%_100%]" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Empty state ------------------------------ */

export function EmptyState({ title, description, icon, action }: {
  title: string; description: string; icon?: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200/60 text-slate-400 ring-1 ring-slate-200 dark:from-white/[0.07] dark:to-white/[0.02] dark:text-slate-400 dark:ring-white/10">
        {icon ?? <Info size={20} />}
      </div>
      <p className="font-display text-sm font-bold text-navy-900 dark:text-white">{title}</p>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* --------------------------------- Modal --------------------------------- */

const MODAL_WIDTHS = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' };

export function Modal({ open, title, subtitle, onClose, children, size = 'md' }: {
  open: boolean; title: string; subtitle?: string; onClose: () => void; children: ReactNode; size?: keyof typeof MODAL_WIDTHS;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close dialog" tabIndex={-1} onClick={onClose}
        className="absolute inset-0 animate-fade cursor-default bg-navy-950/60 backdrop-blur-sm" />
      <div className={cx(
        'relative max-h-[92vh] w-full animate-pop overflow-y-auto scrollbar-thin rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6 dark:border-white/10 dark:bg-navy-900',
        MODAL_WIDTHS[size],
      )}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-bold tracking-tight text-navy-900 dark:text-white">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close"
            className="-mr-1 -mt-1 rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-navy-900 dark:hover:bg-white/10 dark:hover:text-white">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, title, description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'danger', busy = false, onConfirm, onClose }: {
  open: boolean; title: string; description: string; confirmLabel?: string; cancelLabel?: string;
  tone?: 'danger' | 'primary'; busy?: boolean; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onClose} size="sm">
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>{cancelLabel}</Button>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

/* --------------------------------- Toast --------------------------------- */

type ToastLike = { id: number; text: string; tone: 'info' | 'success' | 'error' };

export function ToastBanner({ toast, error }: { toast: ToastLike | null; error: string | null }) {
  const item: ToastLike | null = toast ?? (error ? { id: 0, text: error, tone: 'error' } : null);
  if (!item) return null;
  const tone = item.tone;
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;
  const shell = tone === 'error'
    ? 'border-rose-200/80 text-rose-700 dark:border-rose-500/30 dark:text-rose-200'
    : tone === 'success'
      ? 'border-emerald-200/80 text-emerald-700 dark:border-emerald-500/30 dark:text-emerald-200'
      : 'border-slate-200/80 text-navy-900 dark:border-white/10 dark:text-white';
  const iconShell = tone === 'error'
    ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300'
    : tone === 'success'
      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300'
      : 'bg-blue-100 text-brand-600 dark:bg-blue-500/20 dark:text-blue-300';
  const bar = tone === 'error' ? 'bg-rose-500' : tone === 'success' ? 'bg-emerald-500' : 'bg-brand-500';
  return createPortal(
    <div className="pointer-events-none fixed inset-x-3 bottom-4 z-[90] flex justify-center sm:inset-x-auto sm:bottom-6 sm:right-6 sm:justify-end"
      role={tone === 'error' ? 'alert' : 'status'} aria-live="polite">
      <div key={item.id} className={cx(
        'pointer-events-auto relative w-full max-w-sm animate-toast overflow-hidden rounded-2xl border bg-white/95 shadow-lift backdrop-blur dark:bg-navy-900/95',
        shell,
      )}>
        <div className="flex items-start gap-3 px-4 py-3.5">
          <span className={cx('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full', iconShell)}><Icon size={15} /></span>
          <p className="flex-1 text-sm font-medium leading-snug">{item.text}</p>
        </div>
        {toast && <span className={cx('absolute inset-x-0 bottom-0 h-0.5 origin-left animate-toast-bar', bar)} />}
      </div>
    </div>,
    document.body,
  );
}

/* --------------------------------- Charts -------------------------------- */

export function chartTooltip(dark: boolean) {
  return {
    contentStyle: {
      borderRadius: 14,
      border: dark ? '1px solid rgba(255,255,255,.12)' : '1px solid rgba(148,163,184,.28)',
      background: dark ? '#0b1930' : '#ffffff',
      boxShadow: '0 18px 40px -18px rgba(8,18,38,.45)',
      fontSize: 12,
      padding: '8px 12px',
    },
    labelStyle: { color: dark ? '#94a3b8' : '#64748b', fontWeight: 600, marginBottom: 2 },
    itemStyle: { color: dark ? '#e2e8f0' : '#0e1e3e', fontWeight: 600 },
    cursor: { fill: dark ? 'rgba(255,255,255,.04)' : 'rgba(37,99,235,.05)' },
  };
}

/* --------------------------------- Utils --------------------------------- */

export const time = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';

export const dateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export const dayLabel = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : '—';

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '—';
  const diff = Math.round((Date.now() - then) / 1000);
  if (diff < 5) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return dateTime(iso);
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}
