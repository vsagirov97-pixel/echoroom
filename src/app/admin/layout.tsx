import type { Metadata, Viewport } from "next";
import "../globals.css";
import { getSettings } from "@/lib/server/content";

export async function generateMetadata(): Promise<Metadata> {
  const { siteName } = await getSettings();
  return {
    title: { default: `Админка · ${siteName}`, template: `%s · Админка ${siteName}` },
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = { themeColor: "#f4eee4", colorScheme: "light" };

/** Separate root layout: the admin panel is Russian-only and has no public header/footer. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className="min-h-dvh bg-canvas">{children}</body>
    </html>
  );
}
