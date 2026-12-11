"use client";
import * as React from "react";
import { ThemeProvider } from "next-themes";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { queryClient } from "@/lib/query-client";
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={250}>{children}</TooltipProvider>
        <Toaster
          position="bottom-center"
          theme="system"
          toastOptions={{
            classNames: {
              toast: "!bg-popover !text-popover-foreground !border-border",
            },
          }}
        />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
