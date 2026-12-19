import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Box,
  Cable,
  ChevronRight,
  Flame,
  Layers,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  ShieldCheck,
  Sun,
  Tag,
  Users,
  Wrench,
} from 'lucide-react';
import { EventGuard } from '../hooks/useActiveEvent';
import { modelApi, simApi, venueApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { DigitalTwinScene, type CameraPreset } from '../three/DigitalTwinScene';
import { Button, LoadingState, RiskIndicator, StatusBadge } from '../components/common/ui';

const INFRA_LAYERS = [
  { key: 'electricity', label: 'Electricity', color: '#F26A38' },
  { key: 'internet', label: 'Internet', color: '#5F9990' },
  { key: 'water', label: 'Water', color: '#3ea6c2' },
  { key: 'food', label: 'Food Stations', color: '#E8B84D' },
  { key: 'equipment', label: 'AV & Equipment', color: '#9AA8A8' },
  { key: 'emergency', label: 'Emergency', color: '#D94B45' },
];

const TIMELINE_STEPS = ['Normal', 'Failure', 'Cascade', 'Backup', 'Recovery'];

const CAMERA_PRESETS: Array<{ key: CameraPreset; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'stage', label: 'Stage' },
  { key: 'utilities', label: 'Utilities' },
  { key: 'upper', label: 'Upper Floor' },
  { key: 'top', label: 'Top Plan' },
];

export const DigitalTwinPage: React.FC = () => (
  <EventGuard>{(event) => <DigitalTwinInner eventId={event.id} eventName={event.name} />}</EventGuard>
);

const DigitalTwinInner: React.FC<{ eventId: number; eventName: string }> = ({ eventId, eventName }) => {
  const { activeSimulation, setActiveSimulation, pushNotification } = useAppStore();
  const [floorMode, setFloorMode] = useState<number | 'all'>('all');
  const [showConduits, setShowConduits] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showCrowd, setShowCrowd] = useState(true);
  const [nightMode, setNightMode] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [hiddenCategories, setHiddenCategories] = useState<string[]>([]);
  const [resetSignal, setResetSignal] = useState(0);
  const [selected, setSelected] = useState<{ kind: 'room' | 'object'; id: number } | null>(null);

  const venueQ = useQuery({ queryKey: ['venue', eventId], queryFn: () => venueApi.layout(eventId) });
  const resQ = useQuery({ queryKey: ['resources', eventId], queryFn: () => modelApi.resources(eventId) });
  const actQ = useQuery({ queryKey: ['activities', eventId], queryFn: () => modelApi.activities(eventId) });
  const pplQ = useQuery({ queryKey: ['participants', eventId], queryFn: () => venueApi.participants(eventId) });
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
  const activities = actQ.data || [];
  const participants = pplQ.data || [];
  const dependencies = depQ.data || [];

  const powerRes = resources.find((r) => r.category === 'electricity' && !r.is_backup);
  const genRes = resources.find((r) => r.category === 'electricity' && r.is_backup);
  const netRes = resources.find((r) => r.category === 'internet' && !r.is_backup);
  const waterRes = resources.find((r) => r.category === 'water' && !r.is_backup);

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

  const waterPct =
    waterRes && waterRes.required_quantity > 0
      ? Math.round((waterRes.available_quantity / waterRes.required_quantity) * 100)
      : 0;

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-[#111719]">
      {/* Compact Non-overlapping Top Workspace Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#192124] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.16em] text-[#F26A38] mr-1">
            View
          </span>
          {CAMERA_PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => {
                setCameraPreset(p.key);
                setResetSignal((n) => n + 1);
                if (p.key === 'upper' && layout.floors[1]) setFloorMode('all');
              }}
              className={`rounded-md border px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                cameraPreset === p.key
                  ? 'border-[#F26A38]/60 bg-[#F26A38]/16 text-[#F0EDE5]'
                  : 'border-white/[0.08] bg-[#111719] text-[#9AA8A8] hover:text-[#F0EDE5]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant={showConduits ? 'teal' : 'secondary'} onClick={() => setShowConduits((v) => !v)} title="Toggle conduits">
            <Cable className="h-3.5 w-3.5" /> <span className="hidden xl:inline">Conduits</span>
          </Button>
          <Button size="sm" variant={showCrowd ? 'teal' : 'secondary'} onClick={() => setShowCrowd((v) => !v)} title="Toggle crowd dots">
            <Users className="h-3.5 w-3.5" /> <span className="hidden xl:inline">Crowd</span>
          </Button>
          <Button size="sm" variant={showLabels ? 'teal' : 'secondary'} onClick={() => setShowLabels((v) => !v)} title="Toggle room labels">
            <Tag className="h-3.5 w-3.5" /> <span className="hidden xl:inline">Labels</span>
          </Button>
          <Button size="sm" variant={nightMode ? 'primary' : 'secondary'} onClick={() => setNightMode((v) => !v)} title="Toggle day/night lighting">
            {nightMode ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => { setCameraPreset('overview'); setResetSignal((n) => n + 1); }} title="Reset camera">
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setInspectorOpen((v) => !v)} title="Toggle inspector">
            {inspectorOpen ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      {/* Main 3-column workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT PANEL */}
        <aside className="hidden xl:flex w-60 shrink-0 flex-col border-r border-white/[0.08] bg-[#192124] overflow-y-auto p-3.5 space-y-5">
          <div>
            <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9AA8A8]">
              <Layers className="h-3.5 w-3.5 text-[#F26A38]" /> Floors
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setFloorMode('all')}
                className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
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
                  className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                    floorMode === f.id ? 'bg-[#F26A38]/15 text-[#F0EDE5] border border-[#F26A38]/40' : 'text-[#9AA8A8] hover:bg-[#20292C]'
                  }`}
                >
                  L{f.level} · {f.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9AA8A8]">Layers</div>
            <div className="space-y-1">
              {INFRA_LAYERS.map((layer) => {
                const visible = !hiddenCategories.includes(layer.key);
                return (
                  <button
                    key={layer.key}
                    type="button"
                    onClick={() => toggleLayer(layer.key)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                      visible ? 'bg-[#20292C] text-[#F0EDE5]' : 'text-[#9AA8A8]/50 hover:bg-[#20292C]/40'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: visible ? layer.color : '#3c484c' }} />
                      {layer.label}
                    </span>
                    <span className="font-mono text-[9px]">{visible ? 'ON' : 'OFF'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9AA8A8]">Rooms ({layout.rooms.length})</div>
            <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
              {layout.rooms.filter((r) => r.room_type !== 'corridor').map((rm) => {
                const active = selected?.kind === 'room' && selected.id === rm.id;
                const st = activeSimulation?.results.affected_rooms?.find((a) => a.room === rm.name)?.state || 'operational';
                return (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => { setSelected({ kind: 'room', id: rm.id }); setInspectorOpen(true); }}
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

        {/* CENTER 3D VIEWPORT */}
        <div className="relative min-w-0 flex-1 bg-[#111719]">
          <DigitalTwinScene
            layout={layout}
            resources={resources}
            activities={activities}
            participants={participants}
            dependencies={dependencies}
            simulation={activeSimulation}
            activeFloorId={floorMode}
            showConduits={showConduits}
            showLabels={showLabels}
            showCrowd={showCrowd}
            nightMode={nightMode}
            hiddenCategories={hiddenCategories}
            selected={selected}
            onSelect={(sel) => { setSelected(sel); if (sel) setInspectorOpen(true); }}
            resetSignal={resetSignal}
            cameraPreset={cameraPreset}
          />

          {/* Compact Legend Bottom-Left */}
          <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2.5 rounded-lg border border-white/[0.08] bg-[#192124]/88 px-2.5 py-1 backdrop-blur font-mono text-[9px] text-[#F0EDE5]">
            {[
              ['Operational', '#5F9990'],
              ['Warning', '#E8B84D'],
              ['Critical', '#D94B45'],
              ['Backup/Recovery', '#F26A38'],
            ].map(([lbl, col]) => (
              <span key={lbl} className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: col }} />
                {lbl}
              </span>
            ))}
          </div>

          {/* Live Model Telemetry Readout Bottom-Right */}
          <div className="pointer-events-none hidden sm:flex items-center gap-3 absolute bottom-3 right-3 rounded-lg border border-white/[0.08] bg-[#192124]/88 px-3 py-1.5 backdrop-blur font-mono text-[10px]">
            <span className="text-[#F26A38]">{powerRes?.available_quantity ?? 0} kW</span>
            <span className="text-[#5F9990]">{netRes?.available_quantity ?? 0} Mbps</span>
            <span className="text-[#3ea6c2]">Tank {waterPct}%</span>
            <span className="text-[#9AA8A8]/70">{eventName} · MODEL</span>
          </div>
        </div>

        {/* COLLAPSIBLE RIGHT INSPECTOR */}
        {inspectorOpen && (
          <aside className="hidden md:flex w-64 shrink-0 flex-col border-l border-white/[0.08] bg-[#192124] overflow-y-auto p-3.5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9AA8A8]">Inspector</span>
              <Link to="/app/venue-studio" className="font-mono text-[10px] text-[#F26A38] hover:underline">Edit 2D →</Link>
            </div>

            {selectedRoom ? (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-display text-base font-bold text-[#F0EDE5]">{selectedRoom.name}</div>
                  <div className="mt-1 flex items-center gap-2">
                    <StatusBadge label={simRoomState?.state || simResState?.state || 'operational'} tone={simRoomState?.state || simResState?.state || 'operational'} />
                    <span className="font-mono text-[10px] uppercase text-[#9AA8A8]">{selectedRoom.room_type}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                  <div className="rounded-lg bg-[#111719] p-2">
                    <div className="text-[#9AA8A8] text-[9px]">CAPACITY</div>
                    <div className="text-[#F0EDE5] font-semibold">{selectedRoom.capacity}</div>
                  </div>
                  <div className="rounded-lg bg-[#111719] p-2">
                    <div className="text-[#9AA8A8] text-[9px]">SIZE</div>
                    <div className="text-[#F0EDE5] font-semibold">{selectedRoom.width}×{selectedRoom.depth}m</div>
                  </div>
                </div>
                {simRoomState && (
                  <div className="rounded-xl bg-[#111719] p-2.5">
                    <RiskIndicator score={simRoomState.max_impact * 100} label="Simulation Impact" />
                  </div>
                )}
                {simRoomState?.affected_activities && simRoomState.affected_activities.length > 0 && (
                  <div className="rounded-xl border border-[#D94B45]/35 bg-[#D94B45]/10 p-2.5">
                    <div className="font-mono text-[9px] uppercase text-[#ff8e88]">Affected Sessions</div>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-[#F0EDE5]">
                      {simRoomState.affected_activities.map((a) => <li key={a}>• {a}</li>)}
                    </ul>
                  </div>
                )}
                {linkedResource && !linkedResource.is_backup && (
                  <Button size="sm" variant="danger" className="w-full" onClick={() => quickFailMut.mutate({ name: `Fault: ${linkedResource.name}`, targetIds: [linkedResource.id] })}>
                    <Flame className="h-3.5 w-3.5" /> Simulate Failure
                  </Button>
                )}
              </div>
            ) : selectedObj ? (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-display text-base font-bold text-[#F0EDE5]">{selectedObj.name}</div>
                  <div className="mt-0.5 font-mono text-[10px] uppercase text-[#5F9990]">{selectedObj.object_type.replace('_', ' ')}</div>
                </div>
                <StatusBadge label={simResState?.state || linkedResource?.status || 'operational'} tone={simResState?.state || linkedResource?.status || 'operational'} />
                {linkedResource && (
                  <div className="rounded-xl bg-[#111719] p-2.5 space-y-1 font-mono text-[10px]">
                    <div className="flex justify-between"><span className="text-[#9AA8A8]">Linked</span><span className="text-[#F0EDE5] truncate ml-2">{linkedResource.name}</span></div>
                    <div className="flex justify-between"><span className="text-[#9AA8A8]">Avail</span><span className="text-[#F0EDE5]">{linkedResource.available_quantity} {linkedResource.unit}</span></div>
                    {simResState && <RiskIndicator score={simResState.impact * 100} label="Fault Impact" />}
                  </div>
                )}
                {linkedResource && !linkedResource.is_backup && (
                  <Button size="sm" variant="danger" className="w-full" onClick={() => quickFailMut.mutate({ name: `Fault: ${linkedResource.name}`, targetIds: [linkedResource.id] })}>
                    <Flame className="h-3.5 w-3.5" /> Disable Resource
                  </Button>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/[0.1] p-4 text-center text-xs text-[#9AA8A8]">
                <Box className="mx-auto mb-2 h-5 w-5 text-[#5F9990]" />
                Click any room, generator, tank, rack or stage in 3D to inspect status &amp; dependencies.
              </div>
            )}

            {connectedDeps.length > 0 && (
              <div className="space-y-1.5 border-t border-white/[0.08] pt-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#9AA8A8]">
                  Dependencies ({connectedDeps.length})
                </div>
                {connectedDeps.map((d) => (
                  <div key={d.id} className="rounded-lg bg-[#111719] px-2 py-1.5 text-[10px]">
                    <div className="truncate text-[#F0EDE5]">{d.source_name} → {d.target_name}</div>
                    <div className="font-mono text-[9px] text-[#5F9990]">{Math.round(d.strength * 100)}%</div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* BOTTOM PANEL: Simulation Timeline & Live Trigger Controls */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#192124] px-3 py-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {TIMELINE_STEPS.map((step, idx) => (
            <React.Fragment key={step}>
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] uppercase whitespace-nowrap ${
                  idx === timelineStage
                    ? idx >= 3
                      ? 'border-[#F26A38]/60 bg-[#F26A38]/18 text-[#F0EDE5]'
                      : idx === 0
                      ? 'border-[#5F9990]/50 bg-[#5F9990]/15 text-[#96dad0]'
                      : 'border-[#D94B45]/55 bg-[#D94B45]/18 text-[#ff8e88]'
                    : idx < timelineStage
                    ? 'border-white/[0.1] bg-[#20292C] text-[#F0EDE5]/80'
                    : 'border-white/[0.06] text-[#9AA8A8]/50'
                }`}
              >
                {step}
              </span>
              {idx < TIMELINE_STEPS.length - 1 && <ChevronRight className="h-3 w-3 shrink-0 text-[#9AA8A8]/35" />}
            </React.Fragment>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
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
              <ShieldCheck className="h-3.5 w-3.5" /> Reset
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
};
