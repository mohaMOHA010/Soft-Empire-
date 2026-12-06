import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Cpu,
  Crown,
  Layers,
  Lock,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  action,
  icon,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-2">
        {eyebrow ? (
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#22D3EE]">
            {icon ?? <Layers className="h-3.5 w-3.5" />}
            <span>{eyebrow}</span>
          </div>
        ) : null}
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          {title}
        </h1>
        {subtitle ? (
          <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function SearchBar({
  value,
  onChange,
  placeholder = 'ابحث باسم الموديل أو رقم اللوحة أو المعالج...',
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`relative w-full ${className}`}>
      <Search
        className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-12 w-full rounded-[16px] border border-white/[0.08] bg-[#0F1629]/80 pr-11 pl-10 text-sm text-white placeholder:text-slate-400 backdrop-blur-[16px] transition focus:border-[#2F6BFF] focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]/25"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="مسح البحث"
          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

export function FilterChip({
  label,
  active = false,
  onClick,
  count,
  icon,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  count?: number;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
        active
          ? 'border-[#2F6BFF] bg-[#2F6BFF]/20 text-white shadow-[0_0_20px_-6px_rgba(47,107,255,0.65)]'
          : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.07] hover:text-white'
      }`}
    >
      {icon}
      <span>{label}</span>
      {typeof count === 'number' ? (
        <span
          className={`rounded-md px-1.5 py-0.5 text-[11px] font-mono tabular-nums ${
            active ? 'bg-[#2F6BFF]/40 text-[#22D3EE]' : 'bg-white/[0.06] text-slate-400'
          }`}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}

export type BadgeTone =
  | 'primary'
  | 'cyan'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral';

const BADGE_STYLES: Record<BadgeTone, string> = {
  primary: 'border-[#2F6BFF]/35 bg-[#2F6BFF]/15 text-blue-200',
  cyan: 'border-[#22D3EE]/35 bg-[#22D3EE]/12 text-cyan-200',
  success: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200',
  warning: 'border-amber-500/35 bg-amber-500/12 text-amber-200',
  danger: 'border-rose-500/35 bg-rose-500/12 text-rose-200',
  neutral: 'border-white/10 bg-white/[0.05] text-slate-300',
};

export function Badge({
  label,
  tone = 'neutral',
  icon,
  className = '',
}: {
  label: string;
  tone?: BadgeTone;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold ${BADGE_STYLES[tone]} ${className}`}
    >
      {icon}
      <span>{label}</span>
    </span>
  );
}

export function BoardAccessBadge({ level }: { level: string }) {
  if (level === 'vip') {
    return (
      <Badge
        tone="warning"
        label="اشتراك VIP"
        icon={<Crown className="h-3.5 w-3.5" />}
      />
    );
  }
  if (level === 'pro') {
    return (
      <Badge
        tone="primary"
        label="نسخة Pro"
        icon={<Lock className="h-3.5 w-3.5" />}
      />
    );
  }
  return (
    <Badge
      tone="cyan"
      label="متاح مجاناً"
      icon={<Sparkles className="h-3.5 w-3.5" />}
    />
  );
}

export function BoardStatusBadge({ status }: { status: string }) {
  if (status === 'available') {
    return (
      <Badge
        tone="success"
        label="جاهز للعرض"
        icon={<CheckCircle2 className="h-3.5 w-3.5" />}
      />
    );
  }
  if (status === 'updating') {
    return (
      <Badge
        tone="warning"
        label="قيد التحديث"
        icon={<Clock className="h-3.5 w-3.5" />}
      />
    );
  }
  return (
    <Badge
      tone="neutral"
      label="قريباً"
      icon={<AlertCircle className="h-3.5 w-3.5" />}
    />
  );
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumb({
  items,
  onNavigate,
}: {
  items: BreadcrumbItem[];
  onNavigate: (path: string) => void;
}) {
  return (
    <nav aria-label="مسار التنقل" className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            {idx > 0 ? (
              <ChevronLeft className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            ) : null}
            {item.href && !isLast ? (
              <button
                type="button"
                onClick={() => onNavigate(item.href!)}
                className="rounded-lg px-2 py-1 font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-[#22D3EE]"
              >
                {item.label}
              </button>
            ) : (
              <span
                className={`px-2 py-1 font-semibold ${
                  isLast ? 'text-[#22D3EE]' : 'text-slate-400'
                }`}
                aria-current={isLast ? 'page' : undefined}
              >
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div
      className={`bv-glass-surface rounded-[20px] p-5 sm:p-6 ${className}`}
      aria-hidden="true"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="h-12 w-12 rounded-2xl bg-white/[0.07]" />
        <div className="h-6 w-20 rounded-lg bg-white/[0.07]" />
      </div>
      <div className="mt-5 space-y-2.5">
        <div className="h-5 w-2/3 rounded-lg bg-white/[0.08]" />
        <div className="h-4 w-full rounded-lg bg-white/[0.05]" />
        <div className="h-4 w-4/5 rounded-lg bg-white/[0.05]" />
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-white/[0.06] pt-4">
        <div className="h-4 w-24 rounded-md bg-white/[0.06]" />
        <div className="h-4 w-16 rounded-md bg-white/[0.06]" />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <div className="bv-glass-surface flex flex-col items-center justify-center rounded-[20px] px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#22D3EE]/25 bg-[#2F6BFF]/15 text-[#22D3EE]">
        {icon ?? <Cpu className="h-7 w-7" />}
      </div>
      <h3 className="mt-4 text-lg font-bold text-white">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-300">
        {description}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#2F6BFF] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2558DB]"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
