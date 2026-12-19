import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Box,
  Flame,
  GitBranch,
  Layers,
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
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EventGuard } from '../hooks/useActiveEvent';
import { analyticsApi, getErrorMessage } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import {
  Button,
  ErrorState,
  LoadingState,
  MetricCard,
  PageHeader,
  StatusBadge,
} from '../components/common/ui';
import { formatDate, formatDateTime, stateColor } from '../utils/format';

export const DashboardPage: React.FC = () => (
  <EventGuard>
    {(event) => <DashboardInner eventId={event.id} eventName={event.name} eventDate={event.event_date} venue={event.venue_name} participants={event.expected_participants} />}
  </EventGuard>
);

const DashboardInner: React.FC<{
  eventId: number;
  eventName: string;
  eventDate: string;
  venue: string;
  participants: number;
}> = ({ eventId, eventName, eventDate, venue, participants }) => {
  const activeSim = useAppStore((s) => s.activeSimulation);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['analytics', eventId],
    queryFn: () => analyticsApi.get(eventId),
  });

  if (isLoading) return <LoadingState label="Aggregating resilience telemetry…" />;
  if (error || !data) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;

  const score = data.resilience;
  const componentData = Object.values(score.components).map((c) => ({
    name: c.label.replace(' readiness', ''),
    score: c.score,
    weight: Math.round(c.weight * 100),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Command Overview"
        title={eventName}
        subtitle={`${formatDate(eventDate)} · ${venue || 'Venue'} · ${participants.toLocaleString()} expected participants`}
        actions={
          <>
            <Link to="/app/digital-twin">
              <Button variant="teal">
                <Box className="h-4 w-4" />
                Open 3D Twin
              </Button>
            </Link>
            <Link to="/app/simulations">
              <Button>
                <Flame className="h-4 w-4" />
                Run Simulation
              </Button>
            </Link>
          </>
        }
      />

      {activeSim && (
        <div className="panel-card flex flex-wrap items-center justify-between gap-4 border-[#F26A38]/45 bg-[#F26A38]/10 p-4">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge label={`Active Sim: ${activeSim.results.overall_state}`} tone={activeSim.results.overall_state} />
              <span className="font-mono text-xs text-[#F0EDE5]">{activeSim.scenario_name}</span>
            </div>
            <p className="mt-1 text-xs text-[#F0EDE5]/80">{activeSim.results.summary}</p>
          </div>
          <div className="flex gap-2">
            <Link to="/app/digital-twin">
              <Button size="sm" variant="teal">View in 3D</Button>
            </Link>
            <Link to="/app/recovery">
              <Button size="sm">Recovery Plan</Button>
            </Link>
          </div>
        </div>
      )}

      {/* Top KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          label="Resilience Score"
          value={`${score.overall}/100`}
          sub={`${score.label} · illustrative metric`}
          accent={score.overall >= 70 ? '#5F9990' : score.overall >= 50 ? '#E8B84D' : '#D94B45'}
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <MetricCard
          label="Single Points of Failure"
          value={data.quick_stats.single_points_of_failure}
          sub={`${data.quick_stats.dependencies} dependency links`}
          accent={data.quick_stats.single_points_of_failure > 0 ? '#D94B45' : '#5F9990'}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <MetricCard
          label="Resource Shortages"
          value={data.quick_stats.shortage_items}
          sub={`${data.quick_stats.resources} total resources`}
          accent={data.quick_stats.shortage_items > 0 ? '#E8B84D' : '#5F9990'}
          icon={<Package className="h-4 w-4" />}
        />
        <MetricCard
          label="Digital Twin Layout"
          value={`${data.quick_stats.floors}F / ${data.quick_stats.venue_rooms}R`}
          sub={`${data.quick_stats.venue_objects} 3D objects placed`}
          accent="#5F9990"
          icon={<Layers className="h-4 w-4" />}
        />
        <MetricCard
          label="Simulations Run"
          value={data.quick_stats.simulations}
          sub={`Avg impact ${data.quick_stats.average_impact.toFixed(1)}`}
          accent="#F26A38"
          icon={<Activity className="h-4 w-4" />}
        />
      </div>

      {/* Main Split: Resilience Components + Quick Actions & SPOFs */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="panel-card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F0EDE5]">Resilience Score Breakdown</h2>
              <p className="text-xs text-[#778187]">Weighted operational readiness (not a certified safety standard)</p>
            </div>
            <StatusBadge label={score.label} tone={score.overall >= 70 ? 'operational' : score.overall >= 50 ? 'warning' : 'failed'} />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={componentData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(119,129,135,0.18)" />
                <XAxis type="number" domain={[0, 100]} stroke="#778187" fontSize={11} />
                <YAxis type="category" dataKey="name" stroke="#F0EDE5" width={110} fontSize={12} />
                <Tooltip
                  contentStyle={{ background: '#15191B', border: '1px solid rgba(119,129,135,0.4)', borderRadius: 8, color: '#F0EDE5' }}
                  formatter={(v: number) => [`${v.toFixed(1)} / 100`, 'Score']}
                />
                <Bar dataKey="score" radius={[0, 6, 6, 0]}>
                  {componentData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.score >= 75 ? '#5F9990' : entry.score >= 50 ? '#E8B84D' : '#D94B45'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {Object.values(score.components).map((c) => (
              <div key={c.label} className="rounded-lg border border-[#778187]/20 bg-[#15191B] p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#F0EDE5]">{c.label}</span>
                  <span className="font-mono text-[#5F9990]">{Math.round(c.weight * 100)}% wt</span>
                </div>
                <p className="mt-1 text-[11px] text-[#778187] line-clamp-2">{c.explanation}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Critical SPOFs */}
          <div className="panel-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#F0EDE5]">Top Single Points of Failure</h2>
              <Link to="/app/dependencies" className="text-xs text-[#F26A38] hover:underline">
                View Graph
              </Link>
            </div>
            {data.dependency.single_points_of_failure.length === 0 ? (
              <p className="text-xs text-[#778187]">No sole-provider vulnerabilities detected.</p>
            ) : (
              <div className="space-y-2.5">
                {data.dependency.single_points_of_failure.slice(0, 5).map((spof) => (
                  <div key={spof.resource_id} className="rounded-lg border border-[#778187]/20 bg-[#15191B] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#F0EDE5]">{spof.name}</span>
                      <span className="font-mono text-xs text-[#D94B45]">{spof.exposure_percent.toFixed(0)}% exp.</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#778187]">{spof.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Command Actions */}
          <div className="panel-card p-5">
            <h2 className="mb-3 font-display text-lg font-semibold text-[#F0EDE5]">Command Modules</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { to: '/app/venue-studio', label: 'Venue Studio', icon: Layers },
                { to: '/app/dependencies', label: 'Dependencies', icon: GitBranch },
                { to: '/app/stress-test', label: 'Stress Test', icon: Flame },
                { to: '/app/recovery', label: 'Recovery Plan', icon: Wrench },
                { to: `/app/events/${eventId}`, label: 'Participants', icon: Users },
                { to: '/app/reports', label: 'PDF Report', icon: ShieldCheck },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="flex items-center gap-2 rounded-lg border border-[#778187]/25 bg-[#15191B] px-3 py-2.5 text-xs font-medium text-[#F0EDE5] hover:border-[#F26A38]/50 hover:text-[#F26A38] transition-colors"
                  >
                    <Icon className="h-4 w-4 text-[#5F9990]" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Shortages & Recent Simulations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="panel-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#F0EDE5]">Detected Resource Shortages</h2>
            <Link to="/app/resources" className="text-xs text-[#F26A38] hover:underline">Manage</Link>
          </div>
          {data.gaps.shortage_items.length === 0 ? (
            <p className="text-xs text-[#5F9990]">All configured resources meet estimated demand.</p>
          ) : (
            <div className="space-y-2.5">
              {data.gaps.shortage_items.slice(0, 6).map((item) => (
                <div key={item.resource_id} className="flex items-center justify-between rounded-lg border border-[#E8B84D]/25 bg-[#15191B] px-3 py-2.5 text-xs">
                  <div>
                    <div className="font-medium text-[#F0EDE5]">{item.name}</div>
                    <div className="text-[#778187]">
                      Available {item.available} / Required {item.required} {item.unit}
                    </div>
                  </div>
                  <StatusBadge label={`-${item.shortage} ${item.unit}`} tone="shortage" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#F0EDE5]">Recent Simulation Runs</h2>
            <Link to="/app/simulations" className="text-xs text-[#F26A38] hover:underline">Open Lab</Link>
          </div>
          {data.simulations.length === 0 ? (
            <p className="text-xs text-[#778187]">No simulations executed yet. Launch one from the Simulation Lab.</p>
          ) : (
            <div className="space-y-2.5">
              {data.simulations.slice(0, 6).map((sim) => (
                <div key={sim.id} className="flex items-center justify-between rounded-lg border border-[#778187]/20 bg-[#15191B] px-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[#F0EDE5]">{sim.scenario_name}</div>
                    <div className="text-[#778187]">
                      {formatDateTime(sim.created_at)} · {sim.affected_activities} acts affected
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs" style={{ color: stateColor(sim.impact_score > 40 ? 'failed' : sim.impact_score > 15 ? 'warning' : 'operational') }}>
                      IMP {sim.impact_score.toFixed(0)}
                    </span>
                    <span className="font-mono text-xs text-[#5F9990]">RS {sim.resilience_after.toFixed(1)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
