import { Logo } from "@/components/logo";
export function AuthShell({
  title,
  desc,
  children,
  wide,
}: {
  title: string;
  desc?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <main className="bg-glow relative grid min-h-dvh place-items-center px-4 py-10">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-40" />
      <div className={`relative w-full ${wide ? "max-w-lg" : "max-w-sm"}`}>
        <div className="mb-6 flex justify-center">
          <Logo className="text-lg" />
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-xl shadow-black/20">
          <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
          {desc && (
            <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
          )}{" "}
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </main>
  );
}
