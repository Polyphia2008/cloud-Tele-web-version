import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import "./globals.css";
import { Providers } from "@/components/providers";
export const metadata: Metadata = {
  title: { default: "TeleCloud", template: "%s · TeleCloud" },
  description:
    "Lưu trữ không giới hạn trên Telegram – giao diện web nhanh và mượt cho TeleCloud.",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><rect width='24' height='24' rx='6' fill='black'/><path d='M7 15.5a3.5 3.5 0 0 1 .4-7 4.5 4.5 0 0 1 8.7 1A3 3 0 0 1 16 15.5z' fill='none' stroke='white' stroke-width='1.6' stroke-linejoin='round'/></svg>",
  },
};
export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  width: "device-width",
  initialScale: 1,
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className="dark" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
