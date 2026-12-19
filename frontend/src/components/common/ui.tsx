import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Shield, X } from 'lucide-react';
import { cn, stateColor } from '../../utils/format';

export const BrandLogo: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <div className="flex items-center gap-2.5 select-none">
    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#F26A38]/45 bg-[#F26A38]/12">
      <Shield className="h-[18px] w-[18px] text-[#F26A38]" strokeWidth={2.2} />
      <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#5F9990] ring-2 ring-[#192124]" />
    </div>
    {!compact && (
      <div className="leading-none min-w-0">
        <div className="font-display text-[15px] font-bold tracking-[0.14em] text-[#F0EDE5]">
          EVENT<span className="text-[#F26A38]">SHIELD</span>
        </div>
        <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.2em] text-[#9AA8A8]">
          Command Centre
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
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider whitespace-nowrap',
        className
      )}
      style={{
        color,
        borderColor: `${color}48`,
        backgroundColor: `${color}16`,
      }}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />}
      {label}
    </span>
  );
};

export const RiskIndicator: React.FC<{ score: number; label?: string }> = ({ score, label }) => {
  const clamped = Math.max(0, Math.min(100, score));
  const color = clamped >= 60 ? '#D94B45' : clamped >= 30 ? '#E8B84D' : '#5F9990';
  const tier = label || (clamped >= 60 ? 'Critical' : clamped >= 30 ? 'Elevated' : 'Nominal');
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between font-mono text-[11px]">
        <span className="text-[#9AA8A8] uppercase tracking-wider">{tier}</span>
        <span className="tabular-nums font-semibold" style={{ color }}>
          {clamped.toFixed(0)}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#111719]">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${clamped}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
};

export const MetricCard: React.FC<{
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
  status?: string;
  icon?: React.ReactNode;
  index?: number;
}> = ({ label, value, sub, accent = '#5F9990', status, icon, index = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.28, delay: Math.min(index * 0.04, 0.25) }}
    className="panel-card panel-interactive relative overflow-hidden p-4"
  >
    <div className="absolute inset-x-0 top-0 h-[2px]" style={{ backgroundColor: `${accent}88` }} />
    <div className="flex items-start justify-between gap-2">
      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9AA8A8]">{label}</span>
      {icon && (
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08]"
          style={{ color: accent, backgroundColor: `${accent}16` }}
        >
          {icon}
        </div>
      )}
    </div>
    <div className="mt-3 flex items-baseline justify-between gap-2">
      <div className="font-display text-2xl font-bold tracking-tight text-[#F0EDE5] tabular-nums">{value}</div>
      {status && <StatusBadge label={status} tone={status} dot={false} />}
    </div>
    {sub && <div className="mt-1.5 text-xs text-[#9AA8A8] truncate">{sub}</div>}
  </motion.div>
);

export const ChartCard: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, children, className }) => (
  <div className={cn('panel-card p-5 flex flex-col', className)}>
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display text-base font-semibold text-[#F0EDE5] truncate">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-[#9AA8A8]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
    <div className="flex-1 min-h-0">{children}</div>
  </div>
);

export const ResourceCard: React.FC<{
  name: string;
  category: string;
  available: number;
  required: number;
  unit: string;
  status: string;
  isBackup?: boolean;
  backupFor?: string | null;
  location?: string;
}> = ({ name, category, available, required, unit, status, isBackup, backupFor, location }) => {
  const ratio = required > 0 ? Math.min(100, Math.round((available / required) * 100)) : 100;
  const barColor = !isBackup && available < required ? '#E8B84D' : stateColor(status);
  return (
    <div className="panel-elevated p-3.5 space-y-2.5 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-medium text-[#F0EDE5]">{name}</div>
          <div className="font-mono text-[10px] uppercase text-[#9AA8A8]">
            {category} {location ? `· ${location}` : ''}
          </div>
        </div>
        <StatusBadge label={isBackup ? `BACKUP` : status} tone={isBackup ? 'recovery' : status} />
      </div>
      <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
        <span className="text-[#F0EDE5]">
          {available} <span className="text-[#9AA8A8]">{unit}</span>
        </span>
        <span className="text-[#9AA8A8]">
          {isBackup ? `Covers ${backupFor}` : `Req ${required} ${unit}`}
        </span>
      </div>
      {!isBackup && (
        <div className="h-1.5 overflow-hidden rounded-full bg-[#111719]">
          <div className="h-full rounded-full transition-all" style={{ width: `${ratio}%`, backgroundColor: barColor }} />
        </div>
      )}
    </div>
  );
};

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => (
  <div className="mb-6 flex flex-col gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      {badge && (
        <div className="mb-1.5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#F26A38]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F26A38]" />
          {badge}
        </div>
      )}
      <h1 className="font-display text-2xl font-bold tracking-tight text-[#F0EDE5] sm:text-[28px]">{title}</h1>
      {subtitle && <p className="mt-1 max-w-2xl text-sm text-[#9AA8A8]">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading telemetry…' }) => (
  <div className="panel-card flex flex-col items-center justify-center gap-3 p-12 text-center" role="status">
    <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#5F9990]/30 border-t-[#F26A38]" />
    <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#9AA8A8]">{label}</p>
  </div>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="panel-card border-[#D94B45]/40 bg-[#D94B45]/10 p-6 text-center" role="alert">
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
  <div className="panel-card border-dashed border-white/[0.12] p-10 text-center">
    <h3 className="font-display text-lg font-semibold text-[#F0EDE5]">{title}</h3>
    <p className="mx-auto mt-1 max-w-md text-sm text-[#9AA8A8]">{description}</p>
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
    primary: 'bg-[#F26A38] text-[#111719] hover:bg-[#ff7d4d] border border-[#F26A38] font-semibold',
    secondary: 'bg-[#273235] text-[#F0EDE5] hover:bg-[#313e42] border border-white/[0.1]',
    teal: 'bg-[#5F9990]/18 text-[#96dad0] hover:bg-[#5F9990]/28 border border-[#5F9990]/45 font-medium',
    danger: 'bg-[#D94B45]/15 text-[#ff8e88] hover:bg-[#D94B45]/25 border border-[#D94B45]/45',
    ghost: 'bg-transparent text-[#9AA8A8] hover:bg-[#273235] hover:text-[#F0EDE5] border border-transparent',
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
        'inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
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
    <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#9AA8A8]">{label}</span>
    {children}
    {error && <span className="block text-xs text-[#D94B45]">{error}</span>}
  </label>
);

export const inputCls =
  'w-full rounded-lg border border-white/[0.1] bg-[#111719] px-3 py-2 text-sm text-[#F0EDE5] placeholder:text-[#9AA8A8]/65 focus:border-[#F26A38] focus:outline-none focus:ring-1 focus:ring-[#F26A38]/40';

export const SearchInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}> = ({ value, onChange, placeholder = 'Search…', className }) => (
  <div className={cn('relative', className)}>
    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#9AA8A8]" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className={cn(inputCls, 'pl-9 py-1.5 text-xs')}
    />
  </div>
);

export const FilterDropdown: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}> = ({ label, value, onChange, options }) => (
  <select
    aria-label={label}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="rounded-lg border border-white/[0.1] bg-[#111719] px-3 py-1.5 text-xs text-[#F0EDE5] focus:border-[#F26A38] focus:outline-none"
  >
    {options.map((opt) => (
      <option key={opt.value} value={opt.value}>
        {opt.label}
      </option>
    ))}
  </select>
);

export const DataTable: React.FC<{
  headers: string[];
  children: React.ReactNode;
}> = ({ headers, children }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left text-xs">
      <thead className="border-b border-white/[0.08] font-mono text-[10px] uppercase tracking-[0.14em] text-[#9AA8A8]">
        <tr>
          {headers.map((h, i) => (
            <th key={h} className={cn('py-2.5 pr-3', i === headers.length - 1 && 'text-right pr-0')}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-white/[0.06]">{children}</tbody>
    </table>
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => (
  <AnimatePresence>
    {open && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          className="panel-card relative z-10 w-full max-w-lg p-6 shadow-elevated"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h3 className="font-display text-lg font-semibold text-[#F0EDE5]">{title}</h3>
            <button type="button" onClick={onClose} className="rounded p-1 text-[#9AA8A8] hover:text-[#F0EDE5]">
              <X className="h-4 w-4" />
            </button>
          </div>
          {children}
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

export const SlideOverPanel: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => (
  <AnimatePresence>
    {open && (
      <div className="fixed inset-0 z-50 flex justify-end">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/65" />
        <motion.aside
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/[0.08] bg-[#192124] p-5 shadow-elevated"
        >
          <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h3 className="font-display text-base font-semibold text-[#F0EDE5]">{title}</h3>
            <button type="button" onClick={onClose} className="rounded p-1 text-[#9AA8A8] hover:text-[#F0EDE5]">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">{children}</div>
        </motion.aside>
      </div>
    )}
  </AnimatePresence>
);

export const ConfirmationDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, description, confirmLabel = 'Confirm', onConfirm, onCancel }) => (
  <Modal open={open} title={title} onClose={onCancel}>
    <p className="text-sm text-[#9AA8A8]">{description}</p>
    <div className="mt-6 flex justify-end gap-2">
      <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
    </div>
  </Modal>
);

export const ToastNotification: React.FC<{
  notification: { id: string; title: string; message: string; level: 'info' | 'warning' | 'error' | 'success' } | undefined;
  onDismiss: (id: string) => void;
}> = ({ notification, onDismiss }) => (
  <AnimatePresence>
    {notification && (
      <motion.div
        key={notification.id}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        className="fixed bottom-4 right-4 z-50 w-80 rounded-xl border border-white/[0.12] bg-[#20292C] p-3.5 shadow-elevated"
        role="status"
      >
        <div
          className="mb-1.5 h-0.5 w-12 rounded-full"
          style={{
            backgroundColor:
              notification.level === 'error'
                ? '#D94B45'
                : notification.level === 'warning'
                ? '#E8B84D'
                : notification.level === 'success'
                ? '#5F9990'
                : '#F26A38',
          }}
        />
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-[#F0EDE5]">{notification.title}</div>
            <div className="mt-0.5 text-xs text-[#9AA8A8]">{notification.message}</div>
          </div>
          <button type="button" onClick={() => onDismiss(notification.id)} className="text-[#9AA8A8] hover:text-[#F0EDE5]">
            <X className="h-4 w-4" />
          </button>
        </div>
      </motion.div>
    )}
  </AnimatePresence>
);
