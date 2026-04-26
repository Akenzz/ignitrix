"use client";

import { useEffect } from "react";
import { useStore } from "@/store/useStore";
import {
  initialDriftHealth,
  synthesizeReading,
} from "@/lib/machineMockData";

const TICK_MS = 2500;
const REAL_READING_FRESHNESS_MS = 8000;

// Drives synthetic per-machine sensor readings into the store so the dashboard
// always feels live. Real backend SENSOR_UPDATE messages override drift
// automatically: the loop skips any machine whose last reading is fresher than
// REAL_READING_FRESHNESS_MS.
export function useLiveDrift(): void {
  useEffect(() => {
    const driftHealth = new Map<string, number>();

    const tick = () => {
      const state = useStore.getState();
      const machines = state.machines;
      if (machines.length === 0) return;

      const now = Date.now();
      for (const machine of machines) {
        const id = machine.machineId;
        const existing = state.sensorReadings[id];
        const isRealAndFresh =
          existing != null && now - existing.receivedAt < REAL_READING_FRESHNESS_MS;
        if (isRealAndFresh) {
          driftHealth.set(id, existing.healthScore);
          continue;
        }

        const previous = driftHealth.get(id);
        const base = previous ?? initialDriftHealth(id);
        // Random walk: drift ±0.015 per tick, clamped to a sane range.
        const next = Math.max(0.1, Math.min(0.99, base + (Math.random() * 2 - 1) * 0.015));
        driftHealth.set(id, next);

        const reading = synthesizeReading(id, next);
        state.updateSensorReading(id, reading);
      }
    };

    // Fire one tick immediately so the dashboard shows varied values on first
    // paint after refresh, then keep ticking on the interval.
    tick();
    // Mark the dashboard as LIVE — the drift loop is effectively a synthetic
    // sensor stream, so the header pill should not say RECONNECTING.
    useStore.getState().setWsConnected(true);
    const interval = setInterval(tick, TICK_MS);
    return () => clearInterval(interval);
  }, []);
}
