"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Download,
  FolderInput,
  FolderPlus,
  Globe,
  Home,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  MoreHorizontal,
  Pencil,
  Scissors,
  Search,
  Trash2,
  Upload,
  X,
  Eye,
  UploadCloud,
} from "lucide-react";
import { useFiles } from "@/hooks/use-data";
import { url } from "@/lib/api";
import {
  breadcrumbs,
  fileKind,
  folderPath,
  formatBytes,
  formatDate,
  isPreviewable,
  joinPath,
  normPath,
  sortItems,
} from "@/lib/format";
import {
  createFolder,
  pasteItems,
  renameItem,
  trashItems,
} from "@/lib/actions";
import { enqueueUploads } from "@/lib/upload";
import type { FileItem } from "@/lib/types";
import { useUI, type SortKey } from "@/stores/ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog, PromptDialog, ShareDialog } from "./dialogs";
import { RemoteDialog } from "./remote-dialog";
import { Preview } from "./preview";
import { FileIcon } from "./file-icon";
import { cn } from "@/lib/utils";
type Act =
  | "open"
  | "preview"
  | "download"
  | "rename"
  | "share"
  | "copy"
  | "cut"
  | "trash";
function Thumb({ f, className }: { f: FileItem; className?: string }) {
  const [bad, setBad] = useState(false);
  const k = fileKind(f);
  if (f.has_thumb && !bad)
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={url.thumb(f.id)}
        alt=""
        loading="lazy"
        onError={() => setBad(true)}
        className={cn("rounded object-cover", className)}
      />
    );
  return <FileIcon kind={k} className={className} />;
}
export function FileBrowser() {
  const r = useRouter();
  const sp = useSearchParams();
  const path = normPath(sp.get("p"));
  const q = useFiles(path);
  const { view, setView, sortKey, sortDir, setSort, clipboard, setClipboard } =
    useUI();
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [filter, setFilter] = useState("");
  const [drag, setDrag] = useState(false);
  const [preview, setPreview] = useState<number | null>(null);
  const [dlg, setDlg] = useState<null | "folder" | "remote">(null);
  const [rename, setRename] = useState<FileItem | null>(null);
  const [share, setShare] = useState<FileItem | null>(null);
  const [del, setDel] = useState<FileItem[] | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const lastIdx = useRef<number | null>(null);
  useEffect(() => {
    setSel(new Set());
    setFilter("");
    lastIdx.current = null;
  }, [path]);
  const all = q.data?.files;
  const items = useMemo(() => {
    const list = (all ?? []).filter(
      (f) => !filter || f.filename.toLowerCase().includes(filter.toLowerCase()),
    );
    return sortItems(list, sortKey, sortDir);
  }, [all, filter, sortKey, sortDir]);
  const previewable = useMemo(
    () => items.filter((f) => !f.is_folder && isPreviewable(f)),
    [items],
  );
  const selected = items.filter((f) => sel.has(f.id));
  const go = useCallback(
    (p: string) =>
      r.push(p === "/" ? "/files" : `/files?p=${encodeURIComponent(p)}`),
    [r],
  );
  const open = (f: FileItem) => {
    if (f.is_folder) return go(folderPath(f));
    if (isPreviewable(f))
      return setPreview(previewable.findIndex((x) => x.id === f.id));
    window.location.href = url.download(f.id);
  };
  const download = (f: FileItem) => {
    window.location.href = f.is_folder
      ? url.downloadFolder(f.id)
      : url.download(f.id);
  };
  const toggle = (f: FileItem, i: number, e?: { shiftKey?: boolean }) => {
    setSel((prev) => {
      const n = new Set(prev);
      if (e?.shiftKey && lastIdx.current !== null) {
        const [a, b] = [
          Math.min(lastIdx.current, i),
          Math.max(lastIdx.current, i),
        ];
        for (let k = a; k <= b; k++) n.add(items[k].id);
      } else if (n.has(f.id)) n.delete(f.id);
      else n.add(f.id);
      return n;
    });
    lastIdx.current = i;
  };
  const act = (a: Act, f: FileItem) => {
    // Nếu mục đang nằm trong vùng chọn nhiều thì thao tác áp dụng cho cả vùng chọn
    const group = sel.has(f.id) && sel.size > 1 ? selected : [f];
    switch (a) {
      case "open":
        return open(f);
      case "preview":
        return open(f);
      case "download":
        return download(f);
      case "rename":
        return setRename(f);
      case "share":
        return setShare(f);
      case "copy":
        setClipboard({
          action: "copy",
          ids: group.map((x) => x.id),
          from: path,
        });
        return toastClip(group.length, "sao chép");
      case "cut":
        setClipboard({
          action: "move",
          ids: group.map((x) => x.id),
          from: path,
        });
        return toastClip(group.length, "cắt");
      case "trash":
        return setDel(group);
    }
  };
  const paste = async () => {
    if (!clipboard) return;
    await pasteItems(clipboard.action, clipboard.ids, path);
    if (clipboard.action === "move") setClipboard(null);
  };
  const upload = (files: File[]) => {
    if (files.length) enqueueUploads(files, path);
  }; // Kéo thả
  const onDragEnter = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes("Files")) {
      dragDepth.current++;
      setDrag(true);
    }
  };
  const onDragLeave = () => {
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (!dragDepth.current) setDrag(false);
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDrag(false);
    upload(Array.from(e.dataTransfer.files));
  }; // Phím tắt
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input,textarea,[role=dialog]")) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "a") {
        e.preventDefault();
        setSel(new Set(items.map((i) => i.id)));
      } else if (e.key === "Escape") setSel(new Set());
      else if (e.key === "Delete" && selected.length) setDel(selected);
      else if ((e.ctrlKey || e.metaKey) && e.key === "c" && selected.length)
        setClipboard({
          action: "copy",
          ids: selected.map((x) => x.id),
          from: path,
        });
      else if ((e.ctrlKey || e.metaKey) && e.key === "x" && selected.length)
        setClipboard({
          action: "move",
          ids: selected.map((x) => x.id),
          from: path,
        });
      else if ((e.ctrlKey || e.metaKey) && e.key === "v" && clipboard) {
        e.preventDefault();
        paste();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });
  const crumbs = breadcrumbs(path);
  const SortIcon = sortDir === "asc" ? ArrowDownAZ : ArrowUpAZ;
  const menuItems = (
    f: FileItem,
    Item: typeof ContextMenuItem | typeof DropdownMenuItem,
    Sep: typeof ContextMenuSeparator | typeof DropdownMenuSeparator,
  ) => (
    <>
      <Item
        onSelect={() =>
          act(f.is_folder || !isPreviewable(f) ? "open" : "preview", f)
        }
      >
        {f.is_folder ? <FolderInput /> : <Eye />}
        {f.is_folder ? "Mở" : isPreviewable(f) ? "Xem trước" : "Tải xuống"}
      </Item>
      <Item onSelect={() => act("download", f)}>
        <Download />
        {f.is_folder ? "Tải thư mục (zip)" : "Tải xuống"}
      </Item>
      <Sep />
      <Item onSelect={() => act("share", f)}>
        <Link2 />
        {f.share_token ? "Quản lý chia sẻ" : "Chia sẻ"}
      </Item>
      <Item onSelect={() => act("rename", f)}>
        <Pencil />
        Đổi tên
      </Item>
      <Item onSelect={() => act("copy", f)}>
        <Copy />
        Sao chép
      </Item>
      <Item onSelect={() => act("cut", f)}>
        <Scissors />
        Cắt
      </Item>
      <Sep />
      <Item variant="destructive" onSelect={() => act("trash", f)}>
        <Trash2 />
        Chuyển vào thùng rác
      </Item>
    </>
  );
  return (
    <div
      className="relative flex h-full flex-col"
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
    >
      {/* Toolbar */}{" "}
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2.5 md:px-5">
        <nav
          aria-label="Đường dẫn"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-sm scrollbar-none"
        >
          <Button
            variant="ghost"
            size="sm"
            className={cn("h-8 px-2", !crumbs.length && "font-semibold")}
            onClick={() => go("/")}
          >
            <Home className="size-4" />
            {!crumbs.length && "Tệp của tôi"}
          </Button>
          {crumbs.map((c, i) => (
            <span key={c.path} className="flex items-center">
              <ChevronRight className="size-3.5 text-muted-foreground" />
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "h-8 max-w-48 truncate px-2",
                  i === crumbs.length - 1 && "font-semibold",
                )}
                onClick={() => go(c.path)}
              >
                {c.name}
              </Button>
            </span>
          ))}{" "}
        </nav>
        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Lọc trong thư mục…"
            className="h-8 pl-8"
            aria-label="Lọc tệp"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8">
              <SortIcon />
              Sắp xếp
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Sắp xếp theo</DropdownMenuLabel>
            {(
              [
                ["name", "Tên"],
                ["date", "Ngày tạo"],
                ["size", "Kích thước"],
                ["type", "Loại"],
              ] as [SortKey, string][]
            ).map(([k, l]) => (
              <DropdownMenuCheckboxItem
                key={k}
                checked={sortKey === k}
                onCheckedChange={() => setSort(k)}
              >
                {l}
                {sortKey === k && (sortDir === "asc" ? " ↑" : " ↓")}
              </DropdownMenuCheckboxItem>
            ))}{" "}
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="flex rounded-md border">
          <Button
            variant={view === "list" ? "secondary" : "ghost"}
            size="icon"
            className="size-8 rounded-r-none"
            onClick={() => setView("list")}
            aria-label="Dạng danh sách"
          >
            <List />
          </Button>
          <Button
            variant={view === "grid" ? "secondary" : "ghost"}
            size="icon"
            className="size-8 rounded-l-none"
            onClick={() => setView("grid")}
            aria-label="Dạng lưới"
          >
            <LayoutGrid />
          </Button>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8"
          onClick={() => setDlg("folder")}
        >
          <FolderPlus />
          <span className="hidden sm:inline">Thư mục</span>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="h-8">
              <Upload />
              Tải lên
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
              <UploadCloud />
              Từ thiết bị
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setDlg("remote")}>
              <Globe />
              Từ URL
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            upload(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </div>
      {/* Thanh hành động khi chọn / có clipboard */}{" "}
      {(selected.length > 0 || clipboard) && (
        <div className="flex flex-wrap items-center gap-2 border-b bg-accent/40 px-3 py-1.5 text-sm md:px-5">
          {selected.length > 0 ? (
            <>
              <span className="font-medium">{selected.length} đã chọn</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setClipboard({
                    action: "copy",
                    ids: selected.map((x) => x.id),
                    from: path,
                  });
                  toastClip(selected.length, "sao chép");
                }}
              >
                <Copy />
                Sao chép
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setClipboard({
                    action: "move",
                    ids: selected.map((x) => x.id),
                    from: path,
                  });
                  toastClip(selected.length, "cắt");
                }}
              >
                <Scissors />
                Cắt
              </Button>
              {selected.length === 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShare(selected[0])}
                >
                  <Link2 />
                  Chia sẻ
                </Button>
              )}{" "}
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setDel(selected)}
              >
                <Trash2 />
                Xoá
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto size-7"
                onClick={() => setSel(new Set())}
                aria-label="Bỏ chọn"
              >
                <X />
              </Button>
            </>
          ) : null}{" "}
          {clipboard && (
            <div
              className={cn(
                "flex items-center gap-2",
                selected.length > 0 ? "" : "w-full",
              )}
            >
              <span className="text-muted-foreground">
                {clipboard.action === "copy" ? "Đã sao chép" : "Đã cắt"}{" "}
                {clipboard.ids.length} mục
              </span>
              <Button
                size="sm"
                variant="secondary"
                className="h-7"
                onClick={paste}
                disabled={
                  clipboard.action === "move" && clipboard.from === path
                }
              >
                <ClipboardPaste />
                Dán vào đây
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="size-7"
                onClick={() => setClipboard(null)}
                aria-label="Xoá clipboard"
              >
                <X />
              </Button>
            </div>
          )}{" "}
        </div>
      )}{" "}
      {/* Nội dung */}{" "}
      <div
        className="scroll-thin min-h-0 flex-1 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) setSel(new Set());
        }}
      >
        {q.isLoading && !q.data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : q.isError && !q.data ? (
          <div className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">
            <div>
              <p>Không tải được danh sách tệp.</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => q.refetch()}
              >
                Thử lại
              </Button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <Empty
            filtered={!!filter}
            onUpload={() => fileInput.current?.click()}
          />
        ) : view === "list" ? (
          <div role="table" className="min-w-[520px]">
            <div
              role="row"
              className="sticky top-0 z-10 grid grid-cols-[2rem_1fr_6rem_9rem_2rem] items-center gap-3 border-b bg-background/95 px-4 py-2 text-xs font-medium text-muted-foreground backdrop-blur md:px-5 max-sm:grid-cols-[2rem_1fr_5rem_2rem]"
            >
              <Checkbox
                checked={
                  sel.size === items.length
                    ? true
                    : sel.size
                      ? "indeterminate"
                      : false
                }
                onCheckedChange={(v) =>
                  setSel(v ? new Set(items.map((i) => i.id)) : new Set())
                }
                aria-label="Chọn tất cả"
              />
              <button
                className="text-left hover:text-foreground"
                onClick={() => setSort("name")}
              >
                Tên {sortKey === "name" && (sortDir === "asc" ? "↑" : "↓")}
              </button>
              <button
                className="text-right hover:text-foreground"
                onClick={() => setSort("size")}
              >
                Kích thước{" "}
                {sortKey === "size" && (sortDir === "asc" ? "↑" : "↓")}
              </button>
              <button
                className="text-left hover:text-foreground max-sm:hidden"
                onClick={() => setSort("date")}
              >
                Ngày tạo {sortKey === "date" && (sortDir === "asc" ? "↑" : "↓")}
              </button>
              <span />
            </div>
            {items.map((f, i) => (
              <ContextMenu key={f.id}>
                <ContextMenuTrigger asChild>
                  <div
                    role="row"
                    data-selected={sel.has(f.id)}
                    onDoubleClick={() => open(f)}
                    className="group grid cursor-default grid-cols-[2rem_1fr_6rem_9rem_2rem] items-center gap-3 border-b border-border/50 px-4 py-2 text-sm transition-colors hover:bg-accent/40 data-[selected=true]:bg-accent md:px-5 max-sm:grid-cols-[2rem_1fr_5rem_2rem]"
                    onClick={(e) => {
                      if (sel.size || e.ctrlKey || e.metaKey || e.shiftKey)
                        toggle(f, i, e);
                    }}
                  >
                    <Checkbox
                      checked={sel.has(f.id)}
                      onCheckedChange={() => toggle(f, i)}
                      onClick={(e) => {
                        e.stopPropagation();
                        if ((e as React.MouseEvent).shiftKey) {
                          e.preventDefault();
                          toggle(f, i, e as React.MouseEvent);
                        }
                      }}
                      aria-label={`Chọn ${f.filename}`}
                    />
                    <button
                      className="flex min-w-0 items-center gap-3 text-left"
                      onClick={(e) => {
                        if (
                          !sel.size &&
                          !e.ctrlKey &&
                          !e.metaKey &&
                          !e.shiftKey
                        ) {
                          e.stopPropagation();
                          open(f);
                        }
                      }}
                    >
                      <span className="grid size-8 shrink-0 place-items-center">
                        <Thumb f={f} className="size-7" />
                      </span>
                      <span className="truncate" title={f.filename}>
                        {f.filename}
                      </span>
                      {f.share_token && (
                        <Link2
                          className="size-3.5 shrink-0 text-sky-400"
                          aria-label="Đang chia sẻ"
                        />
                      )}{" "}
                    </button>
                    <span className="text-right text-xs text-muted-foreground">
                      {f.is_folder ? "—" : formatBytes(f.size)}
                    </span>
                    <span className="text-xs text-muted-foreground max-sm:hidden">
                      {formatDate(f.created_at)}
                    </span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 opacity-60 group-hover:opacity-100"
                          aria-label="Thao tác"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        {menuItems(f, DropdownMenuItem, DropdownMenuSeparator)}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </ContextMenuTrigger>
                <ContextMenuContent className="w-56">
                  {menuItems(f, ContextMenuItem, ContextMenuSeparator)}
                </ContextMenuContent>
              </ContextMenu>
            ))}{" "}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 md:p-5">
            {items.map((f, i) => (
              <ContextMenu key={f.id}>
                <ContextMenuTrigger asChild>
                  <div
                    data-selected={sel.has(f.id)}
                    onDoubleClick={() => open(f)}
                    onClick={(e) => {
                      if (sel.size || e.ctrlKey || e.metaKey || e.shiftKey)
                        toggle(f, i, e);
                      else open(f);
                    }}
                    className="group relative cursor-pointer overflow-hidden rounded-xl border bg-card transition-colors hover:border-foreground/30 data-[selected=true]:border-primary data-[selected=true]:bg-accent"
                  >
                    <div className="grid aspect-[4/3] place-items-center bg-muted/30">
                      {f.has_thumb ? (
                        <Thumb f={f} className="size-full" />
                      ) : (
                        <FileIcon kind={fileKind(f)} className="size-12" />
                      )}{" "}
                    </div>
                    <div className="flex items-center gap-2 p-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm" title={f.filename}>
                          {f.filename}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {f.is_folder
                            ? formatDate(f.created_at)
                            : formatBytes(f.size)}
                        </div>
                      </div>
                      {f.share_token && (
                        <Link2 className="size-3.5 shrink-0 text-sky-400" />
                      )}{" "}
                    </div>
                    <div
                      className={cn(
                        "absolute left-2 top-2 rounded bg-background/80 p-0.5 backdrop-blur",
                        sel.has(f.id)
                          ? ""
                          : "opacity-0 group-hover:opacity-100",
                      )}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={sel.has(f.id)}
                        onCheckedChange={() => toggle(f, i)}
                        aria-label={`Chọn ${f.filename}`}
                      />
                    </div>
                    <div
                      className="absolute right-1.5 top-1.5 opacity-0 group-hover:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="secondary"
                            size="icon"
                            className="size-7"
                            aria-label="Thao tác"
                          >
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          {menuItems(
                            f,
                            DropdownMenuItem,
                            DropdownMenuSeparator,
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </ContextMenuTrigger>
                <ContextMenuContent className="w-56">
                  {menuItems(f, ContextMenuItem, ContextMenuSeparator)}
                </ContextMenuContent>
              </ContextMenu>
            ))}{" "}
          </div>
        )}{" "}
      </div>
      <div className="flex items-center justify-between border-t px-4 py-1.5 text-xs text-muted-foreground md:px-5">
        <span>
          {items.length} mục
          {q.isFetching && (
            <Loader2 className="ml-2 inline size-3 animate-spin" />
          )}
        </span>
        <span>Kéo thả tệp vào đây để tải lên</span>
      </div>
      {drag && (
        <div className="pointer-events-none absolute inset-2 z-30 grid place-items-center rounded-xl border-2 border-dashed border-primary/60 bg-background/80 backdrop-blur-sm">
          <div className="text-center">
            <UploadCloud className="mx-auto size-10" />
            <p className="mt-2 font-medium">Thả để tải lên “{path}”</p>
          </div>
        </div>
      )}{" "}
      <Preview
        items={previewable}
        index={preview}
        onIndex={setPreview}
        onClose={() => setPreview(null)}
      />
      <ShareDialog item={share} onClose={() => setShare(null)} />
      <PromptDialog
        open={dlg === "folder"}
        onOpenChange={(v) => !v && setDlg(null)}
        title="Thư mục mới"
        label="Tên thư mục"
        action="Tạo"
        onSubmit={(n) => createFolder(path, n)}
      />
      <PromptDialog
        open={!!rename}
        onOpenChange={(v) => !v && setRename(null)}
        title="Đổi tên"
        label="Tên mới"
        initial={rename?.filename}
        action="Lưu"
        onSubmit={(n) => (rename ? renameItem(rename.id, n) : undefined)}
      />
      <RemoteDialog
        open={dlg === "remote"}
        onOpenChange={(v) => !v && setDlg(null)}
        dest={path}
      />
      <ConfirmDialog
        open={!!del}
        onOpenChange={(v) => !v && setDel(null)}
        title="Chuyển vào thùng rác?"
        desc={
          del
            ? del.length === 1
              ? `“${del[0].filename}” sẽ được chuyển vào thùng rác.`
              : `${del.length} mục sẽ được chuyển vào thùng rác.`
            : ""
        }
        action="Chuyển"
        destructive
        onConfirm={async () => {
          if (del) {
            await trashItems(del);
            setSel(new Set());
          }
        }}
      />
    </div>
  );
}
import { toast } from "sonner";
function toastClip(n: number, what: string) {
  toast.message(`Đã ${what} ${n} mục`, {
    description: "Mở thư mục đích rồi bấm “Dán vào đây”",
  });
}
function Empty({
  filtered,
  onUpload,
}: {
  filtered: boolean;
  onUpload: () => void;
}) {
  return (
    <div className="grid h-full min-h-64 place-items-center p-6 text-center">
      <div className="max-w-xs">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl border bg-card">
          <UploadCloud className="size-6 text-muted-foreground" />
        </div>
        <h2 className="mt-4 font-medium">
          {filtered ? "Không có kết quả" : "Thư mục trống"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {filtered
            ? "Thử từ khoá khác."
            : "Kéo thả tệp vào đây hoặc bấm nút bên dưới để tải lên."}
        </p>
        {!filtered && (
          <Button className="mt-4" size="sm" onClick={onUpload}>
            <Upload />
            Tải tệp lên
          </Button>
        )}{" "}
      </div>
    </div>
  );
}
