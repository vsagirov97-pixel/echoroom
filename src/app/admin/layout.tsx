import type { Metadata, Viewport } from "next";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "Админка", template: "%s · Админка EchoRoom" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f4eee4", colorScheme: "light" };

/** Separate root layout: the admin panel is Russian-only and has no public header/footer. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className="min-h-dvh bg-canvas">{children}</body>
    </html>
  );
}
