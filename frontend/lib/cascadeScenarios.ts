// Pool of cascade scenarios. One is picked at random on every page load so the
// escalation banner, agent activity panel, and Groq prompt vary across refreshes.
// All values reference machines / jobs / SKUs that exist in the demo dataset.

export interface CascadeScenario {
  machineId: string;
  machineLabel: string;
  jobId: string;
  skuId: string;
  symptom: string;
  symptomShort: string;
  financialImpactInr: number;
  incidentId: string;
}

const SCENARIO_POOL: CascadeScenario[] = [
  {
    machineId: "M3",
    machineLabel: "Grinding Center C1",
    jobId: "JOB-439",
    skuId: "SKU-BEARING-6205",
    symptom: "spindle vibration RMS 4.9 mm/s² + cutting force variance 0.21",
    symptomShort: "spindle vibration breach",
    financialImpactInr: 320000,
    incidentId: "INC-1051",
  },
  {
    machineId: "M5",
    machineLabel: "CNC Lathe B2",
    jobId: "JOB-443",
    skuId: "SKU-CUTTER-12MM",
    symptom: "motor torque current 158 A + spindle temp 91 °C",
    symptomShort: "motor overload + thermal alarm",
    financialImpactInr: 480000,
    incidentId: "INC-1052",
  },
  {
    machineId: "M7",
    machineLabel: "CNC Mill A3",
    jobId: "JOB-441",
    skuId: "SKU-BEARING-7204",
    symptom: "spindle vibration RMS 7.6 mm/s² + scrap probability 0.72",
    symptomShort: "spindle vibration breach + scrap risk",
    financialImpactInr: 540000,
    incidentId: "INC-1041",
  },
  {
    machineId: "M2",
    machineLabel: "CNC Lathe B1",
    jobId: "JOB-438",
    skuId: "SKU-INSERT-P25",
    symptom: "axis position error 0.038 µm + power consumption delta 35 kW",
    symptomShort: "axis tracking drift",
    financialImpactInr: 260000,
    incidentId: "INC-1053",
  },
  {
    machineId: "M4",
    machineLabel: "CNC Mill A2",
    jobId: "JOB-440",
    skuId: "SKU-COOLANT-A",
    symptom: "coolant flow rate 9.2 L/min + spindle temp 88 °C",
    symptomShort: "coolant starvation",
    financialImpactInr: 410000,
    incidentId: "INC-1054",
  },
  {
    machineId: "M6",
    machineLabel: "Grinding Center C2",
    jobId: "JOB-442",
    skuId: "SKU-INSERT-M35",
    symptom: "spindle speed deviation 13 RPM + cutting force variance 0.19",
    symptomShort: "speed-load instability",
    financialImpactInr: 295000,
    incidentId: "INC-1055",
  },
  {
    machineId: "M8",
    machineLabel: "CNC Lathe B3",
    jobId: "JOB-444",
    skuId: "SKU-CUTTER-16MM",
    symptom: "anomaly score 0.91 + motor torque current 162 A",
    symptomShort: "critical anomaly",
    financialImpactInr: 620000,
    incidentId: "INC-1056",
  },
];

export function pickCascadeScenario(): CascadeScenario {
  const idx = Math.floor(Math.random() * SCENARIO_POOL.length);
  return SCENARIO_POOL[idx];
}

export function buildEscalationMessage(s: CascadeScenario, leadDays = 3): string {
  return `Critical cascade detected: ${s.machineId} ${s.symptom} on ${s.jobId} + ${s.skuId} stockout in ${leadDays} days. Estimated impact ₹${s.financialImpactInr.toLocaleString("en-IN")}.`;
}
