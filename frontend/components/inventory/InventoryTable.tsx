"use client";

import { useStore } from "@/store/useStore";
import { reorderInventory } from "@/lib/api/inventoryApi";
import { loadInventory, saveReorderResult } from "@/store/actions/inventoryActions";
import { fetchInventory } from "@/lib/api/inventoryApi";
import type { InventoryItem, RiskLevel } from "@/types/inventory";

const RISK_STYLE: Record<RiskLevel, { color: string; fontWeight?: string }> = {
  HIGH:   { color: "#f44", fontWeight: "bold" },
  MEDIUM: { color: "#f80" },
  LOW:    { color: "#8f8" },
};

export default function InventoryTable() {
  const inventory = useStore((s) => s.inventory);
  const lastReorder = useStore((s) => s.lastReorder);

  // Sort HIGH → MEDIUM → LOW so critical items are always at top
  const sorted = [...inventory].sort((a, b) => {
    const order: Record<RiskLevel, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    return order[a.risk_level] - order[b.risk_level];
  });

  const handleReorder = async (item: InventoryItem) => {
    try {
      // Reorder quantity: enough to cover 2x lead time
      const reorderQty = Math.ceil(item.lead_time_days * 2);
      const result = await reorderInventory(item.sku_id, reorderQty);
      saveReorderResult(result);

      // Re-fetch inventory to reflect updated quantities
      const updated = await fetchInventory();
      loadInventory(updated);
    } catch (err) {
      console.error("[InventoryTable] Reorder failed:", err);
    }
  };

  return (
    <div>
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 15, letterSpacing: 1 }}>
          INVENTORY RISK MONITOR
        </h2>
        <span style={{ fontSize: 12, color: "#555" }}>
          {inventory.filter((i) => i.risk_level === "HIGH").length} HIGH risk
        </span>
      </div>

      {/* ── Table ─────────────────────────────────────────────────────────── */}
      {sorted.length === 0 ? (
        <div
          style={{
            border: "1px solid #1a1a1a",
            borderRadius: 4,
            padding: "20px",
            textAlign: "center",
            color: "#444",
            fontSize: 13,
          }}
        >
          No inventory data yet.
        </div>
      ) : (
        <table
          style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}
        >
          <thead>
            <tr
              style={{
                textAlign: "left",
                borderBottom: "1px solid #2a2a2a",
                color: "#555",
                fontSize: 11,
                letterSpacing: 1,
              }}
            >
              <th style={{ padding: "6px 10px" }}>SKU</th>
              <th style={{ padding: "6px 10px" }}>NAME</th>
              <th style={{ padding: "6px 10px" }}>QTY</th>
              <th style={{ padding: "6px 10px" }}>DAYS LEFT</th>
              <th style={{ padding: "6px 10px" }}>LEAD</th>
              <th style={{ padding: "6px 10px" }}>RISK</th>
              <th style={{ padding: "6px 10px" }}>ACTION</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((item) => {
              const riskStyle = RISK_STYLE[item.risk_level];
              const isLastReordered =
                lastReorder !== null &&
                // highlight row if this SKU was just reordered
                item.sku_id === sorted.find((i) => i.requires_reorder)?.sku_id;

              return (
                <tr
                  key={item.sku_id}
                  style={{
                    borderBottom: "1px solid #1a1a1a",
                    backgroundColor:
                      item.risk_level === "HIGH"
                        ? "#1a0000"
                        : isLastReordered
                        ? "#001a00"
                        : "transparent",
                  }}
                >
                  {/* SKU */}
                  <td
                    style={{
                      padding: "8px 10px",
                      color: "#555",
                      fontFamily: "monospace",
                      fontSize: 11,
                    }}
                  >
                    {item.sku_id}
                  </td>

                  {/* Name */}
                  <td style={{ padding: "8px 10px" }}>{item.name}</td>

                  {/* Quantity */}
                  <td style={{ padding: "8px 10px" }}>{item.quantity}</td>

                  {/* Days remaining */}
                  <td
                    style={{
                      padding: "8px 10px",
                      color: riskStyle.color,
                      fontWeight: riskStyle.fontWeight,
                    }}
                  >
                    {item.days_remaining}d
                  </td>

                  {/* Lead time */}
                  <td style={{ padding: "8px 10px", color: "#555" }}>
                    {item.lead_time_days}d
                  </td>

                  {/* Risk level */}
                  <td
                    style={{
                      padding: "8px 10px",
                      ...riskStyle,
                    }}
                  >
                    {item.risk_level}
                  </td>

                  {/* Reorder button — only shown when requires_reorder is true */}
                  <td style={{ padding: "8px 10px" }}>
                    {item.requires_reorder ? (
                      <button
                        onClick={() => handleReorder(item)}
                        style={{
                          padding: "3px 10px",
                          backgroundColor: "#1a0000",
                          color: "#f44",
                          border: "1px solid #f44",
                          borderRadius: 3,
                          cursor: "pointer",
                          fontSize: 11,
                        }}
                      >
                        Reorder
                      </button>
                    ) : (
                      <span style={{ color: "#333", fontSize: 11 }}>—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}