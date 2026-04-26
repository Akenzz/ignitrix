"use client";

import { useEffect } from "react";
import { connect, disconnect } from "@/lib/websocket";
import { useStore } from "@/store/useStore";

export function useWebSocket(enabled = true): { connected: boolean } {
  const connected = useStore((s) => s.wsConnected);

  useEffect(() => {
    // FIX: Gate websocket connection until bootstrap data load has completed.
    if (!enabled) {
      return;
    }
    connect();
    return () => {
      disconnect();
    };
  }, [enabled]);

  return { connected };
}
