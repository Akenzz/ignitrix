"use client";

import { useSyncExternalStore } from "react";

let currentTime = Date.now(); // ✅ stable cached value
const listeners = new Set<() => void>();

// ✅ single global interval (runs once)
if (typeof window !== "undefined") {
  setInterval(() => {
    currentTime = Date.now(); // update snapshot
    listeners.forEach((l) => l()); // notify all subscribers
  }, 1000);
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getSnapshot() {
  return currentTime; // ✅ NOT Date.now()
}

function getServerSnapshot() {
  return 0;
}

export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}