'use client';

import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Thermometer,
  Zap,
  Waves,
} from 'lucide-react';
import type { Machine } from '@/types/machine';
import { machineState, type MachineState } from '@/types/machine';
import { cn } from '@/lib/utils';

// ─── State-driven style maps ───────────────────────────────────────────────
// GREEN: muted/invisible — doesn't compete for attention.
// YELLOW: warm tint — draws the eye without alarming.
// RED: aggressive — judges see it from across the room.

const CARD_BG: Record<MachineState, string> = {
  GREEN:  'bg-zinc-900',
  YELLOW: 'bg-[rgba(120,53,15,0.25)]',   /* amber-950/25 */
  RED:    'bg-[rgba(69,10,10,0.40)]',    /* red-950/40   */
};

const CARD_BORDER: Record<MachineState, string> = {
  GREEN:  'border-zinc-800',
  YELLOW: 'border-yellow-600/50',
  RED:    'border-red-500/80 animate-danger',   /* slow 2s glow pulse from globals.css */
};

const ID_TEXT: Record<MachineState, string> = {
  GREEN:  'text-zinc-400',
  YELLOW: 'text-zinc-200',
  RED:    'text-white',
};

const HEALTH_TEXT: Record<MachineState, string> = {
  GREEN:  'text-green-400',
  YELLOW: 'text-yellow-400',
  RED:    'text-red-400',
};

const HEALTH_SIZE: Record<MachineState, string> = {
  GREEN:  'text-4xl',
  YELLOW: 'text-4xl',
  RED:    'text-5xl',   /* bigger — more dramatic on RED */
};

const STATE_LABEL: Record<MachineState, string> = {
  GREEN:  'NOMINAL',
  YELLOW: 'WARNING',
  RED:    'CRITICAL',
};

const STATE_LABEL_COLOR: Record<MachineState, string> = {
  GREEN:  'text-green-500',
  YELLOW: 'text-yellow-400',
  RED:    'text-red-400',
};

const BADGE_CLASS: Record<MachineState, string> = {
  GREEN:  'bg-green-500/10 text-green-400 border-green-500/25',
  YELLOW: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30',
  RED:    'bg-red-500/10 text-red-400 border-red-500/40',
};

const STATUS_DOT: Record<string, string> = {
  running:     'bg-green-500',
  idle:        'bg-zinc-500',
  maintenance: 'bg-yellow-500',
  halted:      'bg-red-500',
};

const BAR_COLOR: Record<MachineState, string> = {
  GREEN:  'bg-green-500',
  YELLOW: 'bg-yellow-400',
  RED:    'bg-red-500',
};

function StateIcon({ state }: { state: MachineState }) {
  const cls = 'h-5 w-5 shrink-0';
  if (state === 'GREEN')  return <CheckCircle2 className={cn(cls, 'text-green-500')} />;
  if (state === 'YELLOW') return <AlertTriangle className={cn(cls, 'text-yellow-400')} />;
  return <AlertOctagon className={cn(cls, 'text-red-500 animate-pulse')} />;
}

function SensorRow({ icon, value, unit, dim }: {
  icon: React.ReactNode; value: string; unit: string; dim: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={cn('flex items-center gap-1 text-[10px]', dim ? 'text-zinc-600' : 'text-zinc-500')}>
        {icon}
      </span>
      <span className={cn('font-mono text-[11px]', dim ? 'text-zinc-600' : 'text-zinc-300')}>
        {value}
        <span className="ml-0.5 text-zinc-700">{unit}</span>
      </span>
    </div>
  );
}

// ─── Card ──────────────────────────────────────────────────────────────────

export interface MachineCardProps {
  machine: Machine;
}

export function MachineCard({ machine }: MachineCardProps) {
  const state = machineState(machine);
  const dim   = state === 'GREEN';

  return (
    <div
      className={cn(
        // layout
        'relative flex flex-col gap-2.5 rounded-xl border p-3.5 select-none',
        // state transitions — smooth 500ms when alert level changes
        'transition-colors duration-500',
        CARD_BG[state],
        CARD_BORDER[state],
      )}
    >
      {/* ── Row 1: machine ID + state badge ─────────────────────────── */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={cn('font-mono font-bold text-xl leading-none tracking-tight', ID_TEXT[state])}>
            {machine.machine_id}
          </p>
          <p className={cn('mt-0.5 text-[10px] truncate', dim ? 'text-zinc-600' : 'text-zinc-500')}>
            {machine.name}
          </p>
        </div>

        {/* State badge */}
        <span className={cn(
          'shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-widest',
          BADGE_CLASS[state],
        )}>
          {state}
        </span>
      </div>

      {/* ── Row 2: dominant health score + state indicator ──────────── */}
      <div className="flex items-center gap-2.5">
        <StateIcon state={state} />
        <div className="leading-none">
          <p className={cn('font-mono font-bold leading-none tabular-nums', HEALTH_SIZE[state], HEALTH_TEXT[state])}>
            {machine.health_score.toFixed(2)}
          </p>
          <p className={cn('mt-0.5 text-[9px] font-semibold uppercase tracking-widest', STATE_LABEL_COLOR[state])}>
            {STATE_LABEL[state]}
          </p>
        </div>
      </div>

      {/* ── Row 3: anomaly bar ───────────────────────────────────────── */}
      <div>
        <div className="flex justify-between items-center mb-1">
          <span className={cn('text-[9px] uppercase tracking-wide', dim ? 'text-zinc-700' : 'text-zinc-600')}>
            Anomaly
          </span>
          <span className={cn('font-mono text-[9px] tabular-nums', dim ? 'text-zinc-600' : 'text-zinc-400')}>
            {(machine.current_anomaly_score * 100).toFixed(0)}%
          </span>
        </div>
        <div className="h-1 w-full rounded-full bg-zinc-800">
          <div
            className={cn('h-full rounded-full transition-all duration-700', BAR_COLOR[state])}
            style={{ width: `${Math.min(100, machine.current_anomaly_score * 100)}%` }}
          />
        </div>
      </div>

      {/* ── Row 4: key sensors ──────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-x-1 border-t border-zinc-800/60 pt-2">
        <SensorRow
          icon={<Thermometer className="h-3 w-3" />}
          value={machine.spindle_temp.toFixed(1)}
          unit="°C"
          dim={dim}
        />
        <SensorRow
          icon={<Waves className="h-3 w-3" />}
          value={machine.spindle_vibration_rms.toFixed(2)}
          unit="rms"
          dim={dim}
        />
        <SensorRow
          icon={<Zap className="h-3 w-3" />}
          value={machine.motor_torque_current.toFixed(0)}
          unit="A"
          dim={dim}
        />
      </div>

      {/* ── Row 5: job + status + timestamp ─────────────────────────── */}
      <div className="flex items-center justify-between border-t border-zinc-800/60 pt-1.5">
        {machine.active_job ? (
          <span className="font-mono text-[10px] text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
            {machine.active_job}
          </span>
        ) : (
          <span className="text-[10px] text-zinc-700 font-mono">no job</span>
        )}

        <div className="flex items-center gap-1.5">
          <span className={cn('inline-block h-1.5 w-1.5 rounded-full', STATUS_DOT[machine.status] ?? 'bg-zinc-500')} />
          <span className={cn('text-[9px] uppercase tracking-wide', dim ? 'text-zinc-700' : 'text-zinc-500')}>
            {machine.status}
          </span>
        </div>
      </div>

      {/* Timestamp — bottom right, very quiet */}
      <p className="absolute bottom-1.5 right-2.5 font-mono text-[8px] text-zinc-800 tabular-nums">
        {new Date(machine.last_sensor_timestamp).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false })}
      </p>
    </div>
  );
}
