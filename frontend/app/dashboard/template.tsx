import type { ReactNode } from "react";

/**
 * Pass-through template — no enter animation remount delay on sidebar clicks.
 * (App Router templates remount every navigation; animating here felt like lag.)
 */
export default function DashboardTemplate({
  children,
}: {
  children: ReactNode;
}) {
  return <>{children}</>;
}
