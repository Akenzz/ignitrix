import type {
  InventoryItem,
  ReorderRequest,
  ReorderResponse,
} from "@/types/inventory";

function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function asString(value: unknown): string {
  return value == null ? "" : String(value);
}

function asBoolean(value: unknown): boolean {
  return value === true || value === "true";
}

function toInventoryItem(raw: Record<string, unknown>): InventoryItem {
  // FIX: Canonicalize inventory payload keys and coerce nullable numeric fields safely.
  return {
    skuId: asString(raw.skuId ?? raw.sku_id),
    skuName: asString(raw.skuName ?? raw.sku_name),
    qtyOnHand: Math.max(0, Math.round(asNumber(raw.qtyOnHand ?? raw.qty_on_hand, 0))),
    daysRemaining: asNumber(raw.daysRemaining ?? raw.days_remaining, 0),
    leadTimeDays: asNumber(raw.leadTimeDays ?? raw.lead_time_days, 0),
    dangerZone: asBoolean(raw.dangerZone ?? raw.danger_zone),
  };
}

export async function fetchInventory(): Promise<InventoryItem[]> {
  const r = await fetch("/api/inventory");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = await r.json();
  const rows = Array.isArray(data)
    ? data
    : Array.isArray((data as { items?: unknown[] }).items)
      ? (data as { items: unknown[] }).items
      : [];
  // FIX: Support both direct array and wrapped payloads while preserving typed output.
  return rows
    .filter((row): row is Record<string, unknown> => !!row && typeof row === "object")
    .map(toInventoryItem);
}

export async function reorderSku(body: ReorderRequest): Promise<ReorderResponse> {
  const r = await fetch("/api/inventory/reorder", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = (await r.json()) as Record<string, unknown>;
  // FIX: Normalize reorder response aliases from MCP fallback and Java DTO responses.
  return {
    poNumber: asString(data.poNumber ?? data.po_number),
    expectedDelivery: asString(data.expectedDelivery ?? data.expected_delivery),
    estimatedCost: asNumber(data.estimatedCost ?? data.estimated_cost, 0),
    requiresApproval: asBoolean(data.requiresApproval ?? data.requires_approval),
    priority: asString(data.priority ?? "normal"),
  };
}
