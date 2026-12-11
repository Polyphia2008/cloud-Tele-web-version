import { create } from "zustand";
import { persist } from "zustand/middleware";
export type SortKey = "name" | "size" | "date" | "type";
interface UI {
  view: "grid" | "list";
  sortKey: SortKey;
  sortDir: "asc" | "desc";
  clipboard: { action: "copy" | "move"; ids: number[]; from: string } | null;
  mobileNav: boolean;
  setView: (v: "grid" | "list") => void;
  setSort: (k: SortKey) => void;
  setClipboard: (c: UI["clipboard"]) => void;
  setMobileNav: (v: boolean) => void;
}
export const useUI = create<UI>()(
  persist(
    (set, get) => ({
      view: "list",
      sortKey: "name",
      sortDir: "asc",
      clipboard: null,
      mobileNav: false,
      setView: (view) => set({ view }),
      setSort: (k) =>
        set(
          get().sortKey === k
            ? { sortDir: get().sortDir === "asc" ? "desc" : "asc" }
            : { sortKey: k, sortDir: "asc" },
        ),
      setClipboard: (clipboard) => set({ clipboard }),
      setMobileNav: (mobileNav) => set({ mobileNav }),
    }),
    {
      name: "tc-ui",
      partialize: (s) => ({
        view: s.view,
        sortKey: s.sortKey,
        sortDir: s.sortDir,
      }),
    },
  ),
);
