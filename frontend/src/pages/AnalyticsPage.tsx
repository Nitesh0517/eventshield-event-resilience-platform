import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EventGuard } from '../hooks/useActiveEvent';
import { analyticsApi, getErrorMessage } from '../services/api';
import { ErrorState, LoadingState, MetricCard, PageHeader, StatusBadge } from '../components/common/ui';

export const AnalyticsPage: React.FC = () => (
  <EventGuard>{(event) => <AnalyticsInner eventId={event.id} eventName={event.name} />}</EventGuard>
);

const AnalyticsInner: React.FC<{ eventId: number; eventName: string }> = ({ eventId, eventName }) => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['analytics', eventId],
    queryFn: () => analyticsApi.get(eventId),
  });

  if (isLoading) return <LoadingState label="Computing analytics…" />;
  if (error || !data) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;

  const rp = data.recovery_performance;
  const simChart = [...data.simulations].reverse().slice(-12).map((s) => ({
    name: s.scenario_name.slice(0, 16),
    impact: s.impact_score,
    resilience: s.resilience_after,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Telemetry & Performance"
        title={`Analytics — ${eventName}`}
        subtitle="Deterministic resilience score components, category coverage, simulation history, and recovery performance."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Resilience Score" value={`${data.resilience.overall}/100`} sub={`${data.resilience.label} (illustrative)`} accent="#5F9990" />
        <MetricCard label="Mean Category Coverage" value={`${data.gaps.totals.sufficiency_percent}%`} sub={`${data.gaps.totals.items_with_shortage} shortage items`} accent="#E8B84D" />
        <MetricCard label="Recovery Gain (Avg)" value={`${rp.avg_recovery_gain >= 0 ? '+' : ''}${rp.avg_recovery_gain}`} sub={`${rp.recovered_runs} backup-assisted runs`} accent="#F26A38" />
        <MetricCard label="Average Impact" value={data.quick_stats.average_impact.toFixed(1)} sub={`Across ${rp.total_runs} simulations`} accent="#D94B45" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="panel-card p-5">
          <h2 className="mb-3 font-display text-lg font-semibold text-[#F0EDE5]">Scenario Impact vs Resilience</h2>
          {simChart.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-[#778187]">Run simulations to populate trend charts.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={simChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(119,129,135,0.18)" />
                  <XAxis dataKey="name" stroke="#778187" fontSize={10} />
                  <YAxis stroke="#778187" fontSize={11} domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: '#15191B', border: '1px solid rgba(119,129,135,0.4)', borderRadius: 8, color: '#F0EDE5' }} />
                  <Legend />
                  <Line type="monotone" dataKey="impact" name="Impact Score" stroke="#D94B45" strokeWidth={2.4} />
                  <Line type="monotone" dataKey="resilience" name="Resilience After" stroke="#5F9990" strokeWidth={2.4} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="panel-card p-5">
          <h2 className="mb-3 font-display text-lg font-semibold text-[#F0EDE5]">Resource Coverage by Category (%)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.gaps.categories}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(119,129,135,0.18)" />
                <XAxis dataKey="label" stroke="#778187" fontSize={10} />
                <YAxis stroke="#778187" fontSize={11} unit="%" />
                <Tooltip contentStyle={{ background: '#15191B', border: '1px solid rgba(119,129,135,0.4)', borderRadius: 8, color: '#F0EDE5' }} />
                <Bar dataKey="utilisation_percent" name="Coverage %" fill="#5F9990" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recovery comparison + top tested targets */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="panel-card p-5 space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#F0EDE5]">Recovery Performance Summary</h2>
          <div className="grid grid-cols-2 gap-3 font-mono text-xs">
            <div className="rounded-lg bg-[#15191B] p-3">
              <div className="text-[#778187]">Avg RS (With Backups)</div>
              <div className="mt-1 text-xl font-bold text-[#5F9990]">{rp.avg_resilience_with_backups}</div>
            </div>
            <div className="rounded-lg bg-[#15191B] p-3">
              <div className="text-[#778187]">Avg RS (No Backups)</div>
              <div className="mt-1 text-xl font-bold text-[#D94B45]">{rp.avg_resilience_without_backups}</div>
            </div>
          </div>
          <p className="text-[11px] text-[#778187]">{data.resilience.method}</p>
        </div>

        <div className="panel-card p-5 space-y-2">
          <h2 className="font-display text-lg font-semibold text-[#F0EDE5]">Most Tested Failure Targets</h2>
          {rp.top_tested_targets.length === 0 ? (
            <p className="text-xs text-[#778187]">No simulation targets recorded yet.</p>
          ) : (
            rp.top_tested_targets.map((t) => (
              <div key={t.name} className="flex items-center justify-between rounded-lg bg-[#15191B] px-3 py-2 text-xs">
                <span className="text-[#F0EDE5]">{t.name}</span>
                <StatusBadge label={`${t.count} runs`} tone="recovery" dot={false} />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
