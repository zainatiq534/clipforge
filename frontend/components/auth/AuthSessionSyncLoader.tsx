"use client";

import dynamic from "next/dynamic";

const AuthSessionSync = dynamic(
  () =>
    import("@/components/auth/AuthSessionSync").then((m) => m.AuthSessionSync),
  { ssr: false },
);

/** Load Firebase session sync after paint so marketing compiles stay smaller. */
export function AuthSessionSyncLoader() {
  return <AuthSessionSync />;
}
