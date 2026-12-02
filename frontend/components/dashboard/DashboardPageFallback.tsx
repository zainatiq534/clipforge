/** Tiny instant fallback while a dashboard page chunk loads. */
export function DashboardPageFallback() {
  return (
    <div className="flex min-h-[32vh] w-full items-center justify-center">
      <div
        className="h-8 w-8 animate-pulse rounded-full bg-[#ddd6fe]"
        aria-hidden
      />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
