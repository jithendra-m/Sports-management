import { useEffect } from 'react';
import { AlertCircle, Inbox, Loader2, Search, X } from 'lucide-react';
import { classNames, initials } from '../../lib/format';

/* ----------------------------- Panel / Card ----------------------------- */
export function Panel({ className = '', children, ...rest }) {
  return (
    <section className={classNames('panel', className)} {...rest}>
      {children}
    </section>
  );
}

export function PanelHeader({ title, subtitle, actions, className = '' }) {
  return (
    <header className={classNames('panel-head', className)}>
      <div className="min-w-0">
        <h3 className="truncate text-base font-semibold text-white">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function SectionHeader({ eyebrow, title, subtitle, actions, className = '' }) {
  return (
    <div className={classNames('mb-5 flex flex-wrap items-end justify-between gap-3', className)}>
      <div>
        {eyebrow ? (
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-glow">{eyebrow}</span>
        ) : null}
        <h2 className="mt-1 font-display text-2xl font-bold uppercase tracking-wide text-white sm:text-3xl">{title}</h2>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm text-slate-400">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/* --------------------------------- Badge -------------------------------- */
export function Badge({ children, className = '', tone }) {
  const toneClass =
    {
      live: 'badge-live',
      upcoming: 'badge-upcoming',
      completed: 'badge-completed',
      warn: 'badge-warn',
      muted: 'badge-muted',
    }[tone] || 'badge-muted';
  return <span className={classNames(toneClass, className)}>{children}</span>;
}

export function LiveDot({ label = 'LIVE' }) {
  return (
    <span className="badge-live">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-red-400" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
      </span>
      {label}
    </span>
  );
}

/* -------------------------------- Avatar -------------------------------- */
export function PlayerAvatar({ player, size = 44, className = '', ring = true }) {
  const name = player?.name || 'Unknown';
  return (
    <div
      className={classNames(
        'relative shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-brand/40 to-navy-600',
        ring && 'ring-2 ring-white/10',
        className
      )}
      style={{ width: size, height: size }}
      title={name}
    >
      {player?.photo ? (
        // eslint-disable-next-line jsx-a11y/img-redundant-alt
        <img
          src={player.photo}
          alt={name}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      ) : null}
      <span
        className="absolute inset-0 flex items-center justify-center font-semibold text-white"
        style={{ fontSize: size * 0.36 }}
      >
        {initials(name)}
      </span>
    </div>
  );
}

export function TeamLogo({ team, size = 44, className = '', showRing = true }) {
  const color = team?.color || '#2563eb';
  const label = team?.shortName || initials(team?.name);
  return (
    <div
      className={classNames(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl font-display font-bold text-white',
        showRing && 'ring-2 ring-white/10',
        className
      )}
      style={{ width: size, height: size, background: `linear-gradient(140deg, ${color}, ${color}66)` }}
      title={team?.name}
    >
      {team?.logo ? (
        <img
          src={team.logo}
          alt={team?.name}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      ) : (
        <span style={{ fontSize: size * 0.34 }}>{label}</span>
      )}
    </div>
  );
}

/* --------------------------------- Forms -------------------------------- */
export function Field({ label, error, hint, required, children, className = '' }) {
  return (
    <label className={classNames('block', className)}>
      {label ? (
        <span className="label">
          {label}
          {required ? <span className="ml-1 text-danger">*</span> : null}
        </span>
      ) : null}
      {children}
      {error ? <span className="mt-1 block text-xs font-medium text-red-300">{error}</span> : null}
      {!error && hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function Input({ className = '', ...rest }) {
  return <input className={classNames('input', className)} {...rest} />;
}

export function Textarea({ className = '', rows = 3, ...rest }) {
  return <textarea rows={rows} className={classNames('input resize-y', className)} {...rest} />;
}

export function Select({ className = '', children, ...rest }) {
  return (
    <select className={classNames('input cursor-pointer appearance-none pr-9', className)} {...rest}>
      {children}
    </select>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className = '' }) {
  return (
    <div className={classNames('relative', className)}>
      <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input pl-10"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          aria-label="Clear search"
        >
          <X size={14} />
        </button>
      ) : null}
    </div>
  );
}

/* --------------------------------- Modal -------------------------------- */
export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const width = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-4xl', xl: 'max-w-6xl' }[size] || 'max-w-2xl';

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-navy-950/80 p-4 backdrop-blur-sm sm:items-center">
      <div className="absolute inset-0" onClick={onClose} aria-hidden />
      <div className={classNames('relative z-10 my-8 w-full animate-fade-up panel', width)}>
        <div className="panel-head">
          <div>
            <h3 className="text-lg font-semibold text-white">{title}</h3>
            {subtitle ? <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p> : null}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="panel-body max-h-[70vh] overflow-y-auto">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-white/5 px-5 py-4">{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title = 'Confirm action', message, loading, confirmLabel = 'Confirm', tone = 'danger' }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button className={tone === 'danger' ? 'btn-danger' : 'btn-primary'} onClick={onConfirm} disabled={loading}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-300">{message}</p>
    </Modal>
  );
}

/* ------------------------------- Feedback ------------------------------- */
export function Spinner({ size = 20, className = '' }) {
  return <Loader2 size={size} className={classNames('animate-spin text-brand-glow', className)} />;
}

export function LoadingBlock({ label = 'Loading…', rows = 3 }) {
  return (
    <div className="space-y-3 p-5">
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Spinner size={16} /> {label}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton h-12 w-full" />
      ))}
    </div>
  );
}

export function CardSkeletonGrid({ count = 8 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton h-64 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({ title = 'Nothing here yet', message, icon: Icon = Inbox, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <Icon size={26} className="text-slate-400" />
      </span>
      <h3 className="text-base font-semibold text-white">{title}</h3>
      {message ? <p className="max-w-sm text-sm text-slate-400">{message}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <span className="rounded-2xl border border-danger/30 bg-danger/10 p-4">
        <AlertCircle size={24} className="text-red-300" />
      </span>
      <h3 className="text-base font-semibold text-white">Something went wrong</h3>
      <p className="max-w-md text-sm text-slate-400">{error?.message || 'Unexpected error'}</p>
      {onRetry ? (
        <button className="btn-ghost btn-sm" onClick={() => onRetry()}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

/* ------------------------------- Stat card ------------------------------ */
export function StatCard({ icon: Icon, label, value, hint, tone = 'brand', delay = 0 }) {
  const tones = {
    brand: 'from-brand/25 text-blue-200 ring-brand/30',
    cyan: 'from-accent/20 text-cyan-200 ring-accent/30',
    green: 'from-pitch/20 text-green-200 ring-pitch/30',
    amber: 'from-warn/20 text-amber-200 ring-warn/30',
    red: 'from-danger/20 text-red-200 ring-danger/30',
  };
  return (
    <div className="panel panel-hover animate-fade-up p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
          <p className="stat-value mt-2">{value}</p>
          {hint ? <p className="mt-1.5 text-xs text-slate-400">{hint}</p> : null}
        </div>
        {Icon ? (
          <span className={classNames('rounded-xl bg-gradient-to-br to-transparent p-2.5 ring-1', tones[tone])}>
            <Icon size={20} />
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------- Progress ------------------------------- */
export function ProgressBar({ value = 0, max = 100, tone = 'brand', label, className = '' }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const tones = {
    brand: 'from-brand to-accent',
    green: 'from-pitch to-pitch-light',
    amber: 'from-warn to-amber-300',
    red: 'from-danger to-red-400',
  };
  return (
    <div className={className}>
      {label ? (
        <div className="mb-1 flex justify-between text-xs text-slate-400">
          <span>{label}</span>
          <span>{pct.toFixed(0)}%</span>
        </div>
      ) : null}
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/5">
        <div className={classNames('h-full rounded-full bg-gradient-to-r transition-all duration-700', tones[tone])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* -------------------------------- Tabs ---------------------------------- */
export function Tabs({ tabs, value, onChange, className = '' }) {
  return (
    <div className={classNames('flex gap-1 overflow-x-auto rounded-xl border border-white/10 bg-navy-900/60 p-1 no-scrollbar', className)}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onChange(tab.value)}
          className={classNames(
            'whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold uppercase tracking-wide transition',
            value === tab.value ? 'bg-brand text-white shadow-[0_8px_24px_-12px_rgba(37,99,235,0.9)]' : 'text-slate-400 hover:bg-white/5 hover:text-white'
          )}
        >
          {tab.label}
          {tab.count !== undefined ? <span className="ml-1.5 text-[10px] opacity-80">{tab.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ Pagination ------------------------------ */
export function Pagination({ page, pages, total, onPage, className = '' }) {
  if (!pages || pages <= 1) return null;
  const windowSize = 5;
  let start = Math.max(1, page - Math.floor(windowSize / 2));
  const end = Math.min(pages, start + windowSize - 1);
  start = Math.max(1, end - windowSize + 1);

  const numbers = [];
  for (let i = start; i <= end; i += 1) numbers.push(i);

  return (
    <div className={classNames('flex flex-wrap items-center justify-between gap-3', className)}>
      <p className="text-xs text-slate-400">
        Page <span className="font-semibold text-white">{page}</span> of {pages}
        {total ? <span className="ml-1">({total} records)</span> : null}
      </p>
      <div className="flex items-center gap-1.5">
        <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Prev
        </button>
        {numbers.map((n) => (
          <button
            key={n}
            onClick={() => onPage(n)}
            className={classNames('btn btn-sm', n === page ? 'bg-brand text-white' : 'border border-white/10 text-slate-300 hover:bg-white/5')}
          >
            {n}
          </button>
        ))}
        <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
