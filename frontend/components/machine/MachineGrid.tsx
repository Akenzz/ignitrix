"use client";

import React, { useState } from "react";
import { useStore } from "@/store/useStore";
import { MachineCard } from "./MachineCard";
import { loadFleet } from "@/store/actions/machineActions";
import type { Machine, SensorReading } from "@/types/machine";

const SENSOR_META: Array<{
  key: keyof SensorReading["readings"];
  label: string;
  unit: string;
}> = [
  { key: "spindleVibrationRms", label: "Spindle Vibration", unit: "mm/s²" },
  { key: "motorTorqueCurrent", label: "Motor Torque", unit: "kNm" },
  { key: "spindleTemp", label: "Spindle Temp", unit: "°C" },
  { key: "cuttingForceVariance", label: "Cutting Force Var", unit: "N" },
  { key: "coolantFlowRate", label: "Coolant Flow", unit: "L/min" },
  { key: "axisPositionError", label: "Axis Position Error", unit: "μm" },
  { key: "spindleSpeedDeviation", label: "Speed Deviation", unit: "RPM" },
  { key: "powerConsumptionDelta", label: "Power Delta", unit: "kW" },
];

interface Props {
  loading: boolean;
  error: string | null;
}

export function MachineGrid({ loading, error }: Props) {
  const machines = useStore((s) => s.machines);
  const sensorReadings = useStore((s) => s.sensorReadings);
  const [selected, setSelected] = useState<Machine | null>(null);

  if (loading && machines.length === 0) {
    return (
      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}
      >
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className="h-[260px] animate-pulse rounded-xl border border-[#1e2530] bg-[#13171d]"
            style={{ animation: "ba-skeleton 1.6s ease-in-out infinite" }}
          />
        ))}
      </div>
    );
  }

  if (error && machines.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/5 p-8">
        <p className="text-sm text-[#fca5a5]">Failed to load fleet — {error}</p>
        <button
          type="button"
          onClick={() => loadFleet()}
          className="rounded-md border border-[#ef4444]/40 bg-[#ef4444]/10 px-3 py-1.5 text-xs font-medium text-[#fca5a5] hover:bg-[#ef4444]/20"
        >
          Retry
        </button>
      </div>
    );
  }

  if (machines.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-[#1e2530] bg-[#13171d] text-sm text-[#5a6475]">
        No machines reported.
      </div>
    );
  }

  const selReading = selected ? sensorReadings[selected.machineId] : undefined;

  return (
    <>
      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}
      >
        {machines.map((m) => (
          <MachineCard
            key={m.machineId}
            machine={m}
            sensorReading={sensorReadings[m.machineId]}
            onClick={() => setSelected(m)}
          />
        ))}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-40 flex"
          onClick={() => setSelected(null)}
        >
          <div className="flex-1 bg-black/60 backdrop-blur-sm" />
          <aside
            className="flex h-full w-[380px] max-w-full flex-col border-l border-[#1e2530] bg-[#13171d] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-[#e8edf2]">
                  {selected.name}
                </p>
                <p className="font-mono text-xs text-[#5a6475]">
                  {selected.machineId} · {selected.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-md border border-[#1e2530] bg-[#1a1f28] px-2 py-1 text-xs text-[#e8edf2] hover:bg-[#1e2530]"
              >
                Close
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-md border border-[#1e2530] bg-[#0d0f12] p-2">
                <p className="text-[10px] uppercase tracking-wide text-[#5a6475]">
                  Health
                </p>
                <p className="font-mono text-base text-[#e8edf2]">
                  {((selected.healthScore ?? 0) * 100).toFixed(1)}%
                </p>
              </div>
              <div className="rounded-md border border-[#1e2530] bg-[#0d0f12] p-2">
                <p className="text-[10px] uppercase tracking-wide text-[#5a6475]">
                  Anomaly
                </p>
                <p className="font-mono text-base text-[#e8edf2]">
                  {((selected.currentAnomalyScore ?? 0) * 100).toFixed(1)}%
                </p>
              </div>
            </div>

            <p className="mb-2 text-[10px] uppercase tracking-wide text-[#5a6475]">
              Sensor readings
            </p>

            {!selReading ? (
              <div className="rounded-md border border-[#1e2530] bg-[#0d0f12] p-4 text-center text-xs text-[#5a6475]">
                {/* FIX: Match the required empty-reading copy exactly. */}
                Awaiting data...
              </div>
            ) : (
              <div className="space-y-1.5 overflow-y-auto pr-1">
                {SENSOR_META.map((s) => (
                  <div
                    key={s.key}
                    className="flex items-center justify-between rounded-md border border-[#1e2530] bg-[#0d0f12] px-3 py-2"
                  >
                    <span className="text-xs text-[#5a6475]">{s.label}</span>
                    <span className="font-mono text-xs text-[#e8edf2]">
                      {/* FIX: Guard missing readings so the UI never renders undefined. */}
                      {(selReading.readings[s.key] ?? 0).toFixed(3)}
                      <span className="ml-1 text-[10px] text-[#5a6475]">
                        {s.unit}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
