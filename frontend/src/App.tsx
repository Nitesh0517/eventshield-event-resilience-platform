import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { useAppStore } from './store/useAppStore';
import { AppShell } from './layouts/AppShell';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DemoAccessPage } from './pages/DemoAccessPage';
import { AboutPage } from './pages/AboutPage';
import { DashboardPage } from './pages/DashboardPage';
import { EventsPage } from './pages/EventsPage';
import { CreateEventPage } from './pages/CreateEventPage';
import { EventDetailsPage } from './pages/EventDetailsPage';
import { VenueStudioPage } from './pages/VenueStudioPage';
import { DigitalTwinPage } from './pages/DigitalTwinPage';
import { ResourcesPage } from './pages/ResourcesPage';
import { DependenciesPage } from './pages/DependenciesPage';
import { SimulationLabPage } from './pages/SimulationLabPage';
import { StressTestPage } from './pages/StressTestPage';
import { RecoveryPlannerPage } from './pages/RecoveryPlannerPage';
import { ScheduleOptimiserPage } from './pages/ScheduleOptimiserPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ReportsPage } from './pages/ReportsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const token = useAppStore((s) => s.token);
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export function App() {
  return (
    <MotionConfig reducedMotion="user">
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/demo" element={<DemoAccessPage />} />
          <Route path="/about" element={<AboutPage />} />

          {/* Authenticated Command Centre */}
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="events/new" element={<CreateEventPage />} />
            <Route path="events/:eventId" element={<EventDetailsPage />} />
            <Route path="venue-studio" element={<VenueStudioPage />} />
            <Route path="digital-twin" element={<DigitalTwinPage />} />
            <Route path="resources" element={<ResourcesPage />} />
            <Route path="dependencies" element={<DependenciesPage />} />
            <Route path="simulations" element={<SimulationLabPage />} />
            <Route path="stress-test" element={<StressTestPage />} />
            <Route path="recovery" element={<RecoveryPlannerPage />} />
            <Route path="schedule" element={<ScheduleOptimiserPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
    </MotionConfig>
  );
}

export default App;
