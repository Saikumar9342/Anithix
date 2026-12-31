"use client";

import { useEffect, useState, useRef } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { useReducedMotion } from "@/components/providers/ReducedMotionProvider";

export function CustomCursor() {
  const isReduced = useReducedMotion();
  const [isVisible, setIsVisible] = useState(false);
  const [cursorState, setCursorState] = useState<"default" | "hover" | "text" | "view" | "drag">("default");
  
  // Motion values for the instant dot
  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  // Motion values for the delayed ring
  const ringX = useSpring(mouseX, { stiffness: 150, damping: 15, mass: 0.5 });
  const ringY = useSpring(mouseY, { stiffness: 150, damping: 15, mass: 0.5 });

  // Store active magnetic target if any
  const magneticTarget = useRef<{ x: number, y: number, width: number, height: number } | null>(null);

  useEffect(() => {
    // Only show on devices with a fine pointer (mouse)
    if (window.matchMedia("(pointer: coarse)").matches || isReduced) {
      return;
    }

    const updateMousePosition = (e: MouseEvent) => {
      if (!isVisible) setIsVisible(true);

      let targetX = e.clientX;
      let targetY = e.clientY;

      // Handle magnetic pull
      if (magneticTarget.current) {
        const { x, y, width, height } = magneticTarget.current;
        const centerX = x + width / 2;
        const centerY = y + height / 2;
        
        // Calculate distance from center of magnetic element
        const distX = e.clientX - centerX;
        const distY = e.clientY - centerY;
        const dist = Math.sqrt(distX * distX + distY * distY);

        // Pull range ~50px from center. Adjust pull strength based on distance.
        if (dist < 80) {
          // Pull target towards center of button
          targetX = centerX + (distX * 0.2);
          targetY = centerY + (distY * 0.2);
        }
      }

      mouseX.set(targetX);
      mouseY.set(targetY);
    };

    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      
      // Find closest element with data-cursor
      const cursorEl = target.closest('[data-cursor]');
      if (cursorEl) {
        const cursor=cursorEl.getAttribute('data-cursor');
        if(cursor==='default'||cursor==='hover'||cursor==='text'||cursor==='view'||cursor==='drag')setCursorState(cursor);
      } else if (window.getSelection()?.toString()) {
        // Just a heuristic for text
        setCursorState("text");
      } else {
        setCursorState("default");
      }

      // Find closest button or link for magnetic effect
      const magneticEl = target.closest('button, a, [data-magnetic]') as HTMLElement;
      if (magneticEl) {
        const rect = magneticEl.getBoundingClientRect();
        magneticTarget.current = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
      } else {
        magneticTarget.current = null;
      }
    };

    const handleMouseOut = () => {
      magneticTarget.current = null;
    };

    window.addEventListener("mousemove", updateMousePosition);
    window.addEventListener("mouseover", handleMouseOver);
    window.addEventListener("mouseout", handleMouseOut);

    return () => {
      window.removeEventListener("mousemove", updateMousePosition);
      window.removeEventListener("mouseover", handleMouseOver);
      window.removeEventListener("mouseout", handleMouseOut);
    };
  }, [isVisible, mouseX, mouseY, isReduced]);

  useEffect(() => {
    if (isVisible && !isReduced) {
      document.body.style.cursor = 'none';
      const styleEl = document.createElement('style');
      styleEl.id = 'custom-cursor-style';
      styleEl.innerHTML = '* { cursor: none !important; }';
      document.head.appendChild(styleEl);
      
      return () => {
        document.body.style.cursor = '';
        const existingStyle = document.getElementById('custom-cursor-style');
        if (existingStyle) existingStyle.remove();
      };
    }
  }, [isVisible, isReduced]);

  if (!isVisible || isReduced) return null;

  // Determine ring size based on state
  let ringSize = 32;
  let dotOpacity = 1;
  let ringOpacity = 1;
  let label = "";

  switch (cursorState) {
    case "hover":
      ringSize = 48;
      dotOpacity = 0;
      break;
    case "view":
      ringSize = 64;
      dotOpacity = 0;
      label = "VIEW";
      break;
    case "drag":
      ringSize = 56;
      dotOpacity = 0;
      label = "DRAG";
      break;
    case "text":
      ringSize = 24;
      ringOpacity = 0.5;
      dotOpacity = 0;
      break;
    default:
      ringSize = 32;
      break;
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-[10000]" style={{ mixBlendMode: 'difference' }}>
      {/* Instant dot */}
      <motion.div
        className="fixed top-0 left-0 w-2 h-2 bg-white rounded-full translate-x-[-50%] translate-y-[-50%]"
        style={{
          x: mouseX,
          y: mouseY,
          opacity: dotOpacity,
        }}
      />
      {/* Spring ring */}
      <motion.div
        className="fixed top-0 left-0 border border-white rounded-full flex items-center justify-center translate-x-[-50%] translate-y-[-50%]"
        animate={{
          width: ringSize,
          height: ringSize,
          opacity: ringOpacity,
        }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        style={{
          x: ringX,
          y: ringY,
        }}
      >
        {label && (
          <motion.span 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-[8px] font-mono font-bold tracking-widest text-white absolute"
          >
            {label}
          </motion.span>
        )}
      </motion.div>
    </div>
  );
}
