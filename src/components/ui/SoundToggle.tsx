"use client";

import { motion } from "framer-motion";
import { useSound } from "@/components/providers/SoundProvider";

export function SoundToggle() {
  const { muted, toggleMute } = useSound();

  return (
    <button
      onClick={toggleMute}
      className="flex items-center gap-1.5 p-2 transition-opacity hover:opacity-100"
      style={{ opacity: muted ? 0.4 : 0.8 }}
      aria-label={muted ? "Unmute sound" : "Mute sound"}
      data-cursor="hover"
      data-magnetic
    >
      <span
        style={{
          fontSize: "0.6rem",
          fontFamily: "var(--font-space), monospace",
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          color: "var(--ink-2)",
          marginRight: "0.2rem"
        }}
      >
        {muted ? "SOUND OFF" : "SOUND ON"}
      </span>

      <div className="flex items-end gap-[2px] h-[10px]">
        {[0, 1, 2, 3].map((i) => (
          <motion.div
            key={i}
            animate={{
              height: muted ? "2px" : ["2px", "10px", "4px", "8px", "2px"],
            }}
            transition={{
              duration: 1.0,
              repeat: Infinity,
              ease: "easeInOut",
              delay: i * 0.15,
            }}
            style={{
              width: "2px",
              background: "var(--ink-2)",
              borderRadius: "1px",
            }}
          />
        ))}
      </div>
    </button>
  );
}
