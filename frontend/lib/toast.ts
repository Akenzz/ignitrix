export type ToastKind = "success" | "error" | "info";

export interface ToastEntry {
  id: number;
  kind: ToastKind;
  message: string;
}

type Listener = (t: ToastEntry) => void;

let listeners: Listener[] = [];
let counter = 0;

export function toast(message: string, kind: ToastKind = "info"): void {
  const entry: ToastEntry = { id: ++counter, kind, message };
  for (const l of listeners) l(entry);
}

export function subscribeToasts(fn: Listener): () => void {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
}
