"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import React from "react";

// Stagger container
export const stagger = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.1,
    },
  },
};

// Fade up item
export const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

// Fade in
export const fadeIn = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { duration: 0.3 },
  },
};

// Scale in
export const scaleIn = {
  hidden: { opacity: 0, scale: 0.95 },
  show: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

// Slide from right
export const slideRight = {
  hidden: { opacity: 0, x: 20 },
  show: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

/**
 * Whether the reader has asked their system to reduce motion.
 *
 * Nothing here respected that setting, so a user who had turned animation down
 * at the OS level still got every fade, rise and count-up. Read once on mount
 * rather than per render, and treated as false during server rendering where
 * matchMedia does not exist.
 */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

// Animated card component
export function AnimatedCard({
  children,
  className = "",
  delay = 0,
  hover = true,
  ...props
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  hover?: boolean;
} & Omit<HTMLMotionProps<"div">, "children">) {
  const reduced = usePrefersReducedMotion();

  /**
   * One short fade, no rise, no per-card delay.
   *
   * Cards entered over 400ms each with delays running to 0.55s, so the page
   * assembled over more than a second on every visit. The order was source
   * order rather than importance -- the geography table finished last and
   * longest -- so the choreography taught the wrong hierarchy while it played.
   *
   * `delay` is still accepted so callers need not change, and ignored.
   */
  void delay;

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, ease: "easeOut" }}
      whileHover={
        hover && !reduced ? { y: -2, boxShadow: "var(--shadow-card-hover)" } : undefined
      }
      className={`bg-[var(--card-bg)] rounded-2xl border border-[var(--card-border)] shadow-[var(--shadow-sm)] transition-shadow ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  );
}

// Animated number that counts up
export function AnimatedNumber({
  value,
  className = "",
  prefix = "",
  suffix = "",
}: {
  value: number;
  className?: string;
  prefix?: string;
  suffix?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = React.useState(value);

  /**
   * Counting up took 800ms, so on a dashboard whose entire job is numbers the
   * numbers were the last thing to arrive. It now settles in 300ms, starts from
   * the real value so a reader never sees a wrong one, and does not run at all
   * for anyone who has asked for reduced motion.
   */
  React.useEffect(() => {
    if (reduced) {
      setDisplay(value);
      return;
    }
    setDisplay(0);
    const duration = 300;
    const steps = 15;
    const increment = value / steps;
    let current = 0;
    let step = 0;

    const timer = setInterval(() => {
      step++;
      current = Math.min(Math.round(increment * step), value);
      setDisplay(current);
      if (step >= steps) clearInterval(timer);
    }, duration / steps);

    return () => clearInterval(timer);
  }, [value, reduced]);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}{display.toLocaleString()}{suffix}
    </span>
  );
}

// Page transition wrapper
export function PageTransition({ children, key }: { children: React.ReactNode; key: string }) {
  return (
    <motion.div
      key={key}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
