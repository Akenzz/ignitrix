'use client';

import React from 'react';
import { useStore } from '@/store/useStore';
import { MachineCard } from './MachineCard';

function sortByMachineId(a: { machine_id: string }, b: { machine_id: string }) {
  return (
    parseInt(a.machine_id.replace('M', ''), 10) -
    parseInt(b.machine_id.replace('M', ''), 10)
  );
}

export function MachineGrid() {
  const machines = useStore((s) => s.machines);
  const sorted   = machines.slice().sort(sortByMachineId);

  if (sorted.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-zinc-600 font-mono">
        Loading fleet data…
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-2 h-full overflow-hidden">
      <h2 className="flex-none text-[9px] font-semibold uppercase tracking-[0.2em] text-zinc-600">
        Machine Fleet · {sorted.length} units
      </h2>

      {/* 4 col desktop, 3 col tablet, 2 col mobile — matches 12-machine 4×3 layout */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 min-h-0">
        {sorted.map((machine) => (
          <MachineCard key={machine.machine_id} machine={machine} />
        ))}
      </div>
    </section>
  );
}
