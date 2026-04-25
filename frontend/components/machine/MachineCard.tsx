'use client';

import React from 'react';
import { Thermometer, Zap, Waves, Activity, Wrench, CirclePause, AlertTriangle } from 'lucide-react';
import type { Machine } from '@/types/machine';
import { machineState } from '@/types/machine';
import { cn } from '@/lib/utils';

const STATE_RING: Record<string, string> = {
  GREEN: 'ring-green-500/40 hover:ring-green-500/70',
  YELLOW: 'ring-amber-400/40 hover:ring-amber-400/70',
  RED: 'ring-red-500/60 hover:ring-red-500/90',
};

const STATE_BADGE: Record<string, string> = {
  GREEN: 'bg-green-500/15 text-green-400 border border-green-500/30',
  YELLOW: 'bg-amber-400/15 text-amber-400 border border-amber-400/30',
  RED: 'bg-red-500/15 text-red-400 border border-red-500/40',
};

const STATE_BAR: Record<string, string> = {
  GREEN: 'bg-green-500',
  YELLOW: 'bg-amber-400',
  RED: 'bg-red-500',
};

const STATUS_ICON: Record<string, React.ReactNode> = {
  running: <Activity className="h-3.5 w-3.5 text-green-400" />,
  idle: <CirclePause className="h-3.5 w-3.5 text-gray-400" />,
  maintenance: <Wrench className="h-3.5 w-3.5 text-amber-400" />,
  halted: <AlertTriangle className="h-3.5 w-3.5 text-red-400" />,
};

function Sensor({ icon, label, value, unit }: { icon: React.ReactNode; label: string; value: string; unit: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="flex items-center gap-1 text-gray-500">
        {icon}
        {label}
      </span>
      <span className="font-mono text-gray-300">
        {value}
        <span className="ml-0.5 text-gray-600">{unit}</span>
      </span>
    </div>
  );
}

interface MachineCardProps {
  machine: Machine;
}

export function MachineCard({ machine }: MachineCardProps) {
  const state = machineState(machine);
  const isRed = state === 'RED';

  return (
    <div
      className={cn(
        'relative rounded-xl bg-[#111827] p-4 ring-1 transition-all duration-300',
        STATE_RING[state],
        isRed && 'shadow-[0_0_18px_0_rgba(239,68,68,0.15)]',
      )}
    >
      {/* Pulse overlay for critical machines */}
      {isRed && (
        <span className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-red-500/30 animate-pulse" />
      )}

      {/* Header row */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white leading-tight">{machine.name}</p>
          <p className="text-xs text-gray-500 font-mono">{machine.machine_id} · {machine.location}</p>
        </div>
        <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide', STATE_BADGE[state])}>
          {state}
        </span>
      </div>

      {/* Status + job */}
      <div className="flex items-center justify-between mb-3">
        <span className="flex items-center gap-1.5 text-xs text-gray-400">
          {STATUS_ICON[machine.status]}
          {machine.status.toUpperCase()}
        </span>
        {machine.active_job ? (
          <span className="font-mono text-[10px] text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
            {machine.active_job}
          </span>
        ) : (
          <span className="text-[10px] text-gray-600">no job</span>
        )}
      </div>

      {/* Health + anomaly bars */}
      <div className="mb-3 space-y-1.5">
        <div>
          <div className="flex justify-between text-[10px] mb-0.5">
            <span className="text-gray-500">Health</span>
            <span className="font-mono text-gray-400">{(machine.health_score * 100).toFixed(0)}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-gray-800">
            <div
              className={cn('h-full rounded-full transition-all duration-700', STATE_BAR[state])}
              style={{ width: `${machine.health_score * 100}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between text-[10px] mb-0.5">
            <span className="text-gray-500">Anomaly</span>
            <span className="font-mono text-gray-400">{(machine.current_anomaly_score * 100).toFixed(0)}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-gray-800">
            <div
              className={cn('h-full rounded-full transition-all duration-700', STATE_BAR[state])}
              style={{ width: `${machine.current_anomaly_score * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Key sensors */}
      <div className="space-y-1 border-t border-gray-800 pt-2.5">
        <Sensor
          icon={<Thermometer className="h-3 w-3" />}
          label="Temp"
          value={machine.spindle_temp.toFixed(1)}
          unit="°C"
        />
        <Sensor
          icon={<Waves className="h-3 w-3" />}
          label="Vibration"
          value={machine.spindle_vibration_rms.toFixed(2)}
          unit="RMS"
        />
        <Sensor
          icon={<Zap className="h-3 w-3" />}
          label="Torque"
          value={machine.motor_torque_current.toFixed(1)}
          unit="A"
        />
      </div>

      {/* Timestamp */}
      <p className="mt-2.5 text-right text-[9px] text-gray-700 font-mono">
        {new Date(machine.last_sensor_timestamp).toLocaleTimeString()}
      </p>
    </div>
  );
}
