import { NextRequest, NextResponse } from "next/server";
import { backendFetch, decodeEntities } from "@/lib/server/backend";
export const dynamic = "force-dynamic"; // Backend chỉ trả metadata của link chia sẻ dưới dạng HTML (Go template). Route này bóc tách thành JSON.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const cookie = req.headers.get("cookie");
  let res: Response;
  try {
    res = await backendFetch(`/s/${encodeURIComponent(token)}`, cookie);
  } catch {
    return NextResponse.json(
      { kind: "error", token, message: "Không kết nối được máy chủ" },
      { status: 502 },
    );
  }
  const html = await res.text();
  const ref = (n: string) =>
    html
      .match(new RegExp(`x-ref="${n}"[^>]*>([\\s\\S]*?)</span>`))?.[1]
      ?.trim();
  const title = decodeEntities(
    html
      .match(/<title>([\s\S]*?)<\/title>/)?.[1]
      ?.replace(/ - TeleCloud( Share)?$/, "") ?? "",
  );
  if (res.status === 404 || html.includes('x-ref="rawMsg"')) {
    const msg = ref("rawMsg");
    return NextResponse.json(
      {
        kind: "error",
        token,
        message: msg
          ? decodeEntities(msg)
          : "Liên kết không tồn tại hoặc đã bị thu hồi.",
      },
      { status: 404 },
    );
  }
  if (html.includes("shareLogin("))
    return NextResponse.json({ kind: "password", token, filename: title });
  const counts = [
    ...html.matchAll(
      /class="font-bold text-slate-(?:800|700) dark:text-slate-(?:200|350)">(\d+)<\/span>/g,
    ),
  ].map((m) => Number(m[1]));
  if (html.includes("shareApp()")) {
    return NextResponse.json({
      kind: "folder",
      token,
      filename: title,
      views: counts[0] ?? 0,
      downloads: counts[1] ?? 0,
    });
  }
  return NextResponse.json({
    kind: "file",
    token,
    filename: decodeEntities(ref("fileName") ?? title),
    id: Number(ref("id")) || 0,
    size: Number(ref("size")) || 0,
    hasThumb: ref("hasThumb") === "true",
    createdAt: ref("rawDate"),
    views: counts[0] ?? 0,
    downloads: counts[1] ?? 0,
  });
}
