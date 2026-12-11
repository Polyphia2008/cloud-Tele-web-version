"use client";
import { useQuery } from "@tanstack/react-query";
import { api, local } from "@/lib/api";
import type { Bootstrap, FilesResponse, SessionInfo } from "@/lib/types";
export const useBootstrap = () =>
  useQuery({
    queryKey: ["bootstrap"],
    queryFn: () => local<Bootstrap>("/api/bootstrap"),
    staleTime: 0,
    retry: false,
  });
export const useSession = (enabled = true) =>
  useQuery({
    queryKey: ["session"],
    queryFn: () => local<SessionInfo>("/api/session"),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
export const useFiles = (path: string) =>
  useQuery({
    queryKey: ["files", "list", path],
    queryFn: () =>
      api<FilesResponse>(`/api/files?path=${encodeURIComponent(path)}`),
    placeholderData: (p) => p,
  });
export const useTrash = () =>
  useQuery({
    queryKey: ["files", "trash"],
    queryFn: () => api<{ files: FilesResponse["files"] }>("/api/trash"),
  });
export const useShares = () =>
  useQuery({
    queryKey: ["files", "shares"],
    queryFn: () => api<{ files: FilesResponse["files"] }>("/api/shares"),
  });
