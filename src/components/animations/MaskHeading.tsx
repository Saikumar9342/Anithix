"use client";

import React, { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
import SplitType from "split-type";
import { useReducedMotion } from "@/components/providers/ReducedMotionProvider";

interface MaskHeadingProps {
  text: React.ReactNode;
  as?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p";
  className?: string;
  delay?: number;
  // If true, animates immediately. If false, waits until scrolled into view.
  animateOnce?: boolean; 
  style?: React.CSSProperties;
}

export function MaskHeading({
  text,
  as: Tag = "h2",
  className = "",
  delay = 0,
  animateOnce = true,
  style = {},
}: MaskHeadingProps) {
  const containerRef = useRef<HTMLElement>(null);
  const isInView = useInView(containerRef as React.RefObject<HTMLElement>, { once: animateOnce, amount: 0.2 });
  const isReduced = useReducedMotion();
  const [isSplit, setIsSplit] = useState(false);

  useEffect(() => {
    if (!containerRef.current || isReduced) return;

    // We only want to split text content. If `text` is a complex node, SplitType might struggle,
    // so it's best to pass pure strings to MaskHeading.
    const split = new SplitType(containerRef.current, { types: "lines" });

    // After splitting, we need to wrap each line in an overflow-hidden mask
    if (split.lines) {
      split.lines.forEach((line) => {
        // Create mask wrapper
        const wrapper = document.createElement("div");
        wrapper.style.overflow = "hidden";
        wrapper.style.display = "inline-block";
        wrapper.style.verticalAlign = "top";
        wrapper.style.width = "100%";
        
        // Move line into wrapper
        line.parentNode?.insertBefore(wrapper, line);
        wrapper.appendChild(line);
        
        // Initial state for animation
        line.style.transform = "translateY(110%)";
      });
      setIsSplit(true);
    }

    const handleResize = () => {
      split.split({});
      // Re-apply masks if resized, though for simplicity we just let it re-split.
      // A robust implementation would tear down and rebuild wrappers.
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      split.revert();
    };
  }, [isReduced]);

  useEffect(() => {
    if (!isSplit || !isInView || !containerRef.current || isReduced) return;

    const lines = containerRef.current.querySelectorAll(".line");
    lines.forEach((line, index) => {
      const el = line as HTMLElement;
      // Animate from translateY(110%) to translateY(0%)
      // using expo-out easing: cubic-bezier(0.16, 1, 0.3, 1)
      el.style.transition = `transform 0.8s cubic-bezier(0.16, 1, 0.3, 1) ${delay + index * 0.1}s`;
      // Use requestAnimationFrame to ensure transition is applied
      requestAnimationFrame(() => {
        el.style.transform = "translateY(0%)";
      });
    });
  }, [isSplit, isInView, delay, isReduced]);

  if (isReduced) {
    return (
      <Tag className={className} style={style}>
        {text}
      </Tag>
    );
  }

  return (
    <Tag ref={element=>{containerRef.current=element}} className={className} style={{ ...style, opacity: isSplit ? 1 : 0 }}>
      {text}
    </Tag>
  );
}
