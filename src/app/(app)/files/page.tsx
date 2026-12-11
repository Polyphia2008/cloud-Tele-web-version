import { Suspense } from "react";
import { FileBrowser } from "@/components/files/browser";
export const metadata = { title: "Tệp của tôi" };
export default function FilesPage() {
  return (
    <Suspense>
      <FileBrowser />
    </Suspense>
  );
}
