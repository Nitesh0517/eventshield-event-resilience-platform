import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, CheckCircle2, Flame, Layers, Plus, Trash2, Users } from 'lucide-react';
import { eventsApi, getErrorMessage, modelApi, venueApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import {
  Button,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  StatusBadge,
  inputCls,
} from '../components/common/ui';

export const EventDetailsPage: React.FC = () => {
  const { eventId } = useParams();
  const id = Number(eventId);
  const qc = useQueryClient();
  const { pushNotification, setActiveEventId } = useAppStore();

  React.useEffect(() => {
    if (Number.isFinite(id) && id > 0) setActiveEventId(id);
  }, [id, setActiveEventId]);

  const evQ = useQuery({ queryKey: ['event', id], queryFn: () => eventsApi.get(id) });
  const peopleQ = useQuery({ queryKey: ['participants', id], queryFn: () => venueApi.participants(id) });
  const actsQ = useQuery({ queryKey: ['activities', id], queryFn: () => modelApi.activities(id) });

  const [pName, setPName] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pRole, setPRole] = useState<'attendee' | 'mentor' | 'judge' | 'staff' | 'volunteer' | 'organiser' | 'speaker'>('attendee');
  const [pTeam, setPTeam] = useState('');
  const [pRoom, setPRoom] = useState('');

  const addPerson = useMutation({
    mutationFn: () =>
      venueApi.createParticipant(id, {
        name: pName,
        email: pEmail,
        role: pRole,
        team_name: pTeam,
        assigned_room: pRoom,
      }),
    onSuccess: () => {
      setPName(''); setPEmail(''); setPTeam(''); setPRoom('');
      qc.invalidateQueries({ queryKey: ['participants', id] });
      qc.invalidateQueries({ queryKey: ['events'] });
      pushNotification('Participant added', 'Roster updated.', 'success');
    },
    onError: (err) => pushNotification('Error', getErrorMessage(err), 'error'),
  });

  const toggleCheckin = useMutation({
    mutationFn: ({ pid, checked }: { pid: number; checked: boolean }) =>
      venueApi.updateParticipant(id, pid, { checked_in: checked }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['participants', id] }),
  });

  const delPerson = useMutation({
    mutationFn: (pid: number) => venueApi.deleteParticipant(id, pid),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['participants', id] }),
  });

  if (evQ.isLoading) return <LoadingState />;
  if (evQ.error || !evQ.data) return <ErrorState message={getErrorMessage(evQ.error)} />;
  const ev = evQ.data;
  const people = peopleQ.data || [];
  const roleCounts = people.reduce<Record<string, number>>((acc, p) => {
    acc[p.role] = (acc[p.role] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <PageHeader
        badge={`${ev.category} · ${ev.status.toUpperCase()}`}
        title={ev.name}
        subtitle={ev.description}
        actions={
          <>
            <Link to="/app/venue-studio"><Button variant="secondary"><Layers className="h-4 w-4" />Venue Studio</Button></Link>
            <Link to="/app/digital-twin"><Button variant="teal"><Box className="h-4 w-4" />3D Twin</Button></Link>
            <Link to="/app/simulations"><Button><Flame className="h-4 w-4" />Simulate</Button></Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="panel-card p-4">
          <div className="font-mono text-[10px] uppercase text-[#9AA8A8]">Schedule Window</div>
          <div className="mt-1 font-display text-lg font-bold text-[#F0EDE5]">{ev.event_date}</div>
          <div className="text-xs text-[#9AA8A8]">{ev.start_time} – {ev.end_time}</div>
        </div>
        <div className="panel-card p-4">
          <div className="font-mono text-[10px] uppercase text-[#9AA8A8]">Venue Capacity</div>
          <div className="mt-1 font-display text-lg font-bold text-[#F0EDE5]">{ev.venue_capacity} seats</div>
          <div className="text-xs text-[#9AA8A8]">{ev.venue_name} · {ev.rooms_count} rooms</div>
        </div>
        <div className="panel-card p-4">
          <div className="font-mono text-[10px] uppercase text-[#9AA8A8]">Expected Attendance</div>
          <div className="mt-1 font-display text-lg font-bold text-[#F0EDE5]">{ev.expected_participants}</div>
          <div className="text-xs text-[#9AA8A8]">{people.length} roster entries</div>
        </div>
        <div className="panel-card p-4">
          <div className="font-mono text-[10px] uppercase text-[#9AA8A8]">Resilience Score</div>
          <div className="mt-1 font-display text-lg font-bold text-[#5F9990]">
            {ev.resilience_score !== null ? `${ev.resilience_score.toFixed(1)} / 100` : '—'}
          </div>
          <div className="text-xs text-[#9AA8A8]">{ev.resource_count} resources · {ev.activity_count} activities</div>
        </div>
      </div>

      {/* Participants Management */}
      <div className="panel-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#F26A38]" />
            <h2 className="font-display text-lg font-semibold text-[#F0EDE5]">Participant &amp; Crew Roster</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(roleCounts).map(([role, count]) => (
              <StatusBadge key={role} label={`${role}: ${count}`} tone="operational" dot={false} />
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (pName.trim().length >= 2) addPerson.mutate();
          }}
          className="grid gap-2.5 sm:grid-cols-6"
        >
          <input className={inputCls} placeholder="Full name *" value={pName} onChange={(e) => setPName(e.target.value)} />
          <input className={inputCls} placeholder="Email" value={pEmail} onChange={(e) => setPEmail(e.target.value)} />
          <select className={inputCls} value={pRole} onChange={(e) => setPRole(e.target.value as typeof pRole)}>
            {['attendee', 'mentor', 'judge', 'staff', 'volunteer', 'organiser', 'speaker'].map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <input className={inputCls} placeholder="Team / Crew" value={pTeam} onChange={(e) => setPTeam(e.target.value)} />
          <input className={inputCls} placeholder="Assigned Room" value={pRoom} onChange={(e) => setPRoom(e.target.value)} />
          <Button type="submit" disabled={addPerson.isPending}>
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] font-mono uppercase text-[#9AA8A8]">
              <tr>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Team</th>
                <th className="py-2 pr-3">Room</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {people.map((p) => (
                <tr key={p.id} className="hover:bg-[#111719]/60">
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-[#F0EDE5]">{p.name}</div>
                    <div className="text-[11px] text-[#9AA8A8]">{p.email}</div>
                  </td>
                  <td className="py-2.5 pr-3"><StatusBadge label={p.role} tone="standby" dot={false} /></td>
                  <td className="py-2.5 pr-3 text-[#9AA8A8]">{p.team_name || '—'}</td>
                  <td className="py-2.5 pr-3 text-[#9AA8A8]">{p.assigned_room || '—'}</td>
                  <td className="py-2.5 pr-3">
                    <button
                      type="button"
                      onClick={() => toggleCheckin.mutate({ pid: p.id, checked: !p.checked_in })}
                      className="inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className={`h-4 w-4 ${p.checked_in ? 'text-[#5F9990]' : 'text-[#9AA8A8]/40'}`} />
                      <span className={p.checked_in ? 'text-[#5F9990]' : 'text-[#9AA8A8]'}>
                        {p.checked_in ? 'Checked in' : 'Pending'}
                      </span>
                    </button>
                  </td>
                  <td className="py-2.5 text-right">
                    <button type="button" onClick={() => delPerson.mutate(p.id)} className="text-[#9AA8A8] hover:text-[#D94B45]">
                      <Trash2 className="h-4 w-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
              {people.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#9AA8A8]">No participants added yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scheduled Sessions summary */}
      <div className="panel-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#F0EDE5]">Activities ({actsQ.data?.length || 0})</h2>
          <Link to="/app/schedule" className="text-xs text-[#F26A38] hover:underline">Open Schedule Optimiser</Link>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {(actsQ.data || []).map((a) => (
            <div key={a.id} className="rounded-lg border border-white/[0.08] bg-[#111719] p-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium text-[#F0EDE5]">{a.name}</span>
                <StatusBadge label={a.priority} tone={a.priority} dot={false} />
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#5F9990]">{a.start_time} – {a.end_time}</div>
              <div className="mt-0.5 text-[#9AA8A8]">{a.room} · {a.expected_attendance} pax</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
