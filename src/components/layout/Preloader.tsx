"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useProgress } from "@react-three/drei";
import { StarField } from "./StarField";

const LETTERS = "ANITHIX".split("");

export function Preloader() {
  const { active, progress: actualProgress } = useProgress();
  const [simulatedProgress, setSimulatedProgress] = useState(0);
  const [loading, setLoading] = useState(true);

  // Smooth cinematic loading simulation combined with actual WebGL assets loaded
  useEffect(() => {
    // Disable scroll while loading
    document.body.style.overflow = "hidden";

    let animFrame: number;
    let lastTime = performance.now();

    const update = () => {
      const now = performance.now();
      const delta = (now - lastTime) / 1000;
      lastTime = now;

      setSimulatedProgress((prev) => {
        if (prev >= 100) {
          return 100;
        }

        // Clean, steady progression. Enforces a minimum ~2.5 second introduction.
        let increment = 36 * delta; 

        // Gentle slowdown near the end to build anticipation
        if (prev > 80) {
          increment *= 0.5;
        }

        const nextSimulated = prev + increment;

        // Cap simulated progress at actual WebGL load percentage if active
        let targetCap = 100;
        if (active && actualProgress < 100) {
          targetCap = Math.min(actualProgress, 95);
        }

        if (nextSimulated >= targetCap) {
          return Math.min(targetCap, 100);
        }

        return nextSimulated;
      });

      animFrame = requestAnimationFrame(update);
    };

    animFrame = requestAnimationFrame(update);

    return () => {
      cancelAnimationFrame(animFrame);
      document.body.style.overflow = "";
    };
  }, [active, actualProgress]);

  // Trigger loading complete sequence
  const progressVal = Math.floor(simulatedProgress);

  useEffect(() => {
    if (progressVal >= 100) {
      const timer = setTimeout(() => {
        setLoading(false);
        document.body.style.overflow = "";
        window.dispatchEvent(new Event("preloaderFinished"));
      }, 600); // Smooth elegant pause at 100%
      return () => clearTimeout(timer);
    }
  }, [progressVal]);

  return (
    <AnimatePresence>
      {loading && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.6, ease: "easeInOut" } }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            backgroundColor: "#08080a",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            color: "#ffffff",
            overflow: "hidden",
          }}
        >
          {/* Subtle starfield backdrop */}
          <StarField position="absolute" opacity={0.35} count={100} />

          {/* Radial vignette glow behind logo */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(circle at 50% 48%, rgba(124,58,237,0.14) 0%, transparent 55%)",
              pointerEvents: "none",
            }}
          />

        

          {/* Minimalist Centered Container */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2rem", position: "relative" }}>

            {/* Elegant letter fade reveal */}
            <h1
              style={{
                fontFamily: "var(--font-space), sans-serif",
                fontWeight: 700,
                fontSize: "clamp(2.5rem, 7vw, 4.8rem)",
                letterSpacing: "0.26em",
                textTransform: "uppercase",
                margin: 0,
                display: "flex",
                position: "relative",
              }}
            >
              {LETTERS.map((ch, i) => {
                const threshold = ((i + 1) / LETTERS.length) * 100;
                const activeLetter = progressVal >= threshold - 1;

                return (
                  <motion.span
                    key={i}
                    style={{
                      display: "inline-block",
                      color: activeLetter ? "#ffffff" : "rgba(255, 255, 255, 0.07)",
                      textShadow: activeLetter ? "0 0 28px rgba(196,181,253,0.45)" : "none",
                    }}
                    animate={{
                      opacity: activeLetter ? 1 : 0.4,
                      y: activeLetter ? 0 : 4,
                    }}
                    transition={{ duration: 0.45, ease: "easeOut" }}
                  >
                    {ch}
                  </motion.span>
                );
              })}
            </h1>

            {/* Tagline */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.45 }}
              transition={{ delay: 0.4, duration: 1 }}
              style={{
                margin: 0,
                marginTop: "-0.6rem",
                fontFamily: "var(--font-space), monospace",
                fontSize: "0.66rem",
                letterSpacing: "0.4em",
                textTransform: "uppercase",
                color: "rgba(255,255,255,0.5)",
              }}
            >
              Intelligent Products
            </motion.p>

            {/* Loading bar with violet→white gradient + percentage */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.9rem", marginTop: "0.5rem" }}>
              <div style={{ width: "220px", height: "2px", background: "rgba(255,255,255,0.07)", position: "relative", borderRadius: "2px", overflow: "hidden" }}>
                <motion.div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    height: "100%",
                    background: "linear-gradient(90deg, #7c3aed 0%, #c4b5fd 60%, #ffffff 100%)",
                    boxShadow: "0 0 12px rgba(196,181,253,0.6)",
                    borderRadius: "2px",
                  }}
                  animate={{ width: `${progressVal}%` }}
                  transition={{ ease: "easeOut", duration: 0.15 }}
                />
              </div>
              <div
                style={{
                  fontFamily: "var(--font-space), monospace",
                  fontWeight: 500,
                  fontSize: "0.8rem",
                  color: "rgba(255, 255, 255, 0.55)",
                  letterSpacing: "0.25em",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {String(progressVal).padStart(3, "0")}%
              </div>
            </div>

          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}


