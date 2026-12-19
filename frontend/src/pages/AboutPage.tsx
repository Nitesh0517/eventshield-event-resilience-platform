import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Shield } from 'lucide-react';
import { BrandLogo, Button } from '../components/common/ui';

export const AboutPage: React.FC = () => (
  <div className="blueprint-grid min-h-screen bg-[#111719] px-4 py-12 text-[#F0EDE5]">
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex items-center justify-between">
        <Link to="/">
          <BrandLogo />
        </Link>
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-[#9AA8A8] hover:text-[#F0EDE5]">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back home
        </Link>
      </div>

      <div className="panel-card p-8 space-y-6">
        <div className="flex items-center gap-3">
          <Shield className="h-7 w-7 text-[#F26A38]" />
          <h1 className="font-display text-3xl font-bold">About EVENTSHIELD</h1>
        </div>
        <p className="text-sm leading-relaxed text-[#9AA8A8]">
          EVENTSHIELD is an intelligent event resilience and failure simulation platform built for HACKDAY 2.0
          by Nitesh Kumar Barnwal (<span className="font-mono text-[#F0EDE5]">Nitesh0517</span>). Unlike traditional
          event tools focused only on ticketing and schedules, EVENTSHIELD models an event&apos;s physical venue,
          resources, activities and directed dependencies as a live digital twin.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['Deterministic Core', 'NetworkX dependency traversal, duration-aware backup exhaustion, unit-safe resource gap math, and constraint-based rescheduling run 100% locally.'],
            ['Optional Gemini AI', 'Uses the official google-genai SDK via EVENTSHIELD_GEMINI_API_KEY to draft events and explain calculated results — never fabricating scores.'],
            ['3D Digital Twin', 'Real interactive Three.js / React Three Fiber venue geometry driven directly by backend layout data and simulation outputs.'],
            ['Responsible Use', 'Resilience scores and simulations are illustrative planning aids, not certified safety guarantees. Always retain real emergency plans and qualified staff.'],
          ].map(([title, desc]) => (
            <div key={title} className="rounded-xl border border-white/[0.08] bg-[#111719] p-4">
              <h3 className="font-display text-base font-semibold text-[#F0EDE5]">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9AA8A8]">{desc}</p>
            </div>
          ))}
        </div>

        <div className="flex gap-3 pt-2">
          <Link to="/demo">
            <Button>Try Live Demo</Button>
          </Link>
          <Link to="/register">
            <Button variant="secondary">Create Account</Button>
          </Link>
        </div>
      </div>
    </div>
  </div>
);
