// Engine tải lên theo phiên có thể tiếp tục của TeleCloud (POST /api/uploads, PUT chunks, finalize).
// - SHA-256 từng chunk (X-Chunk-SHA256) + SHA-256 toàn tệp (hash-wasm, chạy cả khi không có crypto.subtle).
// - Song song hoá, retry + backoff, tôn trọng Retry-After, tự chọn kích thước chunk theo tốc độ mạng.
import { api, API, ApiError, csrfToken } from "./api";
import { invalidateFiles } from "./query-client";
import { useTransfers } from "@/stores/transfers";
const MiB = 1024 * 1024;
interface UploadsConfig {
  enabled: boolean;
  threshold_bytes: number;
  chunk_size_bytes: number;
  max_chunk_size_bytes: number;
  min_chunk_size_bytes: number;
  max_parallel_chunks: number;
  target_chunk_seconds: number;
}
interface SessionView {
  id: string;
  state: string;
  total_size: number;
  chunk_size: number;
  total_chunks: number;
  confirmed_ranges: [number, number][];
  parts_stored: number;
  total_parts: number;
  failure_reason?: string;
  file_id?: number;
  final_name?: string;
}
let cfgCache: Promise<UploadsConfig> | null = null;
const getConfig = () =>
  (cfgCache ??= api<UploadsConfig>("/api/uploads/config").catch(
    (e) => ((cfgCache = null), Promise.reject(e)),
  ));
const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((res, rej) => {
    const t = setTimeout(res, ms);
    signal?.addEventListener(
      "abort",
      () => (clearTimeout(t), rej(new DOMException("Aborted", "AbortError"))),
      { once: true },
    );
  });
const toHex = (b: ArrayBuffer) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function sha256Chunk(buf: ArrayBuffer): Promise<string> {
  if (globalThis.crypto?.subtle)
    return toHex(await crypto.subtle.digest("SHA-256", buf));
  const { sha256 } = await import("hash-wasm");
  return sha256(new Uint8Array(buf));
}
function putChunk(
  id: string,
  index: number,
  body: ArrayBuffer,
  sum: string,
  signal: AbortSignal,
  onBytes: (n: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `${API}/api/uploads/${id}/chunks/${index}`);
    xhr.setRequestHeader("X-Chunk-SHA256", sum);
    xhr.setRequestHeader("X-CSRF-Token", csrfToken());
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onBytes(e.loaded);
    xhr.onload = () => {
      let data: any = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 200 && data && typeof data.index === "number")
        return resolve();
      reject(
        new ApiError(
          xhr.status,
          data?.error ?? `http_${xhr.status}`,
          data?.message,
          Number(xhr.getResponseHeader("Retry-After")) || 0,
        ),
      );
    };
    xhr.onerror = () => reject(new ApiError(0, "network_error"));
    xhr.ontimeout = () => reject(new ApiError(0, "network_error"));
    xhr.onabort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}
async function putChunkRetry(
  id: string,
  index: number,
  body: ArrayBuffer,
  sum: string,
  signal: AbortSignal,
  onBytes: (n: number) => void,
) {
  let attempt = 0;
  for (;;) {
    try {
      return await putChunk(id, index, body, sum, signal, onBytes);
    } catch (e) {
      if ((e as any)?.name === "AbortError") throw e;
      onBytes(0);
      const err = e as ApiError;
      const fatal =
        err.status >= 400 &&
        err.status < 500 &&
        ![408, 409, 422, 429].includes(err.status) &&
        err.code !== "chunk_length_mismatch";
      if (fatal || err.code === "chunk_conflict" || ++attempt > 8) throw e;
      const wait = err.retryAfter
        ? err.retryAfter * 1000
        : Math.min(500 * 2 ** attempt, 15_000);
      await sleep(wait, signal);
    }
  }
}
async function measureSpeed(signal: AbortSignal): Promise<number> {
  try {
    const body = new Uint8Array(2 * MiB);
    const t0 = performance.now();
    await fetch(`${API}/api/uploads/probe`, {
      method: "POST",
      body,
      headers: { "X-CSRF-Token": csrfToken() },
      signal,
      credentials: "same-origin",
    });
    return (2 * MiB) / Math.max((performance.now() - t0) / 1000, 0.05);
  } catch (e) {
    if ((e as any)?.name === "AbortError") throw e;
    return 0;
  }
}
const inRanges = (r: [number, number][], i: number) =>
  r.some(([a, b]) => i >= a && i <= b);
export async function uploadFile(
  id: string,
  file: File,
  dest: string,
  signal: AbortSignal,
) {
  const T = useTransfers.getState();
  const cfg = await getConfig();
  if (!cfg.enabled) throw new ApiError(503, "chunked_upload_unavailable");
  if (file.size === 0) throw new ApiError(400, "invalid_size");
  const parallel = Math.max(1, Math.min(cfg.max_parallel_chunks || 3, 4));
  const minC = cfg.min_chunk_size_bytes || MiB;
  const maxC = Math.min(
    cfg.chunk_size_bytes || 32 * MiB,
    cfg.max_chunk_size_bytes || 50 * MiB,
  );
  let chunk = Math.min(maxC, Math.max(minC, file.size));
  if (file.size > 16 * MiB) {
    const speed = await measureSpeed(signal);
    const auto = speed
      ? Math.floor(
          (speed * (cfg.target_chunk_seconds || 40)) / parallel / MiB,
        ) * MiB
      : 16 * MiB;
    chunk = Math.max(Math.min(4 * MiB, maxC), Math.min(maxC, auto));
  }
  let view = await api<SessionView>("/api/uploads", {
    json: {
      filename: file.name,
      path: dest,
      size: file.size,
      mime_type: file.type || "application/octet-stream",
      overwrite: false,
      chunk_size: chunk,
    },
    signal,
  });
  const sessionId = view.id;
  const csz = view.chunk_size; // luôn dùng chunk_size do server trả về
  const total = view.total_chunks;
  const confirmed = view.confirmed_ranges ?? [];
  let cancelled = false;
  signal.addEventListener(
    "abort",
    () => {
      cancelled = true;
      api(`/api/uploads/${sessionId}`, { method: "DELETE" }).catch(() => {});
    },
    { once: true },
  ); // Tiến độ: đã xác nhận + đang bay
  const done = new Set<number>();
  const inflight = new Map<number, number>();
  let confirmedBytes = 0;
  const sizeOf = (i: number) => Math.min(csz, file.size - i * csz);
  for (const [a, b] of confirmed)
    for (let i = a; i <= b; i++) (done.add(i), (confirmedBytes += sizeOf(i)));
  const t0 = performance.now();
  const startBytes = confirmedBytes;
  let lastTick = 0;
  const report = () => {
    const now = performance.now();
    if (now - lastTick < 150) return;
    lastTick = now;
    let loaded = confirmedBytes;
    inflight.forEach((v) => (loaded += v));
    const speed = (loaded - startBytes) / Math.max((now - t0) / 1000, 0.1);
    T.patch(id, {
      status: "uploading",
      loaded,
      speed,
      eta: speed > 0 ? (file.size - loaded) / speed : 0,
    });
  };
  report();
  const { createSHA256 } = await import("hash-wasm");
  const hasher = await createSHA256();
  hasher.init(); // Đọc tuần tự (để băm toàn tệp đúng thứ tự), tải song song có giới hạn.
  const running = new Set<Promise<void>>();
  let failure: unknown = null;
  for (let i = 0; i < total; i++) {
    if (failure) break;
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
    while (running.size >= parallel) await Promise.race(running);
    if (failure) break;
    const buf = await file.slice(i * csz, i * csz + sizeOf(i)).arrayBuffer();
    hasher.update(new Uint8Array(buf));
    if (done.has(i) || inRanges(confirmed, i)) continue;
    const sum = await sha256Chunk(buf);
    const p: Promise<void> = putChunkRetry(
      sessionId,
      i,
      buf,
      sum,
      signal,
      (n) => {
        inflight.set(i, n);
        report();
      },
    )
      .then(() => {
        inflight.delete(i);
        confirmedBytes += buf.byteLength;
        done.add(i);
        report();
      })
      .catch((e) => {
        failure ??= e;
      })
      .finally(() => running.delete(p));
    running.add(p);
  }
  await Promise.all(running);
  if (failure) throw failure;
  if (cancelled) throw new DOMException("Aborted", "AbortError");
  const hash = hasher.digest("hex");
  T.patch(id, {
    status: "processing",
    phase: "finalizing",
    loaded: file.size,
    speed: 0,
    eta: 0,
  });
  view = await api<SessionView>("/api/uploads/" + sessionId + "/finalize", {
    json: { sha256: hash },
    signal,
  }).catch((e) => {
    if (
      e instanceof ApiError &&
      e.status === 409 &&
      e.code === "incomplete_upload"
    )
      throw e;
    throw e;
  });
  for (let n = 0; view.state !== "finalized"; n++) {
    if (view.state === "failed" || view.state === "cancelled")
      throw new ApiError(
        500,
        "upload_failed",
        view.failure_reason || "Tải lên thất bại",
      );
    await sleep(Math.min(700 + n * 150, 2500), signal);
    view = await api<SessionView>("/api/uploads/" + sessionId, { signal });
    T.patch(id, { phase: `telegram ${view.parts_stored}/${view.total_parts}` });
  }
  return view;
} // ---- Hàng đợi: tối đa 2 tệp cùng lúc ----
const controllers = new Map<string, AbortController>();
const queue: { id: string; file: File; dest: string }[] = [];
let active = 0;
const MAX_FILES = 2;
function pump() {
  while (active < MAX_FILES && queue.length) {
    const job = queue.shift()!;
    const T = useTransfers.getState();
    if (T.items[job.id]?.status === "cancelled") continue;
    active++;
    const ac = new AbortController();
    controllers.set(job.id, ac);
    T.patch(job.id, { status: "uploading" });
    uploadFile(job.id, job.file, job.dest, ac.signal)
      .then(() => {
        useTransfers.getState().patch(job.id, {
          status: "done",
          loaded: job.file.size,
          speed: 0,
          eta: 0,
          phase: undefined,
        });
        invalidateFiles();
      })
      .catch((e) => {
        if (e?.name === "AbortError")
          useTransfers.getState().patch(job.id, { status: "cancelled" });
        else {
          const msg =
            e instanceof ApiError
              ? e.code === "invalid_size"
                ? "Không hỗ trợ tệp rỗng (0 byte)"
                : e.message || e.code
              : String(e?.message || e);
          useTransfers
            .getState()
            .patch(job.id, { status: "error", error: msg });
        }
      })
      .finally(() => {
        controllers.delete(job.id);
        active--;
        pump();
      });
  }
}
export function enqueueUploads(files: File[], dest: string) {
  for (const file of files) {
    const id =
      "up_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    useTransfers
      .getState()
      .add({ id, kind: "upload", name: file.name, size: file.size, dest });
    queue.push({ id, file, dest });
  }
  pump();
}
export function cancelTransfer(id: string) {
  const T = useTransfers.getState();
  const it = T.items[id];
  if (!it) return;
  if (it.kind === "upload") {
    controllers.get(id)?.abort();
    if (it.status === "queued") T.patch(id, { status: "cancelled" });
  } else {
    const body = new URLSearchParams({ task_id: id });
    fetch(`${API}/api/cancel_upload`, {
      method: "POST",
      body,
      headers: { "X-CSRF-Token": csrfToken() },
      credentials: "same-origin",
    }).catch(() => {});
    T.patch(id, { status: "cancelled" });
  }
}
