import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Bell, ChevronDown, ChevronRight, LogOut, Menu, User as UserIcon, X } from 'lucide-react';
import { StatusBadge } from './ui';
import type { EventItem, Simulation, User } from '../../types';

interface TopNavbarProps {
  title: string;
  events: EventItem[];
  activeEvent: EventItem | undefined;
  activeSimulation: Simulation | null;
  user: User | null;
  notifications: Array<{ id: string; title: string; message: string }>;
  onOpenMobileMenu: () => void;
  onSelectEvent: (id: number | null) => void;
  onDismissNotification: (id: string) => void;
  onLogout: () => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  title,
  events,
  activeEvent,
  activeSimulation,
  user,
  notifications,
  onOpenMobileMenu,
  onSelectEvent,
  onDismissNotification,
  onLogout,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#192124]/95 px-4 backdrop-blur lg:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="rounded-lg border border-white/[0.1] bg-[#20292C] p-2 text-[#F0EDE5] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#9AA8A8]">
            <span className="hidden sm:inline">EVENTSHIELD</span>
            <ChevronRight className="hidden sm:inline h-3 w-3" />
            <span className="truncate text-[#F0EDE5]/80">{activeEvent?.name || 'Workspace'}</span>
          </div>
          <div className="truncate font-display text-sm font-semibold text-[#F0EDE5] sm:text-base">{title}</div>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Event Selector */}
        <select
          aria-label="Select active event"
          value={activeEvent?.id ?? ''}
          onChange={(e) => onSelectEvent(e.target.value ? Number(e.target.value) : null)}
          className="hidden md:block max-w-[200px] rounded-lg border border-white/[0.1] bg-[#111719] px-2.5 py-1.5 text-xs font-medium text-[#F0EDE5] focus:border-[#F26A38] focus:outline-none"
        >
          {events.length === 0 && <option value="">No events</option>}
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.name}
            </option>
          ))}
        </select>

        {/* System Status */}
        {activeSimulation ? (
          <Link to="/app/digital-twin" className="hidden sm:block">
            <StatusBadge
              label={`SIM: ${activeSimulation.results.overall_state}`}
              tone={activeSimulation.results.overall_state}
            />
          </Link>
        ) : (
          <span className="hidden lg:inline-flex items-center gap-1.5 rounded-md border border-[#5F9990]/35 bg-[#5F9990]/12 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#96dad0]">
            <Activity className="h-3 w-3" />
            Nominal
          </span>
        )}

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => { setNotifOpen((v) => !v); setMenuOpen(false); }}
            aria-label="Notifications"
            className="relative rounded-lg border border-white/[0.1] bg-[#20292C] p-2 text-[#F0EDE5] hover:border-[#F26A38]/45"
          >
            <Bell className="h-4 w-4" />
            {notifications.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#F26A38] text-[9px] font-bold text-[#111719]">
                {notifications.length}
              </span>
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-white/[0.1] bg-[#20292C] p-3 shadow-elevated z-50">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#9AA8A8]">Notifications</span>
                <button type="button" onClick={() => setNotifOpen(false)} className="text-xs text-[#9AA8A8] hover:text-[#F0EDE5]">Close</button>
              </div>
              {notifications.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#9AA8A8]">No active alerts.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {notifications.map((n) => (
                    <div key={n.id} className="rounded-lg border border-white/[0.08] bg-[#111719] p-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-[#F0EDE5]">{n.title}</span>
                        <button type="button" onClick={() => onDismissNotification(n.id)} className="text-[#9AA8A8] hover:text-[#F0EDE5]">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-[#9AA8A8]">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => { setMenuOpen((v) => !v); setNotifOpen(false); }}
            className="flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#20292C] px-2.5 py-1.5 text-xs text-[#F0EDE5] hover:border-[#5F9990]/50"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#F26A38]/20 font-mono text-[11px] font-bold text-[#F26A38]">
              {(user?.name || 'U')[0].toUpperCase()}
            </span>
            <span className="hidden sm:inline max-w-[110px] truncate">{user?.name}</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#9AA8A8]" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-xl border border-white/[0.1] bg-[#20292C] p-1.5 shadow-elevated z-50 text-xs">
              <div className="border-b border-white/[0.08] px-3 py-2">
                <div className="font-semibold text-[#F0EDE5] truncate">{user?.name}</div>
                <div className="text-[11px] text-[#9AA8A8] truncate">{user?.email}</div>
              </div>
              <Link to="/app/profile" onClick={() => setMenuOpen(false)} className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-[#F0EDE5] hover:bg-[#273235]">
                <UserIcon className="h-3.5 w-3.5 text-[#9AA8A8]" /> Profile
              </Link>
              <button
                type="button"
                onClick={onLogout}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[#ff8e88] hover:bg-[#D94B45]/15"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
