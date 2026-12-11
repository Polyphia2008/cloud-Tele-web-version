"use client";
import { useState } from "react";
import { Copy, Eye, Download, Link2, Lock, Unlink } from "lucide-react";
import { toast } from "sonner";
import { useShares } from "@/hooks/use-data";
import { revokeShare } from "@/lib/actions";
import { url } from "@/lib/api";
import { copyText } from "@/lib/format";
import type { FileItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ShareDialog } from "@/components/files/dialogs";
import { PageHead, SimpleList } from "@/components/files/simple-list";
export default function SharesPage() {
  const q = useShares();
  const [open, setOpen] = useState<FileItem | null>(null);
  return (
    <div className="flex h-full flex-col">
      <PageHead
        title="Đã chia sẻ"
        desc="Quản lý các liên kết công khai bạn đã tạo."
      />
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
        <SimpleList
          loading={q.isLoading}
          items={q.data?.files}
          empty={
            <div>
              <Link2 className="mx-auto mb-3 size-8 opacity-50" />
              Chưa có mục nào được chia sẻ
            </div>
          }
          row={(f) => (
            <div className="flex items-center gap-1">
              <span className="mr-2 hidden items-center gap-3 text-xs text-muted-foreground sm:flex">
                {f.has_share_password && <Lock className="size-3.5" />}{" "}
                <span className="flex items-center gap-1">
                  <Eye className="size-3.5" />
                  {f.share_views}
                </span>
                <span className="flex items-center gap-1">
                  <Download className="size-3.5" />
                  {f.share_downloads}
                </span>
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Sao chép liên kết"
                onClick={async () => {
                  if (
                    f.share_token &&
                    (await copyText(url.sharePage(f.share_token)))
                  )
                    toast.success("Đã sao chép liên kết");
                }}
              >
                <Copy />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Quản lý"
                onClick={() => setOpen(f)}
              >
                <Link2 />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Huỷ chia sẻ"
                className="text-destructive hover:text-destructive"
                onClick={() => revokeShare(f.id)}
              >
                <Unlink />
              </Button>
            </div>
          )}
        />
      </div>
      <ShareDialog item={open} onClose={() => setOpen(null)} />
    </div>
  );
}
