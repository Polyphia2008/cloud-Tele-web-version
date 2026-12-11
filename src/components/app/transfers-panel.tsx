"use client";
import { useMemo } from "react";
import {
  AlertCircle,
  ArrowUpFromLine,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Globe,
  Loader2,
  X,
} from "lucide-react";
import { useTransfers, type Transfer } from "@/stores/transfers";
import { cancelTransfer } from "@/lib/upload";
import { api } from "@/lib/api";
import { formatBytes, formatEta, formatSpeed } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
const active = (t: Transfer) =>
  t.status === "queued" ||
  t.status === "uploading" ||
  t.status === "processing";
export function TransfersPanel() {
  const { items, order, panelOpen, setPanel, remove, clearFinished } =
    useTransfers();
  const list = useMemo(
    () => order.map((id) => items[id]).filter(Boolean),
    [order, items],
  );
  if (!list.length) return null;
  const running = list.filter(active);
  const total = running.reduce((a, t) => a + t.size, 0);
  const loaded = running.reduce((a, t) => a + t.loaded, 0);
  const cancel = (t: Transfer) => {
    if (t.kind === "upload") cancelTransfer(t.id);
    else api("/api/cancel_upload", { form: { task_id: t.id } }).catch(() => {});
    useTransfers.getState().patch(t.id, { status: "cancelled" });
  };
  return (
    <div className="fixed bottom-3 right-3 z-50 w-[calc(100vw-1.5rem)] max-w-sm overflow-hidden rounded-xl border bg-popover shadow-2xl">
      <button
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium"
        onClick={() => setPanel(!panelOpen)}
      >
        {running.length ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <CheckCircle2 className="size-4 text-emerald-400" />
        )}{" "}
        <span className="flex-1">
          {running.length ? `Đang xử lý ${running.length} tệp` : "Hoàn tất"}
        </span>
        {running.length > 0 && total > 0 && (
          <span className="text-xs text-muted-foreground">
            {Math.round((loaded / total) * 100)}%
          </span>
        )}{" "}
        {panelOpen ? (
          <ChevronDown className="size-4" />
        ) : (
          <ChevronUp className="size-4" />
        )}{" "}
      </button>
      {running.length > 0 && !panelOpen && total > 0 && (
        <Progress
          value={(loaded / total) * 100}
          className="h-0.5 rounded-none"
        />
      )}{" "}
      {panelOpen && (
        <>
          <ul className="scroll-thin max-h-72 divide-y overflow-y-auto border-t">
            {list.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="shrink-0 text-muted-foreground">
                  {t.status === "done" ? (
                    <CheckCircle2 className="size-4 text-emerald-400" />
                  ) : t.status === "error" ? (
                    <AlertCircle className="size-4 text-destructive" />
                  ) : t.kind === "upload" ? (
                    <ArrowUpFromLine className="size-4" />
                  ) : (
                    <Globe className="size-4" />
                  )}{" "}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm" title={t.name}>
                    {t.name}
                  </div>
                  {active(t) ? (
                    <>
                      <Progress
                        value={t.size ? (t.loaded / t.size) * 100 : undefined}
                        className={cn("mt-1.5 h-1", !t.size && "animate-pulse")}
                      />
                      <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                        <span>
                          {t.status === "processing"
                            ? "Đang đẩy lên Telegram…"
                            : t.status === "queued"
                              ? "Đang chờ"
                              : `${formatBytes(t.loaded)} / ${formatBytes(t.size)}`}
                        </span>
                        <span>
                          {[formatSpeed(t.speed), formatEta(t.eta)]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div
                      className={cn(
                        "text-[11px]",
                        t.status === "error"
                          ? "text-destructive"
                          : "text-muted-foreground",
                      )}
                    >
                      {t.status === "done"
                        ? formatBytes(t.size)
                        : t.status === "cancelled"
                          ? "Đã huỷ"
                          : t.error || "Thất bại"}{" "}
                    </div>
                  )}{" "}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => (active(t) ? cancel(t) : remove(t.id))}
                  aria-label={active(t) ? "Huỷ" : "Xoá khỏi danh sách"}
                >
                  <X className="size-3.5" />
                </Button>
              </li>
            ))}{" "}
          </ul>
          {list.some((t) => !active(t)) && (
            <div className="border-t p-2">
              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={clearFinished}
              >
                Xoá mục đã xong
              </Button>
            </div>
          )}{" "}
        </>
      )}{" "}
    </div>
  );
}
