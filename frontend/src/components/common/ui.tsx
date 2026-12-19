import React from 'react';
import { Shield } from 'lucide-react';
import { cn, stateColor } from '../../utils/format';

export const BrandLogo: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <div className="flex items-center gap-2.5 select-none">
    <div className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-[#F26A38]/15 border border-[#F26A38]/50">
      <Shield className="h-5 w-5 text-[#F26A38]" strokeWidth={2.2} />
      <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#5F9990] ring-2 ring-[#15191B]" />
    </div>
    {!compact && (
      <div className="leading-none">
        <div className="font-display text-base font-bold tracking-[0.14em] text-[#F0EDE5]">
          EVENT<span className="text-[#F26A38]">SHIELD</span>
        </div>
        <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#778187]">
          Resilience Ops
        </div>
      </div>
    )}
  </div>
);

export const StatusBadge: React.FC<{ label: string; tone?: string; dot?: boolean; className?: string }> = ({
  label,
  tone,
  dot = true,
  className,
}) => {
  const color = stateColor(tone || label);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider',
        className
      )}
      style={{
        color,
        borderColor: `${color}55`,
        backgroundColor: `${color}1A`,
      }}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />}
      {label}
    </span>
  );
};

export const MetricCard: React.FC<{
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
  icon?: React.ReactNode;
}> = ({ label, value, sub, accent = '#5F9990', icon }) => (
  <div className="panel-card panel-interactive p-4">
    <div className="flex items-start justify-between gap-2">
      <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#778187]">{label}</div>
      {icon && (
        <div
          className="flex h-8 w-8 items-center justify-center rounded-lg border"
          style={{ color: accent, borderColor: `${accent}40`, backgroundColor: `${accent}14` }}
        >
          {icon}
        </div>
      )}
    </div>
    <div className="mt-2 font-display text-2xl font-bold tracking-tight text-[#F0EDE5]" style={{ color: accent === '#D94B45' || accent === '#F26A38' ? accent : undefined }}>
      {value}
    </div>
    {sub && <div className="mt-1 text-xs text-[#778187]">{sub}</div>}
  </div>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => (
  <div className="mb-6 flex flex-col gap-3 border-b border-[#778187]/20 pb-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      {badge && (
        <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#F26A38]">
          {badge}
        </div>
      )}
      <h1 className="font-display text-2xl font-bold tracking-tight text-[#F0EDE5] sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 max-w-2xl text-sm text-[#778187]">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading telemetry…' }) => (
  <div className="panel-card flex flex-col items-center justify-center gap-3 p-12 text-center">
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#5F9990]/30 border-t-[#F26A38]" />
    <p className="font-mono text-xs uppercase tracking-widest text-[#778187]">{label}</p>
  </div>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="panel-card border-[#D94B45]/40 bg-[#D94B45]/10 p-6 text-center">
    <p className="text-sm font-medium text-[#F0EDE5]">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 rounded-lg border border-[#F26A38]/50 bg-[#F26A38]/15 px-4 py-1.5 text-xs font-medium text-[#F26A38] hover:bg-[#F26A38]/25"
      >
        Retry
      </button>
    )}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="panel-card border-dashed p-10 text-center">
    <h3 className="font-display text-lg font-semibold text-[#F0EDE5]">{title}</h3>
    <p className="mx-auto mt-1 max-w-md text-sm text-[#778187]">{description}</p>
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'teal';
    size?: 'sm' | 'md' | 'lg';
  }
> = ({ variant = 'primary', size = 'md', className, ...props }) => {
  const styles = {
    primary: 'bg-[#F26A38] text-[#15191B] hover:bg-[#ff7d4d] border border-[#F26A38] font-semibold',
    secondary: 'bg-[#202629] text-[#F0EDE5] hover:bg-[#2a3338] border border-[#778187]/35',
    teal: 'bg-[#5F9990]/20 text-[#8ad1c6] hover:bg-[#5F9990]/30 border border-[#5F9990]/50 font-medium',
    danger: 'bg-[#D94B45]/15 text-[#ff8680] hover:bg-[#D94B45]/25 border border-[#D94B45]/50',
    ghost: 'bg-transparent text-[#F0EDE5]/80 hover:bg-[#202629] border border-transparent',
  }[variant];
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs rounded-lg',
    md: 'px-3.5 py-2 text-sm rounded-lg',
    lg: 'px-5 py-2.5 text-sm rounded-xl',
  }[size];
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
        styles,
        sizes,
        className
      )}
    />
  );
};

export const Field: React.FC<{
  label: string;
  error?: string;
  children: React.ReactNode;
}> = ({ label, error, children }) => (
  <label className="block space-y-1.5">
    <span className="block font-mono text-[11px] uppercase tracking-wider text-[#778187]">{label}</span>
    {children}
    {error && <span className="block text-xs text-[#D94B45]">{error}</span>}
  </label>
);

export const inputCls =
  'w-full rounded-lg border border-[#778187]/35 bg-[#15191B] px-3 py-2 text-sm text-[#F0EDE5] placeholder:text-[#778187]/70 focus:border-[#F26A38] focus:outline-none focus:ring-1 focus:ring-[#F26A38]/40';
