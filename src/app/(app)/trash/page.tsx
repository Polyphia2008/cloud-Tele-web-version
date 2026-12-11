"use client";
import { useState } from "react";
import { RotateCcw, Trash2, XCircle } from "lucide-react";
import { useTrash } from "@/hooks/use-data";
import { emptyTrash, purgeItems, restoreItems } from "@/lib/actions";
import type { FileItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/files/dialogs";
import { PageHead, SimpleList } from "@/components/files/simple-list";
export default function TrashPage() {
  const q = useTrash();
  const [purge, setPurge] = useState<FileItem | null>(null);
  const [empty, setEmpty] = useState(false);
  return (
    <div className="flex h-full flex-col">
      <PageHead
        title="Thùng rác"
        desc="Các mục đã xoá có thể khôi phục hoặc xoá vĩnh viễn."
        actions={
          <Button
            variant="outline"
            size="sm"
            disabled={!q.data?.files?.length}
            onClick={() => setEmpty(true)}
          >
            <Trash2 />
            Dọn thùng rác
          </Button>
        }
      />
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
        <SimpleList
          loading={q.isLoading}
          items={q.data?.files}
          empty={
            <div>
              <Trash2 className="mx-auto mb-3 size-8 opacity-50" />
              Thùng rác trống
            </div>
          }
          row={(f) => (
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => restoreItems([f])}
              >
                <RotateCcw />
                Khôi phục
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive hover:text-destructive"
                onClick={() => setPurge(f)}
                aria-label="Xoá vĩnh viễn"
              >
                <XCircle />
              </Button>
            </div>
          )}
        />
      </div>
      <ConfirmDialog
        open={!!purge}
        onOpenChange={(v) => !v && setPurge(null)}
        title="Xoá vĩnh viễn?"
        desc={`“${purge?.filename}” sẽ bị xoá hẳn và không thể khôi phục.`}
        action="Xoá vĩnh viễn"
        destructive
        onConfirm={() => purge && purgeItems([purge])}
      />
      <ConfirmDialog
        open={empty}
        onOpenChange={setEmpty}
        title="Dọn sạch thùng rác?"
        desc="Toàn bộ mục trong thùng rác sẽ bị xoá vĩnh viễn."
        action="Dọn sạch"
        destructive
        onConfirm={() => emptyTrash()}
      />
    </div>
  );
}
