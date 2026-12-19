import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AlertTriangle, GitBranch, Plus, Trash2 } from 'lucide-react';
import { EventGuard } from '../hooks/useActiveEvent';
import { getErrorMessage, modelApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { Button, LoadingState, MetricCard, PageHeader, StatusBadge, inputCls } from '../components/common/ui';
import { stateColor } from '../utils/format';

export const DependenciesPage: React.FC = () => (
  <EventGuard>{(event) => <DependenciesInner eventId={event.id} eventName={event.name} />}</EventGuard>
);

const DependenciesInner: React.FC<{ eventId: number; eventName: string }> = ({ eventId, eventName }) => {
  const qc = useQueryClient();
  const { activeSimulation, pushNotification } = useAppStore();

  const analysisQ = useQuery({ queryKey: ['dependency-analysis', eventId], queryFn: () => modelApi.dependencyAnalysis(eventId) });
  const resQ = useQuery({ queryKey: ['resources', eventId], queryFn: () => modelApi.resources(eventId) });
  const actQ = useQuery({ queryKey: ['activities', eventId], queryFn: () => modelApi.activities(eventId) });
  const depsQ = useQuery({ queryKey: ['dependencies', eventId], queryFn: () => modelApi.dependencies(eventId) });

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [srcKey, setSrcKey] = useState('');
  const [tgtKey, setTgtKey] = useState('');
  const [depType, setDepType] = useState<'supports' | 'requires' | 'precedes'>('supports');
  const [strength, setStrength] = useState(0.9);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['dependency-analysis', eventId] });
    qc.invalidateQueries({ queryKey: ['dependencies', eventId] });
    qc.invalidateQueries({ queryKey: ['analytics', eventId] });
  };

  const addDep = useMutation({
    mutationFn: () => {
      const [sType, sId] = srcKey.split(':');
      const [tType, tId] = tgtKey.split(':');
      return modelApi.createDependency(eventId, {
        source_type: sType as 'resource' | 'activity',
        source_id: Number(sId),
        target_type: tType as 'resource' | 'activity',
        target_id: Number(tId),
        dependency_type: depType,
        strength,
        note: '',
      });
    },
    onSuccess: () => {
      invalidate();
      pushNotification('Dependency added', 'Graph & SPOF analysis recomputed.', 'success');
    },
    onError: (e) => pushNotification('Invalid link', getErrorMessage(e), 'error'),
  });

  const delDep = useMutation({
    mutationFn: (id: number) => modelApi.deleteDependency(eventId, id),
    onSuccess: () => {
      invalidate();
      pushNotification('Link removed', 'Dependency updated.', 'info');
    },
  });

  const analysis = analysisQ.data;
  const resources = resQ.data || [];
  const activities = actQ.data || [];

  const { nodes, edges } = useMemo(() => {
    if (!analysis) return { nodes: [] as Node[], edges: [] as Edge[] };
    const colInfra = analysis.graph.nodes.filter((n) => n.kind === 'resource' && !n.is_backup && ['electricity', 'internet', 'water', 'rooms', 'transportation', 'infrastructure'].includes(n.category));
    const colOtherRes = analysis.graph.nodes.filter((n) => n.kind === 'resource' && !colInfra.includes(n));
    const colActs = analysis.graph.nodes.filter((n) => n.kind === 'activity');

    const spofSet = new Set(analysis.single_points_of_failure.map((s) => s.node_id));
    const makeNode = (n: (typeof analysis.graph.nodes)[number], x: number, y: number): Node => {
      const simRes = activeSimulation && n.kind === 'resource'
        ? activeSimulation.results.resource_states.find((r) => `resource:${r.id}` === n.node_id)
        : undefined;
      const simAct = activeSimulation && n.kind === 'activity'
        ? activeSimulation.results.activity_states.find((a) => `activity:${a.id}` === n.node_id)
        : undefined;
      const st = simRes?.state || simAct?.state || (n.is_backup ? 'standby' : 'operational');
      const borderCol = selectedNodeId === n.node_id ? '#F26A38' : activeSimulation ? stateColor(st) : spofSet.has(n.node_id) ? '#D94B45' : n.kind === 'activity' ? '#5F9990' : '#778187';
      return {
        id: n.node_id,
        position: { x, y },
        data: {
          label: (
            <div className="text-left">
              <div className="font-mono text-[9px] uppercase tracking-wider" style={{ color: borderCol }}>
                {n.is_backup ? 'BACKUP' : spofSet.has(n.node_id) ? 'SPOF' : n.category}
              </div>
              <div className="text-[11px] font-semibold text-[#F0EDE5] truncate max-w-[160px]">{n.name}</div>
            </div>
          ),
        },
        style: {
          background: '#202629',
          border: `1.8px solid ${borderCol}`,
          borderRadius: 10,
          padding: '6px 10px',
          width: 185,
          boxShadow: selectedNodeId === n.node_id ? '0 0 18px rgba(242,106,56,0.35)' : undefined,
        },
      };
    };

    const ns: Node[] = [
      ...colInfra.map((n, i) => makeNode(n, 40, i * 82 + 20)),
      ...colOtherRes.map((n, i) => makeNode(n, 330, i * 82 + 20)),
      ...colActs.map((n, i) => makeNode(n, 630, i * 82 + 20)),
    ];

    const es: Edge[] = analysis.graph.edges.map((e) => {
      const hitSim = activeSimulation && activeSimulation.results.cascade.some((c) => c.from_key === e.source && c.to_key === e.target);
      const selectedRel = selectedNodeId && (e.source === selectedNodeId || e.target === selectedNodeId);
      const stroke = hitSim ? '#D94B45' : selectedRel ? '#F26A38' : '#5F9990';
      return {
        id: `e-${e.id}`,
        source: e.source,
        target: e.target,
        animated: Boolean(hitSim || selectedRel),
        label: `${Math.round(e.strength * 100)}%`,
        labelStyle: { fill: '#F0EDE5', fontSize: 9, fontFamily: 'JetBrains Mono' },
        labelBgStyle: { fill: '#15191B', fillOpacity: 0.85 },
        markerEnd: { type: MarkerType.ArrowClosed, color: stroke },
        style: { stroke, strokeWidth: hitSim || selectedRel ? 2.4 : 1.2, opacity: selectedNodeId && !selectedRel ? 0.25 : 0.85 },
      };
    });
    return { nodes: ns, edges: es };
  }, [analysis, activeSimulation, selectedNodeId]);

  if (analysisQ.isLoading || !analysis) return <LoadingState label="Computing NetworkX graph…" />;

  const selectedMeta = analysis.graph.nodes.find((n) => n.node_id === selectedNodeId);
  const incoming = (depsQ.data || []).filter((d) => `${d.target_type}:${d.target_id}` === selectedNodeId);
  const outgoing = (depsQ.data || []).filter((d) => `${d.source_type}:${d.source_id}` === selectedNodeId);

  return (
    <div className="space-y-6">
      <PageHeader
        badge="NetworkX Directed Graph · React Flow"
        title={`Dependency Intelligence — ${eventName}`}
        subtitle="Explore how infrastructure feeds equipment and activities, detect single points of failure, cycles and cascading critical paths."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Graph Nodes" value={analysis.counts.resources + analysis.counts.activities} sub={`${analysis.counts.resources} resources · ${analysis.counts.activities} activities`} icon={<GitBranch className="h-4 w-4" />} />
        <MetricCard label="Directed Edges" value={analysis.counts.edges} sub="Weighted propagation links" accent="#5F9990" />
        <MetricCard label="Single Points of Failure" value={analysis.single_points_of_failure.length} sub="Sole same-category providers" accent="#D94B45" icon={<AlertTriangle className="h-4 w-4" />} />
        <MetricCard label="Dependency Cycles" value={analysis.counts.cycles} sub={analysis.has_cycles ? 'Review circular links' : 'Acyclic graph'} accent={analysis.has_cycles ? '#E8B84D' : '#5F9990'} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="panel-card overflow-hidden lg:col-span-9 h-[560px]">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            fitView
            onNodeClick={(_, node) => setSelectedNodeId(node.id)}
            onPaneClick={() => setSelectedNodeId(null)}
          >
            <Background color="#333c41" gap={22} />
            <Controls />
            <MiniMap nodeColor={() => '#5F9990'} maskColor="rgba(21,25,27,0.75)" />
          </ReactFlow>
        </div>

        <div className="space-y-4 lg:col-span-3">
          <div className="panel-card p-4 space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#F0EDE5]">Node Inspector</h3>
            {selectedMeta ? (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-display text-base font-bold text-[#F0EDE5]">{selectedMeta.name}</div>
                  <StatusBadge label={selectedMeta.priority} tone={selectedMeta.priority} />
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#778187] mb-1">Depends On ({incoming.length})</div>
                  {incoming.map((d) => (
                    <div key={d.id} className="mb-1 flex items-center justify-between rounded bg-[#15191B] px-2 py-1">
                      <span className="truncate">{d.source_name}</span>
                      <button type="button" onClick={() => delDep.mutate(d.id)} className="text-[#778187] hover:text-[#D94B45]">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#778187] mb-1">Supports ({outgoing.length})</div>
                  {outgoing.map((d) => (
                    <div key={d.id} className="mb-1 flex items-center justify-between rounded bg-[#15191B] px-2 py-1">
                      <span className="truncate">{d.target_name} ({Math.round(d.strength * 100)}%)</span>
                      <button type="button" onClick={() => delDep.mutate(d.id)} className="text-[#778187] hover:text-[#D94B45]">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#778187]">Click any node in the graph to trace its upstream dependencies and downstream blast radius.</p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (srcKey && tgtKey) addDep.mutate();
            }}
            className="panel-card p-4 space-y-2.5 text-xs"
          >
            <h3 className="font-display text-sm font-semibold text-[#F0EDE5]">Add Dependency</h3>
            <select className={inputCls} value={srcKey} onChange={(e) => setSrcKey(e.target.value)}>
              <option value="">Source (provider)…</option>
              {resources.map((r) => <option key={`r-${r.id}`} value={`resource:${r.id}`}>[RES] {r.name}</option>)}
              {activities.map((a) => <option key={`a-${a.id}`} value={`activity:${a.id}`}>[ACT] {a.name}</option>)}
            </select>
            <select className={inputCls} value={tgtKey} onChange={(e) => setTgtKey(e.target.value)}>
              <option value="">Target (dependent)…</option>
              {resources.map((r) => <option key={`r-${r.id}`} value={`resource:${r.id}`}>[RES] {r.name}</option>)}
              {activities.map((a) => <option key={`a-${a.id}`} value={`activity:${a.id}`}>[ACT] {a.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select className={inputCls} value={depType} onChange={(e) => setDepType(e.target.value as typeof depType)}>
                <option value="supports">supports</option>
                <option value="requires">requires</option>
                <option value="precedes">precedes</option>
              </select>
              <input type="number" step="0.05" min="0.05" max="1" className={inputCls} value={strength} onChange={(e) => setStrength(Number(e.target.value))} />
            </div>
            <Button type="submit" size="sm" className="w-full" disabled={addDep.isPending}>
              <Plus className="h-3.5 w-3.5" />Create Link
            </Button>
          </form>
        </div>
      </div>

      {/* SPOFs & Critical Paths */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel-card p-5">
          <h2 className="mb-3 font-display text-lg font-semibold text-[#F0EDE5]">Single Points of Failure</h2>
          <div className="space-y-2">
            {analysis.single_points_of_failure.map((s) => (
              <div key={s.resource_id} className="rounded-lg border border-[#D94B45]/25 bg-[#15191B] p-3 text-xs">
                <div className="flex justify-between font-medium text-[#F0EDE5]">
                  <span>{s.name}</span>
                  <span className="font-mono text-[#D94B45]">{s.exposure_percent.toFixed(1)}%</span>
                </div>
                <p className="mt-1 text-[#778187]">{s.reason}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="panel-card p-5">
          <h2 className="mb-3 font-display text-lg font-semibold text-[#F0EDE5]">Top Multi-Hop Critical Paths</h2>
          <div className="space-y-2">
            {analysis.critical_paths.length === 0 ? (
              <p className="text-xs text-[#778187]">No 3+ hop cascade paths detected.</p>
            ) : (
              analysis.critical_paths.map((p, idx) => (
                <div key={idx} className="rounded-lg border border-[#778187]/20 bg-[#15191B] p-3 text-xs">
                  <div className="font-mono text-[10px] text-[#F26A38]">STRENGTH {Math.round(p.strength * 100)}% · {p.length} HOPS</div>
                  <div className="mt-1 text-[#F0EDE5]">{p.names.join(' → ')}</div>
                </div>
              ))
            )}
            {(analysis.orphan_activities.length > 0 || analysis.unlinked_resources.length > 0) && (
              <div className="mt-3 rounded-lg border border-[#E8B84D]/30 bg-[#E8B84D]/10 p-3 text-xs">
                <div className="font-mono text-[10px] uppercase text-[#E8B84D]">Graph Warnings</div>
                {analysis.orphan_activities.length > 0 && <div className="mt-1 text-[#F0EDE5]">Orphan activities: {analysis.orphan_activities.join(', ')}</div>}
                {analysis.unlinked_resources.length > 0 && <div className="mt-1 text-[#F0EDE5]">Unlinked resources: {analysis.unlinked_resources.join(', ')}</div>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
