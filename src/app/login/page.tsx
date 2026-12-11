"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg } from "@/lib/api";
import { queryClient } from "@/lib/query-client";
import { useBootstrap } from "@/hooks/use-data";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
export default function LoginPage() {
  const r = useRouter();
  const b = useBootstrap();
  const [username, setU] = useState("");
  const [password, setP] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [force, setForce] = useState(false);
  const [np, setNp] = useState("");
  const [np2, setNp2] = useState("");
  useEffect(() => {
    if (b.data?.state === "setup") r.replace("/setup");
    else if (b.data?.state === "app") r.replace("/files");
  }, [b.data?.state, r]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await api<{ status: string }>("/login", {
        form: { username, password },
      });
      if (res.status === "force_password_change") {
        setForce(true);
      } else {
        await queryClient.invalidateQueries();
        r.replace("/files");
      }
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  async function changePass(e: React.FormEvent) {
    e.preventDefault();
    if (np.length < 6) return setErr("Mật khẩu mới tối thiểu 6 ký tự");
    if (np !== np2) return setErr("Mật khẩu nhập lại không khớp");
    setBusy(true);
    setErr("");
    try {
      // Tài khoản bị buộc đổi mật khẩu chưa có phiên: dùng Basic Auth
      await api("/api/settings/password", {
        form: { old_password: password, new_password: np },
        basic: { user: username, pass: password },
      });
      toast.success("Đã đổi mật khẩu, vui lòng đăng nhập lại");
      setForce(false);
      setP("");
      setNp("");
      setNp2("");
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  if (force)
    return (
      <AuthShell
        title="Đặt mật khẩu mới"
        desc="Quản trị viên yêu cầu bạn đổi mật khẩu trước khi tiếp tục."
      >
        <form onSubmit={changePass} className="space-y-4">
          <Field
            id="np"
            label="Mật khẩu mới"
            type="password"
            value={np}
            onChange={setNp}
            autoComplete="new-password"
          />
          <Field
            id="np2"
            label="Nhập lại mật khẩu"
            type="password"
            value={np2}
            onChange={setNp2}
            autoComplete="new-password"
          />
          {err && <p className="text-sm text-destructive">{err}</p>}{" "}
          <Button className="w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}Đổi mật khẩu{" "}
          </Button>
        </form>
      </AuthShell>
    );
  return (
    <AuthShell title="Đăng nhập" desc="Truy cập kho lưu trữ Telegram của bạn.">
      <form onSubmit={submit} className="space-y-4">
        <Field
          id="username"
          label="Tên đăng nhập"
          value={username}
          onChange={setU}
          autoComplete="username"
          autoFocus
        />
        <Field
          id="password"
          label="Mật khẩu"
          type="password"
          value={password}
          onChange={setP}
          autoComplete="current-password"
        />
        {err && <p className="text-sm text-destructive">{err}</p>}{" "}
        <Button className="w-full" disabled={busy || !username || !password}>
          {busy && <Loader2 className="animate-spin" />}Đăng nhập{" "}
        </Button>
      </form>
      {b.data?.version && (
        <p className="mt-5 text-center text-xs text-muted-foreground">
          Backend v{b.data.version}
        </p>
      )}{" "}
    </AuthShell>
  );
}
function Field({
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
