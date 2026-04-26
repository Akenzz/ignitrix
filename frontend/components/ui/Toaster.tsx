"use client";

import { useEffect, useRef, useState } from "react";
import { subscribeToasts, type ToastEntry } from "@/lib/toast";

const KIND_STYLES: Record<ToastEntry["kind"], string> = {
  success: "border-[#22c55e]/40 bg-[#22c55e]/10 text-[#86efac]",
  error: "border-[#ef4444]/40 bg-[#ef4444]/10 text-[#fca5a5]",
  info: "border-[#3b82f6]/40 bg-[#3b82f6]/10 text-[#93c5fd]",
};

export function Toaster() {
  const [items, setItems] = useState<ToastEntry[]>([]);
  const timeoutIds = useRef<number[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeToasts((t) => {
        setItems((curr) => [...curr, t]);
        const timeoutId = window.setTimeout(
          () => setItems((curr) => curr.filter((x) => x.id !== t.id)),
          4000,
        );
        timeoutIds.current.push(timeoutId);
      });

    return () => {
      // FIX: Clear pending toast timers on unmount to avoid memory leaks and stale updates.
      unsubscribe();
      for (const timeoutId of timeoutIds.current) {
        window.clearTimeout(timeoutId);
      }
      timeoutIds.current = [];
    };
  }, []);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex flex-col gap-2">
      {items.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto min-w-[260px] max-w-[420px] rounded-md border px-3 py-2 text-sm shadow-lg backdrop-blur ${KIND_STYLES[t.kind]}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
