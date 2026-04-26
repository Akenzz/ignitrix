export type ServiceStatus = "ok" | "down";

export interface SystemHealth {
  java: ServiceStatus;
  python: ServiceStatus;
  simulator: ServiceStatus;
}

export interface DemoResetResponse {
  status: string;
  machines_reset: number;
  incidents_resolved: number;
}
