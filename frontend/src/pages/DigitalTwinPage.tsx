import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Cable, Eye, Flame, RotateCcw, Tag, Wrench } from 'lucide-react';
import { EventGuard } from '../hooks/useActiveEvent';
import { modelApi, simApi, venueApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { DigitalTwinScene } from '../three/DigitalTwinScene';
import { Button, LoadingState, PageHeader, StatusBadge } from '../components/common/ui';

export const DigitalTwinPage: React.FC = () => (
  <EventGuard>{(event) => <DigitalTwinInner eventId={event.id} eventName={event.name} />}</EventGuard>
);

const DigitalTwinInner: React.FC<{ eventId: number; eventName: string }> = ({ eventId, eventName }) => {
  const { activeSimulation, setActiveSimulation, pushNotification } = useAppStore();
  const [floorMode, setFloorMode] = useState<number | 'all'>('all');
  const [showConduits, setShowConduits] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [selected, setSelected] = useState<{ kind: 'room' | 'object'; id: number } | null>(null);

  const venueQ = useQuery({ queryKey: ['venue', eventId], queryFn: () => venueApi.layout(eventId) });
  const resQ = useQuery({ queryKey: ['resources', eventId], queryFn: () => modelApi.resources(eventId) });
  const depQ = useQuery({ queryKey: ['dependencies', eventId], queryFn: () => modelApi.dependencies(eventId) });

  const quickFailMut = useMutation({
    mutationFn: (payload: { name: string; targetIds: number[]; backups?: number[] }) =>
      simApi.run(eventId, {
        scenario_name: payload.name,
        target_resource_ids: payload.targetIds,
        severity: 1.0,
        duration_minutes: 120,
        activated_backup_ids: payload.backups || [],
      }),
    onSuccess: (sim) => {
      setActiveSimulation(sim);
      pushNotification('Simulation applied to 3D Twin', sim.results.summary, sim.results.overall_state === 'recovery' ? 'success' : 'warning');
    },
  });

  if (venueQ.isLoading || resQ.isLoading || depQ.isLoading) {
    return <LoadingState label="Constructing 3D Digital Twin…" />;
  }

  const layout = venueQ.data!;
  const resources = resQ.data || [];
  const dependencies = depQ.data || [];

  const powerRes = resources.find((r) => r.category === 'electricity' && !r.is_backup);
  const genRes = resources.find((r) => r.category === 'electricity' && r.is_backup);
  const netRes = resources.find((r) => r.category === 'internet' && !r.is_backup);

  const selectedRoom = selected?.kind === 'room' ? layout.rooms.find((r) => r.id === selected.id) : null;
  const selectedObj = selected?.kind === 'object' ? layout.objects.find((o) => o.id === selected.id) : null;
  const linkedResource = resources.find((r) => r.id === (selectedRoom?.resource_id ?? selectedObj?.resource_id));
  const simResState = activeSimulation && linkedResource
    ? activeSimulation.results.resource_states.find((s) => s.id === linkedResource.id)
    : null;
  const simRoomState = activeSimulation && selectedRoom
    ? activeSimulation.results.affected_rooms?.find((r) => r.room === selectedRoom.name)
    : null;

  return (
    <div className="space-y-4">
      <PageHeader
        badge="Three.js · React Three Fiber"
        title={`3D Digital Twin — ${eventName}`}
        subtitle="Real interactive multi-floor venue geometry driven by backend layout data and live cascading failure simulations."
        actions={
          <>
            {powerRes && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => quickFailMut.mutate({ name: 'Main electricity failure', targetIds: [powerRes.id] })}
              >
                <Flame className="h-3.5 w-3.5" />
                Fail Power
              </Button>
            )}
            {powerRes && genRes && (
              <Button
                size="sm"
                variant="teal"
                onClick={() => quickFailMut.mutate({ name: 'Power failure + generator recovery', targetIds: [powerRes.id], backups: [genRes.id] })}
              >
                <Wrench className="h-3.5 w-3.5" />
                Activate Backup Gen
              </Button>
            )}
            {netRes && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => quickFailMut.mutate({ name: 'Internet outage', targetIds: [netRes.id] })}
              >
                Fail Internet
              </Button>
            )}
            {activeSimulation && (
              <Button size="sm" variant="ghost" onClick={() => setActiveSimulation(null)}>
                Reset View
              </Button>
            )}
          </>
        }
      />

      {/* Controls Bar */}
      <div className="panel-card flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFloorMode('all')}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${floorMode === 'all' ? 'border-[#F26A38] bg-[#F26A38]/20 text-[#F0EDE5]' : 'border-[#778187]/30 bg-[#15191B] text-[#778187]'}`}
          >
            All Floors (Exploded)
          </button>
          {layout.floors.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFloorMode(f.id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${floorMode === f.id ? 'border-[#F26A38] bg-[#F26A38]/20 text-[#F0EDE5]' : 'border-[#778187]/30 bg-[#15191B] text-[#778187]'}`}
            >
              L{f.level} · {f.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant={showConduits ? 'teal' : 'secondary'} onClick={() => setShowConduits((v) => !v)}>
            <Cable className="h-3.5 w-3.5" />Conduits
          </Button>
          <Button size="sm" variant={showLabels ? 'teal' : 'secondary'} onClick={() => setShowLabels((v) => !v)}>
            <Tag className="h-3.5 w-3.5" />Labels
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setResetSignal((n) => n + 1)}>
            <RotateCcw className="h-3.5 w-3.5" />Reset Camera
          </Button>
        </div>
      </div>

      {/* 3D Viewport + Side Telemetry Inspector */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="panel-card relative overflow-hidden lg:col-span-9 h-[580px]">
          <DigitalTwinScene
            layout={layout}
            resources={resources}
            dependencies={dependencies}
            simulation={activeSimulation}
            activeFloorId={floorMode}
            showConduits={showConduits}
            showLabels={showLabels}
            selected={selected}
            onSelect={setSelected}
            resetSignal={resetSignal}
          />
          {/* Floating Legend */}
          <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2 rounded-lg border border-[#778187]/30 bg-[#15191B]/85 px-3 py-1.5 backdrop-blur">
            {[
              ['Operational', '#5F9990'],
              ['Warning / Degraded', '#E8B84D'],
              ['Failed', '#D94B45'],
              ['Recovering', '#F26A38'],
            ].map(([label, col]) => (
              <span key={label} className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#F0EDE5]">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: col }} />
                {label}
              </span>
            ))}
          </div>
          {activeSimulation && (
            <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-[#F26A38]/40 bg-[#15191B]/90 px-3 py-2 backdrop-blur max-w-sm">
              <div className="flex items-center gap-2">
                <StatusBadge label={activeSimulation.results.overall_state} tone={activeSimulation.results.overall_state} />
                <span className="font-mono text-[11px] text-[#F0EDE5]">RS {activeSimulation.resilience_after.toFixed(1)}</span>
              </div>
              <div className="mt-1 text-[11px] text-[#778187]">{activeSimulation.scenario_name}</div>
            </div>
          )}
        </div>

        {/* Inspector */}
        <div className="space-y-4 lg:col-span-3">
          <div className="panel-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#F26A38]" />
              <h3 className="font-display text-sm font-semibold text-[#F0EDE5]">Object / Room Telemetry</h3>
            </div>
            {selectedRoom ? (
              <div className="space-y-2 text-xs">
                <div className="font-display text-base font-bold text-[#F0EDE5]">{selectedRoom.name}</div>
                <StatusBadge label={simRoomState?.state || simResState?.state || 'operational'} tone={simRoomState?.state || simResState?.state || 'operational'} />
                <div className="grid grid-cols-2 gap-2 pt-2 font-mono text-[11px]">
                  <div className="rounded bg-[#15191B] p-2">
                    <div className="text-[#778187]">Capacity</div>
                    <div className="text-[#F0EDE5] font-semibold">{selectedRoom.capacity} pax</div>
                  </div>
                  <div className="rounded bg-[#15191B] p-2">
                    <div className="text-[#778187]">Dimensions</div>
                    <div className="text-[#F0EDE5] font-semibold">{selectedRoom.width}×{selectedRoom.depth}m</div>
                  </div>
                </div>
                {simRoomState?.affected_activities && simRoomState.affected_activities.length > 0 && (
                  <div className="rounded border border-[#D94B45]/30 bg-[#D94B45]/10 p-2">
                    <div className="font-mono text-[10px] uppercase text-[#ff8680]">Affected Sessions</div>
                    <ul className="mt-1 list-disc pl-4 text-[11px] text-[#F0EDE5]">
                      {simRoomState.affected_activities.map((a) => <li key={a}>{a}</li>)}
                    </ul>
                  </div>
                )}
                {linkedResource && !linkedResource.is_backup && (
                  <Button
                    size="sm"
                    variant="danger"
                    className="w-full"
                    onClick={() => quickFailMut.mutate({ name: `Failure: ${linkedResource.name}`, targetIds: [linkedResource.id] })}
                  >
                    Simulate Fault Here
                  </Button>
                )}
              </div>
            ) : selectedObj ? (
              <div className="space-y-2 text-xs">
                <div className="font-display text-base font-bold text-[#F0EDE5]">{selectedObj.name}</div>
                <div className="font-mono text-[11px] uppercase text-[#5F9990]">{selectedObj.object_type.replace('_', ' ')}</div>
                <StatusBadge label={simResState?.state || linkedResource?.status || 'operational'} tone={simResState?.state || linkedResource?.status || 'operational'} />
                {linkedResource && (
                  <div className="rounded bg-[#15191B] p-2.5 text-[11px] space-y-1">
                    <div className="text-[#778187]">Resource: <span className="text-[#F0EDE5]">{linkedResource.name}</span></div>
                    <div className="text-[#778187]">Available: <span className="text-[#F0EDE5] font-mono">{linkedResource.available_quantity} {linkedResource.unit}</span></div>
                    {simResState && <div className="text-[#778187]">Impact: <span className="text-[#F26A38] font-mono">{Math.round(simResState.impact * 100)}%</span></div>}
                  </div>
                )}
                {linkedResource && !linkedResource.is_backup && (
                  <Button
                    size="sm"
                    variant="danger"
                    className="w-full"
                    onClick={() => quickFailMut.mutate({ name: `Failure: ${linkedResource.name}`, targetIds: [linkedResource.id] })}
                  >
                    Disable Resource
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#778187]">
                Orbit, zoom or pan the 3D scene. Click any room, generator, water tank, server rack or stage to inspect its live operational status.
              </p>
            )}
          </div>

          <div className="panel-card p-4 space-y-2 text-xs">
            <h3 className="font-display text-sm font-semibold text-[#F0EDE5]">Quick Links</h3>
            <Link to="/app/venue-studio" className="block rounded-lg border border-[#778187]/25 bg-[#15191B] px-3 py-2 text-[#F0EDE5] hover:border-[#F26A38]/50">
              Edit layout in Venue Studio →
            </Link>
            <Link to="/app/simulations" className="block rounded-lg border border-[#778187]/25 bg-[#15191B] px-3 py-2 text-[#F0EDE5] hover:border-[#F26A38]/50">
              Configure in Simulation Lab →
            </Link>
            <Link to="/app/recovery" className="block rounded-lg border border-[#778187]/25 bg-[#15191B] px-3 py-2 text-[#F0EDE5] hover:border-[#F26A38]/50">
              Open Recovery Planner →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
