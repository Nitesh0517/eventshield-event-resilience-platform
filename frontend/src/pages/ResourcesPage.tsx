import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, Plus, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EventGuard } from '../hooks/useActiveEvent';
import { getErrorMessage, modelApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { Priority, ResourceCategory, ResourceStatus } from '../types';
import { Button, Field, LoadingState, MetricCard, PageHeader, StatusBadge, inputCls } from '../components/common/ui';

const CATEGORIES: ResourceCategory[] = [
  'electricity', 'internet', 'water', 'food', 'furniture', 'equipment',
  'staff', 'mentors', 'judges', 'volunteers', 'transportation', 'rooms', 'emergency', 'infrastructure',
];

export const ResourcesPage: React.FC = () => (
  <EventGuard>{(event) => <ResourcesInner eventId={event.id} eventName={event.name} />}</EventGuard>
);

const ResourcesInner: React.FC<{ eventId: number; eventName: string }> = ({ eventId, eventName }) => {
  const qc = useQueryClient();
  const push = useAppStore((s) => s.pushNotification);
  const resQ = useQuery({ queryKey: ['resources', eventId], queryFn: () => modelApi.resources(eventId) });
  const gapsQ = useQuery({ queryKey: ['gaps', eventId], queryFn: () => modelApi.gaps(eventId) });

  const [form, setForm] = useState({
    name: '',
    category: 'equipment' as ResourceCategory,
    unit: 'unit',
    available_quantity: 10,
    required_quantity: 10,
    allocated_quantity: 0,
    priority: 'high' as Priority,
    status: 'operational' as ResourceStatus,
    location: '',
    is_backup: false,
    backup_for: 'electricity' as ResourceCategory,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['resources', eventId] });
    qc.invalidateQueries({ queryKey: ['gaps', eventId] });
    qc.invalidateQueries({ queryKey: ['analytics', eventId] });
    qc.invalidateQueries({ queryKey: ['events'] });
  };

  const addMut = useMutation({
    mutationFn: () =>
      modelApi.createResource(eventId, {
        ...form,
        backup_for: form.is_backup ? form.backup_for : null,
      }),
    onSuccess: () => {
      setForm((f) => ({ ...f, name: '', location: '' }));
      invalidate();
      push('Resource added', 'Gap prediction & resilience updated.', 'success');
    },
    onError: (e) => push('Failed', getErrorMessage(e), 'error'),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => modelApi.deleteResource(eventId, id),
    onSuccess: () => {
      invalidate();
      push('Deleted', 'Resource removed.', 'info');
    },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: number; status: ResourceStatus }) =>
      modelApi.updateResource(eventId, id, { status }),
    onSuccess: () => invalidate(),
  });

  if (resQ.isLoading || gapsQ.isLoading) return <LoadingState label="Analyzing resource gaps…" />;

  const resources = resQ.data || [];
  const gaps = gapsQ.data!;
  const gapMap = new Map(gaps.items.map((i) => [i.resource_id, i]));

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Supply & Capacity Intelligence"
        title={`Resource Manager — ${eventName}`}
        subtitle="Track availability, allocation, shortages and standby backups. Totals are grouped per unit — never mixing kW, Mbps, litres or meals."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Primary Resources" value={gaps.totals.primary_items} sub={`${gaps.totals.categories_total} categories`} icon={<Package className="h-4 w-4" />} />
        <MetricCard label="Mean Category Coverage" value={`${gaps.totals.sufficiency_percent}%`} sub="Dimensionless avg across categories" accent="#5F9990" />
        <MetricCard label="Items With Shortage" value={gaps.totals.items_with_shortage} sub={`${gaps.totals.categories_with_shortage} categories short`} accent={gaps.totals.items_with_shortage > 0 ? '#E8B84D' : '#5F9990'} />
        <MetricCard label="Standby Backups" value={gaps.totals.backup_count} sub="Available for recovery failover" accent="#F26A38" />
      </div>

      {/* Unit-specific Totals (No Heterogeneous Mixing) */}
      <div className="panel-card p-5">
        <h2 className="mb-3 font-display text-lg font-semibold text-[#F0EDE5]">Unit-Specific Totals</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {gaps.unit_totals.map((u) => (
            <div key={u.unit} className="rounded-lg border border-[#778187]/25 bg-[#15191B] p-3 text-xs">
              <div className="flex items-center justify-between font-mono">
                <span className="uppercase text-[#F26A38] font-semibold">{u.unit}</span>
                <span className="text-[#5F9990]">{u.coverage_percent}% cov.</span>
              </div>
              <div className="mt-1.5 flex justify-between text-[#778187]">
                <span>Avail: <strong className="text-[#F0EDE5]">{u.available}</strong></span>
                <span>Req: <strong className="text-[#F0EDE5]">{u.required}</strong></span>
              </div>
              <div className="mt-1 flex justify-between text-[#778187]">
                <span>Alloc: <strong className="text-[#F0EDE5]">{u.allocated}</strong></span>
                <span className={u.shortage > 0 ? 'text-[#E8B84D]' : 'text-[#5F9990]'}>
                  {u.shortage > 0 ? `Gap -${u.shortage}` : 'OK'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Utilisation Chart */}
      <div className="panel-card p-5">
        <h2 className="mb-3 font-display text-lg font-semibold text-[#F0EDE5]">Category Coverage vs Demand (%)</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={gaps.categories}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(119,129,135,0.18)" />
              <XAxis dataKey="label" stroke="#778187" fontSize={11} />
              <YAxis stroke="#778187" fontSize={11} unit="%" />
              <Tooltip contentStyle={{ background: '#15191B', border: '1px solid rgba(119,129,135,0.4)', borderRadius: 8, color: '#F0EDE5' }} />
              <Legend />
              <Bar dataKey="utilisation_percent" name="Available / Required %" fill="#5F9990" radius={[4, 4, 0, 0]} />
              <Bar dataKey="allocation_utilisation_percent" name="Allocated / Available %" fill="#F26A38" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Add Resource Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (form.name.trim().length >= 2) addMut.mutate();
        }}
        className="panel-card p-5 space-y-4"
      >
        <h2 className="font-display text-lg font-semibold text-[#F0EDE5]">Add Resource or Backup</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Name"><input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Portable Generator 2" /></Field>
          <Field label="Category">
            <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ResourceCategory })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Unit"><input className={inputCls} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="kW, Mbps, litre…" /></Field>
          <Field label="Location"><input className={inputCls} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Block A" /></Field>
          <Field label="Available Qty"><input type="number" className={inputCls} value={form.available_quantity} onChange={(e) => setForm({ ...form, available_quantity: Number(e.target.value) })} /></Field>
          <Field label="Required Qty"><input type="number" className={inputCls} value={form.required_quantity} onChange={(e) => setForm({ ...form, required_quantity: Number(e.target.value) })} /></Field>
          <Field label="Allocated Qty"><input type="number" className={inputCls} value={form.allocated_quantity} onChange={(e) => setForm({ ...form, allocated_quantity: Number(e.target.value) })} /></Field>
          <Field label="Priority">
            <select className={inputCls} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
              {['critical', 'high', 'medium', 'low'].map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2 text-[#F0EDE5]">
              <input type="checkbox" className="accent-[#F26A38]" checked={form.is_backup} onChange={(e) => setForm({ ...form, is_backup: e.target.checked })} />
              Mark as standby backup
            </label>
            {form.is_backup && (
              <select className="rounded-lg border border-[#778187]/35 bg-[#15191B] px-2.5 py-1 text-xs text-[#F0EDE5]" value={form.backup_for} onChange={(e) => setForm({ ...form, backup_for: e.target.value as ResourceCategory })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>Covers: {c}</option>)}
              </select>
            )}
          </div>
          <Button type="submit" disabled={addMut.isPending}><Plus className="h-4 w-4" />Add Resource</Button>
        </div>
      </form>

      {/* Inventory Table */}
      <div className="panel-card overflow-hidden p-5">
        <h2 className="mb-3 font-display text-lg font-semibold text-[#F0EDE5]">Complete Inventory ({resources.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#778187]/25 font-mono uppercase text-[#778187]">
              <tr>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Available</th>
                <th className="py-2 pr-3">Required</th>
                <th className="py-2 pr-3">Allocated</th>
                <th className="py-2 pr-3">Gap</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#778187]/15">
              {resources.map((r) => {
                const g = gapMap.get(r.id);
                return (
                  <tr key={r.id} className="hover:bg-[#15191B]/60">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-[#F0EDE5]">
                        {r.name}{' '}
                        {r.is_backup && <span className="ml-1 rounded bg-[#F26A38]/20 px-1.5 py-0.5 font-mono text-[9px] text-[#F26A38]">BACKUP</span>}
                      </div>
                      <div className="text-[10px] text-[#778187]">{r.location || 'Venue'} · {r.priority}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[#778187]">{r.category}</td>
                    <td className="py-2.5 pr-3 font-mono text-[#F0EDE5]">{r.available_quantity} {r.unit}</td>
                    <td className="py-2.5 pr-3 font-mono text-[#778187]">{r.is_backup ? '—' : `${g?.required ?? r.required_quantity} ${r.unit}`}</td>
                    <td className="py-2.5 pr-3 font-mono text-[#778187]">{r.allocated_quantity} {r.unit}</td>
                    <td className="py-2.5 pr-3">
                      {r.is_backup ? (
                        <StatusBadge label={`for ${r.backup_for}`} tone="recovery" dot={false} />
                      ) : g && g.shortage > 0 ? (
                        <StatusBadge label={`-${g.shortage} ${r.unit}`} tone="shortage" />
                      ) : (
                        <StatusBadge label="OK" tone="operational" />
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <select
                        value={r.status}
                        onChange={(e) => statusMut.mutate({ id: r.id, status: e.target.value as ResourceStatus })}
                        className="rounded border border-[#778187]/35 bg-[#15191B] px-2 py-1 text-[11px] text-[#F0EDE5]"
                      >
                        {['operational', 'standby', 'degraded', 'failed'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 text-right">
                      <button type="button" onClick={() => delMut.mutate(r.id)} className="text-[#778187] hover:text-[#D94B45]">
                        <Trash2 className="h-4 w-4 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
