import { NextRequest, NextResponse } from "next/server";
import { backendFetch, decodeEntities, splitArgs } from "@/lib/server/backend";
export const dynamic = "force-dynamic"; // Thông tin phiên chỉ được backend nhúng vào HTML của trang "/".
// Route này đọc lại thuộc tính x-data="cloudApp(...)" và trả về JSON sạch cho UI React.
export async function GET(req: NextRequest) {
  const cookie = req.headers.get("cookie");
  let res: Response;
  try {
    res = await backendFetch("/", cookie);
  } catch {
    return NextResponse.json({ error: "offline" }, { status: 502 });
  }
  if (res.status >= 300 && res.status < 400)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const html = await res.text();
  const m = html.match(/x-data="cloudApp\(([\s\S]*?)\)"/);
  if (!m) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const a = splitArgs(m[1]);
  const str = (i: number) => {
    const v = a[i] ?? "";
    return v.startsWith("'") ? decodeEntities(v.slice(1, -1)) : v;
  };
  const bool = (i: number) => a[i] === "true";
  let botStatuses: Record<string, unknown> = {};
  try {
    botStatuses = JSON.parse(str(20) || "{}");
  } catch {}
  const botTokens = str(19)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return NextResponse.json({
    isAdmin: bool(1),
    storageUsed: Number(a[2]) || 0,
    webdavEnabled: bool(3),
    webdavUser: str(4),
    username: str(4),
    uploadApiEnabled: bool(6),
    uploadApiKey: str(7),
    globalWebdavEnabled: bool(8),
    globalApiEnabled: bool(9),
    s3Enabled: bool(13),
    s3AccessKey: str(14),
    s3SecretKey: str(15),
    globalS3Enabled: bool(16),
    forceChange: bool(17),
    logGroupId: str(18),
    botTokens,
    botStatuses,
    telegramUserId: str(21),
    botPoolUploadFolder: str(22),
  });
}
