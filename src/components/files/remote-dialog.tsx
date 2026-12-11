"use client";
import { useState } from "react";
import { Globe, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { errMsg } from "@/lib/api";
import { remoteUpload } from "@/lib/actions";
import { useTransfers } from "@/stores/transfers";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
export function RemoteDialog({
  open,
  onOpenChange,
  dest,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  dest: string;
}) {
  const [u, setU] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await remoteUpload(u.trim(), dest);
      let name = u.trim();
      try {
        name = decodeURIComponent(
          new URL(name).pathname.split("/").filter(Boolean).pop() || name,
        );
      } catch {}
      useTransfers.getState().add({
        id: r.id,
        kind: "remote",
        name,
        size: 0,
        dest,
        status: "processing",
      });
      toast.success("Đã bắt đầu tải về máy chủ");
      setU("");
      onOpenChange(false);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Globe className="size-4" />
              Tải lên từ URL
            </DialogTitle>
            <DialogDescription>
              Máy chủ sẽ tải tệp từ liên kết (http/https hoặc liên kết Telegram)
              rồi lưu vào “{dest}”.
            </DialogDescription>
          </DialogHeader>
          <Input
            className="my-4"
            value={u}
            onChange={(e) => setU(e.target.value)}
            placeholder="https://example.com/file.zip"
            autoFocus
          />
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Huỷ
            </Button>
            <Button
              disabled={busy || !/^https?:\/\/|^tg:|t\.me/.test(u.trim())}
            >
              {busy && <Loader2 className="animate-spin" />}Bắt đầu
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
