"use client";

import React, { useMemo, useState } from "react";
import { useStore } from "@/store/useStore";
import { reorderSku } from "@/lib/api/inventoryApi";
import { loadInventory } from "@/store/actions/inventoryActions";
import { toast } from "@/lib/toast";
import type { InventoryItem } from "@/types/inventory";

interface Props {
  variant: "danger-strip" | "full-table";
}

function fillColor(item: InventoryItem): string {
  if (item.daysRemaining < item.leadTimeDays) return "#ef4444";
  if (item.daysRemaining < item.leadTimeDays * 2) return "#f59e0b";
  return "#22c55e";
}

function fillPercent(item: InventoryItem): number {
  const ratio = item.leadTimeDays * 2;
  if (ratio <= 0) return 100;
  return Math.max(6, Math.min(100, (item.daysRemaining / ratio) * 100));
}

function ReorderButton({ item }: { item: InventoryItem }) {
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await reorderSku({
        skuId: item.skuId,
        // FIX: Match reorder quantity formula to lead-time emergency policy.
        qty: item.leadTimeDays * 10,
        priority: "emergency",
      });
      toast(
        `PO ${r.poNumber} placed · ETA ${r.expectedDelivery}`,
        "success",
      );
      await loadInventory();
    } catch {
      toast("Reorder failed", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="rounded-md border border-[#3b82f6]/40 bg-[#3b82f6]/10 px-2.5 py-1 text-[11px] font-medium text-[#93c5fd] hover:bg-[#3b82f6]/20 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy ? (
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-2 rounded-full bg-[#93c5fd]"
            style={{ animation: "ba-pulse 0.9s ease-in-out infinite" }}
          />
          Sending…
        </span>
      ) : (
        "Reorder"
      )}
    </button>
  );
}

export function InventoryTable({ variant }: Props) {
  const inventory = useStore((s) => s.inventory);
  const [sortDesc, setSortDesc] = useState(false);

  const items = useMemo(() => {
    if (variant === "danger-strip") {
      return inventory.filter((i) => i.dangerZone);
    }
    const sorted = [...inventory].sort((a, b) =>
      sortDesc ? b.daysRemaining - a.daysRemaining : a.daysRemaining - b.daysRemaining,
    );
    return sorted;
  }, [inventory, variant, sortDesc]);

  if (variant === "danger-strip") {
    return (
      <section id="inventory">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-[#5a6475]">
            Danger Zone Inventory
          </h2>
          <span className="font-mono text-[10px] text-[#5a6475]">
            {items.length} SKUs
          </span>
        </div>
        {items.length === 0 ? (
          <div className="rounded-xl border border-[#1e2530] bg-[#13171d] p-4 text-center text-xs text-[#5a6475]">
            No SKUs in danger zone.
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {items.map((item) => {
              const color = fillColor(item);
              const pct = fillPercent(item);
              return (
                <div
                  key={item.skuId}
                  className="flex w-[260px] shrink-0 flex-col gap-2 rounded-xl border border-[#ef4444]/30 bg-[#1a1f28] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#e8edf2]">
                        {item.skuName || item.skuId}
                      </p>
                      <p className="font-mono text-[10px] text-[#5a6475]">
                        {item.skuId}
                      </p>
                    </div>
                    <ReorderButton item={item} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <p className="text-[#5a6475]">Qty</p>
                      {/* FIX: Render numeric fallbacks explicitly to avoid undefined in UI. */}
                      <p className="font-mono text-[#e8edf2]">{item.qtyOnHand ?? 0}</p>
                    </div>
                    <div>
                      <p className="text-[#5a6475]">Days left</p>
                      <p
                        className="font-mono"
                        style={{ color }}
                      >
                        {item.daysRemaining ?? 0} / {item.leadTimeDays ?? 0} lead
                      </p>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#0d0f12]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <section id="inventory-full" className="rounded-xl border border-[#1e2530] bg-[#13171d]">
      <header className="flex items-center justify-between border-b border-[#1e2530] px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-[#5a6475]">
          Inventory
        </h2>
        <button
          type="button"
          onClick={() => setSortDesc((v) => !v)}
          className="font-mono text-[10px] text-[#5a6475] hover:text-[#e8edf2]"
        >
          Sort: days {sortDesc ? "↓" : "↑"}
        </button>
      </header>
      {items.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-[#5a6475]">
          No inventory loaded.
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead className="border-b border-[#1e2530] text-[10px] uppercase tracking-wider text-[#5a6475]">
            <tr>
              <th className="px-4 py-2 text-left">SKU</th>
              <th className="px-4 py-2 text-right">Qty</th>
              <th className="px-4 py-2 text-left">Days</th>
              <th className="px-4 py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const color = fillColor(item);
              const pct = fillPercent(item);
              return (
                <tr
                  key={item.skuId}
                  className="border-b border-[#1e2530]/60 last:border-0"
                >
                  <td className="px-4 py-2.5">
                    <p className="text-sm text-[#e8edf2]">
                      {item.skuName || item.skuId}
                    </p>
                    <p className="font-mono text-[10px] text-[#5a6475]">
                      {item.skuId}
                    </p>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#e8edf2]">
                    {item.qtyOnHand ?? 0}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-mono" style={{ color }}>
                        {item.daysRemaining ?? 0}
                      </span>
                      <span className="font-mono text-[10px] text-[#5a6475]">
                        lead {item.leadTimeDays ?? 0}
                      </span>
                    </div>
                    <div className="h-1.5 w-32 rounded-full bg-[#0d0f12]">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: color }}
                      />
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <ReorderButton item={item} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
