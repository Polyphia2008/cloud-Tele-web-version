import type { FileItem } from "./types";
export function formatBytes(n: number, digits = 1): string {
  if (!n || n < 0) return "0 B";
  const u = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), u.length - 1);
  const v = n / 1024 ** i;
  return `${i === 0 || v >= 100 ? Math.round(v) : v.toFixed(digits)} ${u[i]}`;
}
export function formatSpeed(n: number) {
  return n > 0 ? `${formatBytes(n)}/s` : "";
}
export function formatEta(sec?: number) {
  if (!sec || sec < 0) return "";
  if (sec < 60) return `${Math.round(sec)}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}p ${Math.round(sec % 60)}s`;
  return `${Math.floor(sec / 3600)}g ${Math.round((sec % 3600) / 60)}p`;
}
const dtf = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});
const df = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" });
export function parseDate(s: string) {
  // "2006-01-02 15:04:05" (không có múi giờ, từ trang share) hoặc RFC3339
  const d = new Date(/^\d{4}-\d\d-\d\d \d/.test(s) ? s.replace(" ", "T") : s);
  return isNaN(d.getTime()) ? null : d;
}
export function formatDateTime(s?: string | null) {
  const d = s ? parseDate(s) : null;
  return d ? dtf.format(d) : "—";
}
export function formatDate(s?: string | null) {
  const d = s ? parseDate(s) : null;
  return d ? df.format(d) : "—";
}
export type FileKind =
  | "folder"
  | "image"
  | "video"
  | "audio"
  | "pdf"
  | "text"
  | "code"
  | "archive"
  | "doc"
  | "sheet"
  | "slide"
  | "other";
const ext = (n: string) =>
  n.includes(".") ? n.split(".").pop()!.toLowerCase() : "";
export { ext };
const CODE = new Set([
  "js",
  "ts",
  "tsx",
  "jsx",
  "json",
  "py",
  "go",
  "rs",
  "java",
  "c",
  "cpp",
  "h",
  "cs",
  "php",
  "rb",
  "sh",
  "yml",
  "yaml",
  "toml",
  "xml",
  "html",
  "css",
  "scss",
  "sql",
  "md",
  "lua",
  "kt",
  "swift",
  "vue",
  "svelte",
  "ini",
  "env",
  "dockerfile",
]);
const ARCH = new Set([
  "zip",
  "rar",
  "7z",
  "tar",
  "gz",
  "bz2",
  "xz",
  "zst",
  "iso",
]);
export function fileKind(f: {
  filename: string;
  mime_type?: string | null;
  is_folder?: boolean;
}): FileKind {
  if (f.is_folder) return "folder";
  const m = (f.mime_type || "").toLowerCase();
  const e = ext(f.filename);
  if (
    m.startsWith("image/") ||
    ["png", "jpg", "jpeg", "gif", "webp", "avif", "svg", "bmp", "ico"].includes(
      e,
    )
  )
    return "image";
  if (
    m.startsWith("video/") ||
    ["mp4", "mkv", "webm", "mov", "avi", "m4v"].includes(e)
  )
    return "video";
  if (
    m.startsWith("audio/") ||
    ["mp3", "wav", "flac", "ogg", "m4a", "aac", "opus"].includes(e)
  )
    return "audio";
  if (m === "application/pdf" || e === "pdf") return "pdf";
  if (CODE.has(e)) return "code";
  if (m.startsWith("text/") || ["txt", "log", "csv", "rtf"].includes(e))
    return "text";
  if (ARCH.has(e) || m.includes("zip") || m.includes("compressed"))
    return "archive";
  if (["doc", "docx", "odt"].includes(e)) return "doc";
  if (["xls", "xlsx", "ods"].includes(e)) return "sheet";
  if (["ppt", "pptx", "odp"].includes(e)) return "slide";
  return "other";
}
export const isPreviewable = (f: FileItem) =>
  ["image", "video", "audio", "pdf", "text", "code"].includes(fileKind(f));
export const joinPath = (a: string, b: string) =>
  a === "/" || a === "" ? "/" + b : a.replace(/\/$/, "") + "/" + b;
export const folderPath = (f: FileItem) => joinPath(f.path, f.filename);
export function normPath(p?: string | null) {
  if (!p) return "/";
  const s = "/" + p.split("/").filter(Boolean).join("/");
  return s;
}
export function breadcrumbs(path: string) {
  const parts = normPath(path).split("/").filter(Boolean);
  return parts.map((name, i) => ({
    name,
    path: "/" + parts.slice(0, i + 1).join("/"),
  }));
}
export function sortItems(
  items: FileItem[],
  key: "name" | "size" | "date" | "type",
  dir: "asc" | "desc",
) {
  const m = dir === "asc" ? 1 : -1;
  return [...items].sort((a, b) => {
    if (a.is_folder !== b.is_folder) return a.is_folder ? -1 : 1;
    let r = 0;
    if (key === "name")
      r = a.filename.localeCompare(b.filename, "vi", {
        numeric: true,
        sensitivity: "base",
      });
    else if (key === "size") r = a.size - b.size;
    else if (key === "date")
      r = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    else
      r =
        ext(a.filename).localeCompare(ext(b.filename)) ||
        a.filename.localeCompare(b.filename, "vi");
    return r * m;
  });
}
export async function copyText(t: string) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = t;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}
