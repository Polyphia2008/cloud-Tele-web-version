"use client";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Loader2, X } from "lucide-react";
import { url } from "@/lib/api";
import { fileKind, formatBytes } from "@/lib/format";
import type { FileItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileIcon } from "./file-icon";
export interface PreviewSrc {
  stream: (f: FileItem) => string;
  download: (f: FileItem) => string;
}
export const ownerSrc: PreviewSrc = {
  stream: (f) => url.stream(f.id, f.filename),
  download: (f) => url.download(f.id),
};
function TextView({ src }: { src: string }) {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    setT(null);
    fetch(src, {
      headers: { Range: "bytes=0-524287" },
      credentials: "same-origin",
    })
      .then((r) => r.text())
      .then((x) => !off && setT(x))
      .catch(() => !off && setT("Không thể tải nội dung"));
    return () => {
      off = true;
    };
  }, [src]);
  if (t === null)
    return <Loader2 className="size-5 animate-spin text-muted-foreground" />;
  return (
    <pre className="scroll-thin max-h-full w-full overflow-auto rounded-lg bg-muted/40 p-4 text-xs leading-relaxed">
      {t}
    </pre>
  );
}
export function Preview({
  items,
  index,
  onIndex,
  onClose,
  src = ownerSrc,
}: {
  items: FileItem[];
  index: number | null;
  onIndex: (i: number) => void;
  onClose: () => void;
  src?: PreviewSrc;
}) {
  const f = index !== null ? items[index] : null;
  useEffect(() => {
    if (index === null) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && index < items.length - 1)
        onIndex(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [index, items.length, onIndex]);
  if (!f) return null;
  const k = fileKind(f);
  const s = src.stream(f);
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[88dvh] max-w-[min(96vw,1200px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(96vw,1200px)]"
      >
        <DialogTitle className="sr-only">{f.filename}</DialogTitle>
        <DialogDescription className="sr-only">Xem trước tệp</DialogDescription>
        <div className="flex items-center gap-3 border-b px-4 py-2.5">
          <FileIcon kind={k} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{f.filename}</div>
            <div className="text-xs text-muted-foreground">
              {formatBytes(f.size)}
            </div>
          </div>
          <Button asChild variant="ghost" size="icon" aria-label="Tải xuống">
            <a href={src.download(f)} download>
              <Download />
            </a>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X />
          </Button>
        </div>
        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black/40 p-3">
          {k === "image" && (
            /* eslint-disable-next-line @next/next/no-img-element */ <img
              key={f.id}
              src={s}
              alt={f.filename}
              className="max-h-full max-w-full rounded object-contain"
            />
          )}{" "}
          {k === "video" && (
            <video
              key={f.id}
              src={s}
              controls
              autoPlay
              playsInline
              className="max-h-full max-w-full rounded"
            />
          )}{" "}
          {k === "audio" && (
            <div className="flex flex-col items-center gap-6">
              <FileIcon kind="audio" className="size-20" />
              <audio
                key={f.id}
                src={s}
                controls
                autoPlay
                className="w-[min(80vw,480px)]"
              />
            </div>
          )}{" "}
          {k === "pdf" && (
            <iframe
              key={f.id}
              src={s}
              title={f.filename}
              className="size-full rounded bg-white"
            />
          )}{" "}
          {(k === "text" || k === "code") && <TextView key={f.id} src={s} />}{" "}
          {index! > 0 && (
            <Button
              variant="secondary"
              size="icon"
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full opacity-80"
              onClick={() => onIndex(index! - 1)}
              aria-label="Trước"
            >
              <ChevronLeft />
            </Button>
          )}{" "}
          {index! < items.length - 1 && (
            <Button
              variant="secondary"
              size="icon"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full opacity-80"
              onClick={() => onIndex(index! + 1)}
              aria-label="Sau"
            >
              <ChevronRight />
            </Button>
          )}{" "}
        </div>
      </DialogContent>
    </Dialog>
  );
}
