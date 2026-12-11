"use client";
import { useEffect } from "react";
import { api } from "@/lib/api";
import { invalidateFiles } from "@/lib/query-client";
import { useTransfers } from "@/stores/transfers";
import type { TaskInfo } from "@/lib/types"; // WebSocket /api/ws (thông báo realtime từ backend) + dự phòng polling /api/tasks.
export function useRealtime(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let ws: WebSocket | null = null;
    let closed = false;
    let retry: ReturnType<typeof setTimeout>;
    let poll: ReturnType<typeof setInterval> | null = null;
    const handle = (d: any) => {
      const id = d.task_id as string;
      if (!id) return;
      const T = useTransfers.getState();
      if (T.items[id]) {
        T.applyServer({
          id,
          status: d.status,
          phase: d.phase,
          progress: d.progress ?? d.percent ?? 0,
          filename: d.filename,
          message: d.message,
          size: d.size,
          uploaded: d.uploaded_bytes,
          speed: d.speed,
          eta: d.eta,
          updatedAt: Date.now(),
        });
      }
      if (d.status === "done") invalidateFiles();
    };
    const connect = () => {
      if (closed) return;
      const proto = location.protocol === "https:" ? "wss" : "ws";
      try {
        ws = new WebSocket(`${proto}://${location.host}/tc/api/ws`);
      } catch {
        return;
      }
      ws.onmessage = (e) => {
        try {
          handle(JSON.parse(e.data));
        } catch {}
      };
      ws.onclose = () => {
        ws = null;
        if (!closed) retry = setTimeout(connect, 4000);
      };
    };
    connect(); // Polling: chỉ chạy khi có tác vụ phía server đang hoạt động và WS không mở
    poll = setInterval(async () => {
      const T = useTransfers.getState();
      const pending = T.order.filter(
        (id) =>
          T.items[id].kind !== "upload" &&
          ["queued", "uploading", "processing"].includes(T.items[id].status),
      );
      if (!pending.length || (ws && ws.readyState === WebSocket.OPEN)) return;
      try {
        const r = await api<{ tasks: Record<string, any> }>("/api/tasks");
        for (const id of pending) {
          const t = r.tasks?.[id];
          if (t)
            T.applyServer({
              id,
              status: t.status,
              phase: t.phase,
              progress: t.progress ?? t.percent,
              filename: t.filename,
              message: t.message,
              size: t.total,
              uploaded: t.uploaded,
              speed: t.speed,
              eta: t.eta,
              updatedAt: Date.now(),
            } as TaskInfo);
        }
        if (Object.values(r.tasks || {}).some((t: any) => t.status === "done"))
          invalidateFiles();
      } catch {}
    }, 2500);
    return () => {
      closed = true;
      clearTimeout(retry);
      if (poll) clearInterval(poll);
      ws?.close();
    };
  }, [enabled]);
}
