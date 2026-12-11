"use client";
import { Loader2 } from "lucide-react";
import { formatBytes, formatDateTime, fileKind } from "@/lib/format";
import type { FileItem } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { FileIcon } from "./file-icon";
export function PageHead({
  title,
  desc,
  actions,
}: {
  title: string;
  desc?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3 md:px-5">
      <div className="min-w-0 flex-1">
        <h1 className="text-base font-semibold tracking-tight">{title}</h1>
        {desc && <p className="text-xs text-muted-foreground">{desc}</p>}{" "}
      </div>
      {actions}{" "}
    </div>
  );
}
export function SimpleList({
  loading,
  items,
  empty,
  row,
}: {
  loading: boolean;
  items?: FileItem[];
  empty: React.ReactNode;
  row: (f: FileItem) => React.ReactNode;
}) {
  if (loading && !items)
    return (
      <div className="space-y-2 p-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  if (!items?.length)
    return (
      <div className="grid h-full min-h-64 place-items-center p-6 text-center text-sm text-muted-foreground">
        {empty}
      </div>
    );
  return (
    <ul className="divide-y">
      {items.map((f) => (
        <li
          key={f.id}
          className="flex items-center gap-3 px-4 py-2.5 hover:bg-accent/30 md:px-5"
        >
          <FileIcon kind={fileKind(f)} className="size-6" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm" title={f.filename}>
              {f.filename}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {f.is_folder ? "Thư mục" : formatBytes(f.size)} · {f.path || "/"}
              {f.deleted_at ? ` · xoá ${formatDateTime(f.deleted_at)}` : ""}
            </div>
          </div>
          {row(f)}{" "}
        </li>
      ))}{" "}
    </ul>
  );
}
export const Spin = () => <Loader2 className="size-4 animate-spin" />;
