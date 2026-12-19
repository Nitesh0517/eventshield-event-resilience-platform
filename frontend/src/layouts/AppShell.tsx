import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { AppSidebar } from '../components/common/AppSidebar';
import { TopNavbar } from '../components/common/TopNavbar';
import { ToastNotification } from '../components/common/ui';
import { useActiveEvent } from '../hooks/useActiveEvent';
import { aiApi, authApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';

const ROUTE_TITLES: Record<string, string> = {
  dashboard: 'Overview Dashboard',
  events: 'My Events',
  new: 'Create Event',
  'venue-studio': 'Venue Studio',
  'digital-twin': '3D Digital Twin',
  resources: 'Resource Manager',
  dependencies: 'Dependency Intelligence',
  simulations: 'Simulation Lab',
  'stress-test': 'Stress Testing',
  recovery: 'Recovery Planner',
  schedule: 'Schedule Optimiser',
  analytics: 'Analytics',
  reports: 'Reports',
  profile: 'User Profile',
  settings: 'Settings',
};

export const AppShell: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout, activeSimulation, notifications, dismissNotification, setActiveEventId } = useAppStore();
  const { events, activeEvent } = useActiveEvent();
  const location = useLocation();
  const navigate = useNavigate();

  const aiStatus = useQuery({ queryKey: ['ai-status'], queryFn: aiApi.status, staleTime: 60_000 });
  const segments = location.pathname.split('/').filter(Boolean).slice(1);
  const key = segments[segments.length - 1] || 'dashboard';
  const title = ROUTE_TITLES[key] || (Number.isFinite(Number(key)) ? 'Event Details' : key);
  const isFullViewport = key === 'digital-twin';

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // stateless token sign-out
    }
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-[#111719] text-[#F0EDE5]">
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0">
        <AppSidebar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((v) => !v)}
          aiAvailable={Boolean(aiStatus.data?.ai_available)}
        />
      </aside>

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
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 lg:hidden"
            >
              <AppSidebar
                collapsed={false}
                onToggleCollapse={() => {}}
                aiAvailable={Boolean(aiStatus.data?.ai_available)}
                onNavigate={() => setMobileOpen(false)}
                mobileClose={() => setMobileOpen(false)}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNavbar
          title={title}
          events={events}
          activeEvent={activeEvent}
          activeSimulation={activeSimulation}
          user={user}
          notifications={notifications}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onSelectEvent={setActiveEventId}
          onDismissNotification={dismissNotification}
          onLogout={handleLogout}
        />

        <main className={isFullViewport ? 'flex-1 bg-[#111719] overflow-hidden' : 'flex-1 blueprint-grid px-4 py-6 lg:px-8'}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className={isFullViewport ? 'h-full' : 'mx-auto max-w-[1460px]'}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <ToastNotification notification={notifications[0]} onDismiss={dismissNotification} />
    </div>
  );
};
