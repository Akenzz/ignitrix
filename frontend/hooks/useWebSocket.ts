"use client";

import { useEffect } from "react";
import { connect, disconnect } from "@/lib/websocket";
import { useStore } from "@/store/useStore";

export function useWebSocket(): { connected: boolean } {
  const connected = useStore((s) => s.wsConnected);
  useEffect(() => {
    connect();
    return () => {
      disconnect();
    };
  }, []);
  return { connected };
}
