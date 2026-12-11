"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ServerOff } from "lucide-react";
import { useBootstrap } from "@/hooks/use-data";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
export default function Gate() {
  const r = useRouter();
  const q = useBootstrap();
  const st = q.data?.state;
  useEffect(() => {
    if (st === "setup") r.replace("/setup");
    else if (st === "login") r.replace("/login");
    else if (st === "app") r.replace("/files");
  }, [st, r]);
  const offline = st === "offline" || q.isError;
  return (
    <main className="bg-glow grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-4 text-center">
        <Logo className="text-xl" />
        {offline ? (
          <>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <ServerOff className="size-4" />
              Không kết nối được backend TeleCloud
            </p>
            <Button variant="outline" size="sm" onClick={() => q.refetch()}>
              Thử lại
            </Button>
          </>
        ) : (
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        )}{" "}
      </div>
    </main>
  );
}
