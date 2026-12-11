export interface FileItem {
  id: number;
  filename: string;
  path: string;
  size: number;
  mime_type: string | null;
  share_token: string | null;
  is_folder: boolean;
  created_at: string;
  deleted_at?: string | null;
  share_views: number;
  share_downloads: number;
  direct_token?: string;
  has_thumb: boolean;
  has_share_password: boolean;
  owner?: string;
}
export interface FilesResponse {
  files: FileItem[];
  storage_used: number;
}
export interface Bootstrap {
  state: "setup" | "login" | "app" | "offline";
  adminExists: boolean;
  loggedIn: boolean;
  ready: boolean;
  authorized: boolean;
  running: boolean;
  version?: string;
  storageTotal?: number;
  storageFree?: number;
}
export interface SessionInfo {
  isAdmin: boolean;
  username: string;
  storageUsed: number;
  webdavEnabled: boolean;
  webdavUser: string;
  uploadApiEnabled: boolean;
  uploadApiKey: string;
  globalWebdavEnabled: boolean;
  globalApiEnabled: boolean;
  s3Enabled: boolean;
  s3AccessKey: string;
  s3SecretKey: string;
  globalS3Enabled: boolean;
  forceChange: boolean;
  logGroupId: string;
  botTokens: string[];
  botStatuses: Record<string, unknown>;
  telegramUserId: string;
  botPoolUploadFolder: string;
}
export interface TaskInfo {
  id: string;
  status: string; // processing | downloading | telegram | uploading_to_server | done | error | cancelled
  phase?: string;
  progress: number;
  filename?: string;
  message?: string;
  size?: number;
  uploaded?: number;
  speed?: number;
  eta?: number;
  updatedAt: number;
}
export interface ShareMeta {
  kind: "file" | "folder" | "password" | "error";
  token: string;
  filename?: string;
  id?: number;
  size?: number;
  hasThumb?: boolean;
  createdAt?: string;
  views?: number;
  downloads?: number;
  message?: string;
}
