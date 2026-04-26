import { fetchInventory } from "@/lib/api/inventoryApi";
import { useStore } from "@/store/useStore";
import type { InventoryItem } from "@/types/inventory";

export async function loadInventory(): Promise<void> {
  const items = await fetchInventory();
  useStore.getState().setInventory(items);
}

export function setInventory(items: InventoryItem[]): void {
  useStore.getState().setInventory(items);
}
