"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  motion,
  useInView,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import { cn } from "@/lib/cn";

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Delay in seconds before this item animates */
  delay?: number;
  /** Slight horizontal drift instead of pure fade-up */
  from?: "up" | "left" | "right" | "none";
  /** Animate on first mount (hero) instead of on scroll */
  immediate?: boolean;
};

const ease = [0.22, 1, 0.36, 1] as const;

function makeVariants(from: RevealProps["from"], reduced: boolean): Variants {
  if (reduced) {
    return { hidden: { opacity: 1 }, show: { opacity: 1 } };
  }

  const offset =
    from === "left"
      ? { x: -18, y: 0 }
      : from === "right"
        ? { x: 18, y: 0 }
        : from === "none"
          ? { x: 0, y: 0 }
          : { x: 0, y: 18 };

  return {
    hidden: { opacity: 0, ...offset },
    show: {
      opacity: 1,
      x: 0,
      y: 0,
      transition: { duration: 0.32, ease },
    },
  };
}

/**
 * Soft fade/slide reveal.
 * Uses useInView so hash jumps (e.g. /#pricing) still show content — whileInView
 * alone often misses elements that are already on-screen after navigation.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  from = "up",
  immediate = false,
}: RevealProps) {
  const reduced = useReducedMotion() ?? false;
  const [ready, setReady] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, {
    once: true,
    amount: 0.05,
    margin: "120px 0px 120px 0px",
  });
  const [forceShow, setForceShow] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  // Safety: never leave marketing sections blank after a hash scroll.
  useEffect(() => {
    if (!ready || immediate || reduced) return;
    const t = window.setTimeout(() => setForceShow(true), 700);
    return () => window.clearTimeout(t);
  }, [ready, immediate, reduced]);

  if (!ready || reduced) {
    return <div className={cn(className)}>{children}</div>;
  }

  const variants = makeVariants(from, false);
  const show = immediate || inView || forceShow;

  return (
    <motion.div
      ref={ref}
      className={cn(className)}
      variants={variants}
      initial="hidden"
      animate={show ? "show" : "hidden"}
      transition={{ delay, duration: 0.32, ease }}
    >
      {children}
    </motion.div>
  );
}

type StaggerProps = {
  children: ReactNode;
  className?: string;
  /** Stagger gap between children (seconds) */
  stagger?: number;
};

/** Parent that staggers child Reveal items (or any motion children with variants) */
export function Stagger({ children, className, stagger = 0.045 }: StaggerProps) {
  const reduced = useReducedMotion() ?? false;
  const [ready, setReady] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, {
    once: true,
    amount: 0.02,
    margin: "160px 0px 160px 0px",
  });
  const [forceShow, setForceShow] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready || reduced) return;
    const t = window.setTimeout(() => setForceShow(true), 500);
    return () => window.clearTimeout(t);
  }, [ready, reduced]);

  if (!ready || reduced) {
    return <div className={cn(className)}>{children}</div>;
  }

  const show = inView || forceShow;

  return (
    <motion.div
      ref={ref}
      className={cn(className)}
      initial="hidden"
      animate={show ? "show" : "hidden"}
      variants={{
        hidden: {},
        show: {
          transition: {
            staggerChildren: stagger,
            delayChildren: 0.04,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/** Child item for use inside Stagger */
export function StaggerItem({
  children,
  className,
  from = "up",
}: {
  children: ReactNode;
  className?: string;
  from?: RevealProps["from"];
}) {
  const reduced = useReducedMotion() ?? false;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready || reduced) {
    return <div className={cn(className)}>{children}</div>;
  }

  const variants = makeVariants(from, false);

  return (
    <motion.div className={cn(className)} variants={variants}>
      {children}
    </motion.div>
  );
}
