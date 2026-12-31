"use client";

import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { Howl, Howler, type HowlOptions } from "howler";

interface SoundContextType {
  muted: boolean;
  toggleMute: () => void;
  playSfx: (id: "hover" | "click" | "laser" | "impact" | "warp") => void;
}

const SoundContext = createContext<SoundContextType>({
  muted: true,
  toggleMute: () => {},
  playSfx: () => {},
});

export function useSound() {
  return useContext(SoundContext);
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
  // Start muted by default as per masterplan
  const [muted, setMuteState] = useState(true);
  const ambientRef = useRef<Howl | null>(null);
  const sfxRefs = useRef<Record<string, Howl | null>>({});

  useEffect(() => {
    // Initialize sounds safely catching any 404s
    const safeHowl = (src: string, options: Partial<HowlOptions> = {}) => {
      try {
        return new Howl({
          src: [src],
          onloaderror: () => console.warn(`Sound missing or failed to load: ${src}`),
          ...options
        });
      } catch {
        return null;
      }
    };

    ambientRef.current = safeHowl("/sounds/space_ambient.mp3", { loop: true, volume: 1.0, html5: true });
    
    sfxRefs.current = {
      hover: safeHowl("/sounds/hover.mp3", { volume: 1.0 }),
      click: safeHowl("/sounds/mouse_click.mp3", { volume: 1.0 }),
      laser: safeHowl("/sounds/laser.mp3", { volume: 1.0 }),
      impact: safeHowl("/sounds/impact.mp3", { volume: 1.0 }),
      warp: safeHowl("/sounds/warp.mp3", { volume: 1.0 }),
    };

    return () => {
      if (ambientRef.current) {
        ambientRef.current.unload();
      }
      Object.values(sfxRefs.current).forEach(s => s && s.unload());
    };
  }, []);

  const toggleMute = () => {
    const newState = !muted;
    console.log("SoundProvider: toggleMute clicked. New state will be:", newState);
    setMuteState(newState);
    
    // Call Howler directly inside the click event to satisfy browser AudioContext rules
    Howler.mute(newState);
    
    if (!newState && ambientRef.current && !ambientRef.current.playing()) {
      ambientRef.current.play();
    } else if (newState && ambientRef.current) {
      ambientRef.current.pause();
    }
  };

  const playSfx = (id: "hover" | "click" | "laser" | "impact" | "warp") => {
    if (muted) return;
    const sound = sfxRefs.current[id];
    console.log(`SoundProvider: attempting to play SFX '${id}'. Found sound instance:`, !!sound);
    if (sound) {
      sound.play();
    }
  };

  return (
    <SoundContext.Provider value={{ muted, toggleMute, playSfx }}>
      {children}
    </SoundContext.Provider>
  );
}
