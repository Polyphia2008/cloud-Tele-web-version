"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  FolderOpen,
  HardDrive,
  LogOut,
  Menu,
  Moon,
  Settings,
  Share2,
  Sun,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import { queryClient } from "@/lib/query-client";
import type { SessionInfo } from "@/lib/types";
import { useUI } from "@/stores/ui";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TransfersPanel } from "@/components/app/transfers-panel";
import { useBootstrap } from "@/hooks/use-data";
import { cn } from "@/lib/utils";
const NAV = [
  { href: "/files", label: "Tệp của tôi", icon: FolderOpen },
  { href: "/shares", label: "Đã chia sẻ", icon: Share2 },
  { href: "/trash", label: "Thùng rác", icon: Trash2 },
  { href: "/settings", label: "Cài đặt", icon: Settings },
];
function Sidebar({
  session,
  version,
  onNav,
}: {
  session: SessionInfo;
  version?: string;
  onNav?: () => void;
}) {
  const path = usePathname();
  const b = useBootstrap();
  const total = b.data?.storageTotal || 0;
  const free = b.data?.storageFree || 0;
  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <div className="px-2 pt-1">
        <Logo />
      </div>
      <nav className="flex flex-col gap-1">
        {NAV.map((n) => {
          const active = path === n.href || path.startsWith(n.href + "/");
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={onNav}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
              )}
            >
              <n.icon className="size-4" /> {n.label}{" "}
            </Link>
          );
        })}{" "}
      </nav>
      <div className="mt-auto space-y-2 rounded-lg border bg-card/50 p-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <HardDrive className="size-3.5" />
          Dung lượng đã dùng
        </div>
        <div className="text-lg font-semibold tracking-tight">
          {formatBytes(session.storageUsed)}
        </div>
        {total > 0 && (
          <>
            <Progress
              value={Math.min(100, ((total - free) / total) * 100)}
              className="h-1.5"
            />
            <p className="text-xs text-muted-foreground">
              Ổ đĩa máy chủ trống {formatBytes(free)} / {formatBytes(total)}
            </p>
          </>
        )}{" "}
        <p className="text-[11px] text-muted-foreground/70">
          Lưu trữ trên Telegram · không giới hạn
        </p>
      </div>
      {version && (
        <p className="px-2 text-[11px] text-muted-foreground/60">
          Backend v{version}
        </p>
      )}{" "}
    </div>
  );
}
export function Shell({
  session,
  version,
  children,
}: {
  session: SessionInfo;
  version?: string;
  children: React.ReactNode;
}) {
  const r = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { mobileNav, setMobileNav } = useUI();
  async function logout() {
    await api("/logout", { method: "POST" }).catch(() => {});
    queryClient.clear();
    r.replace("/login");
  }
  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <aside className="hidden w-60 shrink-0 border-r bg-sidebar md:block">
        <Sidebar session={session} version={version} />
      </aside>
      <Sheet open={mobileNav} onOpenChange={setMobileNav}>
        <SheetContent side="left" className="w-64 p-0">
          <SheetTitle className="sr-only">Điều hướng</SheetTitle>
          <SheetDescription className="sr-only">Menu chính</SheetDescription>
          <Sidebar
            session={session}
            version={version}
            onNav={() => setMobileNav(false)}
          />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 md:px-5">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileNav(true)}
            aria-label="Mở menu"
          >
            <Menu />
          </Button>
          <div
            id="header-slot"
            className="flex min-w-0 flex-1 items-center gap-2"
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
            aria-label="Đổi giao diện"
          >
            <Sun className="hidden dark:block" />
            <Moon className="dark:hidden" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full"
                aria-label="Tài khoản"
              >
                <Avatar className="size-8">
                  <AvatarFallback className="text-xs uppercase">
                    {session.username.slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel className="font-normal">
                <div className="truncate text-sm font-medium">
                  {session.username}
                </div>
                <div className="text-xs text-muted-foreground">
                  {session.isAdmin ? "Quản trị viên" : "Thành viên"}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => r.push("/settings")}>
                <Settings />
                Cài đặt
              </DropdownMenuItem>
              <DropdownMenuItem onClick={logout}>
                <LogOut />
                Đăng xuất
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className="min-h-0 flex-1 overflow-hidden">{children}</main>
      </div>
      <TransfersPanel />
    </div>
  );
}
