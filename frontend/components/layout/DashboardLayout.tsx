'use client';

import React from 'react';
import { useStore } from '@/store/useStore';
import { machineState } from '@/types/machine';

function FleetSummary() {
  const machines = useStore((s) => s.machines);
  const green = machines.filter((m) => machineState(m) === 'GREEN').length;
  const yellow = machines.filter((m) => machineState(m) === 'YELLOW').length;
  const red = machines.filter((m) => machineState(m) === 'RED').length;

  return (
    <div className="flex items-center gap-4 text-sm font-mono">
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-2 w-2 rounded-full bg-green-500" />
        <span className="text-green-400">{green} OK</span>
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
        <span className="text-amber-400">{yellow} WARN</span>
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-2 w-2 rounded-full bg-red-500 animate-pulse" />
        <span className="text-red-400">{red} CRIT</span>
      </span>
    </div>
  );
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#07090f] text-gray-100 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-gray-800 bg-[#0d1117]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white">
              BA
            </div>
            <div>
              <span className="text-sm font-semibold text-white">BharatAuto</span>
              <span className="ml-2 text-xs text-gray-500">ColdGuard Dashboard</span>
            </div>
          </div>
          <FleetSummary />
          <div className="flex items-center gap-2 text-xs text-gray-500 font-mono">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
            LIVE
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-6 py-6">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-800 px-6 py-3 text-center text-xs text-gray-600">
        BharatAuto ColdGuard · Agentic AI · IGNITRIX Hackathon 2026
      </footer>
    </div>
  );
}
