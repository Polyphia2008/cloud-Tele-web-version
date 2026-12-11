"use client";
import { useEffect, useState } from "react";
import { Check, Copy, Link2, Loader2, Lock, Unlink } from "lucide-react";
import { toast } from "sonner";
import { errMsg, url } from "@/lib/api";
import { revokeShare, shareItem } from "@/lib/actions";
import { copyText } from "@/lib/format";
import type { FileItem } from "@/lib/types";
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
import { Label } from "@/components/ui/label";
export function PromptDialog({
  open,
  onOpenChange,
  title,
  desc,
  label,
  initial = "",
  action,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  desc?: string;
  label: string;
  initial?: string;
  action: string;
  onSubmit: (v: string) => Promise<unknown> | unknown;
}) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setV(initial);
  }, [open, initial]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!v.trim()) return;
            setBusy(true);
            try {
              await onSubmit(v.trim());
              onOpenChange(false);
            } finally {
              setBusy(false);
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {desc && <DialogDescription>{desc}</DialogDescription>}
          </DialogHeader>
          <div className="my-4 space-y-2">
            <Label htmlFor="prompt-input">{label}</Label>
            <Input
              id="prompt-input"
              value={v}
              onChange={(e) => setV(e.target.value)}
              autoFocus
              onFocus={(e) => {
                const i = e.target.value.lastIndexOf(".");
                e.target.setSelectionRange(
                  0,
                  i > 0 ? i : e.target.value.length,
                );
              }}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Huỷ
            </Button>
            <Button disabled={busy || !v.trim()}>
              {busy && <Loader2 className="animate-spin" />}
              {action}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  desc,
  action,
  destructive,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  desc: string;
  action: string;
  destructive?: boolean;
  onConfirm: () => Promise<unknown> | unknown;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{desc}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                onOpenChange(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />}
            {action}{" "}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
function CopyRow({ label, value }: { label: string; value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex gap-2">
        <Input
          readOnly
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className="font-mono text-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Sao chép"
          onClick={async () => {
            if (await copyText(value)) {
              setOk(true);
              setTimeout(() => setOk(false), 1500);
            }
          }}
        >
          {ok ? <Check className="text-emerald-400" /> : <Copy />}{" "}
        </Button>
      </div>
    </div>
  );
}
export function ShareDialog({
  item,
  onClose,
}: {
  item: FileItem | null;
  onClose: () => void;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [direct, setDirect] = useState<string | null>(null);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setToken(item?.share_token ?? null);
    setDirect(item?.direct_token ?? null);
    setPw("");
  }, [item]);
  if (!item) return null;
  const create = async () => {
    setBusy(true);
    try {
      const r = await shareItem(item.id, pw || undefined);
      setToken(r.share_token);
      setDirect(r.direct_token ?? null);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const revoke = async () => {
    setBusy(true);
    await revokeShare(item.id);
    setToken(null);
    setDirect(null);
    setBusy(false);
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="size-4" />
            Chia sẻ “{item.filename}”
          </DialogTitle>
          <DialogDescription>
            {token
              ? "Bất kỳ ai có liên kết đều có thể xem."
              : "Tạo liên kết công khai, có thể đặt mật khẩu."}
          </DialogDescription>
        </DialogHeader>
        {token ? (
          <div className="space-y-4">
            <CopyRow label="Liên kết chia sẻ" value={url.sharePage(token)} />
            {direct && !item.is_folder && (
              <CopyRow
                label="Liên kết tải trực tiếp"
                value={url.direct(direct)}
              />
            )}{" "}
            {item.has_share_password && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3.5" />
                Liên kết đang được bảo vệ bằng mật khẩu
              </p>
            )}{" "}
            <DialogFooter>
              <Button variant="outline" onClick={revoke} disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : <Unlink />}Huỷ
                chia sẻ
              </Button>
              <Button onClick={onClose}>Xong</Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="share-pw">Mật khẩu (tuỳ chọn)</Label>
              <Input
                id="share-pw"
                type="password"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                placeholder="Để trống nếu không cần"
                autoComplete="new-password"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>
                Huỷ
              </Button>
              <Button disabled={busy}>
                {busy && <Loader2 className="animate-spin" />}Tạo liên kết
              </Button>
            </DialogFooter>
          </form>
        )}{" "}
      </DialogContent>
    </Dialog>
  );
}
