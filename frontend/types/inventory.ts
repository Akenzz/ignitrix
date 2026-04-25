export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

// ─── Raw shape from GET /api/inventory ───────────────────────────────────────
// Backend sends camelCase, no risk_level — only dangerZone boolean
export type RawInventoryItem = {
  skuId: string;
  skuName: string;
  qtyOnHand: number;
  daysRemaining: number;
  leadTimeDays: number;          // needed to calculate reorder urgency
  dangerZone: boolean;           // backend's version of HIGH risk
};

// ─── Raw shape from POST /api/inventory/reorder ───────────────────────────────
export type RawReorderResponse = {
  poNumber: string;
  expectedDelivery: string;      // ISO date string
  estimatedCost: number;
  requiresApproval: boolean;     // if true, show approval pending state in UI
  priority: "normal" | "urgent";
};

// ─── Normalized shape used by store + components ──────────────────────────────
// inventoryApi.ts normalizes RawInventoryItem → InventoryItem
// risk_level is derived — backend has no such field

export type InventoryItem = {
  sku_id: string;
  name: string;
  quantity: number;
  days_remaining: number;
  lead_time_days: number;        // needed to show "reorder now" vs "reorder soon"
  risk_level: RiskLevel;         // derived: dangerZone=true → HIGH, else days-based
  requires_reorder: boolean;     // derived: days_remaining <= lead_time_days
};

// ─── Reorder result — stored separately, not merged into InventoryItem ────────
export type ReorderResult = {
  po_number: string;
  expected_delivery: string;
  estimated_cost: number;
  requires_approval: boolean;
  priority: "normal" | "urgent";
};