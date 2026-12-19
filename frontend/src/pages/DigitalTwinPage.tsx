import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Box,
  Cable,
  ChevronRight,
  Flame,
  Layers,
  RotateCcw,
  ShieldCheck,
  Tag,
  Wrench,
} from 'lucide-react';
import { EventGuard } from '../hooks/useActiveEvent';
import { modelApi, simApi, venueApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { DigitalTwinScene } from '../three/DigitalTwinScene';
import { Button, LoadingState, RiskIndicator, StatusBadge } from '../components/common/ui';

const INFRA_LAYERS = [
  { key: 'electricity', label: 'Electricity', color: '#F26A38' },
  { key: 'internet', label: 'Internet', color: '#5F9990' },
  { key: 'water', label: 'Water', color: '#5F9990' },
  { key: 'food', label: 'Food Stations', color: '#E8B84D' },
  { key: 'equipment', label: 'AV & Equipment', color: '#9AA8A8' },
  { key: 'emergency', label: 'Emergency', color: '#D94B45' },
];

const TIMELINE_STEPS = [
  'Normal Operation',
  'Failure Triggered',
  'Cascading Impact',
  'Backup Activated',
  'Recovery',
];

export const DigitalTwinPage: React.FC = () => (
  <EventGuard>{(event) => <DigitalTwinInner eventId={event.id} eventName={event.name} />}</EventGuard>
);

const DigitalTwinInner: React.FC<{ eventId: number; eventName: string }> = ({ eventId, eventName }) => {
  const { activeSimulation, setActiveSimulation, pushNotification } = useAppStore();
  const [floorMode, setFloorMode] = useState<number | 'all'>('all');
  const [showConduits, setShowConduits] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [hiddenCategories, setHiddenCategories] = useState<string[]>([]);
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
      pushNotification('3D Twin Updated', sim.results.summary, sim.results.overall_state === 'recovery' ? 'success' : 'warning');
    },
  });

  if (venueQ.isLoading || resQ.isLoading || depQ.isLoading) {
    return (
      <div className="p-8">
        <LoadingState label="Initialising 3D architectural twin…" />
      </div>
    );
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
  const connectedDeps = linkedResource
    ? dependencies.filter(
        (d) =>
          (d.source_type === 'resource' && d.source_id === linkedResource.id) ||
          (d.target_type === 'resource' && d.target_id === linkedResource.id)
      )
    : [];

  const timelineStage = !activeSimulation
    ? 0
    : activeSimulation.results.overall_state === 'recovery'
    ? 4
    : activeSimulation.activated_backup_ids.length > 0
    ? 3
    : activeSimulation.results.affected_counts.activities > 0
    ? 2
    : 1;

  const toggleLayer = (key: string) =>
    setHiddenCategories((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-[#111719]">
      {/* Middle 3-column immersive workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT PANEL: Floors, Rooms, Infrastructure Categories, Layers */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[#192124] overflow-y-auto p-4 space-y-5">
          <div>
            <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9AA8A8]">
              <Layers className="h-3.5 w-3.5 text-[#F26A38]" /> Floors
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setFloorMode('all')}
                className={`w-full rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                  floorMode === 'all' ? 'bg-[#F26A38]/15 text-[#F0EDE5] border border-[#F26A38]/40' : 'text-[#9AA8A8] hover:bg-[#20292C]'
                }`}
              >
                All Floors (Exploded)
              </button>
              {layout.floors.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFloorMode(f.id)}
                  className={`w-full rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    floorMode === f.id ? 'bg-[#F26A38]/15 text-[#F0EDE5] border border-[#F26A38]/40' : 'text-[#9AA8A8] hover:bg-[#20292C]'
                  }`}
                >
                  L{f.level} · {f.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9AA8A8]">Infrastructure Layers</div>
            <div className="space-y-1">
              {INFRA_LAYERS.map((layer) => {
                const visible = !hiddenCategories.includes(layer.key);
                return (
                  <button
                    key={layer.key}
                    type="button"
                    onClick={() => toggleLayer(layer.key)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                      visible ? 'bg-[#20292C] text-[#F0EDE5]' : 'text-[#9AA8A8]/50 hover:bg-[#20292C]/50'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: visible ? layer.color : '#3c484c' }} />
                      {layer.label}
                    </span>
                    <span className="font-mono text-[9px] uppercase">{visible ? 'ON' : 'OFF'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9AA8A8]">
              Rooms ({layout.rooms.length})
            </div>
            <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
              {layout.rooms.filter((r) => r.room_type !== 'corridor').map((rm) => {
                const active = selected?.kind === 'room' && selected.id === rm.id;
                const st = activeSimulation?.results.affected_rooms?.find((a) => a.room === rm.name)?.state || 'operational';
                return (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => setSelected({ kind: 'room', id: rm.id })}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                      active ? 'bg-[#273235] text-[#F0EDE5] border border-[#F26A38]/40' : 'text-[#9AA8A8] hover:bg-[#20292C]'
                    }`}
                  >
                    <span className="truncate">{rm.name}</span>
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          st === 'failed' ? '#D94B45' : st === 'recovery' ? '#F26A38' : st === 'degraded' || st === 'warning' ? '#E8B84D' : '#5F9990',
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* MAIN 3D VIEWPORT */}
        <div className="relative min-w-0 flex-1 bg-[#111719]">
          <DigitalTwinScene
            layout={layout}
            resources={resources}
            dependencies={dependencies}
            simulation={activeSimulation}
            activeFloorId={floorMode}
            showConduits={showConduits}
            showLabels={showLabels}
            hiddenCategories={hiddenCategories}
            selected={selected}
            onSelect={setSelected}
            resetSignal={resetSignal}
          />

          {/* Top-left floating badge & viewport controls */}
          <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
            <div className="rounded-lg border border-white/[0.1] bg-[#192124]/90 px-3 py-1.5 backdrop-blur">
              <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#F26A38]">{eventName}</div>
              <div className="font-display text-xs font-semibold text-[#F0EDE5]">Interactive 3D Digital Twin</div>
            </div>
            <Button size="sm" variant={showConduits ? 'teal' : 'secondary'} onClick={() => setShowConduits((v) => !v)}>
              <Cable className="h-3.5 w-3.5" /> Conduits
            </Button>
            <Button size="sm" variant={showLabels ? 'teal' : 'secondary'} onClick={() => setShowLabels((v) => !v)}>
              <Tag className="h-3.5 w-3.5" /> Labels
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setResetSignal((n) => n + 1)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Camera
            </Button>
          </div>

          {/* Floating legend */}
          <div className="pointer-events-none absolute bottom-4 left-4 flex flex-wrap gap-3 rounded-lg border border-white/[0.08] bg-[#192124]/88 px-3 py-1.5 backdrop-blur font-mono text-[10px] text-[#F0EDE5]">
            {[
              ['Operational', '#5F9990'],
              ['Warning', '#E8B84D'],
              ['Critical', '#D94B45'],
              ['Recovering', '#F26A38'],
            ].map(([lbl, col]) => (
              <span key={lbl} className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: col }} />
                {lbl}
              </span>
            ))}
          </div>
        </div>

        {/* RIGHT PANEL: Selected object / room details, status, deps, risk */}
        <aside className="hidden md:flex w-72 shrink-0 flex-col border-l border-white/[0.08] bg-[#192124] overflow-y-auto p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9AA8A8]">Inspector</span>
            <Link to="/app/venue-studio" className="font-mono text-[10px] text-[#F26A38] hover:underline">Edit 2D →</Link>
          </div>

          {selectedRoom ? (
            <div className="space-y-3 text-xs">
              <div>
                <div className="font-display text-lg font-bold text-[#F0EDE5]">{selectedRoom.name}</div>
                <div className="mt-1 flex items-center gap-2">
                  <StatusBadge label={simRoomState?.state || simResState?.state || 'operational'} tone={simRoomState?.state || simResState?.state || 'operational'} />
                  <span className="font-mono text-[10px] uppercase text-[#9AA8A8]">{selectedRoom.room_type}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="rounded-lg bg-[#111719] p-2.5">
                  <div className="text-[#9AA8A8]">Capacity</div>
                  <div className="mt-0.5 text-[#F0EDE5] font-semibold">{selectedRoom.capacity} pax</div>
                </div>
                <div className="rounded-lg bg-[#111719] p-2.5">
                  <div className="text-[#9AA8A8]">Size</div>
                  <div className="mt-0.5 text-[#F0EDE5] font-semibold">{selectedRoom.width}×{selectedRoom.depth}m</div>
                </div>
              </div>

              {simRoomState && (
                <div className="rounded-xl bg-[#111719] p-3">
                  <RiskIndicator score={simRoomState.max_impact * 100} label="Simulation Impact" />
                </div>
              )}

              {simRoomState?.affected_activities && simRoomState.affected_activities.length > 0 && (
                <div className="rounded-xl border border-[#D94B45]/35 bg-[#D94B45]/10 p-3">
                  <div className="font-mono text-[10px] uppercase text-[#ff8e88]">Affected Activities</div>
                  <ul className="mt-1.5 space-y-1 text-[11px] text-[#F0EDE5]">
                    {simRoomState.affected_activities.map((a) => <li key={a}>• {a}</li>)}
                  </ul>
                </div>
              )}

              {linkedResource && !linkedResource.is_backup && (
                <Button
                  size="sm"
                  variant="danger"
                  className="w-full"
                  onClick={() => quickFailMut.mutate({ name: `Fault: ${linkedResource.name}`, targetIds: [linkedResource.id] })}
                >
                  <Flame className="h-3.5 w-3.5" /> Simulate Room Failure
                </Button>
              )}
            </div>
          ) : selectedObj ? (
            <div className="space-y-3 text-xs">
              <div>
                <div className="font-display text-lg font-bold text-[#F0EDE5]">{selectedObj.name}</div>
                <div className="mt-1 font-mono text-[10px] uppercase text-[#5F9990]">{selectedObj.object_type.replace('_', ' ')}</div>
              </div>
              <StatusBadge label={simResState?.state || linkedResource?.status || 'operational'} tone={simResState?.state || linkedResource?.status || 'operational'} />

              {linkedResource && (
                <div className="rounded-xl bg-[#111719] p-3 space-y-1.5 font-mono text-[11px]">
                  <div className="flex justify-between"><span className="text-[#9AA8A8]">Linked</span><span className="text-[#F0EDE5] truncate ml-2">{linkedResource.name}</span></div>
                  <div className="flex justify-between"><span className="text-[#9AA8A8]">Available</span><span className="text-[#F0EDE5]">{linkedResource.available_quantity} {linkedResource.unit}</span></div>
                  {simResState && <RiskIndicator score={simResState.impact * 100} label="Fault Impact" />}
                </div>
              )}

              {linkedResource && !linkedResource.is_backup && (
                <Button
                  size="sm"
                  variant="danger"
                  className="w-full"
                  onClick={() => quickFailMut.mutate({ name: `Fault: ${linkedResource.name}`, targetIds: [linkedResource.id] })}
                >
                  <Flame className="h-3.5 w-3.5" /> Disable Resource
                </Button>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/[0.1] p-4 text-center text-xs text-[#9AA8A8]">
              <Box className="mx-auto mb-2 h-6 w-6 text-[#5F9990]" />
              Select any room or infrastructure object in the 3D viewport to inspect status, capacity, and dependencies.
            </div>
          )}

          {connectedDeps.length > 0 && (
            <div className="space-y-2 border-t border-white/[0.08] pt-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9AA8A8]">
                Dependencies ({connectedDeps.length})
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {connectedDeps.map((d) => (
                  <div key={d.id} className="rounded-lg bg-[#111719] px-2.5 py-2 text-[11px]">
                    <div className="truncate text-[#F0EDE5]">{d.source_name} → {d.target_name}</div>
                    <div className="font-mono text-[9px] uppercase text-[#5F9990]">{d.dependency_type} · {Math.round(d.strength * 100)}%</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* BOTTOM PANEL: Simulation Timeline & Live Controls */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#192124] px-4 py-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {TIMELINE_STEPS.map((step, idx) => {
            const active = idx === timelineStage;
            const passed = idx < timelineStage;
            return (
              <React.Fragment key={step}>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider whitespace-nowrap ${
                    active
                      ? idx >= 3
                        ? 'border-[#F26A38]/60 bg-[#F26A38]/18 text-[#F0EDE5]'
                        : idx === 0
                        ? 'border-[#5F9990]/50 bg-[#5F9990]/15 text-[#96dad0]'
                        : 'border-[#D94B45]/55 bg-[#D94B45]/18 text-[#ff8e88]'
                      : passed
                      ? 'border-white/[0.1] bg-[#20292C] text-[#F0EDE5]/80'
                      : 'border-white/[0.06] text-[#9AA8A8]/55'
                  }`}
                >
                  {step}
                </span>
                {idx < TIMELINE_STEPS.length - 1 && <ChevronRight className="h-3 w-3 shrink-0 text-[#9AA8A8]/40" />}
              </React.Fragment>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {powerRes && (
            <Button size="sm" variant="danger" onClick={() => quickFailMut.mutate({ name: 'Main electricity failure', targetIds: [powerRes.id] })}>
              <Flame className="h-3.5 w-3.5" /> Fail Power
            </Button>
          )}
          {powerRes && genRes && (
            <Button size="sm" variant="teal" onClick={() => quickFailMut.mutate({ name: 'Power failure + generator recovery', targetIds: [powerRes.id], backups: [genRes.id] })}>
              <Wrench className="h-3.5 w-3.5" /> Activate Backup
            </Button>
          )}
          {netRes && (
            <Button size="sm" variant="secondary" onClick={() => quickFailMut.mutate({ name: 'Internet outage', targetIds: [netRes.id] })}>
              Drop Internet
            </Button>
          )}
          {activeSimulation && (
            <Button size="sm" variant="ghost" onClick={() => setActiveSimulation(null)}>
              <ShieldCheck className="h-3.5 w-3.5" /> Reset Nominal
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
};
