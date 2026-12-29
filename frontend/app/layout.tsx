import type { Metadata } from "next";
import { Caveat, Outfit, Plus_Jakarta_Sans } from "next/font/google";
import { AuthSessionSync } from "@/components/auth/AuthSessionSync";
import { HashScroll } from "@/components/layout/HashScroll";
import { SiteShell } from "@/components/layout/SiteShell";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ClipForge — Turn Long Videos Into Viral-Ready Clips",
  description:
    "Upload long videos and let ClipForge create 5–10 engaging, captioned, vertical clips for TikTok, Instagram Reels, and YouTube Shorts.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="auto"
      className={`${outfit.variable} ${plusJakarta.variable} ${caveat.variable} h-full antialiased`}
    >
      <body className="min-h-dvh bg-background font-sans text-foreground">
        <ToastProvider>
          <AuthSessionSync />
          <HashScroll />
          <SiteShell>{children}</SiteShell>
        </ToastProvider>
      </body>
    </html>
  );
}
