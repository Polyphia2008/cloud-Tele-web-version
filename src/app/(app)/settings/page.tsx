"use client";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Copy,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { api, errMsg } from "@/lib/api";
import { copyText, formatBytes } from "@/lib/format";
import { queryClient } from "@/lib/query-client";
import { useSession } from "@/hooks/use-data";
import { PageHead } from "@/components/files/simple-list";
import { ConfirmDialog } from "@/components/files/dialogs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { SessionInfo } from "@/lib/types";
const refresh = () => queryClient.invalidateQueries({ queryKey: ["session"] });
async function run(fn: () => Promise<unknown>, ok?: string) {
  try {
    await fn();
    if (ok) toast.success(ok);
    refresh();
    return true;
  } catch (e) {
    toast.error(errMsg(e));
    return false;
  }
}
function Card({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card">
      <div className="border-b px-5 py-3.5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {desc && <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>}
      </div>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  );
}
function Row({
  label,
  desc,
  children,
}: {
  label: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>
        {desc && <div className="text-xs text-muted-foreground">{desc}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
function Copyable({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex gap-2">
        <Input
          readOnly
          value={value}
          className="font-mono text-xs"
          onFocus={(e) => e.currentTarget.select()}
        />
        <Button
          variant="outline"
          size="icon"
          aria-label="Sao chép"
          onClick={async () =>
            (await copyText(value)) && toast.success("Đã sao chép")
          }
        >
          <Copy />
        </Button>
      </div>
    </div>
  );
}
export default function SettingsPage() {
  const s = useSession();
  if (!s.data) return null;
  const d = s.data;
  return (
    <div className="flex h-full flex-col">
      <PageHead
        title="Cài đặt"
        desc={`Đăng nhập với ${d.username} · ${d.isAdmin ? "Quản trị viên" : "Thành viên"} · đã dùng ${formatBytes(d.storageUsed)}`}
      />
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4 md:p-5">
        <Tabs defaultValue="account" className="mx-auto max-w-3xl">
          <TabsList>
            <TabsTrigger value="account">Tài khoản</TabsTrigger>
            <TabsTrigger value="access">Truy cập ngoài</TabsTrigger>
            {d.isAdmin && (
              <TabsTrigger value="users">Người dùng</TabsTrigger>
            )}{" "}
            {d.isAdmin && (
              <TabsTrigger value="telegram">Telegram</TabsTrigger>
            )}{" "}
          </TabsList>
          <TabsContent value="account" className="mt-4 space-y-4">
            <Account />
            <BotUser d={d} />
          </TabsContent>
          <TabsContent value="access" className="mt-4 space-y-4">
            <Access d={d} />
          </TabsContent>
          {d.isAdmin && (
            <TabsContent value="users" className="mt-4">
              <Users />
            </TabsContent>
          )}{" "}
          {d.isAdmin && (
            <TabsContent value="telegram" className="mt-4">
              <Telegram d={d} />
            </TabsContent>
          )}{" "}
        </Tabs>
      </div>
    </div>
  );
}
function Account() {
  const [o, setO] = useState("");
  const [n, setN] = useState("");
  const [n2, setN2] = useState("");
  const m = useMutation({
    mutationFn: () => {
      if (n.length < 6) throw new Error("Mật khẩu mới tối thiểu 6 ký tự");
      if (n !== n2) throw new Error("Mật khẩu nhập lại không khớp");
      return api("/api/settings/password", {
        form: { old_password: o, new_password: n },
      });
    },
    onSuccess: () => {
      toast.success("Đã đổi mật khẩu");
      setO("");
      setN("");
      setN2("");
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  return (
    <Card title="Đổi mật khẩu">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
        className="grid gap-3 sm:grid-cols-3"
      >
        <div className="space-y-1.5">
          <Label htmlFor="o">Mật khẩu hiện tại</Label>
          <Input
            id="o"
            type="password"
            value={o}
            onChange={(e) => setO(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="n">Mật khẩu mới</Label>
          <Input
            id="n"
            type="password"
            value={n}
            onChange={(e) => setN(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="n2">Nhập lại</Label>
          <Input
            id="n2"
            type="password"
            value={n2}
            onChange={(e) => setN2(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <div className="sm:col-span-3">
          <Button disabled={m.isPending || !o || !n}>
            {m.isPending && <Loader2 className="animate-spin" />}Cập nhật mật
            khẩu
          </Button>
        </div>
      </form>
    </Card>
  );
}
function BotUser({ d }: { d: SessionInfo }) {
  const [id, setId] = useState(d.telegramUserId);
  const [folder, setFolder] = useState(d.botPoolUploadFolder);
  const [busy, setBusy] = useState(false);
  return (
    <Card
      title="Gửi tệp qua bot Telegram"
      desc="Liên kết tài khoản Telegram để gửi tệp cho bot, tệp sẽ tự động vào thư mục bên dưới."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="tgid">Telegram User ID</Label>
          <Input
            id="tgid"
            value={id}
            onChange={(e) => setId(e.target.value)}
            inputMode="numeric"
            placeholder="123456789"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tgfolder">Thư mục nhận tệp</Label>
          <Input
            id="tgfolder"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="/Telegram"
          />
        </div>
      </div>
      <Button
        variant="secondary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await run(
            () =>
              api("/api/settings/bot-user", {
                json: { telegram_user_id: id, bot_pool_upload_folder: folder },
              }),
            "Đã lưu",
          );
          setBusy(false);
        }}
      >
        {busy && <Loader2 className="animate-spin" />}Lưu
      </Button>
    </Card>
  );
}
function Access({ d }: { d: SessionInfo }) {
  const origin = typeof location !== "undefined" ? location.origin : "";
  const [key, setKey] = useState<string | null>(null);
  const childKey = useQuery({
    queryKey: ["child-key"],
    queryFn: () => api<{ api_key: string }>("/api/settings/child-api-key"),
    enabled: !d.isAdmin && d.uploadApiEnabled,
    retry: false,
  });
  const apiKey = d.isAdmin ? d.uploadApiKey : (childKey.data?.api_key ?? "");
  const [s3a, setS3a] = useState(d.s3AccessKey);
  const [s3s, setS3s] = useState(d.s3SecretKey);
  const toggle = (kind: "webdav" | "api" | "s3", v: boolean) => {
    const path = d.isAdmin
      ? { webdav: "webdav", api: "upload-api", s3: "s3" }[kind]
      : { webdav: "child-webdav", api: "child-api", s3: "child-s3" }[kind];
    return run(() => api(`/api/settings/${path}`, { form: { enabled: v } }));
  };
  const webdavOn = d.isAdmin ? d.globalWebdavEnabled : d.webdavEnabled;
  const apiOn = d.isAdmin ? d.globalApiEnabled : d.uploadApiEnabled;
  const s3On = d.isAdmin ? d.globalS3Enabled : d.s3Enabled;
  const regen = async () => {
    const ok = await run(async () => {
      if (d.isAdmin) {
        const r = await api<{ api_key: string }>(
          "/api/settings/upload-api/regenerate-key",
          { method: "POST" },
        );
        setKey(r.api_key);
      } else {
        await api("/api/settings/child-api-key", { method: "POST" });
        await childKey.refetch();
      }
    }, "Đã tạo khoá mới");
    return ok;
  };
  return (
    <>
      <Card
        title="WebDAV"
        desc="Gắn kho lưu trữ như ổ đĩa mạng (Windows, macOS, rclone…)."
      >
        <Row label="Bật WebDAV">
          <Switch
            checked={webdavOn}
            onCheckedChange={(v) => toggle("webdav", v)}
          />
        </Row>
        {webdavOn && <Copyable label="Địa chỉ" value={`${origin}/tc/webdav`} />}{" "}
        {webdavOn && (
          <p className="text-xs text-muted-foreground">
            Đăng nhập bằng tên đăng nhập & mật khẩu TeleCloud. Nếu truy cập qua
            proxy này, rclone/Explorer nên trỏ trực tiếp vào cổng backend (
            <code>/webdav</code>) để tránh giới hạn của proxy.
          </p>
        )}{" "}
      </Card>
      <Card
        title="Upload API"
        desc="Tải tệp lên từ script / ShareX bằng khoá API."
      >
        <Row label="Bật Upload API">
          <Switch checked={apiOn} onCheckedChange={(v) => toggle("api", v)} />
        </Row>
        {apiOn && (
          <>
            <Copyable label="Khoá API" value={key ?? apiKey ?? ""} />
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={regen}>
                <RefreshCw />
                Tạo khoá mới
              </Button>
              {d.isAdmin && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    run(async () => {
                      await api("/api/settings/upload-api/key", {
                        method: "DELETE",
                      });
                      setKey("");
                    }, "Đã xoá khoá")
                  }
                >
                  <Trash2 />
                  Xoá khoá
                </Button>
              )}{" "}
            </div>
            <Copyable
              label="Ví dụ"
              value={`curl -H "Authorization: Bearer <KEY>" -F file=@a.zip ${origin}/tc/api/upload-api/upload`}
            />
          </>
        )}{" "}
      </Card>
      <Card
        title="S3 tương thích"
        desc="Dùng với các công cụ hỗ trợ S3 (rclone, Cyberduck, aws-cli)."
      >
        <Row label="Bật S3">
          <Switch checked={s3On} onCheckedChange={(v) => toggle("s3", v)} />
        </Row>
        {s3On && (
          <>
            <Copyable label="Endpoint" value={`${origin}/tc/s3`} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="s3a">Access key</Label>
                <Input
                  id="s3a"
                  value={s3a}
                  onChange={(e) => setS3a(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s3s">Secret key</Label>
                <Input
                  id="s3s"
                  value={s3s}
                  onChange={(e) => setS3s(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                run(
                  () =>
                    api("/api/settings/s3/credentials", {
                      form: { access_key: s3a, secret_key: s3s },
                    }),
                  "Đã lưu",
                )
              }
            >
              <KeyRound />
              Lưu thông tin
            </Button>
          </>
        )}{" "}
      </Card>
    </>
  );
}
interface ChildUser {
  id: number;
  username: string;
  created_at: string;
  file_count?: number;
  FileCount?: number;
  total_size?: number;
  TotalSize?: number;
}
function Users() {
  const q = useQuery({
    queryKey: ["users"],
    queryFn: () => api<{ users: ChildUser[] }>("/api/users"),
  });
  const [add, setAdd] = useState(false);
  const [del, setDel] = useState<ChildUser | null>(null);
  const [tmp, setTmp] = useState<{ u: string; p: string } | null>(null);
  const reload = () => q.refetch();
  return (
    <Card
      title="Tài khoản con"
      desc="Mỗi tài khoản có không gian lưu trữ riêng biệt."
    >
      <Button size="sm" onClick={() => setAdd(true)}>
        <UserPlus />
        Thêm người dùng
      </Button>
      <ul className="divide-y rounded-lg border">
        {(q.data?.users ?? []).map((u) => (
          <li
            key={u.id}
            className="flex items-center gap-3 px-4 py-2.5 text-sm"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{u.username}</div>
              <div className="text-xs text-muted-foreground">
                {u.file_count ?? u.FileCount ?? 0} tệp ·{" "}
                {formatBytes(u.total_size ?? u.TotalSize ?? 0)}
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                try {
                  const r = await api<{ temp_password: string }>(
                    `/api/users/${encodeURIComponent(u.username)}/reset-pass`,
                    { method: "POST" },
                  );
                  setTmp({ u: u.username, p: r.temp_password });
                } catch (e) {
                  toast.error(errMsg(e));
                }
              }}
            >
              <KeyRound />
              Đặt lại mật khẩu
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive hover:text-destructive"
              aria-label="Xoá"
              onClick={() => setDel(u)}
            >
              <Trash2 />
            </Button>
          </li>
        ))}{" "}
        {!q.isLoading && !q.data?.users?.length && (
          <li className="px-4 py-6 text-center text-sm text-muted-foreground">
            Chưa có tài khoản con
          </li>
        )}{" "}
      </ul>
      <AddUser open={add} onOpenChange={setAdd} onDone={reload} />
      <ConfirmDialog
        open={!!del}
        onOpenChange={(v) => !v && setDel(null)}
        title="Xoá người dùng?"
        desc={`Tài khoản “${del?.username}” và toàn bộ dữ liệu sẽ bị xoá.`}
        action="Xoá"
        destructive
        onConfirm={async () => {
          if (del) {
            await run(
              () =>
                api(`/api/users/${encodeURIComponent(del.username)}`, {
                  method: "DELETE",
                }),
              "Đã xoá",
            );
            reload();
          }
        }}
      />
      <Dialog open={!!tmp} onOpenChange={(v) => !v && setTmp(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mật khẩu tạm thời</DialogTitle>
            <DialogDescription>
              Gửi cho “{tmp?.u}”. Họ sẽ phải đổi mật khẩu ở lần đăng nhập tiếp
              theo.
            </DialogDescription>
          </DialogHeader>
          <Copyable label="Mật khẩu" value={tmp?.p ?? ""} />
          <DialogFooter>
            <Button onClick={() => setTmp(null)}>Xong</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
function AddUser({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onDone: () => void;
}) {
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const ok = await run(
              () => api("/api/users", { form: { username: u, password: p } }),
              "Đã tạo người dùng",
            );
            setBusy(false);
            if (ok) {
              setU("");
              setP("");
              onOpenChange(false);
              onDone();
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>Thêm người dùng</DialogTitle>
            <DialogDescription>
              Người dùng sẽ phải đổi mật khẩu ở lần đăng nhập đầu tiên.
            </DialogDescription>
          </DialogHeader>
          <div className="my-4 space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="nu">Tên đăng nhập</Label>
              <Input
                id="nu"
                value={u}
                onChange={(e) => setU(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="np">Mật khẩu tạm</Label>
              <Input
                id="np"
                type="password"
                value={p}
                onChange={(e) => setP(e.target.value)}
                autoComplete="new-password"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Huỷ
            </Button>
            <Button disabled={busy || !u || !p}>
              {busy && <Loader2 className="animate-spin" />}Tạo
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function Telegram({ d }: { d: SessionInfo }) {
  const [tokens, setTokens] = useState(d.botTokens.join("\n"));
  const [folder, setFolder] = useState(d.botPoolUploadFolder);
  const [busy, setBusy] = useState(false);
  const [restart, setRestart] = useState(false);
  return (
    <div className="space-y-4">
      <Card
        title="Nhóm log"
        desc="Nơi backend lưu các phần dữ liệu trên Telegram."
      >
        <Copyable label="Log group ID" value={d.logGroupId || "—"} />
      </Card>
      <Card
        title="Bot pool"
        desc="Dùng nhiều bot để tăng tốc độ tải lên/xuống. Mỗi dòng một token, bot cần là admin của nhóm log."
      >
        <Textarea
          rows={4}
          value={tokens}
          onChange={(e) => setTokens(e.target.value)}
          className="font-mono text-xs"
          placeholder="123456:ABC-DEF…"
        />
        <div className="space-y-1.5">
          <Label htmlFor="bpf">Thư mục nhận tệp từ bot</Label>
          <Input
            id="bpf"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="/Telegram"
          />
        </div>
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await run(async () => {
              const list = tokens
                .split(/[\s,]+/)
                .map((x) => x.trim())
                .filter(Boolean);
              const r = await api<{
                results?: { status: string; error?: string }[];
              }>("/api/settings/bot-pool", {
                json: { tokens: list, admin_ids: "", upload_folder: folder },
              });
              const bad =
                r.results?.filter((x) => x.status !== "success") ?? [];
              if (bad.length)
                throw new Error(bad.map((b) => b.error).join("; "));
            }, "Đã lưu bot pool");
            setBusy(false);
          }}
        >
          {busy && <Loader2 className="animate-spin" />}
          <Plus />
          Lưu bot pool
        </Button>
      </Card>
      <Card title="Hệ thống">
        <Row
          label="Khởi động lại backend"
          desc="Áp dụng thay đổi cấu hình nặng."
        >
          <Button variant="outline" size="sm" onClick={() => setRestart(true)}>
            <RefreshCw />
            Khởi động lại
          </Button>
        </Row>
      </Card>
      <ConfirmDialog
        open={restart}
        onOpenChange={setRestart}
        title="Khởi động lại backend?"
        desc="Các tác vụ tải lên đang chạy sẽ bị gián đoạn."
        action="Khởi động lại"
        onConfirm={() =>
          run(
            () => api("/api/settings/restart", { method: "POST" }),
            "Đang khởi động lại…",
          )
        }
      />
    </div>
  );
}
