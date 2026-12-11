"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useBootstrap, useSession } from "@/hooks/use-data";
import { useRealtime } from "@/hooks/use-realtime";
import { Shell } from "@/components/app/shell";
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const r = useRouter();
  const b = useBootstrap();
  const st = b.data?.state;
  const s = useSession(st === "app");
  useRealtime(st === "app");
  useEffect(() => {
    if (st === "setup") r.replace("/setup");
    else if (st === "login") r.replace("/login");
  }, [st, r]);
  if (st !== "app" || !s.data)
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  return (
    <Shell session={s.data} version={b.data?.version}>
      {children}
    </Shell>
  );
}
