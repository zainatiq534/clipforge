import type { Metadata } from "next";
import { AuthSessionSyncLoader } from "@/components/auth/AuthSessionSyncLoader";
import { HashScroll } from "@/components/layout/HashScroll";
import { SiteShell } from "@/components/layout/SiteShell";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClipForge — Turn Long Videos Into Viral-Ready Clips",
  description:
    "Upload long videos and let ClipForge create 5–10 engaging, captioned, vertical clips for TikTok, Instagram Reels, and YouTube Shorts.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="auto" className="h-full antialiased">
      <body className="min-h-dvh bg-background font-sans text-foreground">
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@400..700&family=Outfit:wght@100..900&family=Plus+Jakarta+Sans:wght@200..800&display=swap"
          rel="stylesheet"
        />
        <ToastProvider>
          <AuthSessionSyncLoader />
          <HashScroll />
          <SiteShell>{children}</SiteShell>
        </ToastProvider>
      </body>
    </html>
  );
}
