import type {
  InventoryItem,
  ReorderRequest,
  ReorderResponse,
} from "@/types/inventory";

export async function fetchInventory(): Promise<InventoryItem[]> {
  const r = await fetch("/api/inventory");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function reorderSku(body: ReorderRequest): Promise<ReorderResponse> {
  const r = await fetch("/api/inventory/reorder", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
