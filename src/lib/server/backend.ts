// Dùng trong route handler (server). Địa chỉ backend đọc lúc runtime.
export const BACKEND = (
  process.env.BACKEND_URL || "http://127.0.0.1:8091"
).replace(/\/$/, "");
export function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) =>
      String.fromCodePoint(parseInt(h, 16)),
    )
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
export async function backendFetch(
  path: string,
  cookie: string | null,
  init: RequestInit = {},
) {
  return fetch(BACKEND + path, {
    ...init,
    redirect: "manual",
    cache: "no-store",
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(init.headers as Record<string, string>),
    },
    signal: AbortSignal.timeout(8000),
  });
}
/** Tách các đối số của cloudApp(...) trong thuộc tính x-data (chuỗi nằm trong '…'). */ export function splitArgs(
  s: string,
): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (const ch of s) {
    if (ch === "'") q = !q;
    if (ch === "," && !q) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim() !== "") out.push(cur.trim());
  return out;
}
