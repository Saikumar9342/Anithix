"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useReducedMotion as useFramerReducedMotion } from "framer-motion";

interface ReducedMotionContextType {
  isReducedMotion: boolean;
}

const ReducedMotionContext = createContext<ReducedMotionContextType>({
  isReducedMotion: false,
});

export function ReducedMotionProvider({ children }: { children: React.ReactNode }) {
  // Use framer-motion's built-in reduced motion hook as the source of truth
  const shouldReduceMotion = useFramerReducedMotion() ?? false;
  
  // We also track it in state to avoid hydration mismatches if needed,
  // but framer-motion handles it well.
  const [isReduced, setIsReduced] = useState(false);

  useEffect(() => {
// eslint-disable-next-line react-hooks/set-state-in-effect -- Synchronize the browser media preference after hydration to retain SSR compatibility.
    setIsReduced(shouldReduceMotion);
  }, [shouldReduceMotion]);

  return (
    <ReducedMotionContext.Provider value={{ isReducedMotion: isReduced }}>
      {children}
    </ReducedMotionContext.Provider>
  );
}

// Custom hook to consume the reduced motion preference anywhere
export function useReducedMotion() {
  const context = useContext(ReducedMotionContext);
  if (context === undefined) {
    throw new Error("useReducedMotion must be used within a ReducedMotionProvider");
  }
  return context.isReducedMotion;
}
