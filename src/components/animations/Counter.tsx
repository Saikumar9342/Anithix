"use client";

import { useEffect, useRef } from "react";
import { useInView, useSpring, useTransform, motion } from "framer-motion";

interface CounterProps {
  from: number;
  to: number;
  duration?: number;
  delay?: number;
  className?: string;
  prefix?: string;
  suffix?: string;
  format?: (value: number) => string;
}

export function Counter({
  from,
  to,
  duration = 2,
  delay = 0,
  className = "",
  prefix = "",
  suffix = "",
  format = (val) => Math.floor(val).toLocaleString("en-US"),
}: CounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  const springValue = useSpring(from, {
    damping: 30,
    stiffness: 70,
    mass: 1,
  });

  const display = useTransform(springValue, (current) => {
    return prefix + format(current) + suffix;
  });

  useEffect(() => {
    if (isInView) {
      setTimeout(() => {
        springValue.set(to);
      }, delay * 1000);
    }
  }, [isInView, springValue, to, delay]);

  return (
    <motion.span
      ref={ref}
      className={className}
      style={{
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {display}
    </motion.span>
  );
}
