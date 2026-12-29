import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Kept for call-site compatibility — ignored (no enter animation). */
  delay?: number;
  from?: "up" | "left" | "right" | "none";
  immediate?: boolean;
};

/** Instant mount — marketing sections paint without Framer Motion delay. */
export function Reveal({ children, className }: RevealProps) {
  if (className) return <div className={cn(className)}>{children}</div>;
  return <>{children}</>;
}

type StaggerProps = {
  children: ReactNode;
  className?: string;
  stagger?: number;
};

export function Stagger({ children, className }: StaggerProps) {
  if (className) return <div className={cn(className)}>{children}</div>;
  return <>{children}</>;
}

export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
  from?: RevealProps["from"];
}) {
  if (className) return <div className={cn(className)}>{children}</div>;
  return <>{children}</>;
}
