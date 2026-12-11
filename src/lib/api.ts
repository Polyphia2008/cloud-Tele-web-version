// Client gọi backend TeleCloud (Go) qua proxy cùng origin: /tc/* -> BACKEND_URL/*
// Auth: cookie session_token (HttpOnly, do backend set). CSRF: double-submit cookie `csrf_token` + header X-CSRF-Token.
export const API = "/tc";
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
    public retryAfter = 0,
    public data?: unknown,
  ) {
    super(message || code);
  }
}
function uuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto)
    return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 3) | 8).toString(16);
  });
}
/** Backend chỉ so sánh header với cookie nên ta tự sinh cookie nếu chưa có (không cần gọi trang HTML để lấy). */ export function csrfToken(): string {
  if (typeof document === "undefined") return "";
  const m = document.cookie.match(/(?:^|; )csrf_token=([^;]+)/);
  if (m) return decodeURIComponent(m[1]);
  const t = uuid();
  document.cookie = `csrf_token=${t}; path=/; max-age=604800; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  return t;
}
type FormValues = Record<string, string | number | boolean | undefined | null>;
export interface ReqOpts {
  method?: string;
  json?: unknown;
  form?: FormValues;
  body?: BodyInit;
  headers?: HeadersInit;
  signal?: AbortSignal;
  basic?: { user: string; pass: string };
}
export async function parseResponse<T>(res: Response): Promise<T> {
  const ct = res.headers.get("content-type") || "";
  const isJson = ct.includes("json");
  const data: any = isJson ? await res.json().catch(() => null) : null; // Backend chuyển hướng HTML (vd. /login) khi chưa đăng nhập / chưa sẵn sàng
  if (!isJson && (res.redirected || ct.includes("html")))
    throw new ApiError(res.status === 200 ? 401 : res.status, "unauthorized");
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.error ?? `http_${res.status}`,
      data?.message ?? data?.error,
      Number(res.headers.get("Retry-After")) || 0,
      data,
    );
  }
  return data as T;
}
export async function api<T = any>(path: string, o: ReqOpts = {}): Promise<T> {
  const method = (
    o.method ?? (o.json !== undefined || o.form || o.body ? "POST" : "GET")
  ).toUpperCase();
  const headers = new Headers(o.headers);
  let body: BodyInit | undefined = o.body;
  if (o.json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(o.json);
  } else if (o.form) {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(o.form))
      if (v !== undefined && v !== null) p.set(k, String(v));
    body = p;
  }
  if (method !== "GET" && method !== "HEAD")
    headers.set("X-CSRF-Token", csrfToken());
  if (o.basic)
    headers.set(
      "Authorization",
      "Basic " +
        btoa(unescape(encodeURIComponent(`${o.basic.user}:${o.basic.pass}`))),
    );
  let res: Response;
  try {
    res = await fetch(API + path, {
      method,
      headers,
      body,
      signal: o.signal,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch (e: any) {
    if (e?.name === "AbortError") throw e;
    throw new ApiError(0, "network_error", "Không kết nối được máy chủ");
  }
  return parseResponse<T>(res);
}
/** Gọi route handler của chính Next (không qua proxy), vd /api/bootstrap */ export async function local<
  T = any,
>(path: string): Promise<T> {
  const res = await fetch(path, {
    cache: "no-store",
    credentials: "same-origin",
  });
  return parseResponse<T>(res);
}
export const url = {
  stream: (id: number, name?: string) =>
    `${API}/api/files/${id}/stream${name ? "/" + encodeURIComponent(name) : ""}`,
  thumb: (id: number) => `${API}/api/files/${id}/thumb`,
  download: (id: number) => `${API}/download/${id}`,
  downloadFolder: (id: number) => `${API}/download/folder/${id}`,
  shareStream: (t: string) => `${API}/s/${t}/stream`,
  shareThumb: (t: string) => `${API}/s/${t}/thumb`,
  shareFileStream: (t: string, id: number, name?: string) =>
    `${API}/s/${t}/file/${id}/stream${name ? "/" + encodeURIComponent(name) : ""}`,
  shareFileDl: (t: string, id: number) => `${API}/s/${t}/file/${id}/dl`,
  shareFileThumb: (t: string, id: number) => `${API}/s/${t}/file/${id}/thumb`,
  sharePage: (t: string) =>
    (typeof location !== "undefined" ? location.origin : "") + `/s/${t}`,
  direct: (t: string) =>
    (typeof location !== "undefined" ? location.origin : "") + `${API}/dl/${t}`,
};
const MESSAGES: Record<string, string> = {
  unauthorized: "Sai tên đăng nhập hoặc mật khẩu",
  too_many_requests: "Thử quá nhiều lần, vui lòng đợi 15 phút",
  ip_blocked: "IP đã bị khoá tạm thời do nhập sai nhiều lần",
  incorrect_old_password: "Mật khẩu cũ không đúng",
  incorrect_password: "Mật khẩu không đúng",
  forbidden: "Bạn không có quyền thực hiện thao tác này",
  admin_forbidden_child_path:
    "Quản trị viên không thể thao tác trong thư mục của tài khoản con",
  folder_collides_child: "Tên trùng với một tài khoản con",
  filename_collides_child: "Tên tệp trùng với một tài khoản con",
  invalid_filename: "Tên tệp không hợp lệ",
  invalid_size: "Không hỗ trợ tệp rỗng (0 byte)",
  chunked_upload_unavailable: "Máy chủ chưa bật tải lên theo phần",
  telegram_not_ready: "Telegram chưa sẵn sàng, đang thử lại…",
  err_userbot_not_authorized: "Tài khoản Telegram (userbot) chưa được ủy quyền",
  err_forbidden_url: "Địa chỉ URL bị chặn (mạng nội bộ)",
  forbidden_url: "Địa chỉ URL bị chặn (mạng nội bộ)",
  invalid_url: "URL không hợp lệ",
  url_required: "Vui lòng nhập URL",
  folder_not_found: "Không tìm thấy thư mục đích",
  username_exists: "Tên người dùng đã tồn tại",
  invalid_username_format:
    "Tên chỉ gồm chữ, số, dấu chấm, gạch dưới và gạch ngang",
  folder_exists: "Đã có thư mục trùng tên ở thư mục gốc",
  too_many_sessions:
    "Đang có quá nhiều phiên tải lên, hãy hoàn tất hoặc huỷ bớt",
  file_too_large: "Tệp quá lớn",
  ADMIN_DISABLED: "Quản trị viên đã tắt tính năng này",
  SESSION_EXPIRED: "Phiên đăng nhập Telegram đã hết hạn, hãy thử lại",
  network_error: "Không kết nối được máy chủ",
  torrent_disabled: "Máy chủ chưa bật Torrent (aria2c)",
  err_invalid_telegram_user_id: "Telegram User ID phải là số",
  err_telegram_user_id_exists:
    "Telegram User ID đã được tài khoản khác sử dụng",
};
export function errMsg(e: unknown): string {
  if (e instanceof ApiError)
    return (
      MESSAGES[e.code] ??
      (e.message && e.message !== e.code
        ? e.message
        : `Lỗi ${e.status || ""} ${e.code}`.trim())
    );
  if (e instanceof Error) return e.message;
  return "Đã xảy ra lỗi";
}
