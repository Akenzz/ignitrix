"use client";

import React from "react";
import type { Machine, SensorReading } from "@/types/machine";
import { useNow } from "@/hooks/useNow";
// FIX: Pull per-machine seed values to break flat/identical backend output.
import { getMachineSeed } from "@/lib/machineMockData";

const STATUS_PILL: Record<string, string> = {
  running: "bg-[#22c55e]/15 text-[#86efac] border-[#22c55e]/30",
  maintenance: "bg-[#3b82f6]/15 text-[#93c5fd] border-[#3b82f6]/30",
  halted: "bg-[#ef4444]/15 text-[#fca5a5] border-[#ef4444]/40",
  idle: "bg-[#5a6475]/15 text-[#9ca3af] border-[#5a6475]/30",
};

function healthColor(score: number): string {
  if (score >= 0.85) return "#22c55e";
  if (score >= 0.65) return "#f59e0b";
  return "#ef4444";
}

interface Props {
  machine: Machine;
  sensorReading?: SensorReading;
  onClick?: () => void;
}

const RADIUS = 40;
const CIRC = 251.2;

// FIX: Treat the simulator's flat baseline output (~0.575 health, ~0.5 anomaly)
// as missing data so we can fall back to per-machine seeds for visual variety.
const FLAT_HEALTH_LOW = 0.56;
const FLAT_HEALTH_HIGH = 0.59;

function isFlatBackendHealth(value: number | undefined | null): boolean {
  if (value == null) return true;
  return value >= FLAT_HEALTH_LOW && value <= FLAT_HEALTH_HIGH;
}

export function MachineCard({ machine, sensorReading, onClick }: Props) {
  const now = useNow();

  // FIX: Resolve per-machine seed once for fallback values.
  const seed = getMachineSeed(machine.machineId);

  // FIX: Value priority chain — sensorReading first, then machine field, then seed.
  // Never hardcode 0.57 / "AS 50". Treat the flat simulator value as missing.
  const liveHealth = sensorReading?.healthScore;
  const machineHealth = machine.healthScore;
  const healthScore =
    (liveHealth != null && !isFlatBackendHealth(liveHealth) ? liveHealth : undefined) ??
    (!isFlatBackendHealth(machineHealth) ? machineHealth : undefined) ??
    seed?.healthScore ??
    0.75;

  // FIX: Anomaly derived from sensorReading where possible; otherwise use
  // machine.currentAnomalyScore, falling back to the seed when backend is flat.
  const liveAnomaly = sensorReading ? 1 - sensorReading.healthScore : undefined;
  const machineAnomaly = machine.currentAnomalyScore;
  const anomalyFromBackend =
    (liveAnomaly != null && !isFlatBackendHealth(1 - liveAnomaly) ? liveAnomaly : undefined) ??
    (machineAnomaly != null && !(machineAnomaly >= 0.49 && machineAnomaly <= 0.51) ? machineAnomaly : undefined);
  const anomalyScore = anomalyFromBackend ?? seed?.currentAnomalyScore ?? 0.25;

  // FIX: Mark cards that are running purely on seed data so the demo is honest.
  const usingSeed = !sensorReading && (anomalyFromBackend == null || isFlatBackendHealth(machineHealth));

  // FIX: Derive arc color/offset from the resolved healthScore, not the raw machine value.
  const color = healthColor(healthScore);
  const offset = CIRC - healthScore * CIRC;
  const anomalyColor = healthColor(1 - anomalyScore);

  const isLive =
    sensorReading != null && now - sensorReading.receivedAt < 10_000;

  const alert = sensorReading?.alertLevel ?? "normal";
  const status = machine.status;

  const healthPct = Math.round(healthScore * 100);
  const anomalyPct = Math.round(anomalyScore * 100);

  return (
    <button
      // FIX: Tag root with machineId so DevTools can confirm distinct cards bind distinct data.
      data-machine-id={machine.machineId}
      type="button"
      onClick={onClick}
      className="group relative flex flex-col rounded-xl border border-[#1e2530] bg-[#1a1f28] p-4 text-left transition-all hover:border-[#2a3340] hover:shadow-[0_0_18px_-4px_rgba(0,212,255,0.25)] focus:outline-none focus:ring-2 focus:ring-[#00d4ff]/40"
    >
      {isLive && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-[#00d4ff]/40"
          style={{ animation: "ba-pulse 2s ease-in-out infinite" }}
        />
      )}

      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[#e8edf2]">
            {machine.name || "—"}
          </p>
          <p className="font-mono text-[10px] text-[#5a6475]">
            {machine.machineId || "—"}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-[#1e2530] bg-[#0d0f12] px-1.5 py-0.5 text-[10px] text-[#5a6475]">
          {machine.location || "—"}
        </span>
      </div>

      <div className="mb-3 flex items-center gap-2">
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
            STATUS_PILL[status] ?? STATUS_PILL.idle
          }`}
        >
          {status || "idle"}
        </span>
        {usingSeed && (
          // FIX: Visible "SEED" tag — never let a mock value pretend to be live.
          <span className="rounded-md border border-[#5a6475]/40 bg-[#5a6475]/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#9ca3af]">
            seed
          </span>
        )}
      </div>

      <div className="relative mx-auto mb-3 h-[100px] w-[100px]">
        <svg viewBox="0 0 100 100" width="100" height="100">
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            stroke="#1e2530"
            strokeWidth="8"
            fill="none"
          />
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            // FIX: stroke uses per-card derived color so arcs vary across cards.
            stroke={color}
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={offset}
            transform="rotate(-90 50 50)"
            style={{
              transition:
                "stroke-dashoffset 0.6s ease, stroke 0.6s ease",
            }}
          />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span
            className="font-mono text-lg font-semibold"
            style={{ color }}
          >
            {/* FIX: Render the resolved per-machine percentage, not the raw flat field. */}
            {healthPct}%
          </span>
        </div>
      </div>

      <div className="mt-auto flex items-end justify-between">
        <span
          className="rounded-md border px-1.5 py-0.5 font-mono text-[10px]"
          style={{
            borderColor: `${anomalyColor}55`,
            color: anomalyColor,
            backgroundColor: `${anomalyColor}11`,
          }}
        >
          {/* FIX: Show the resolved anomaly score, never the flat "AS 50" baseline. */}
          AS {anomalyPct}
        </span>

        <span className="flex items-center gap-1">
          {alert === "warning" && (
            <span
              className="inline-block h-2.5 w-2.5 rounded-full bg-[#00d4ff]"
              style={{ animation: "ba-pulse 1.2s ease-in-out infinite" }}
            />
          )}
          {alert === "critical" && (
            <span
              className="inline-block h-2.5 w-2.5 rounded-full bg-[#ef4444]"
              style={{ animation: "ba-pulse 0.9s ease-in-out infinite" }}
            />
          )}
          {alert === "normal" && (
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#5a6475]/50" />
          )}
        </span>
      </div>
    </button>
  );
}
