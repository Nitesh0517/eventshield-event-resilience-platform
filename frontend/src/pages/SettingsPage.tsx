import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Cpu, Sparkles } from 'lucide-react';
import { aiApi, api } from '../services/api';
import { PageHeader, StatusBadge } from '../components/common/ui';

export const SettingsPage: React.FC = () => {
  const healthQ = useQuery({ queryKey: ['health'], queryFn: () => api.get('/health').then((r) => r.data) });
  const aiQ = useQuery({ queryKey: ['ai-status'], queryFn: aiApi.status });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader badge="System Configuration" title="Settings &amp; Engine Status" subtitle="Inspect backend health, deterministic engine status, and optional Gemini AI configuration." />

      <div className="panel-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-lg font-semibold text-[#F0EDE5]">
            <Cpu className="h-5 w-5 text-[#5F9990]" />
            Deterministic Core API
          </div>
          <StatusBadge label={healthQ.data?.status === 'ok' ? 'online' : 'checking'} tone={healthQ.data?.status === 'ok' ? 'operational' : 'warning'} />
        </div>
        <div className="grid gap-2 sm:grid-cols-3 text-xs font-mono">
          <div className="rounded-lg bg-[#15191B] p-3">
            <div className="text-[#778187]">Service</div>
            <div className="mt-1 text-[#F0EDE5]">{healthQ.data?.service || '—'}</div>
          </div>
          <div className="rounded-lg bg-[#15191B] p-3">
            <div className="text-[#778187]">Version</div>
            <div className="mt-1 text-[#F0EDE5]">{healthQ.data?.version || '—'}</div>
          </div>
          <div className="rounded-lg bg-[#15191B] p-3">
            <div className="text-[#778187]">Engine</div>
            <div className="mt-1 text-[#5F9990]">{healthQ.data?.engine || 'deterministic'}</div>
          </div>
        </div>
      </div>

      <div className="panel-card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-lg font-semibold text-[#F0EDE5]">
            <Sparkles className="h-5 w-5 text-[#F26A38]" />
            Gemini AI Integration (Optional)
          </div>
          <StatusBadge
            label={aiQ.data?.ai_available ? 'active' : 'deterministic mode'}
            tone={aiQ.data?.ai_available ? 'operational' : 'warning'}
          />
        </div>
        <p className="text-xs text-[#778187]">{aiQ.data?.message || 'Checking AI availability…'}</p>
        <div className="rounded-lg bg-[#15191B] p-3 text-xs font-mono text-[#F0EDE5]">
          Env Variable: <span className="text-[#F26A38]">EVENTSHIELD_GEMINI_API_KEY</span> · Model: <span className="text-[#5F9990]">{aiQ.data?.model || 'gemini-3.5-flash-lite'}</span>
        </div>
      </div>

      <div className="panel-card p-6 space-y-2 text-xs text-[#778187]">
        <div className="flex items-center gap-2 text-[#F0EDE5] font-semibold">
          <CheckCircle2 className="h-4 w-4 text-[#5F9990]" />
          Command-Centre Palette &amp; Responsible Use
        </div>
        <div className="flex flex-wrap gap-2 pt-1 font-mono text-[10px]">
          {['#15191B', '#202629', '#F0EDE5', '#F26A38', '#5F9990', '#778187', '#E8B84D', '#D94B45'].map((hex) => (
            <span key={hex} className="inline-flex items-center gap-1.5 rounded border border-[#778187]/30 bg-[#15191B] px-2 py-1 text-[#F0EDE5]">
              <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: hex }} />
              {hex}
            </span>
          ))}
        </div>
        <p className="pt-2">
          All resilience scores and simulation outcomes are deterministic planning aids, not certified safety guarantees.
        </p>
      </div>
    </div>
  );
};
