import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Bell,
  Box,
  CalendarClock,
  ChevronRight,
  Cpu,
  FileText,
  Flame,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Package,
  PlusCircle,
  Settings,
  ShieldAlert,
  Sparkles,
  User as UserIcon,
  Wrench,
  X,
} from 'lucide-react';
import { BrandLogo, StatusBadge } from '../components/common/ui';
import { useActiveEvent } from '../hooks/useActiveEvent';
import { aiApi, authApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { cn } from '../utils/format';

const NAV_GROUPS = [
  {
    label: 'Command',
    items: [
      { to: '/app/dashboard', label: 'Overview', icon: LayoutDashboard },
      { to: '/app/events', label: 'My Events', icon: FolderKanban },
      { to: '/app/events/new', label: 'Create Event', icon: PlusCircle },
    ],
  },
  {
    label: 'Digital Twin',
    items: [
      { to: '/app/venue-studio', label: 'Venue Studio', icon: Layers },
      { to: '/app/digital-twin', label: '3D Digital Twin', icon: Box },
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
      { to: '/app/reports', label: 'PDF Reports', icon: FileText },
      { to: '/app/profile', label: 'Profile', icon: UserIcon },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  dashboard: 'Overview Dashboard',
  events: 'My Events',
  new: 'Create Event',
  'venue-studio': 'Venue Studio',
  'digital-twin': '3D Digital Twin',
  resources: 'Resource Intelligence',
  dependencies: 'Dependency Intelligence',
  simulations: 'Simulation Lab',
  'stress-test': 'Automated Stress Testing',
  recovery: 'Recovery Planner',
  schedule: 'Schedule Optimiser',
  analytics: 'Analytics',
  reports: 'Reports',
  profile: 'User Profile',
  settings: 'Settings',
};

export const AppShell: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const { user, logout, activeSimulation, notifications, dismissNotification, setActiveEventId } = useAppStore();
  const { events, activeEvent } = useActiveEvent();
  const location = useLocation();
  const navigate = useNavigate();

  const aiStatus = useQuery({
    queryKey: ['ai-status'],
    queryFn: aiApi.status,
    staleTime: 60_000,
  });

  const segments = location.pathname.split('/').filter(Boolean).slice(1);
  const crumb = segments[segments.length - 1] || 'dashboard';
  const crumbLabel = ROUTE_TITLES[crumb] || (Number.isFinite(Number(crumb)) ? 'Event Details' : crumb);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore stateless logout network failure
    }
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#15191B] border-r border-[#778187]/20">
      <div className="flex items-center justify-between px-4 py-4 border-b border-[#778187]/20">
        <Link to="/app/dashboard" onClick={() => setMobileOpen(false)}>
          <BrandLogo />
        </Link>
        <button type="button" className="lg:hidden text-[#778187] hover:text-[#F0EDE5]" onClick={() => setMobileOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Active Event Switcher */}
      <div className="px-3 py-3 border-b border-[#778187]/20">
        <div className="mb-1.5 px-1 font-mono text-[10px] uppercase tracking-[0.18em] text-[#778187]">
          Active Event
        </div>
        <select
          value={activeEvent?.id ?? ''}
          onChange={(e) => setActiveEventId(e.target.value ? Number(e.target.value) : null)}
          className="w-full rounded-lg border border-[#778187]/35 bg-[#202629] px-2.5 py-2 text-xs font-medium text-[#F0EDE5] focus:border-[#F26A38] focus:outline-none"
        >
          {events.length === 0 && <option value="">No events yet</option>}
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.name}
            </option>
          ))}
        </select>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 px-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#778187]/80">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors',
                        isActive
                          ? 'bg-[#F26A38]/15 text-[#F0EDE5] border border-[#F26A38]/40 font-medium'
                          : 'text-[#778187] hover:bg-[#202629] hover:text-[#F0EDE5] border border-transparent'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Engine Status */}
      <div className="border-t border-[#778187]/20 p-3 space-y-2">
        <div className="flex items-center justify-between rounded-lg bg-[#202629] px-2.5 py-2 text-[11px]">
          <span className="flex items-center gap-1.5 font-mono text-[#778187]">
            <Cpu className="h-3.5 w-3.5 text-[#5F9990]" />
            Engine
          </span>
          <span className="font-mono text-[#5F9990]">ONLINE</span>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-[#202629] px-2.5 py-2 text-[11px]">
          <span className="flex items-center gap-1.5 font-mono text-[#778187]">
            <Sparkles className="h-3.5 w-3.5" style={{ color: aiStatus.data?.ai_available ? '#F26A38' : '#778187' }} />
            AI Mode
          </span>
          <span className="font-mono" style={{ color: aiStatus.data?.ai_available ? '#F26A38' : '#E8B84D' }}>
            {aiStatus.data?.ai_available ? 'GEMINI' : 'DETERM.'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#15191B] text-[#F0EDE5]">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/70 lg:hidden"
            />
            <motion.aside
              initial={{ x: -270 }}
              animate={{ x: 0 }}
              exit={{ x: -270 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 w-64 lg:hidden"
            >
              {sidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#778187]/20 bg-[#15191B]/95 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-[#778187]/30 p-1.5 text-[#F0EDE5] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-[#778187] truncate">
              <span className="hidden sm:inline font-mono uppercase tracking-wider">Command</span>
              <ChevronRight className="hidden sm:inline h-3.5 w-3.5" />
              {activeEvent && (
                <>
                  <span className="hidden md:inline text-[#F0EDE5]/80 truncate max-w-[160px]">{activeEvent.name}</span>
                  <ChevronRight className="hidden md:inline h-3.5 w-3.5" />
                </>
              )}
              <span className="font-medium text-[#F0EDE5] truncate">{crumbLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {activeSimulation && (
              <Link to="/app/digital-twin" className="hidden sm:block">
                <StatusBadge
                  label={`SIM: ${activeSimulation.results.overall_state}`}
                  tone={activeSimulation.results.overall_state}
                />
              </Link>
            )}
            {activeEvent?.resilience_score !== null && activeEvent?.resilience_score !== undefined && (
              <div className="hidden md:flex items-center gap-1.5 rounded-full border border-[#5F9990]/40 bg-[#5F9990]/10 px-2.5 py-1 font-mono text-[11px] text-[#8ad1c6]">
                <Activity className="h-3.5 w-3.5" />
                RS {activeEvent.resilience_score.toFixed(1)}
              </div>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-lg border border-[#778187]/30 bg-[#202629] p-1.5 text-[#F0EDE5] hover:border-[#F26A38]/50"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#F26A38] text-[10px] font-bold text-[#15191B]">
                    {notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#778187]/30 bg-[#202629] p-3 shadow-panel z-50">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#778187]">Alerts</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-xs text-[#778187] hover:text-[#F0EDE5]">
                      Close
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#778187]">No active alerts.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {notifications.map((n) => (
                        <div key={n.id} className="rounded-lg border border-[#778187]/25 bg-[#15191B] p-2.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-[#F0EDE5]">{n.title}</span>
                            <button type="button" onClick={() => dismissNotification(n.id)} className="text-[#778187] hover:text-[#F0EDE5]">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="mt-0.5 text-[#778187]">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* User info + logout */}
            <Link
              to="/app/profile"
              className="hidden sm:flex items-center gap-2 rounded-lg border border-[#778187]/30 bg-[#202629] px-2.5 py-1.5 text-xs hover:border-[#5F9990]/60"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#F26A38]/20 font-mono text-[10px] font-bold text-[#F26A38]">
                {(user?.name || 'U')[0].toUpperCase()}
              </span>
              <span className="max-w-[110px] truncate text-[#F0EDE5]">{user?.name}</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg border border-[#778187]/30 bg-[#202629] p-1.5 text-[#778187] hover:border-[#D94B45]/50 hover:text-[#D94B45]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 blueprint-grid px-4 py-6 lg:px-8">
          <div className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Transient toast banner */}
      <AnimatePresence>
        {notifications[0] && (
          <motion.div
            key={notifications[0].id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-4 right-4 z-50 w-80 rounded-xl border border-[#778187]/35 bg-[#202629] p-3.5 shadow-panel"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-[#F0EDE5]">{notifications[0].title}</div>
                <div className="mt-0.5 text-xs text-[#778187]">{notifications[0].message}</div>
              </div>
              <button
                type="button"
                onClick={() => dismissNotification(notifications[0].id)}
                className="text-[#778187] hover:text-[#F0EDE5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
