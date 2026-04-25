import type {
  InventoryItem,
  RawInventoryItem,
  RawReorderResponse,
  ReorderResult,
} from "@/types/inventory";

// ─── Normalizer ───────────────────────────────────────────────────────────────

// Derives risk_level from dangerZone + daysRemaining
// Backend has no risk_level field — this is the single place that logic lives
const deriveRiskLevel = (
  dangerZone: boolean,
  daysRemaining: number,
  leadTimeDays: number
): InventoryItem["risk_level"] => {
  if (dangerZone) return "HIGH";
  if (daysRemaining <= leadTimeDays * 2) return "MEDIUM";
  return "LOW";
};

export const normalizeInventoryItem = (
  raw: RawInventoryItem
): InventoryItem => ({
  sku_id: raw.skuId,
  name: raw.skuName,
  quantity: raw.qtyOnHand,
  days_remaining: raw.daysRemaining,
  lead_time_days: raw.leadTimeDays,
  risk_level: deriveRiskLevel(
    raw.dangerZone,
    raw.daysRemaining,
    raw.leadTimeDays
  ),
  // reorder now if days remaining won't cover lead time
  requires_reorder: raw.daysRemaining <= raw.leadTimeDays,
});

export const normalizeReorderResponse = (
  raw: RawReorderResponse
): ReorderResult => ({
  po_number: raw.poNumber,
  expected_delivery: raw.expectedDelivery,
  estimated_cost: raw.estimatedCost,
  requires_approval: raw.requiresApproval,
  priority: raw.priority,
});

// ─── API calls ────────────────────────────────────────────────────────────────

// GET /api/inventory
// Called on mount and after reorder completes
export const fetchInventory = async (): Promise<InventoryItem[]> => {
  const res = await fetch("/api/inventory");
  const raw: RawInventoryItem[] = await res.json();
  return raw.map(normalizeInventoryItem);
};

// POST /api/inventory/reorder
// Called from reorder button in InventoryTable for HIGH/requires_reorder items
// After success: call fetchInventory() again to reflect updated quantities
export const reorderInventory = async (
  skuId: string,
  quantity: number
): Promise<ReorderResult> => {
  const res = await fetch("/api/inventory/reorder", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ skuId, quantity }),
  });
  const raw: RawReorderResponse = await res.json();
  return normalizeReorderResponse(raw);
};