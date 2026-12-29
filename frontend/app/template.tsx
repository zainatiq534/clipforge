import type { ReactNode } from "react";

/** Pass-through — route enter animations made every click feel delayed. */
export default function RootTemplate({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
