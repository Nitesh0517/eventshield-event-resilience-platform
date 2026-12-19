import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Flame, ShieldCheck, Wrench } from 'lucide-react';
import { EventGuard } from '../hooks/useActiveEvent';
import { getErrorMessage, modelApi, simApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { Button, Field, PageHeader, StatusBadge, inputCls } from '../components/common/ui';
import { formatDateTime } from '../utils/format';

export const RecoveryPlannerPage: React.FC = () => (
  <EventGuard>{(event) => <RecoveryInner eventId={event.id} eventName={event.name} />}</EventGuard>
);

const RecoveryInner: React.FC<{ eventId: number; eventName: string }> = ({ eventId, eventName }) => {
  const qc = useQueryClient();
  const { activeSimulation, setActiveSimulation, pushNotification } = useAppStore();
  const resQ = useQuery({ queryKey: ['resources', eventId], queryFn: () => modelApi.resources(eventId) });
  const plansQ = useQuery({ queryKey: ['recovery-plans', eventId], queryFn: () => simApi.recoveryPlans(eventId) });

  const [planName, setPlanName] = useState('Failover Recovery Plan');
  const [selectedBackups, setSelectedBackups] = useState<number[]>([]);

  const backups = (resQ.data || []).filter((r) => r.is_backup);

  const createPlanMut = useMutation({
    mutationFn: () =>
      simApi.createRecoveryPlan(eventId, {
        simulation_id: activeSimulation?.id,
        name: planName,
        activated_backup_ids: selectedBackups,
      }),
    onSuccess: (plan) => {
      qc.invalidateQueries({ queryKey: ['recovery-plans', eventId] });
      pushNotification('Recovery plan saved', `Validated: ${plan.validation_summary.valid ? 'OK' : 'Has warnings'}`, 'success');
    },
    onError: (e) => pushNotification('Plan error', getErrorMessage(e), 'error'),
  });

  const applyPlanMut = useMutation({
    mutationFn: (planId: number) => simApi.applyRecoveryPlan(eventId, planId),
    onSuccess: async (plan) => {
      qc.invalidateQueries({ queryKey: ['recovery-plans', eventId] });
      qc.invalidateQueries({ queryKey: ['resources', eventId] });
      qc.invalidateQueries({ queryKey: ['analytics', eventId] });
      if (activeSimulation) {
        const recovered = await simApi.recover(eventId, activeSimulation.id, plan.activated_backup_ids);
        setActiveSimulation(recovered);
      }
      pushNotification('Recovery plan applied', `Backups activated and simulation re-evaluated.`, 'success');
    },
    onError: (e) => pushNotification('Apply failed', getErrorMessage(e), 'error'),
  });

  const toggleBackup = (id: number) => {
    setSelectedBackups((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Validated Failover Orchestration"
        title={`Recovery Planner — ${eventName}`}
        subtitle="Review rule-based recommendations, validate standby resource availability, apply recovery plans and verify resilience before vs after."
        actions={
          <Link to="/app/simulations">
            <Button variant="secondary"><Flame className="h-4 w-4" />Simulation Lab</Button>
          </Link>
        }
      />

      {activeSimulation ? (
        <div className="panel-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <StatusBadge label={activeSimulation.results.overall_state} tone={activeSimulation.results.overall_state} />
                <h2 className="font-display text-lg font-bold text-[#F0EDE5]">Recommendations for: {activeSimulation.scenario_name}</h2>
              </div>
              <p className="mt-1 text-xs text-[#778187]">
                Resilience: {activeSimulation.resilience_before.toFixed(1)} → <strong className="text-[#5F9990]">{activeSimulation.resilience_after.toFixed(1)}</strong>
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {activeSimulation.results.recovery_plan.map((rec) => (
              <div key={rec.id} className="rounded-xl border border-[#778187]/25 bg-[#15191B] p-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={rec.priority} tone={rec.priority} />
                      <StatusBadge label={rec.status} tone={rec.status === 'active' ? 'operational' : rec.status === 'unresolved' ? 'failed' : 'warning'} dot={false} />
                      {rec.estimated_recovery_minutes !== undefined && (
                        <span className="font-mono text-[10px] text-[#778187]">ETA ~{rec.estimated_recovery_minutes} min</span>
                      )}
                    </div>
                    <h3 className="mt-2 font-display text-base font-semibold text-[#F0EDE5]">{rec.action}</h3>
                    <p className="mt-1 text-[#778187]"><strong className="text-[#F0EDE5]/80">Problem:</strong> {rec.problem}</p>
                    <p className="mt-0.5 text-[#778187]"><strong className="text-[#F0EDE5]/80">Reason:</strong> {rec.reason}</p>
                    <p className="mt-0.5 text-[#5F9990]"><strong>Expected impact:</strong> {rec.expected_impact}</p>
                    {rec.constraints && rec.constraints.length > 0 && (
                      <div className="mt-1.5 text-[11px] text-[#E8B84D]">Constraints: {rec.constraints.join(' · ')}</div>
                    )}
                  </div>
                  {rec.backup_id && rec.status !== 'active' && (
                    <Button
                      size="sm"
                      variant={selectedBackups.includes(rec.backup_id) ? 'teal' : 'primary'}
                      onClick={() => toggleBackup(rec.backup_id!)}
                    >
                      {selectedBackups.includes(rec.backup_id) ? 'Selected' : 'Select Backup'}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="panel-card p-8 text-center">
          <Wrench className="h-9 w-9 text-[#F26A38]/60 mx-auto mb-2" />
          <h3 className="font-display text-lg font-semibold text-[#F0EDE5]">No active simulation loaded</h3>
          <p className="mt-1 text-xs text-[#778187]">Run a failure scenario in the Simulation Lab first to generate targeted recommendations, or create a manual backup plan below.</p>
        </div>
      )}

      {/* Create & Validate Recovery Plan */}
      <div className="panel-card p-5 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#F0EDE5]">Build &amp; Validate Recovery Plan</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Plan Name">
            <input className={inputCls} value={planName} onChange={(e) => setPlanName(e.target.value)} />
          </Field>
          <div>
            <div className="mb-1.5 font-mono text-[11px] uppercase text-[#778187]">Select Available Backups</div>
            <div className="space-y-1.5 rounded-lg border border-[#778187]/25 bg-[#15191B] p-2.5">
              {backups.map((b) => (
                <label key={b.id} className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="accent-[#5F9990]"
                      disabled={b.status === 'failed'}
                      checked={selectedBackups.includes(b.id)}
                      onChange={() => toggleBackup(b.id)}
                    />
                    <span className={b.status === 'failed' ? 'line-through text-[#778187]' : 'text-[#F0EDE5]'}>{b.name}</span>
                  </span>
                  <StatusBadge label={b.status} tone={b.status} dot={false} />
                </label>
              ))}
            </div>
          </div>
        </div>
        <Button onClick={() => createPlanMut.mutate()} disabled={createPlanMut.isPending}>
          <ShieldCheck className="h-4 w-4" />
          Validate &amp; Save Recovery Plan
        </Button>
      </div>

      {/* Saved Recovery Plans */}
      <div className="panel-card p-5">
        <h2 className="mb-3 font-display text-lg font-semibold text-[#F0EDE5]">Saved Plans</h2>
        {(plansQ.data || []).length === 0 ? (
          <p className="text-xs text-[#778187]">No recovery plans saved yet.</p>
        ) : (
          <div className="space-y-3">
            {(plansQ.data || []).map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#778187]/25 bg-[#15191B] p-4 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-semibold text-[#F0EDE5]">{p.name}</span>
                    <StatusBadge label={p.status} tone={p.status === 'applied' ? 'applied' : 'warning'} />
                  </div>
                  <div className="mt-1 text-[#778187]">
                    {formatDateTime(p.created_at)} · Resilience {p.resilience_before.toFixed(1)} → <strong className="text-[#5F9990]">{p.resilience_after.toFixed(1)}</strong>
                  </div>
                </div>
                {p.status !== 'applied' ? (
                  <Button size="sm" variant="teal" onClick={() => applyPlanMut.mutate(p.id)}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Apply Plan
                  </Button>
                ) : (
                  <span className="font-mono text-[11px] text-[#5F9990]">APPLIED</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
