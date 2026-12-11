"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, Loader2, QrCode, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, API } from "@/lib/api";
import { useBootstrap } from "@/hooks/use-data";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
type Step = "api" | "tg" | "group" | "admin" | "restart";
interface TgStatus {
  authorized: boolean;
  authState: string; // none | phone | code | password | qr | qr_ready | verifying | success | *_error
  qr_url?: string;
  transient_error?: string;
  error?: string;
}
const LABELS: Record<Step, string> = {
  api: "API Telegram",
  tg: "Đăng nhập",
  group: "Nhóm log & Bot",
  admin: "Quản trị viên",
  restart: "Khởi động",
};
export default function SetupPage() {
  const r = useRouter();
  const b = useBootstrap();
  const adminExists = !!b.data?.adminExists;
  const steps: Step[] = adminExists
    ? ["api", "tg", "group", "restart"]
    : ["api", "tg", "group", "admin", "restart"];
  const [step, setStep] = useState<Step>("api");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(""); // Bước 1
  const [apiId, setApiId] = useState("");
  const [apiHash, setApiHash] = useState(""); // Bước 3
  const [group, setGroup] = useState("");
  const [bots, setBots] = useState(""); // Bước 4
  const [user, setUser] = useState("admin");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  useEffect(() => {
    if (b.data?.state === "login") r.replace("/login");
    if (b.data?.state === "app") r.replace("/files");
  }, [b.data?.state, r]); // Đã ủy quyền Telegram sẵn (ví dụ cấu hình lại) thì bỏ qua bước đăng nhập
  const skippedRef = useRef(false);
  useEffect(() => {
    if (!skippedRef.current && b.data?.authorized && step === "api") {
      skippedRef.current = true;
    }
  }, [b.data?.authorized, step]);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const next = () =>
    setStep(steps[Math.min(steps.indexOf(step) + 1, steps.length - 1)]);
  const saveApi = () =>
    run(async () => {
      if (!/^\d+$/.test(apiId.trim())) throw new Error("API ID phải là số");
      if (apiHash.trim().length < 16) throw new Error("API Hash không hợp lệ");
      await api("/api/setup/config", {
        form: {
          api_id: apiId.trim(),
          api_hash: apiHash.trim(),
          site_url: location.origin,
        },
      });
      next();
    });
  const saveGroup = () =>
    run(async () => {
      if (!group.trim()) throw new Error("Vui lòng nhập ID nhóm log");
      await api("/api/setup/tg/test-log-group", {
        form: { log_group_id: group.trim() },
      });
      const tokens = bots
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (tokens.length && !adminExists) {
        const res = await api<{
          results: { token: string; status: string; error?: string }[];
        }>("/api/setup/tg/verify-bots", { json: { tokens } });
        const bad = res.results.filter((x) => x.status !== "success");
        if (bad.length)
          throw new Error(
            `Bot lỗi: ${bad.map((x) => x.error || "không hợp lệ").join("; ")}`,
          );
        toast.success(`Đã xác minh ${res.results.length} bot`);
      }
      next();
    });
  const createAdmin = () =>
    run(async () => {
      if (!/^[A-Za-z0-9._-]+$/.test(user))
        throw new Error("Tên chỉ gồm chữ, số, dấu chấm, gạch dưới, gạch ngang");
      if (pass.length < 6) throw new Error("Mật khẩu tối thiểu 6 ký tự");
      if (pass !== pass2) throw new Error("Mật khẩu nhập lại không khớp");
      await api("/setup", { form: { username: user, password: pass } });
      next();
    }); // Bước cuối: restart backend rồi chờ sẵn sàng
  const [restarting, setRestarting] = useState(false);
  const restart = () =>
    run(async () => {
      setRestarting(true);
      await api("/api/setup/restart", { method: "POST" }).catch(() => {});
      const t0 = Date.now();
      await new Promise((r) => setTimeout(r, 1500));
      while (Date.now() - t0 < 90_000) {
        try {
          const s = await fetch(`${API}/api/system/status`, {
            cache: "no-store",
          }).then((x) => x.json());
          if (s.ready) {
            toast.success("Hệ thống đã sẵn sàng");
            r.replace("/");
            return;
          }
        } catch {}
        await new Promise((r) => setTimeout(r, 1500));
      }
      setRestarting(false);
      throw new Error(
        "Quá thời gian chờ. Hãy kiểm tra log backend rồi tải lại trang.",
      );
    });
  const idx = steps.indexOf(step);
  return (
    <AuthShell
      wide
      title="Thiết lập TeleCloud"
      desc="Kết nối tài khoản Telegram làm nơi lưu trữ."
    >
      <ol className="mb-6 flex items-center gap-1.5">
        {steps.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-1.5">
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border text-xs font-medium",
                i < idx && "border-primary bg-primary text-primary-foreground",
                i === idx && "border-primary text-foreground",
                i > idx && "text-muted-foreground",
              )}
            >
              {i < idx ? <Check className="size-3.5" /> : i + 1}{" "}
            </span>
            <span
              className={cn(
                "hidden truncate text-xs sm:block",
                i === idx ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {LABELS[s]}
            </span>
            {i < steps.length - 1 && (
              <span className="h-px flex-1 bg-border" />
            )}{" "}
          </li>
        ))}{" "}
      </ol>
      {step === "api" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveApi();
          }}
          className="space-y-4"
        >
          <p className="text-sm text-muted-foreground">
            Lấy API ID và API Hash tại{" "}
            <a
              className="underline underline-offset-4"
              href="https://my.telegram.org/apps"
              target="_blank"
              rel="noreferrer"
            >
              my.telegram.org/apps
            </a>
            .{" "}
          </p>
          <F
            id="apiid"
            label="API ID"
            value={apiId}
            onChange={setApiId}
            inputMode="numeric"
            placeholder="1234567"
            autoFocus
          />
          <F
            id="apihash"
            label="API Hash"
            value={apiHash}
            onChange={setApiHash}
            placeholder="0123456789abcdef0123456789abcdef"
            autoComplete="off"
          />
          <Err msg={err} />
          <Button className="w-full" disabled={busy || !apiId || !apiHash}>
            {busy && <Loader2 className="animate-spin" />}Tiếp tục
          </Button>
        </form>
      )}{" "}
      {step === "tg" && <TelegramStep onDone={next} />}{" "}
      {step === "group" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveGroup();
          }}
          className="space-y-4"
        >
          <p className="text-sm text-muted-foreground">
            Tạo một nhóm Telegram riêng làm nơi chứa dữ liệu, thêm bot (nếu
            dùng) vào nhóm với quyền quản trị, rồi nhập ID nhóm (dạng{" "}
            <code className="rounded bg-muted px-1">-100123456789</code>).{" "}
          </p>
          <F
            id="group"
            label="ID nhóm log"
            value={group}
            onChange={setGroup}
            placeholder="-1001234567890"
            autoFocus
          />
          {!adminExists && (
            <div className="space-y-2">
              <Label htmlFor="bots">
                Bot token (tuỳ chọn, mỗi dòng một token)
              </Label>
              <Textarea
                id="bots"
                value={bots}
                onChange={(e) => setBots(e.target.value)}
                rows={3}
                placeholder="123456:ABC-DEF…"
                className="font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground">
                Bot pool giúp tăng tốc độ và giảm giới hạn tải lên.
              </p>
            </div>
          )}{" "}
          <Err msg={err} />
          <Button className="w-full" disabled={busy || !group}>
            {busy && <Loader2 className="animate-spin" />}Kiểm tra & tiếp tục
          </Button>
        </form>
      )}{" "}
      {step === "admin" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createAdmin();
          }}
          className="space-y-4"
        >
          <F
            id="u"
            label="Tên quản trị viên"
            value={user}
            onChange={setUser}
            autoComplete="username"
            autoFocus
          />
          <F
            id="p"
            label="Mật khẩu"
            type="password"
            value={pass}
            onChange={setPass}
            autoComplete="new-password"
          />
          <F
            id="p2"
            label="Nhập lại mật khẩu"
            type="password"
            value={pass2}
            onChange={setPass2}
            autoComplete="new-password"
          />
          <Err msg={err} />
          <Button className="w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}Tạo tài khoản
          </Button>
        </form>
      )}{" "}
      {step === "restart" && (
        <div className="space-y-4 text-center">
          <p className="text-sm text-muted-foreground">
            Cấu hình xong. Backend sẽ khởi động lại để áp dụng thiết lập.
          </p>
          <Err msg={err} />
          <Button
            className="w-full"
            onClick={restart}
            disabled={busy || restarting}
          >
            {(busy || restarting) && <Loader2 className="animate-spin" />}
            {restarting ? "Đang khởi động…" : "Hoàn tất & khởi động lại"}{" "}
          </Button>
        </div>
      )}{" "}
    </AuthShell>
  );
}
function F({
  id,
  label,
  value,
  onChange,
  ...p
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
} & Omit<React.ComponentProps<"input">, "onChange" | "value" | "id">) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...p}
      />
    </div>
  );
}
const Err = ({ msg }: { msg: string }) =>
  msg ? (
    <p className="flex items-start gap-2 text-sm text-destructive">
      <CircleAlert className="mt-0.5 size-4 shrink-0" />
      {msg}
    </p>
  ) : null;
function TelegramStep({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"phone" | "qr">("phone");
  const [st, setSt] = useState<TgStatus>({
    authorized: false,
    authState: "none",
  });
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [started, setStarted] = useState(false);
  const [qrKey, setQrKey] = useState(0);
  const doneRef = useRef(false);
  const poll = useCallback(async () => {
    try {
      const s = await api<TgStatus>("/api/setup/tg/status");
      setSt(s);
      if ((s.authorized || s.authState === "success") && !doneRef.current) {
        doneRef.current = true;
        toast.success("Đã đăng nhập Telegram");
        onDone();
      }
    } catch {}
  }, [onDone]);
  useEffect(() => {
    poll();
    const t = setInterval(poll, 1500);
    return () => clearInterval(t);
  }, [poll]);
  useEffect(() => {
    if (mode === "qr") setQrKey((k) => k + 1);
  }, [st.qr_url, mode]);
  const call = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
      await poll();
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const state = st.authState;
  const serr =
    st.transient_error ||
    st.error ||
    (state.endsWith("_error") ? "Thông tin không đúng, vui lòng thử lại" : "");
  return (
    <div className="space-y-4">
      <Tabs value={mode} onValueChange={(v) => setMode(v as "phone" | "qr")}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="phone">
            <Smartphone className="size-4" />
            Số điện thoại
          </TabsTrigger>
          <TabsTrigger
            value="qr"
            onClick={() =>
              !started &&
              api("/api/setup/tg/qr", { method: "POST" })
                .then(() => setStarted(true))
                .catch((e) => setErr(errMsg(e)))
            }
          >
            <QrCode className="size-4" />
            Mã QR
          </TabsTrigger>
        </TabsList>
        <TabsContent value="phone" className="mt-4 space-y-4">
          {(state === "none" ||
            state === "phone" ||
            state === "qr" ||
            state === "qr_ready") && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                call(() =>
                  api("/api/setup/tg/phone", { form: { phone: phone.trim() } }),
                );
              }}
              className="space-y-4"
            >
              <F
                id="phone"
                label="Số điện thoại (kèm mã quốc gia)"
                value={phone}
                onChange={setPhone}
                placeholder="+84901234567"
                inputMode="tel"
                autoFocus
              />
              <Button className="w-full" disabled={busy || phone.length < 6}>
                {busy && <Loader2 className="animate-spin" />}Gửi mã xác nhận
              </Button>
            </form>
          )}{" "}
          {(state === "code" || state === "code_error") && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                call(() =>
                  api("/api/setup/tg/code", { form: { code: code.trim() } }),
                );
              }}
              className="space-y-4"
            >
              <p className="text-sm text-muted-foreground">
                Nhập mã Telegram vừa gửi tới ứng dụng của bạn.
              </p>
              <F
                id="code"
                label="Mã xác nhận"
                value={code}
                onChange={setCode}
                inputMode="numeric"
                autoFocus
                autoComplete="one-time-code"
              />
              <Button className="w-full" disabled={busy || !code}>
                {busy && <Loader2 className="animate-spin" />}Xác nhận
              </Button>
            </form>
          )}{" "}
          {(state === "password" || state === "password_error") && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                call(() =>
                  api("/api/setup/tg/password", { form: { password: pw } }),
                );
              }}
              className="space-y-4"
            >
              <p className="text-sm text-muted-foreground">
                Tài khoản bật xác minh 2 bước. Nhập mật khẩu 2FA.
              </p>
              <F
                id="pw"
                label="Mật khẩu 2FA"
                type="password"
                value={pw}
                onChange={setPw}
                autoFocus
              />
              <Button className="w-full" disabled={busy || !pw}>
                {busy && <Loader2 className="animate-spin" />}Xác nhận
              </Button>
            </form>
          )}{" "}
          {state === "verifying" && (
            <Wait text="Đang xác minh với Telegram…" />
          )}{" "}
        </TabsContent>
        <TabsContent value="qr" className="mt-4">
          {state === "password" || state === "password_error" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                call(() =>
                  api("/api/setup/tg/password", { form: { password: pw } }),
                );
              }}
              className="space-y-4"
            >
              <F
                id="pw2"
                label="Mật khẩu 2FA"
                type="password"
                value={pw}
                onChange={setPw}
                autoFocus
              />
              <Button className="w-full" disabled={busy || !pw}>
                Xác nhận
              </Button>
            </form>
          ) : st.qr_url ? (
            <div className="flex flex-col items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}{" "}
              <img
                key={qrKey}
                src={`${API}/api/setup/tg/qr/image?t=${qrKey}`}
                alt="QR đăng nhập Telegram"
                className="size-52 rounded-lg bg-white p-2"
              />
              <p className="text-center text-xs text-muted-foreground">
                Telegram → Cài đặt → Thiết bị → Liên kết thiết bị máy tính, rồi
                quét mã.
              </p>
            </div>
          ) : (
            <Wait text="Đang tạo mã QR…" />
          )}{" "}
        </TabsContent>
      </Tabs>
      {(err || serr) && <Err msg={err || serr} />}{" "}
      <Button
        variant="ghost"
        size="sm"
        className="w-full text-muted-foreground"
        onClick={() =>
          api("/api/setup/tg/cancel", { method: "POST" })
            .then(poll)
            .catch(() => {})
        }
      >
        Huỷ phiên đăng nhập
      </Button>
    </div>
  );
}
const Wait = ({ text }: { text: string }) => (
  <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
    <Loader2 className="size-4 animate-spin" />
    {text}
  </div>
);
