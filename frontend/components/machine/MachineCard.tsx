"use client";

import React from "react";
import type { Machine, SensorReading } from "@/types/machine";
import { useNow } from "@/hooks/useNow"; // ✅ NEW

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

export function MachineCard({ machine, sensorReading, onClick }: Props) {
  const now = useNow(); // ✅ FIXED

  const score = machine.healthScore ?? 0;
  const color = healthColor(score);
  const offset = CIRC - score * CIRC;
  const anomalyColor = healthColor(1 - (machine.currentAnomalyScore ?? 0));

  const isLive =
    sensorReading != null && now - sensorReading.receivedAt < 10_000;

  const alert = sensorReading?.alertLevel ?? "normal";

  return (
    <button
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

      <div className="mb-3">
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
            STATUS_PILL[machine.status] ?? STATUS_PILL.idle
          }`}
        >
          {machine.status || "idle"}
        </span>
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
            {Math.round(score * 100)}%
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
          AS {((machine.currentAnomalyScore ?? 0) * 100).toFixed(0)}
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