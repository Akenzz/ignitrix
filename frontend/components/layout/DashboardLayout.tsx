'use client';

import React, { useState, useEffect } from 'react';
import { useStore } from '@/store/useStore';
import { machineState } from '@/types/machine';

// ─── Live clock (IST) ─────────────────────────────────────────────────────

function useLiveClock() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const fmt = () =>
      new Date().toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
    setTime(fmt());
    const id = setInterval(() => setTime(fmt()), 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

// ─── Fleet status counters ─────────────────────────────────────────────────

function FleetStatus() {
  const machines = useStore((s) => s.machines);
  const green  = machines.filter((m) => machineState(m) === 'GREEN').length;
  const yellow = machines.filter((m) => machineState(m) === 'YELLOW').length;
  const red    = machines.filter((m) => machineState(m) === 'RED').length;

  return (
    <div className="flex items-center gap-5">
      <Pip count={green}  label="OK"   dotClass="bg-green-500"   textClass="text-green-400"  pulse={false} />
      <Pip count={yellow} label="WARN" dotClass="bg-yellow-400"  textClass="text-yellow-400" pulse={false} />
      <Pip count={red}    label="CRIT" dotClass="bg-red-500"     textClass="text-red-400"    pulse={red > 0} />
    </div>
  );
}

function Pip({ count, label, dotClass, textClass, pulse }: {
  count: number; label: string; dotClass: string; textClass: string; pulse: boolean;
}) {
  return (
    <span className="flex items-center gap-1.5 text-xs font-mono">
      <span className={`inline-block h-2 w-2 rounded-full ${dotClass}${pulse ? ' animate-pulse' : ''}`} />
      <span className={textClass}>{count}</span>
      <span className="text-zinc-600">{label}</span>
    </span>
  );
}

// ─── Connection status pill ────────────────────────────────────────────────

function ConnectionPill() {
  const connected = useStore((s) => s.wsConnected);
  return (
    <div className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider transition-colors duration-500 ${
      connected
        ? 'border-green-500/30 bg-green-500/10 text-green-400'
        : 'border-red-500/30 bg-red-500/10 text-red-400'
    }`}>
      <span className={`inline-block h-1.5 w-1.5 rounded-full ${connected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
      {connected ? 'LIVE' : 'DISCONNECTED'}
    </div>
  );
}

// ─── Layout ────────────────────────────────────────────────────────────────

export interface DashboardLayoutProps {
  children: React.ReactNode;
  /** EscalationBanner slot — Person 2 passes their component here */
  banner?: React.ReactNode;
}

export function DashboardLayout({ children, banner }: DashboardLayoutProps) {
  const clock = useLiveClock();

  return (
    <div className="h-full flex flex-col bg-[#09090b] text-[#fafafa]">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className="flex-none flex items-center justify-between px-6 h-14 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur-sm z-40">

        {/* Left: plant identity */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-600 text-[10px] font-bold text-white select-none">
            BA
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-white tracking-tight">
              Bharat Auto Components
            </p>
            <p className="text-[10px] text-zinc-500 font-mono">Pune Plant · ColdGuard v1</p>
          </div>
        </div>

        {/* Centre: fleet status */}
        <FleetStatus />

        {/* Right: clock + connection */}
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-xs font-mono text-zinc-300 tabular-nums">{clock}</p>
            <p className="text-[9px] text-zinc-600 font-mono">IST</p>
          </div>
          <ConnectionPill />
        </div>
      </header>

      {/* ── EscalationBanner slot ──────────────────────────────────────── */}
      {/* Fixed-height slot so banner appearance doesn't shift the grid.   */}
      {/* Person 2's <EscalationBanner /> slides into this reserved space. */}
      <div className="flex-none h-10 relative overflow-visible z-30">
        {banner ?? null}
      </div>

      {/* ── Main content area ──────────────────────────────────────────── */}
      <main className="flex-1 min-h-0 px-4 pb-3 pt-1 overflow-hidden">
        {children}
      </main>
    </div>
  );
}
