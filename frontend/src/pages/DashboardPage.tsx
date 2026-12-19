import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Box,
  Calendar,
  CalendarClock,
  Flame,
  GitBranch,
  MapPin,
  Package,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EventGuard } from '../hooks/useActiveEvent';
import { analyticsApi, getErrorMessage, modelApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import {
  Button,
  ChartCard,
  ErrorState,
  LoadingState,
  MetricCard,
  RiskIndicator,
  StatusBadge,
} from '../components/common/ui';
import { formatDate, formatDateTime, stateColor } from '../utils/format';
import type { EventItem } from '../types';

export const DashboardPage: React.FC = () => (
  <EventGuard>{(event) => <DashboardInner event={event} />}</EventGuard>
);

const DashboardInner: React.FC<{ event: EventItem }> = ({ event }) => {
  const activeSim = useAppStore((s) => s.activeSimulation);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['analytics', event.id],
    queryFn: () => analyticsApi.get(event.id),
  });
  const resourcesQ = useQuery({
    queryKey: ['resources', event.id],
    queryFn: () => modelApi.resources(event.id),
  });

  if (isLoading) return <LoadingState label="Synchronising command telemetry…" />;
  if (error || !data) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;

  const score = data.resilience;
  const infraResources = (resourcesQ.data || []).filter(
    (r) => !r.is_backup && ['electricity', 'internet', 'water', 'rooms', 'transportation', 'emergency'].includes(r.category)
  );

  const riskDist = [
    { name: 'SPOFs', value: data.dependency.single_points_of_failure.length, color: '#D94B45' },
    { name: 'Shortages', value: data.gaps.totals.items_with_shortage, color: '#E8B84D' },
    { name: 'Cycles', value: data.dependency.counts.cycles, color: '#F26A38' },
    { name: 'Healthy Links', value: Math.max(1, data.dependency.counts.edges - data.dependency.single_points_of_failure.length), color: '#5F9990' },
  ].filter((d) => d.value > 0);

  const utilChart = data.gaps.categories.map((c) => ({
    name: c.label,
    coverage: Math.min(140, c.utilisation_percent),
    allocated: Math.min(140, c.allocation_utilisation_percent),
  }));

  const activeRisksCount = data.dependency.single_points_of_failure.length + data.gaps.totals.items_with_shortage;

  return (
    <div className="space-y-6">
      {/* Hero Command Header */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="panel-card relative overflow-hidden p-6 lg:p-7"
      >
        <div className="absolute right-0 top-0 h-full w-1/3 bg-gradient-to-l from-[#F26A38]/[0.07] to-transparent pointer-events-none" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={event.status} tone="operational" />
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#F26A38]">
                {event.name} · {event.category}
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F0EDE5] sm:text-3xl lg:text-[34px]">
              Event Intelligence Command Centre
            </h1>
            <p className="text-sm leading-relaxed text-[#9AA8A8]">
              Monitor infrastructure, analyse operational risks, and prepare your event for unexpected disruptions.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-[11px] text-[#9AA8A8]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#5F9990]" />
                {formatDate(event.event_date)} · {event.start_time}–{event.end_time}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#5F9990]" />
                {event.venue_name || 'Venue TBD'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#5F9990]" />
                {event.expected_participants.toLocaleString()} participants
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link to="/app/digital-twin">
              <Button variant="teal" size="lg">
                <Box className="h-4 w-4" />
                Launch 3D Twin
              </Button>
            </Link>
            <Link to="/app/simulations">
              <Button size="lg">
                <Flame className="h-4 w-4" />
                Simulation Lab
              </Button>
            </Link>
          </div>
        </div>
      </motion.section>

      {activeSim && (
        <div className="panel-card flex flex-wrap items-center justify-between gap-3 border-[#F26A38]/40 bg-[#F26A38]/10 px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <StatusBadge label={`ACTIVE SIM: ${activeSim.results.overall_state}`} tone={activeSim.results.overall_state} />
              <span className="truncate font-mono text-xs text-[#F0EDE5]">{activeSim.scenario_name}</span>
            </div>
            <p className="mt-1 text-xs text-[#F0EDE5]/80">{activeSim.results.summary}</p>
          </div>
          <div className="flex gap-2">
            <Link to="/app/digital-twin"><Button size="sm" variant="teal">3D Overlay</Button></Link>
            <Link to="/app/recovery"><Button size="sm">Recovery Plan</Button></Link>
          </div>
        </div>
      )}

      {/* 5 Premium KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          index={0}
          label="Total Resources"
          value={data.quick_stats.resources}
          sub={`${data.gaps.totals.backup_count} standby backups`}
          accent="#5F9990"
          status="tracked"
          icon={<Package className="h-4 w-4" />}
        />
        <MetricCard
          index={1}
          label="Resource Availability"
          value={`${data.gaps.totals.sufficiency_percent}%`}
          sub={`${data.gaps.totals.items_with_shortage} shortage item(s)`}
          accent={data.gaps.totals.items_with_shortage > 0 ? '#E8B84D' : '#5F9990'}
          status={data.gaps.totals.items_with_shortage > 0 ? 'warning' : 'adequate'}
          icon={<Activity className="h-4 w-4" />}
        />
        <MetricCard
          index={2}
          label="Active Risks"
          value={activeRisksCount}
          sub={`${data.dependency.single_points_of_failure.length} SPOFs · ${data.gaps.totals.items_with_shortage} gaps`}
          accent={activeRisksCount > 0 ? '#D94B45' : '#5F9990'}
          status={activeRisksCount > 3 ? 'high' : activeRisksCount > 0 ? 'moderate' : 'low'}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <MetricCard
          index={3}
          label="Critical Dependencies"
          value={data.quick_stats.dependencies}
          sub={`${data.dependency.critical_paths.length} multi-hop paths`}
          accent="#F26A38"
          status={data.dependency.has_cycles ? 'cycles' : 'acyclic'}
          icon={<GitBranch className="h-4 w-4" />}
        />
        <MetricCard
          index={4}
          label="Resilience Score"
          value={score.overall.toFixed(1)}
          sub="Illustrative weighted index"
          accent={score.overall >= 70 ? '#5F9990' : score.overall >= 50 ? '#E8B84D' : '#D94B45'}
          status={score.label}
          icon={<ShieldCheck className="h-4 w-4" />}
        />
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          title="Resource Utilisation by Category"
          subtitle="Available vs required coverage (%) and allocated share (%)"
          className="lg:col-span-8"
          action={<Link to="/app/resources" className="inline-flex items-center gap-1 text-xs text-[#F26A38] hover:underline">Manage <ArrowUpRight className="h-3.5 w-3.5" /></Link>}
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={utilChart} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" stroke="#9AA8A8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#9AA8A8" fontSize={11} unit="%" tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#192124', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: '#F0EDE5', fontSize: 12 }} />
                <Bar dataKey="coverage" name="Coverage %" fill="#5F9990" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="allocated" name="Allocated %" fill="#F26A38" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Risk Distribution" subtitle="Proportional operational risk signals" className="lg:col-span-4">
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={riskDist} dataKey="value" nameKey="name" innerRadius={48} outerRadius={70} paddingAngle={3} stroke="none">
                  {riskDist.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#192124', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: '#F0EDE5', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            {riskDist.map((d) => (
              <div key={d.name} className="flex items-center justify-between rounded-lg bg-[#111719] px-2.5 py-1.5">
                <span className="flex items-center gap-1.5 text-[#9AA8A8]">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <span className="font-mono font-semibold text-[#F0EDE5] tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Infrastructure Status + Critical Dependency Alerts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          title="Infrastructure Status Panel"
          subtitle="Live operational readiness of primary utility & venue nodes"
          className="lg:col-span-7"
        >
          <div className="grid gap-2.5 sm:grid-cols-2">
            {infraResources.slice(0, 8).map((r) => {
              const simState = activeSim?.results.resource_states.find((s) => s.id === r.id);
              const statusLabel = simState?.is_target ? 'failed' : simState?.backup_active ? 'recovery' : simState?.state || r.status;
              const pct = r.required_quantity > 0 ? Math.min(100, Math.round((r.available_quantity / r.required_quantity) * 100)) : 100;
              return (
                <div key={r.id} className="rounded-xl border border-white/[0.06] bg-[#192124] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-[#F0EDE5]">{r.name}</span>
                    <StatusBadge label={statusLabel} tone={statusLabel} />
                  </div>
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#9AA8A8] tabular-nums">
                    <span className="uppercase">{r.category}</span>
                    <span>{r.available_quantity} {r.unit} ({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </ChartCard>

        <ChartCard
          title="Critical Dependency Alerts"
          subtitle="Single points of failure requiring backup mitigation"
          className="lg:col-span-5"
          action={<Link to="/app/dependencies" className="text-xs text-[#F26A38] hover:underline">Graph →</Link>}
        >
          <div className="space-y-2.5">
            {data.dependency.single_points_of_failure.slice(0, 4).map((s) => (
              <div key={s.resource_id} className="rounded-xl border border-white/[0.06] bg-[#192124] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F0EDE5]">{s.name}</span>
                  <span className="font-mono text-[10px] uppercase text-[#9AA8A8]">{s.category}</span>
                </div>
                <RiskIndicator score={s.exposure_percent} label="Cascade Exposure" />
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Bottom Row: Upcoming Activities & Recent Simulations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Upcoming Event Activities"
          subtitle="Scheduled sessions linked to infrastructure dependencies"
          action={<Link to="/app/schedule" className="inline-flex items-center gap-1 text-xs text-[#F26A38] hover:underline"><CalendarClock className="h-3.5 w-3.5" />Optimiser</Link>}
        >
          <div className="space-y-2">
            {data.activities.slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#192124] px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-medium text-[#F0EDE5]">{a.name}</div>
                  <div className="text-[11px] text-[#9AA8A8]">{a.room} · {a.expected_attendance} pax</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-[11px] text-[#5F9990] tabular-nums">{a.start_time}–{a.end_time}</div>
                  <StatusBadge label={a.priority} tone={a.priority} dot={false} />
                </div>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          title="Recent Simulation Activity"
          subtitle="Deterministic outage & recovery runs"
          action={<Link to="/app/recovery" className="inline-flex items-center gap-1 text-xs text-[#F26A38] hover:underline"><Wrench className="h-3.5 w-3.5" />Recovery</Link>}
        >
          {data.simulations.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.1] text-center p-4">
              <p className="text-xs text-[#9AA8A8]">No simulations executed yet.</p>
              <Link to="/app/simulations" className="mt-3"><Button size="sm"><Flame className="h-3.5 w-3.5" />Run First Failure Test</Button></Link>
            </div>
          ) : (
            <div className="space-y-2">
              {data.simulations.slice(0, 5).map((sim) => (
                <div key={sim.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#192124] px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[#F0EDE5]">{sim.scenario_name}</div>
                    <div className="text-[11px] text-[#9AA8A8]">{formatDateTime(sim.created_at)} · {sim.affected_activities} sessions affected</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] tabular-nums">
                    <span style={{ color: stateColor(sim.impact_score > 40 ? 'failed' : sim.impact_score > 15 ? 'warning' : 'operational') }}>
                      IMP {sim.impact_score.toFixed(0)}
                    </span>
                    <span className="text-[#5F9990]">RS {sim.resilience_after.toFixed(1)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  );
};
