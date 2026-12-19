import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Box,
  CalendarClock,
  Cpu,
  Flame,
  GitBranch,
  Play,
  ShieldCheck,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import { BrandLogo, Button } from '../components/common/ui';
import { authApi, getErrorMessage } from '../services/api';
import { useAppStore } from '../store/useAppStore';

type DemoNode = 'power' | 'internet' | 'water' | 'normal';

const PREVIEW_NODES: Array<{
  id: string;
  label: string;
  x: number;
  y: number;
  kind: 'infra' | 'equip' | 'room';
  affectedBy: DemoNode[];
}> = [
  { id: 'power', label: 'MAIN POWER', x: 75, y: 65, kind: 'infra', affectedBy: ['power'] },
  { id: 'gen', label: 'BACKUP GEN', x: 75, y: 155, kind: 'infra', affectedBy: [] },
  { id: 'internet', label: 'FIBRE LINK', x: 75, y: 245, kind: 'infra', affectedBy: ['internet'] },
  { id: 'water', label: 'WATER TANK', x: 75, y: 325, kind: 'infra', affectedBy: ['water'] },
  { id: 'pa', label: 'SOUND & AV', x: 265, y: 80, kind: 'equip', affectedBy: ['power'] },
  { id: 'reg', label: 'REG DESKS', x: 265, y: 195, kind: 'equip', affectedBy: ['power', 'internet'] },
  { id: 'food', label: 'FOOD COURT', x: 265, y: 315, kind: 'equip', affectedBy: ['water'] },
  { id: 'aud', label: 'MAIN AUDITORIUM', x: 455, y: 95, kind: 'room', affectedBy: ['power'] },
  { id: 'hack', label: 'HACKATHON HALL', x: 455, y: 205, kind: 'room', affectedBy: ['power', 'internet'] },
  { id: 'dining', label: 'LUNCH SESSION', x: 455, y: 315, kind: 'room', affectedBy: ['water'] },
];

const PREVIEW_EDGES: Array<[string, string, DemoNode[]]> = [
  ['power', 'pa', ['power']],
  ['power', 'reg', ['power']],
  ['power', 'aud', ['power']],
  ['power', 'hack', ['power']],
  ['internet', 'reg', ['internet']],
  ['internet', 'hack', ['internet']],
  ['water', 'food', ['water']],
  ['water', 'dining', ['water']],
  ['pa', 'aud', ['power']],
  ['reg', 'hack', ['power', 'internet']],
  ['food', 'dining', ['water']],
];

export const LandingPage: React.FC = () => {
  const [simMode, setSimMode] = useState<DemoNode>('normal');
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setAuth = useAppStore((s) => s.setAuth);
  const navigate = useNavigate();

  const launchDemo = async () => {
    setLoadingDemo(true);
    setError(null);
    try {
      const res = await authApi.demo();
      setAuth(res.access_token, res.user);
      navigate('/app/dashboard');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not reach the backend API.'));
    } finally {
      setLoadingDemo(false);
    }
  };

  const nodeColor = (n: (typeof PREVIEW_NODES)[number]) => {
    if (simMode === 'normal') return n.id === 'gen' ? '#778187' : '#5F9990';
    if (n.id === simMode) return '#D94B45';
    if (n.affectedBy.includes(simMode)) return n.kind === 'room' ? '#F26A38' : '#E8B84D';
    if (simMode === 'power' && n.id === 'gen') return '#F26A38';
    return '#5F9990';
  };

  return (
    <div className="min-h-screen bg-[#15191B] text-[#F0EDE5]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#778187]/20 bg-[#15191B]/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo />
          <nav className="hidden items-center gap-6 text-sm text-[#778187] md:flex">
            <a href="#capabilities" className="hover:text-[#F0EDE5] transition-colors">Capabilities</a>
            <a href="#workflow" className="hover:text-[#F0EDE5] transition-colors">How It Works</a>
            <Link to="/about" className="hover:text-[#F0EDE5] transition-colors">About</Link>
            <Link to="/demo" className="hover:text-[#F0EDE5] transition-colors">Live Demo</Link>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link to="/login">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Button size="sm" onClick={launchDemo} disabled={loadingDemo}>
              <Play className="h-3.5 w-3.5" />
              {loadingDemo ? 'Launching…' : 'Try Demo'}
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="blueprint-grid relative overflow-hidden border-b border-[#778187]/20">
        <div className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-[#F26A38]/10 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-80 w-80 rounded-full bg-[#5F9990]/10 blur-3xl" />

        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6"
          >
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#F26A38]/40 bg-[#F26A38]/10 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-[#F26A38]">
              <Cpu className="h-3.5 w-3.5" />
              Digital Twin · Failure Simulation · Resilience Ops
            </div>
            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#F0EDE5] sm:text-5xl lg:text-6xl">
              Prepare for the Unexpected.{' '}
              <span className="text-[#F26A38]">Protect Every Event.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#778187] sm:text-lg">
              Build your event&apos;s digital twin, simulate operational disruptions, discover hidden
              vulnerabilities, and generate intelligent recovery plans before failures happen.
            </p>
            {error && (
              <div className="mt-4 rounded-lg border border-[#D94B45]/40 bg-[#D94B45]/10 px-3 py-2 text-xs text-[#ff8680]">
                {error}
              </div>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={launchDemo} disabled={loadingDemo}>
                <Zap className="h-4 w-4" />
                {loadingDemo ? 'Entering Command Centre…' : 'Launch Live Demo (TECHFEST 2027)'}
              </Button>
              <Link to="/register">
                <Button variant="secondary" size="lg">
                  Create Account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-[#778187]/20 pt-6 font-mono">
              <div>
                <div className="text-xl font-bold text-[#F0EDE5]">3D Twin</div>
                <div className="text-[11px] uppercase tracking-wider text-[#778187]">Multi-floor venue</div>
              </div>
              <div>
                <div className="text-xl font-bold text-[#5F9990]">6 Engines</div>
                <div className="text-[11px] uppercase tracking-wider text-[#778187]">Deterministic core</div>
              </div>
              <div>
                <div className="text-xl font-bold text-[#F26A38]">Real-Time</div>
                <div className="text-[11px] uppercase tracking-wider text-[#778187]">Cascade analysis</div>
              </div>
            </div>
          </motion.div>

          {/* Interactive Schematic Preview */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="panel-card overflow-hidden p-4 shadow-panel">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#778187]/20 pb-3">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#F26A38]">
                    Interactive Preview · Dependency Schematic
                  </div>
                  <div className="text-xs text-[#778187]">Click a fault trigger to observe cascading propagation</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['normal', 'Reset'],
                      ['power', 'Power Out'],
                      ['internet', 'Net Drop'],
                      ['water', 'Water Off'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSimMode(key)}
                      className={`rounded-md border px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                        simMode === key
                          ? 'border-[#F26A38] bg-[#F26A38]/20 text-[#F0EDE5]'
                          : 'border-[#778187]/30 bg-[#15191B] text-[#778187] hover:text-[#F0EDE5]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <svg viewBox="0 0 540 380" className="w-full h-auto rounded-lg bg-[#15191B] border border-[#778187]/15">
                {PREVIEW_EDGES.map(([s, t, modes]) => {
                  const a = PREVIEW_NODES.find((n) => n.id === s)!;
                  const b = PREVIEW_NODES.find((n) => n.id === t)!;
                  const hit = simMode !== 'normal' && modes.includes(simMode);
                  return (
                    <line
                      key={`${s}-${t}`}
                      x1={a.x + 56}
                      y1={a.y}
                      x2={b.x - 56}
                      y2={b.y}
                      stroke={hit ? '#D94B45' : '#5F9990'}
                      strokeOpacity={hit ? 0.95 : 0.35}
                      strokeWidth={hit ? 2.5 : 1.4}
                      strokeDasharray={hit ? '6 4' : undefined}
                    />
                  );
                })}
                {PREVIEW_NODES.map((node) => {
                  const c = nodeColor(node);
                  return (
                    <g key={node.id} transform={`translate(${node.x - 56}, ${node.y - 22})`}>
                      <rect
                        width={112}
                        height={44}
                        rx={8}
                        fill="#202629"
                        stroke={c}
                        strokeWidth={simMode !== 'normal' && node.id === simMode ? 2.5 : 1.4}
                      />
                      <circle cx={14} cy={22} r={4} fill={c} />
                      <text
                        x={26}
                        y={25}
                        fill="#F0EDE5"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="600"
                      >
                        {node.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-[#778187]">
                <span>
                  STATUS:{' '}
                  <strong style={{ color: simMode === 'normal' ? '#5F9990' : '#D94B45' }}>
                    {simMode === 'normal' ? 'ALL SYSTEMS NOMINAL' : `FAULT INJECTED — ${simMode.toUpperCase()}`}
                  </strong>
                </span>
                <span>{simMode === 'power' ? 'BACKUP GEN STANDBY -> READY' : 'ILLUSTRATIVE PREVIEW'}</span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="capabilities" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mb-12 max-w-2xl">
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#F26A38]">Capabilities</div>
          <h2 className="mt-2 font-display text-3xl font-bold text-[#F0EDE5]">
            Built like an engineering control room for live events
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: Box, title: 'Interactive 3D Digital Twin', desc: 'Explore multi-floor venues, rooms, stages, generators and network racks in real-time Three.js with live fault overlays.' },
            { icon: Flame, title: 'Cascading Failure Simulation', desc: 'Disable electricity, internet, water, rooms or staff. Watch NetworkX propagate multi-hop impacts with duration awareness.' },
            { icon: GitBranch, title: 'Dependency Intelligence', desc: 'Visualise every infrastructure-to-activity link in React Flow, detect single points of failure, cycles and orphan sessions.' },
            { icon: Wrench, title: 'Intelligent Recovery Planner', desc: 'Validate backup availability, activate standby generators or 4G links, and compare resilience before and after recovery.' },
            { icon: CalendarClock, title: 'Constraint-Based Scheduler', desc: 'Auto-relocate or reschedule disrupted activities while respecting room capacity, precedes links, equipment and staff.' },
            { icon: Sparkles, title: 'Optional Gemini AI Assistant', desc: 'Draft events in plain English and generate executive briefings powered by google-genai — with full offline deterministic mode.' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="panel-card panel-interactive p-6">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-[#F26A38]/40 bg-[#F26A38]/10 text-[#F26A38]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#F0EDE5]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#778187]">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Workflow */}
      <section id="workflow" className="border-t border-[#778187]/20 bg-[#202629]/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-10 font-mono text-[11px] uppercase tracking-[0.2em] text-[#5F9990]">Operational Loop</div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {['PLAN', 'MODEL', 'SIMULATE', 'ANALYSE', 'RECOVER', 'OPTIMISE'].map((step, idx) => (
              <div key={step} className="panel-card p-4">
                <div className="font-mono text-[10px] text-[#F26A38]">0{idx + 1}</div>
                <div className="mt-1 font-display text-lg font-bold tracking-wide text-[#F0EDE5]">{step}</div>
              </div>
            ))}
          </div>
          <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#F26A38]/35 bg-[#15191B] p-8 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#5F9990]">
                <ShieldCheck className="h-4 w-4" />
                Ready for inspection
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold text-[#F0EDE5]">
                Stress-test TECHFEST 2027 right now
              </h3>
              <p className="mt-1 text-sm text-[#778187]">
                Demo dataset is fictional and pre-loaded with 19 resources, 9 activities, 2 floors and 9 failure presets.
              </p>
            </div>
            <Button size="lg" onClick={launchDemo} disabled={loadingDemo}>
              <Play className="h-4 w-4" />
              Enter Live Demo
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#778187]/20 py-8 text-center text-xs text-[#778187]">
        EVENTSHIELD · Intelligent Event Resilience Platform · Deterministic calculations are planning aids, not certified safety predictions.
      </footer>
    </div>
  );
};
