import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  BarChart3,
  Box,
  CalendarClock,
  Cpu,
  FileText,
  Flame,
  FolderKanban,
  GitBranch,
  Layers,
  LayoutDashboard,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { BrandLogo } from './ui';
import { cn } from '../../utils/format';

export const NAV_GROUPS = [
  {
    label: 'Command',
    items: [
      { to: '/app/dashboard', label: 'Overview', icon: LayoutDashboard },
      { to: '/app/events', label: 'My Events', icon: FolderKanban },
    ],
  },
  {
    label: 'Digital Twin',
    items: [
      { to: '/app/venue-studio', label: 'Venue Studio', icon: Layers },
      { to: '/app/digital-twin', label: 'Digital Twin', icon: Box },
      { to: '/app/resources', label: 'Resources', icon: Package },
      { to: '/app/dependencies', label: 'Dependencies', icon: GitBranch },
    ],
  },
  {
    label: 'Resilience',
    items: [
      { to: '/app/simulations', label: 'Simulation Lab', icon: Flame },
      { to: '/app/stress-test', label: 'Stress Testing', icon: ShieldAlert },
      { to: '/app/recovery', label: 'Recovery Planner', icon: Wrench },
      { to: '/app/schedule', label: 'Schedule Optimiser', icon: CalendarClock },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/app/reports', label: 'Reports', icon: FileText },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

interface AppSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  aiAvailable: boolean;
  onNavigate?: () => void;
  mobileClose?: () => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  collapsed,
  onToggleCollapse,
  aiAvailable,
  onNavigate,
  mobileClose,
}) => (
  <div
    className={cn(
      'flex h-full flex-col border-r border-white/[0.08] bg-[#192124] transition-all duration-200',
      collapsed ? 'w-[72px]' : 'w-[244px]'
    )}
  >
    <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-4">
      <Link to="/app/dashboard" onClick={onNavigate} className="overflow-hidden">
        <BrandLogo compact={collapsed} />
      </Link>
      {mobileClose ? (
        <button type="button" onClick={mobileClose} aria-label="Close navigation" className="text-[#9AA8A8] hover:text-[#F0EDE5]">
          <X className="h-5 w-5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex rounded-md p-1 text-[#9AA8A8] hover:bg-[#273235] hover:text-[#F0EDE5]"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      )}
    </div>

    <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5" aria-label="Main navigation">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          {!collapsed && (
            <div className="mb-1.5 px-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9AA8A8]/70">
              {group.label}
            </div>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors',
                      collapsed && 'justify-center px-0',
                      isActive
                        ? 'bg-[#F26A38]/12 text-[#F0EDE5] font-medium'
                        : 'text-[#9AA8A8] hover:bg-[#20292C] hover:text-[#F0EDE5]'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#F26A38]" />
                      )}
                      <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-[#F26A38]' : 'text-[#9AA8A8] group-hover:text-[#F0EDE5]')} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>

    <div className="border-t border-white/[0.08] p-2.5 space-y-1.5">
      <div className={cn('flex items-center rounded-lg bg-[#111719] px-2.5 py-2 text-[11px]', collapsed ? 'justify-center' : 'justify-between')}>
        <span className="flex items-center gap-1.5 font-mono text-[#9AA8A8]">
          <Cpu className="h-3.5 w-3.5 text-[#5F9990]" />
          {!collapsed && 'Core Engine'}
        </span>
        {!collapsed && <span className="font-mono text-[#5F9990]">ONLINE</span>}
      </div>
      <div className={cn('flex items-center rounded-lg bg-[#111719] px-2.5 py-2 text-[11px]', collapsed ? 'justify-center' : 'justify-between')}>
        <span className="flex items-center gap-1.5 font-mono text-[#9AA8A8]">
          <Sparkles className="h-3.5 w-3.5" style={{ color: aiAvailable ? '#F26A38' : '#E8B84D' }} />
          {!collapsed && 'AI Layer'}
        </span>
        {!collapsed && (
          <span className="font-mono" style={{ color: aiAvailable ? '#F26A38' : '#E8B84D' }}>
            {aiAvailable ? 'GEMINI' : 'LOCAL'}
          </span>
        )}
      </div>
    </div>
  </div>
);
