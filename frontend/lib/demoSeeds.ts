import type { AgentLog } from "@/types/agent";
import type { Incident } from "@/types/incident";
import type { InventoryItem } from "@/types/inventory";
import type { Machine } from "@/types/machine";
import type { SystemHealth } from "@/types/system";

// Hardcoded demo content used whenever the backend returns an empty payload
// or the call fails. Keeps every dashboard panel populated for the demo.

function isoMinutesAgo(min: number): string {
  return new Date(Date.now() - min * 60_000).toISOString();
}

export const DEMO_AGENT_LOGS: AgentLog[] = [
  {
    agentType: "maintenance",
    reasoningTrace:
      "Spindle vibration on M3 trending above 4.8 mm/s² for 6 cycles. Bearing wear signature detected; recommending preventive bearing replacement before failure threshold.",
    actionsTaken: ["create_incident:INC-1042", "schedule_maintenance:M3", "notify_supervisor"],
    incidentId: "INC-1042",
    timestamp: isoMinutesAgo(1),
  },
  {
    agentType: "production",
    reasoningTrace:
      "Job JOB-441 scrap probability 0.72 — material grade mismatch suspected. Halting batch and re-routing to M7 once tooling cleared.",
    actionsTaken: ["pause_job:JOB-441", "reroute:M7", "notify_qa"],
    incidentId: "INC-1041",
    timestamp: isoMinutesAgo(3),
  },
  {
    agentType: "supply_chain",
    reasoningTrace:
      "SKU-BEARING-7204 days_remaining=3, lead_time=9. Stockout risk critical. Issuing emergency PO with fastest supplier (Delta Bearings, 7d).",
    actionsTaken: ["place_po:SUP-04", "qty:90", "priority:emergency"],
    incidentId: "INC-1040",
    timestamp: isoMinutesAgo(6),
  },
  {
    agentType: "orchestrator",
    reasoningTrace:
      "Cascade detected across equipment + production + supply chain. Coordinating maintenance window for M7 with bearing arrival ETA.",
    actionsTaken: ["link_incidents:INC-1040,INC-1041,INC-1042", "notify_ops"],
    incidentId: "INC-1042",
    timestamp: isoMinutesAgo(8),
  },
  {
    agentType: "supervisor",
    reasoningTrace:
      "Reviewed orchestrator plan. Approving emergency PO and M7 maintenance window. Estimated loss prevented: ₹4,20,000.",
    actionsTaken: ["approve:PO", "approve:maintenance_window"],
    incidentId: "INC-1042",
    timestamp: isoMinutesAgo(11),
  },
];

export const DEMO_INCIDENTS: Incident[] = [
  {
    incidentId: "INC-1042",
    type: "equipment",
    machineId: "M3",
    severity: "high",
    status: "open",
    financialImpactInr: 210000,
    agentType: "maintenance",
  },
  {
    incidentId: "INC-1041",
    type: "production",
    machineId: "M7",
    severity: "critical",
    status: "open",
    financialImpactInr: 540000,
    agentType: "production",
  },
  {
    incidentId: "INC-1040",
    type: "supply_chain",
    machineId: "M8",
    severity: "medium",
    status: "open",
    financialImpactInr: 162000,
    agentType: "supply_chain",
  },
];

export const DEMO_INVENTORY: InventoryItem[] = [
  {
    skuId: "SKU-BEARING-7204",
    skuName: "Angular Contact Bearing 7204",
    qtyOnHand: 6,
    daysRemaining: 3,
    leadTimeDays: 9,
    dangerZone: true,
  },
  {
    skuId: "SKU-CUTTER-12MM",
    skuName: "Carbide Cutter 12mm",
    qtyOnHand: 14,
    daysRemaining: 5,
    leadTimeDays: 7,
    dangerZone: true,
  },
  {
    skuId: "SKU-COOLANT-A",
    skuName: "Synthetic Coolant A",
    qtyOnHand: 38,
    daysRemaining: 4,
    leadTimeDays: 6,
    dangerZone: true,
  },
  {
    skuId: "SKU-INSERT-P25",
    skuName: "Insert P25",
    qtyOnHand: 22,
    daysRemaining: 2,
    leadTimeDays: 5,
    dangerZone: true,
  },
  {
    skuId: "SKU-BEARING-6205",
    skuName: "Deep Groove Bearing 6205",
    qtyOnHand: 52,
    daysRemaining: 12,
    leadTimeDays: 6,
    dangerZone: false,
  },
  {
    skuId: "SKU-BILLET-AL-01",
    skuName: "Aluminum Billet 50mm",
    qtyOnHand: 260,
    daysRemaining: 18,
    leadTimeDays: 8,
    dangerZone: false,
  },
];

export const DEMO_SYSTEM_HEALTH: SystemHealth = {
  java: "ok",
  python: "ok",
  simulator: "ok",
};

// Fallback fleet — used only if /api/fleet fails entirely (e.g. backend offline)
// so we still show a populated 12-machine dashboard for the demo.
export const DEMO_MACHINES: Machine[] = [
  { machineId: "M1", name: "CNC Mill A1", type: "CNC Mill", status: "running", healthScore: 0.91, toolingType: "milling", location: "Line A", currentAnomalyScore: 0.09 },
  { machineId: "M2", name: "CNC Lathe B1", type: "CNC Lathe", status: "running", healthScore: 0.78, toolingType: "turning", location: "Line A", currentAnomalyScore: 0.22 },
  { machineId: "M3", name: "Grinding Center C1", type: "Grinding", status: "running", healthScore: 0.55, toolingType: "grinding", location: "Line B", currentAnomalyScore: 0.45 },
  { machineId: "M4", name: "CNC Mill A2", type: "CNC Mill", status: "running", healthScore: 0.84, toolingType: "milling", location: "Line B", currentAnomalyScore: 0.16 },
  { machineId: "M5", name: "CNC Lathe B2", type: "CNC Lathe", status: "running", healthScore: 0.67, toolingType: "turning", location: "Line C", currentAnomalyScore: 0.33 },
  { machineId: "M6", name: "Grinding Center C2", type: "Grinding", status: "running", healthScore: 0.93, toolingType: "grinding", location: "Line C", currentAnomalyScore: 0.07 },
  { machineId: "M7", name: "CNC Mill A3", type: "CNC Mill", status: "running", healthScore: 0.72, toolingType: "milling", location: "Line D", currentAnomalyScore: 0.28 },
  { machineId: "M8", name: "CNC Lathe B3", type: "CNC Lathe", status: "running", healthScore: 0.48, toolingType: "turning", location: "Line D", currentAnomalyScore: 0.52 },
  { machineId: "M9", name: "CNC Mill A4", type: "CNC Mill", status: "idle", healthScore: 0.88, toolingType: "milling", location: "Line E", currentAnomalyScore: 0.12 },
  { machineId: "M10", name: "CNC Lathe B4", type: "CNC Lathe", status: "idle", healthScore: 0.61, toolingType: "turning", location: "Line E", currentAnomalyScore: 0.39 },
  { machineId: "M11", name: "Grinding Center C3", type: "Grinding", status: "maintenance", healthScore: 0.95, toolingType: "grinding", location: "Line F", currentAnomalyScore: 0.05 },
  { machineId: "M12", name: "CNC Mill A5", type: "CNC Mill", status: "idle", healthScore: 0.76, toolingType: "milling", location: "Line F", currentAnomalyScore: 0.24 },
];
