import { fetchHealth } from "@/lib/api/systemApi";
import { useStore } from "@/store/useStore";
import type { SystemHealth } from "@/types/system";

export async function loadSystemHealth(): Promise<void> {
  const health = await fetchHealth();
  useStore.getState().setSystemHealth(health);
}

export function setSystemHealth(health: SystemHealth): void {
  useStore.getState().setSystemHealth(health);
}

export function setWsConnected(connected: boolean): void {
  useStore.getState().setWsConnected(connected);
}
