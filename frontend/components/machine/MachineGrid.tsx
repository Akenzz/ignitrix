'use client';

import React from 'react';
import { useStore } from '@/store/useStore';
import { MachineCard } from './MachineCard';

export function MachineGrid() {
  const machines = useStore((s) => s.machines);

  if (machines.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-gray-600">
        Loading fleet data…
      </div>
    );
  }

  return (
    <section>
      <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-gray-500">
        Machine Fleet — {machines.length} units
      </h2>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {machines.map((machine) => (
          <MachineCard key={machine.machine_id} machine={machine} />
        ))}
      </div>
    </section>
  );
}
