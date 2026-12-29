"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Ensures /#pricing (and other hash links) scroll to the target after Next.js
 * client navigations — native hash scrolling is unreliable with soft routing.
 */
export function HashScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const scrollToHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (!hash) return;
      const el = document.getElementById(hash);
      if (!el) return;
      el.scrollIntoView({ behavior: "auto", block: "start" });
    };

    // After paint / hydration so section layout exists.
    const t1 = window.setTimeout(scrollToHash, 0);
    const t2 = window.setTimeout(scrollToHash, 120);
    const t3 = window.setTimeout(scrollToHash, 400);

    window.addEventListener("hashchange", scrollToHash);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.removeEventListener("hashchange", scrollToHash);
    };
  }, [pathname]);

  return null;
}
