"use client";

import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { Howl, Howler } from "howler";

interface SoundContextType {
  muted: boolean;
  toggleMute: () => void;
  playSfx: (id: "hover" | "click" | "laser" | "impact") => void;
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
    Howler.mute(muted);
    
    if (!muted && ambientRef.current && !ambientRef.current.playing()) {
      ambientRef.current.play();
    }
  }, [muted]);

  useEffect(() => {
    // Initialize sounds safely catching any 404s
    const safeHowl = (src: string, options: any = {}) => {
      try {
        return new Howl({
          src: [src],
          onloaderror: () => console.warn(`Sound missing or failed to load: ${src}`),
          ...options
        });
      } catch (e) {
        return null;
      }
    };

    ambientRef.current = safeHowl("/sounds/space_ambient.mp3", { loop: true, volume: 0.15 });
    
    sfxRefs.current = {
      hover: safeHowl("/sounds/hover.mp3", { volume: 0.1 }),
      click: safeHowl("/sounds/mouse_click.mp3", { volume: 0.4 }),
      laser: safeHowl("/sounds/laser.mp3", { volume: 0.3 }),
      impact: safeHowl("/sounds/impact.mp3", { volume: 0.8 }),
    };

    return () => {
      if (ambientRef.current) ambientRef.current.unload();
      Object.values(sfxRefs.current).forEach(s => s && s.unload());
    };
  }, []);

  const toggleMute = () => {
    setMuteState((prev) => !prev);
  };

  const playSfx = (id: "hover" | "click" | "laser" | "impact") => {
    if (muted) return;
    const sound = sfxRefs.current[id];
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
