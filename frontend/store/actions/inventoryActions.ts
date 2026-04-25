import type { InventoryItem, ReorderResult } from "@/types/inventory";
import { useStore } from "@/store/useStore";

// Called by inventoryApi on initial load and after reorder completes
export const loadInventory = (items: InventoryItem[]): void => {
  useStore.getState().setInventory(items);
};

// Called by wsHandler if a live inventory update ever comes through
export const refreshInventoryItem = (item: InventoryItem): void => {
  useStore.getState().updateInventoryItem(item);
};

// Called by inventoryApi after POST /api/inventory/reorder succeeds
export const saveReorderResult = (result: ReorderResult): void => {
  useStore.getState().setLastReorder(result);
};