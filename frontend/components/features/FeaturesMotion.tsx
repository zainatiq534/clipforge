import type { ReactNode } from "react";

export type FeaturesMotionDirection = "up" | "left" | "right" | "scale" | "fade";

type FeaturesMotionProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  direction?: FeaturesMotionDirection;
};

/** Instant mount — features sections paint without scroll animation lag. */
export function FeaturesMotion({ children, className }: FeaturesMotionProps) {
  if (className) return <div className={className}>{children}</div>;
  return <>{children}</>;
}

export function FeaturesMotionItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  if (className) return <div className={className}>{children}</div>;
  return <>{children}</>;
}
