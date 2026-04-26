export interface InventoryItem {
  skuId: string;
  skuName: string;
  qtyOnHand: number;
  daysRemaining: number;
  leadTimeDays: number;
  dangerZone: boolean;
}

export interface ReorderRequest {
  skuId: string;
  qty: number;
  supplierId?: string;
  priority?: string;
}

export interface ReorderResponse {
  poNumber: string;
  expectedDelivery: string;
  estimatedCost: number;
  requiresApproval: boolean;
  priority: string;
}
