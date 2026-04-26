import type { Machine } from "@/types/machine";

export async function fetchFleet(): Promise<Machine[]> {
  const r = await fetch("/api/fleet");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function fetchMachine(id: string): Promise<Machine> {
  const r = await fetch(`/api/machine/${encodeURIComponent(id)}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
