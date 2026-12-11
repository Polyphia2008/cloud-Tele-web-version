import {
  Archive,
  File,
  FileAudio,
  FileCode,
  FileImage,
  FileText,
  FileVideo,
  Folder,
  Presentation,
  Sheet,
  FileType,
} from "lucide-react";
import type { FileKind } from "@/lib/format";
import { cn } from "@/lib/utils";
const MAP: Record<
  FileKind,
  { icon: React.ComponentType<{ className?: string }>; cls: string }
> = {
  folder: { icon: Folder, cls: "text-sky-400 fill-sky-400/20" },
  image: { icon: FileImage, cls: "text-emerald-400" },
  video: { icon: FileVideo, cls: "text-violet-400" },
  audio: { icon: FileAudio, cls: "text-pink-400" },
  pdf: { icon: FileType, cls: "text-red-400" },
  text: { icon: FileText, cls: "text-zinc-300" },
  code: { icon: FileCode, cls: "text-amber-400" },
  archive: { icon: Archive, cls: "text-orange-400" },
  doc: { icon: FileText, cls: "text-blue-400" },
  sheet: { icon: Sheet, cls: "text-green-400" },
  slide: { icon: Presentation, cls: "text-orange-300" },
  other: { icon: File, cls: "text-muted-foreground" },
};
export function FileIcon({
  kind,
  className,
}: {
  kind: FileKind;
  className?: string;
}) {
  const m = MAP[kind];
  return <m.icon className={cn("size-5 shrink-0", m.cls, className)} />;
}
