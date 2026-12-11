import { create } from "zustand";
import type { TaskInfo } from "@/lib/types";
export type TransferStatus =
  "queued" | "uploading" | "processing" | "done" | "error" | "cancelled";
export interface Transfer {
  id: string;
  kind: "upload" | "remote" | "torrent";
  name: string;
  size: number;
  loaded: number;
  status: TransferStatus;
  phase?: string;
  speed: number;
  eta: number;
  error?: string;
  dest?: string;
  updatedAt: number;
}
interface State {
  items: Record<string, Transfer>;
  order: string[];
  panelOpen: boolean;
  add: (
    t: Omit<Transfer, "updatedAt" | "speed" | "eta" | "loaded" | "status"> &
      Partial<Transfer>,
  ) => void;
  patch: (id: string, p: Partial<Transfer>) => void;
  remove: (id: string) => void;
  clearFinished: () => void;
  setPanel: (v: boolean) => void;
  applyServer: (t: TaskInfo) => void;
}
const finished = (s: TransferStatus) =>
  s === "done" || s === "error" || s === "cancelled";
export const useTransfers = create<State>((set, get) => ({
  items: {},
  order: [],
  panelOpen: false,
  add: (t) =>
    set((s) => ({
      items: {
        ...s.items,
        [t.id]: {
          loaded: 0,
          status: "queued",
          speed: 0,
          eta: 0,
          updatedAt: Date.now(),
          ...t,
        } as Transfer,
      },
      order: s.order.includes(t.id) ? s.order : [t.id, ...s.order],
      panelOpen: true,
    })),
  patch: (id, p) =>
    set((s) =>
      s.items[id]
        ? {
            items: {
              ...s.items,
              [id]: { ...s.items[id], ...p, updatedAt: Date.now() },
            },
          }
        : s,
    ),
  remove: (id) =>
    set((s) => {
      const items = { ...s.items };
      delete items[id];
      return { items, order: s.order.filter((x) => x !== id) };
    }),
  clearFinished: () =>
    set((s) => {
      const items: Record<string, Transfer> = {};
      for (const id of s.order)
        if (!finished(s.items[id].status)) items[id] = s.items[id];
      return { items, order: s.order.filter((id) => items[id]) };
    }),
  setPanel: (v) => set({ panelOpen: v }),
  applyServer: (t) => {
    const cur = get().items[t.id];
    if (!cur) return;
    let status: TransferStatus = "processing";
    if (t.status === "done") status = "done";
    else if (t.status === "error") status = "error";
    else if (t.status === "cancelled") status = "cancelled";
    else if (t.status === "downloading" || t.status === "uploading_to_server")
      status = "uploading";
    const size = t.size || cur.size;
    get().patch(t.id, {
      status,
      phase: t.phase || t.status,
      size,
      name: t.filename || cur.name,
      loaded:
        status === "done"
          ? size
          : (t.uploaded ?? (size ? (size * (t.progress || 0)) / 100 : 0)),
      speed: t.speed || 0,
      eta: t.eta || 0,
      error: status === "error" ? t.message || "Thất bại" : undefined,
    });
  },
}));
