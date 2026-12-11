"use client";
import { use, useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronRight,
  Download,
  Eye,
  FileX2,
  Folder,
  Home,
  Loader2,
  Lock,
} from "lucide-react";
import { api, errMsg, local, url } from "@/lib/api";
import {
  fileKind,
  formatBytes,
  formatDate,
  isPreviewable,
  sortItems,
} from "@/lib/format";
import type { FileItem, ShareMeta } from "@/lib/types";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileIcon } from "@/components/files/file-icon";
import { Preview, type PreviewSrc } from "@/components/files/preview";
import { queryClient } from "@/lib/query-client";
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="bg-glow relative min-h-dvh px-4 py-8">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-30" />
      <div className="relative mx-auto flex max-w-3xl flex-col gap-6">
        <div className="flex justify-center">
          <Logo />
        </div>
        {children}{" "}
        <p className="text-center text-xs text-muted-foreground">
          Chia sẻ bằng TeleCloud
        </p>
      </div>
    </main>
  );
} // Tải tệp đơn: backend yêu cầu POST /s/:token/dl
function postDownload(token: string) {
  const f = document.createElement("form");
  f.method = "POST";
  f.action = `/tc/s/${token}/dl`;
  document.body.appendChild(f);
  f.submit();
  f.remove();
}
export default function SharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const q = useQuery({
    queryKey: ["share", token],
    queryFn: () => local<ShareMeta>(`/api/share/${token}`),
    retry: false,
  });
  const m = q.data;
  if (q.isLoading)
    return (
      <Frame>
        <div className="grid place-items-center py-24">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      </Frame>
    );
  if (q.isError || !m || m.kind === "error")
    return (
      <Frame>
        <div className="rounded-xl border bg-card p-10 text-center">
          <FileX2 className="mx-auto size-10 text-muted-foreground" />
          <h1 className="mt-4 font-semibold">Không tìm thấy liên kết</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {m?.message || "Liên kết không tồn tại hoặc đã bị thu hồi."}
          </p>
        </div>
      </Frame>
    );
  if (m.kind === "password")
    return (
      <Frame>
        <PasswordGate
          token={token}
          name={m.filename}
          onOk={() =>
            queryClient.invalidateQueries({ queryKey: ["share", token] })
          }
        />
      </Frame>
    );
  if (m.kind === "folder")
    return (
      <Frame>
        <FolderShare token={token} meta={m} />
      </Frame>
    );
  return (
    <Frame>
      <FileShare token={token} meta={m} />
    </Frame>
  );
}
function PasswordGate({
  token,
  name,
  onOk,
}: {
  token: string;
  name?: string;
  onOk: () => void;
}) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <form
      className="mx-auto w-full max-w-sm rounded-xl border bg-card p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr("");
        try {
          await api(`/s/${token}/verify`, { form: { password: pw } });
          onOk();
        } catch (e) {
          setErr(errMsg(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid size-10 place-items-center rounded-full bg-muted">
        <Lock className="size-5" />
      </div>
      <h1 className="mt-4 font-semibold">Nội dung được bảo vệ</h1>
      <p className="mt-1 truncate text-sm text-muted-foreground">
        {name || "Nhập mật khẩu để tiếp tục."}
      </p>
      <div className="mt-4 space-y-2">
        <Label htmlFor="spw">Mật khẩu</Label>
        <Input
          id="spw"
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          autoFocus
        />
      </div>
      {err && <p className="mt-2 text-sm text-destructive">{err}</p>}{" "}
      <Button className="mt-4 w-full" disabled={busy || !pw}>
        {busy && <Loader2 className="animate-spin" />}Mở khoá
      </Button>
    </form>
  );
}
function FileShare({ token, meta }: { token: string; meta: ShareMeta }) {
  const f: FileItem = useMemo(
    () => ({
      id: meta.id ?? 0,
      filename: meta.filename ?? "file",
      path: "/",
      size: meta.size ?? 0,
      mime_type: null,
      share_token: token,
      is_folder: false,
      created_at: meta.createdAt ?? "",
      share_views: meta.views ?? 0,
      share_downloads: meta.downloads ?? 0,
      has_thumb: !!meta.hasThumb,
      has_share_password: false,
    }),
    [meta, token],
  );
  const kind = fileKind(f);
  const [open, setOpen] = useState<number | null>(null);
  const src: PreviewSrc = {
    stream: () => url.shareStream(token) + "/" + encodeURIComponent(f.filename),
    download: () => `/tc/s/${token}/dl`,
  };
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="grid place-items-center border-b bg-muted/30 p-6">
        {f.has_thumb ? (
          /* eslint-disable-next-line @next/next/no-img-element */ <img
            src={url.shareThumb(token)}
            alt=""
            className="max-h-64 rounded-lg object-contain"
          />
        ) : (
          <FileIcon kind={kind} className="size-20" />
        )}{" "}
      </div>
      <div className="space-y-4 p-5">
        <div>
          <h1 className="break-all text-lg font-semibold tracking-tight">
            {f.filename}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatBytes(f.size)}
            {f.created_at && ` · ${formatDate(f.created_at)}`} · {f.share_views}{" "}
            lượt xem · {f.share_downloads} lượt tải
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => postDownload(token)}>
            <Download />
            Tải xuống
          </Button>
          {isPreviewable(f) && (
            <Button variant="outline" onClick={() => setOpen(0)}>
              <Eye />
              Xem trước
            </Button>
          )}{" "}
        </div>
      </div>
      <Preview
        items={[f]}
        index={open}
        onIndex={setOpen}
        onClose={() => setOpen(null)}
        src={{ ...src, download: () => "#" }}
      />
    </div>
  );
}
function FolderShare({ token, meta }: { token: string; meta: ShareMeta }) {
  const [path, setPath] = useState("/");
  const q = useQuery({
    queryKey: ["share", token, "files", path],
    queryFn: () =>
      api<{ files: FileItem[]; total_size: number }>(
        `/s/${token}/api/files?path=${encodeURIComponent(path)}`,
      ),
    retry: false,
  });
  const [open, setOpen] = useState<number | null>(null);
  const items = useMemo(
    () => sortItems(q.data?.files ?? [], "name", "asc"),
    [q.data],
  );
  const previewable = useMemo(
    () => items.filter((f) => !f.is_folder && isPreviewable(f)),
    [items],
  );
  const parts = path.split("/").filter(Boolean);
  const join = (n: string) => (path === "/" ? "/" + n : path + "/" + n);
  const src: PreviewSrc = {
    stream: (f) => url.shareFileStream(token, f.id, f.filename),
    download: (f) => url.shareFileDl(token, f.id),
  };
  const onOpen = useCallback(
    (f: FileItem) => {
      if (f.is_folder) setPath(join(f.filename));
      else if (isPreviewable(f))
        setOpen(previewable.findIndex((x) => x.id === f.id));
      else window.location.href = url.shareFileDl(token, f.id); // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [path, previewable, token],
  );
  useEffect(() => setOpen(null), [path]);
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center gap-3 border-b p-4">
        <Folder className="size-8 fill-sky-400/20 text-sky-400" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-semibold">{meta.filename}</h1>
          <p className="text-xs text-muted-foreground">
            {meta.views ?? 0} lượt xem
            {q.data ? ` · ${formatBytes(q.data.total_size)}` : ""}
          </p>
        </div>
      </div>
      <nav className="flex flex-wrap items-center gap-1 border-b px-3 py-2 text-sm">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2"
          onClick={() => setPath("/")}
        >
          <Home className="size-3.5" />
          {meta.filename}
        </Button>
        {parts.map((p, i) => (
          <span key={i} className="flex items-center">
            <ChevronRight className="size-3.5 text-muted-foreground" />
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2"
              onClick={() => setPath("/" + parts.slice(0, i + 1).join("/"))}
            >
              {p}
            </Button>
          </span>
        ))}{" "}
      </nav>
      {q.isLoading ? (
        <div className="grid place-items-center py-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : !items.length ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          Thư mục trống
        </p>
      ) : (
        <ul className="divide-y">
          {items.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-3 px-4 py-2.5 hover:bg-accent/30"
            >
              <button
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                onClick={() => onOpen(f)}
              >
                <FileIcon kind={fileKind(f)} className="size-6" />
                <span className="min-w-0">
                  <span className="block truncate text-sm">{f.filename}</span>
                  <span className="block text-xs text-muted-foreground">
                    {f.is_folder ? "Thư mục" : formatBytes(f.size)}
                  </span>
                </span>
              </button>
              {!f.is_folder && (
                <Button
                  asChild
                  variant="ghost"
                  size="icon"
                  aria-label="Tải xuống"
                >
                  <a href={url.shareFileDl(token, f.id)}>
                    <Download />
                  </a>
                </Button>
              )}{" "}
            </li>
          ))}{" "}
        </ul>
      )}{" "}
      <Preview
        items={previewable}
        index={open}
        onIndex={setOpen}
        onClose={() => setOpen(null)}
        src={src}
      />
    </div>
  );
}
