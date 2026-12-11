import { Cloud } from "lucide-react";
import { cn } from "@/lib/utils";
export function Logo({
  className,
  text = true,
}: {
  className?: string;
  text?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-semibold tracking-tight",
        className,
      )}
    >
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
        <Cloud className="size-[18px]" />
      </span>
      {text && <span>TeleCloud</span>}{" "}
    </span>
  );
}
