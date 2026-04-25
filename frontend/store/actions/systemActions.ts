import type { SystemHealth } from "@/types/system";
import { useStore } from "@/store/useStore";

// Called by systemApi on mount and periodically to keep health bar current
export const updateSystemHealth = (health: SystemHealth): void => {
  useStore.getState().setSystemHealth(health);
};

// Called by systemApi before and after POST /api/demo/reset
export const setResetting = (value: boolean): void => {
  useStore.getState().setIsResetting(value);
};

// Called by systemApi after POST /api/demo/reset succeeds
// page.tsx then re-fetches fleet, inventory, incidents
export const resetDashboard = (): void => {
  useStore.getState().resetDashboard();
};