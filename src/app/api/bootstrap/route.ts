import { NextRequest, NextResponse } from "next/server";
import { backendFetch } from "@/lib/server/backend";
export const dynamic = "force-dynamic"; // Xác định trạng thái hệ thống: cần setup / cần đăng nhập / sẵn sàng.
// Backend không có endpoint JSON cho việc này, nên thăm dò /api/system/status và /login (redirect: manual).
export async function GET(req: NextRequest) {
  const cookie = req.headers.get("cookie");
  try {
    const [s, l] = await Promise.all([
      backendFetch("/api/system/status", null),
      backendFetch("/login", cookie),
    ]);
    const st = await s.json().catch(() => ({}) as any);
    let adminExists = true;
    let loggedIn = false;
    if (l.status >= 300 && l.status < 400) {
      const loc = l.headers.get("location") || "";
      if (loc.startsWith("/setup")) adminExists = false;
      else loggedIn = true; // /login -> "/" khi đã có phiên hợp lệ
    }
    const state = !adminExists
      ? "setup"
      : loggedIn
        ? st.ready
          ? "app"
          : "setup"
        : "login";
    return NextResponse.json({
      state,
      adminExists,
      loggedIn,
      ready: !!st.ready,
      authorized: !!st.authorized,
      running: !!st.running,
      version: st.version,
      storageTotal: st.storage_total,
      storageFree: st.storage_free,
    });
  } catch {
    return NextResponse.json({
      state: "offline",
      adminExists: false,
      loggedIn: false,
      ready: false,
      authorized: false,
      running: false,
    });
  }
}
