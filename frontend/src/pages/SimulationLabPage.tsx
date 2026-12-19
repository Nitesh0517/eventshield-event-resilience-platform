import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Flame, Play, Sparkles, Trash2, Wrench } from 'lucide-react';
import { EventGuard } from '../hooks/useActiveEvent';
import { aiApi, getErrorMessage, modelApi, simApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { Button, Field, LoadingState, MetricCard, PageHeader, StatusBadge, inputCls } from '../components/common/ui';
import { formatDateTime } from '../utils/format';

export const SimulationLabPage: React.FC = () => (
  <EventGuard>{(event) => <SimulationLabInner eventId={event.id} eventName={event.name} />}</EventGuard>
);

const SimulationLabInner: React.FC<{ eventId: number; eventName: string }> = ({ eventId, eventName }) => {
  const qc = useQueryClient();
  const { activeSimulation, setActiveSimulation, pushNotification } = useAppStore();

  const resQ = useQuery({ queryKey: ['resources', eventId], queryFn: () => modelApi.resources(eventId) });
  const scenQ = useQuery({ queryKey: ['scenarios', eventId], queryFn: () => simApi.scenarios(eventId) });
  const histQ = useQuery({ queryKey: ['simulations', eventId], queryFn: () => simApi.list(eventId) });

  const [name, setName] = useState('Main electricity failure');
  const [targetIds, setTargetIds] = useState<number[]>([]);
  const [backupIds, setBackupIds] = useState<number[]>([]);
  const [severity, setSeverity] = useState(1.0);
  const [duration, setDuration] = useState(120);
  const [startTime, setStartTime] = useState('09:30');
  const [aiExplain, setAiExplain] = useState<string | null>(null);

  const runMut = useMutation({
    mutationFn: () =>
      simApi.run(eventId, {
        scenario_name: name,
        target_resource_ids: targetIds,
        severity,
        start_time: startTime,
        duration_minutes: duration,
        activated_backup_ids: backupIds,
      }),
    onSuccess: (sim) => {
      setActiveSimulation(sim);
      setAiExplain(null);
      qc.invalidateQueries({ queryKey: ['simulations', eventId] });
      qc.invalidateQueries({ queryKey: ['analytics', eventId] });
      pushNotification('Simulation complete', sim.results.summary, sim.results.overall_state === 'recovery' ? 'success' : 'warning');
    },
    onError: (e) => pushNotification('Simulation error', getErrorMessage(e), 'error'),
  });

  const recoverMut = useMutation({
    mutationFn: (simId: number) => simApi.recover(eventId, simId, backupIds),
    onSuccess: (sim) => {
      setActiveSimulation(sim);
      qc.invalidateQueries({ queryKey: ['simulations', eventId] });
      pushNotification('Recovery simulation complete', `Resilience ${sim.resilience_before} → ${sim.resilience_after}`, 'success');
    },
    onError: (e) => pushNotification('Recovery error', getErrorMessage(e), 'error'),
  });

  const delMut = useMutation({
    mutationFn: (simId: number) => simApi.remove(eventId, simId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['simulations', eventId] }),
  });

  const loadSim = async (simId: number) => {
    const full = await simApi.get(eventId, simId);
    setActiveSimulation(full);
    setTargetIds(full.target_resource_ids);
    setBackupIds(full.activated_backup_ids);
    setSeverity(full.severity);
    setDuration(full.duration_minutes);
    setName(full.scenario_name);
    setAiExplain(null);
  };

  const askAi = async () => {
    if (!activeSimulation) return;
    const res = await aiApi.explainSimulation(eventId, activeSimulation.id);
    setAiExplain(res.explanation || res.message || res.deterministic_summary);
  };

  if (resQ.isLoading) return <LoadingState label="Loading simulation lab…" />;

  const primaries = (resQ.data || []).filter((r) => !r.is_backup);
  const backups = (resQ.data || []).filter((r) => r.is_backup);

  const toggle = (list: number[], setList: (v: number[]) => void, id: number) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const sim = activeSimulation;

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Core Engine · Deterministic Cascade"
        title={`Failure Simulation Lab — ${eventName}`}
        subtitle="Inject single or simultaneous outages with severity and duration controls, then test backup recovery and send results straight to the 3D Digital Twin."
        actions={
          sim && (
            <>
              <Link to="/app/digital-twin"><Button variant="teal"><Box className="h-4 w-4" />Visualise in 3D</Button></Link>
              <Link to="/app/recovery"><Button><Wrench className="h-4 w-4" />Recovery Planner</Button></Link>
            </>
          )
        }
      />

      {/* Preset Chips */}
      <div className="panel-card p-4">
        <div className="mb-2 font-mono text-[10px] uppercase tracking-widest text-[#778187]">Scenario Presets</div>
        <div className="flex flex-wrap gap-2">
          {(scenQ.data || []).map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => {
                setName(sc.name);
                setTargetIds(sc.target_resource_ids);
                setBackupIds(sc.activated_backup_ids);
                setSeverity(sc.severity);
                setDuration(sc.duration_minutes);
              }}
              className="rounded-lg border border-[#778187]/30 bg-[#15191B] px-3 py-1.5 text-xs text-[#F0EDE5] hover:border-[#F26A38]/60 hover:text-[#F26A38] transition-colors"
            >
              {sc.name}
            </button>
          ))}
        </div>
      </div>

      {/* Configurator */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="panel-card p-5 space-y-4 lg:col-span-5">
          <h2 className="font-display text-lg font-semibold text-[#F0EDE5]">Configure Fault</h2>
          <Field label="Scenario Name">
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>

          <div>
            <div className="mb-1.5 font-mono text-[11px] uppercase text-[#778187]">Target Primary Resources (Multi-select)</div>
            <div className="max-h-44 overflow-y-auto space-y-1 rounded-lg border border-[#778187]/25 bg-[#15191B] p-2">
              {primaries.map((r) => (
                <label key={r.id} className="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs hover:bg-[#202629]">
                  <span className="flex items-center gap-2">
                    <input type="checkbox" className="accent-[#D94B45]" checked={targetIds.includes(r.id)} onChange={() => toggle(targetIds, setTargetIds, r.id)} />
                    {r.name}
                  </span>
                  <span className="font-mono text-[10px] text-[#778187]">{r.category}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Field label={`Severity ${Math.round(severity * 100)}%`}>
              <input type="range" min="0.1" max="1" step="0.05" value={severity} onChange={(e) => setSeverity(Number(e.target.value))} className="w-full accent-[#F26A38]" />
            </Field>
            <Field label="Duration (min)">
              <input type="number" min={5} max={1440} className={inputCls} value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
            </Field>
            <Field label="Start Time">
              <input type="time" className={inputCls} value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </Field>
          </div>

          <div>
            <div className="mb-1.5 font-mono text-[11px] uppercase text-[#778187]">Activate Standby Backups</div>
            <div className="space-y-1 rounded-lg border border-[#778187]/25 bg-[#15191B] p-2">
              {backups.length === 0 ? (
                <div className="text-xs text-[#778187] p-1">No backup resources configured.</div>
              ) : (
                backups.map((b) => (
                  <label key={b.id} className="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs hover:bg-[#202629]">
                    <span className="flex items-center gap-2">
                      <input type="checkbox" className="accent-[#5F9990]" checked={backupIds.includes(b.id)} onChange={() => toggle(backupIds, setBackupIds, b.id)} />
                      {b.name}
                    </span>
                    <span className="font-mono text-[10px] text-[#5F9990]">for {b.backup_for}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <Button className="flex-1" disabled={targetIds.length === 0 || runMut.isPending} onClick={() => runMut.mutate()}>
              <Play className="h-4 w-4" />
              {runMut.isPending ? 'Simulating…' : 'Run Simulation'}
            </Button>
            {sim && (
              <Button variant="teal" disabled={backupIds.length === 0 || recoverMut.isPending} onClick={() => recoverMut.mutate(sim.id)}>
                <Wrench className="h-4 w-4" />
                Re-run Recovery
              </Button>
            )}
          </div>
        </div>

        {/* Live Result Panel */}
        <div className="space-y-4 lg:col-span-7">
          {!sim ? (
            <div className="panel-card flex h-full flex-col items-center justify-center p-12 text-center">
              <Flame className="h-10 w-10 text-[#F26A38]/60 mb-3" />
              <h3 className="font-display text-lg font-semibold text-[#F0EDE5]">Select a scenario and run</h3>
              <p className="mt-1 max-w-md text-xs text-[#778187]">
                Results will compute cascading resource/activity impacts, backup runtime exhaustion, revised schedules and recovery plans.
              </p>
            </div>
          ) : (
            <>
              <div className="panel-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={sim.results.overall_state} tone={sim.results.overall_state} />
                      <h3 className="font-display text-lg font-bold text-[#F0EDE5]">{sim.scenario_name}</h3>
                    </div>
                    <p className="mt-1 text-xs text-[#778187]">{sim.results.summary}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={askAi}>
                    <Sparkles className="h-3.5 w-3.5 text-[#F26A38]" />Explain
                  </Button>
                </div>

                {aiExplain && (
                  <div className="rounded-lg border border-[#F26A38]/35 bg-[#F26A38]/10 p-3 text-xs text-[#F0EDE5]">
                    {aiExplain}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <MetricCard label="Impact Score" value={sim.impact_score.toFixed(1)} accent={sim.impact_score > 40 ? '#D94B45' : '#E8B84D'} />
                  <MetricCard label="Resilience After" value={sim.resilience_after.toFixed(1)} sub={`Baseline ${sim.resilience_before.toFixed(1)}`} accent="#5F9990" />
                  <MetricCard label="Affected Acts" value={`${sim.results.affected_counts.activities}/${sim.results.affected_counts.total_activities}`} accent="#F26A38" />
                  <MetricCard label="Affected Rooms" value={sim.results.affected_counts.rooms} accent="#E8B84D" />
                </div>
              </div>

              {/* Duration & Backup Exhaustion Analysis */}
              {sim.results.duration_analysis?.length > 0 && (
                <div className="panel-card p-4">
                  <div className="mb-2 font-mono text-[10px] uppercase tracking-widest text-[#778187]">Duration &amp; Backup Runtime Analysis</div>
                  <div className="space-y-2">
                    {sim.results.duration_analysis.map((d) => (
                      <div key={d.resource_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#15191B] p-2.5 text-xs">
                        <div>
                          <span className="font-medium text-[#F0EDE5]">{d.resource_name}</span>
                          <span className="ml-2 text-[#778187]">{d.note}</span>
                        </div>
                        <StatusBadge label={`Risk: ${d.exhaustion_risk}`} tone={d.exhaustion_risk} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Activity Impact Table */}
              <div className="panel-card p-4">
                <div className="mb-2 font-mono text-[10px] uppercase tracking-widest text-[#778187]">Affected Activities &amp; Cascade</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {sim.results.activity_states.map((a) => (
                    <div key={a.id} className="flex items-center justify-between rounded-lg border border-[#778187]/20 bg-[#15191B] px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[#F0EDE5]">{a.name}</div>
                        <div className="text-[10px] text-[#778187]">{a.room} · {a.start_time}–{a.end_time}</div>
                      </div>
                      <StatusBadge label={`${a.state} ${Math.round(a.impact * 100)}%`} tone={a.state} />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Simulation History */}
      <div className="panel-card p-5">
        <h2 className="mb-3 font-display text-lg font-semibold text-[#F0EDE5]">Saved Simulation History</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#778187]/25 font-mono uppercase text-[#778187]">
              <tr>
                <th className="py-2 pr-3">Scenario</th>
                <th className="py-2 pr-3">Severity / Dur</th>
                <th className="py-2 pr-3">Impact</th>
                <th className="py-2 pr-3">Resilience</th>
                <th className="py-2 pr-3">Ran</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#778187]/15">
              {(histQ.data || []).map((h) => (
                <tr key={h.id} className="hover:bg-[#15191B]/60">
                  <td className="py-2 pr-3 font-medium text-[#F0EDE5]">{h.scenario_name}</td>
                  <td className="py-2 pr-3 font-mono text-[#778187]">{Math.round(h.severity * 100)}% · {h.duration_minutes}m</td>
                  <td className="py-2 pr-3 font-mono text-[#F26A38]">{h.impact_score.toFixed(1)}</td>
                  <td className="py-2 pr-3 font-mono text-[#5F9990]">{h.resilience_before.toFixed(1)} → {h.resilience_after.toFixed(1)}</td>
                  <td className="py-2 pr-3 text-[#778187]">{formatDateTime(h.created_at)}</td>
                  <td className="py-2 text-right space-x-2">
                    <Button size="sm" variant="secondary" onClick={() => loadSim(h.id)}>Load</Button>
                    <button type="button" onClick={() => delMut.mutate(h.id)} className="text-[#778187] hover:text-[#D94B45] align-middle">
                      <Trash2 className="h-4 w-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
