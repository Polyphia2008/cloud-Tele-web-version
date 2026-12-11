import { toast } from "sonner";
import { api, errMsg } from "./api";
import { invalidateFiles } from "./query-client";
import type { FileItem } from "./types";
import { folderPath } from "./format";
async function guard<T>(
  fn: () => Promise<T>,
  ok?: string,
): Promise<T | undefined> {
  try {
    const r = await fn();
    if (ok) toast.success(ok);
    invalidateFiles();
    return r;
  } catch (e) {
    toast.error(errMsg(e));
  }
}
export const createFolder = (path: string, name: string) =>
  guard(() => api("/api/folders", { form: { path, name } }), "Đã tạo thư mục");
export const renameItem = (id: number, newName: string) =>
  guard(
    () =>
      api(`/api/files/${id}/rename`, {
        method: "PUT",
        form: { new_name: newName },
      }),
    "Đã đổi tên",
  );
export const trashItems = async (items: FileItem[]) => {
  let n = 0;
  for (const f of items)
    if (await guard(() => api(`/api/files/${f.id}`, { method: "DELETE" }))) n++;
  if (n) toast.success(`Đã chuyển ${n} mục vào thùng rác`);
};
export const restoreItems = async (items: FileItem[]) => {
  let n = 0;
  for (const f of items)
    if (
      await guard(() => api(`/api/files/${f.id}/restore`, { method: "POST" }))
    )
      n++;
  if (n) toast.success(`Đã khôi phục ${n} mục`);
};
export const purgeItems = async (items: FileItem[]) => {
  let n = 0;
  for (const f of items)
    if (
      await guard(() =>
        api(`/api/files/${f.id}/permanent`, { method: "DELETE" }),
      )
    )
      n++;
  if (n) toast.success(`Đã xoá vĩnh viễn ${n} mục`);
};
export const emptyTrash = () =>
  guard(() => api("/api/trash", { method: "DELETE" }), "Đã dọn thùng rác");
export const pasteItems = (
  action: "copy" | "move",
  ids: number[],
  destination: string,
) =>
  guard(
    () =>
      api("/api/actions/paste", {
        json: { action, item_ids: ids, destination },
      }),
    action === "copy" ? "Đã sao chép" : "Đã di chuyển",
  );
export const shareItem = (id: number, password?: string) =>
  api<{ share_token: string; direct_token?: string }>(
    `/api/files/${id}/share`,
    { form: { password } },
  ).then((r) => (invalidateFiles(), r));
export const revokeShare = (id: number) =>
  guard(
    () => api(`/api/files/${id}/share`, { method: "DELETE" }),
    "Đã huỷ chia sẻ",
  );
export const remoteUpload = async (url: string, path: string) => {
  const task_id = crypto.randomUUID?.() ?? String(Date.now());
  const r = await api<{ status: string; task_id?: string }>(
    "/api/remote-upload",
    { form: { url, path, task_id } },
  );
  return { id: r.task_id || task_id, ...r };
};
export { folderPath };
