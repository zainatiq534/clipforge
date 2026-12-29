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

    window.addEventListener("hashchange", scrollToHash);
    if (!window.location.hash) {
      return () => window.removeEventListener("hashchange", scrollToHash);
    }

    const t1 = window.setTimeout(scrollToHash, 0);
    const t2 = window.setTimeout(scrollToHash, 120);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("hashchange", scrollToHash);
    };
  }, [pathname]);

  return null;
}
