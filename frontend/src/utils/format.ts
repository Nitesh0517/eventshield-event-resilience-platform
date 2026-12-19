export const PALETTE = {
  primaryBg: '#111719',
  secondaryBg: '#192124',
  cardBg: '#20292C',
  elevated: '#273235',
  obsidian: '#111719',
  graphite: '#20292C',
  ivory: '#F0EDE5',
  muted: '#9AA8A8',
  orange: '#F26A38',
  teal: '#5F9990',
  steel: '#9AA8A8',
  warn: '#E8B84D',
  crit: '#D94B45',
  border: 'rgba(255,255,255,0.08)',
} as const;

export function stateColor(state?: string): string {
  switch ((state || 'operational').toLowerCase()) {
    case 'failed':
    case 'blocked':
    case 'critical':
    case 'hard':
      return PALETTE.crit;
    case 'degraded':
    case 'warning':
    case 'shortage':
    case 'moderate':
    case 'high':
      return PALETTE.warn;
    case 'recovery':
    case 'recovering':
      return PALETTE.orange;
    case 'standby':
      return PALETTE.muted;
    case 'operational':
    case 'recovered':
    case 'adequate':
    case 'low':
    case 'applied':
    case 'prepared':
    case 'resilient':
      return PALETTE.teal;
    default:
      return PALETTE.muted;
  }
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatNumber(value?: number | null, decimals = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '0';
  return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(decimals);
}
