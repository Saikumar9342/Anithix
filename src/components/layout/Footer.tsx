"use client";

import { SITE_CONFIG } from "@/lib/constants";
import { JellyText } from "@/components/animations/JellyText";
import { Counter } from "@/components/animations/Counter";

export function Footer() {
  return (
    <footer style={{ background: "transparent", paddingTop: "12rem", paddingBottom: "2rem", borderTop: "1px solid rgba(255,255,255,0.05)", position: "relative", overflow: "hidden", zIndex: 10 }}>
      {/* Background glow overlay */}
      <div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-96 pointer-events-none blur-[120px] opacity-25 z-0"
        style={{
          background: "radial-gradient(ellipse at bottom, rgba(124, 58, 237, 0.35), transparent 70%)",
        }}
      />

      <div className="wrap relative z-10">
        <div className="flex flex-col md:flex-row justify-between gap-16 mb-24">

          {/* Brand Info */}
          <div>
            <div style={{ fontSize: "1.5rem", fontWeight: 800, letterSpacing: "0.1em", color: "var(--ink)", marginBottom: "1.5rem" }}>
              ANITHIX
            </div>
            <p style={{ color: "var(--ink-3)", lineHeight: 1.6, maxWidth: "300px", marginBottom: "1.8rem" }}>
              Building the next generation of intelligent software, automation platforms, and developer tools.
            </p>

            {/* Kinetic Counters */}
            <div style={{ display: "flex", gap: "2rem", marginBottom: "2rem" }}>
              <div>
                <Counter from={0} to={3} delay={0.2} suffix=" Products" className="text-xl font-bold text-[#8b5cf6]" style={{ fontFamily: "var(--font-space), monospace" }} />
                <div style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: "0.2em", marginTop: "0.3rem" }}>Ecosystem</div>
              </div>
              <div>
                <Counter from={0} to={85} delay={0.4} suffix="k+ Lines" className="text-xl font-bold text-[#8b5cf6]" style={{ fontFamily: "var(--font-space), monospace" }} />
                <div style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: "0.2em", marginTop: "0.3rem" }}>Codebase</div>
              </div>
            </div>

            {/* Availability status badge */}
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.6rem",
                padding: "0.5rem 1rem",
                borderRadius: "100px",
                border: "1px solid rgba(134,210,164,0.25)",
                background: "rgba(134,210,164,0.06)",
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: "#86d2a4",
                  boxShadow: "0 0 10px #86d2a4",
                  animation: "pulsedot 1.8s ease-in-out infinite",
                }}
              />
              <span style={{ fontSize: "0.72rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "rgba(134,210,164,0.9)", fontFamily: "var(--font-space), monospace" }}>
                Available for collaboration
              </span>
            </div>
          </div>

          {/* Links */}
          <div style={{ display: "flex", gap: "4rem", flexWrap: "wrap" }}>
            <div>
              <h5 style={{ fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--ink)", fontWeight: 700, marginBottom: "1.5rem" }}>Ecosystem</h5>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "1rem" }}>
                {["Graviton", "Atom", "Orbis"].map(l => (
                  <li key={l}>
                    <a href="#products" style={{ color: "var(--ink-3)", textDecoration: "none", transition: "color 0.2s ease" }} onMouseEnter={(e) => e.currentTarget.style.color = "var(--accent)"} onMouseLeave={(e) => e.currentTarget.style.color = "var(--ink-3)"}>{l}</a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h5 style={{ fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--ink)", fontWeight: 700, marginBottom: "1.5rem" }}>Company</h5>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "1rem" }}>
                {["About", "Timeline", "Contact"].map(l => (
                  <li key={l}>
                    <a href={`#${l.toLowerCase()}`} style={{ color: "var(--ink-3)", textDecoration: "none", transition: "color 0.2s ease" }} onMouseEnter={(e) => e.currentTarget.style.color = "var(--accent)"} onMouseLeave={(e) => e.currentTarget.style.color = "var(--ink-3)"}>{l}</a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Email CTA */}
        <div style={{ textAlign: "center", marginBottom: "5rem" }}>
          <div style={{ fontSize: "0.72rem", letterSpacing: "0.3em", textTransform: "uppercase", color: "var(--ink-4)", marginBottom: "1.2rem", fontFamily: "var(--font-space), monospace" }}>
            Start a conversation
          </div>
          <a
            href={`mailto:${SITE_CONFIG.email}`}
            style={{
              fontSize: "clamp(1.6rem, 4vw, 3rem)",
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: "var(--ink)",
              textDecoration: "none",
              transition: "color 0.3s ease, text-shadow 0.3s ease",
              display: "inline-block",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.color = "var(--accent)"; e.currentTarget.style.textShadow = "0 0 40px rgba(124,58,237,0.5)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = "var(--ink)"; e.currentTarget.style.textShadow = "none"; }}
          >
            {SITE_CONFIG.email}
          </a>
        </div>

        {/* Massive Typography */}
        <div style={{ textAlign: "center", marginBottom: "4rem", position: "relative" }}>
          <h2 style={{ fontSize: "clamp(4rem, 18vw, 20rem)", fontWeight: 800, letterSpacing: "-0.04em", color: "rgba(255,255,255,0.03)", userSelect: "none", lineHeight: 0.8 }}>
            <JellyText text="ANITHIX" />
          </h2>
          {/* Easter Egg Trigger */}
          <div 
            onClick={() => window.dispatchEvent(new CustomEvent('easterEgg'))}
            style={{ position: 'absolute', bottom: '0', right: '10%', width: '15vw', height: '15vw', cursor: 'crosshair', zIndex: 100 }}
            data-cursor="hover"
            aria-label="Secret Trigger"
          />
        </div>

        {/* Bottom Bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "2rem", paddingTop: "2rem", borderTop: "1px solid rgba(255,255,255,0.05)", fontSize: "0.85rem", color: "var(--ink-4)" }}>
          <div className="mono" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>
            &copy; {new Date().getFullYear()} Anithix. All rights reserved.
          </div>
          <div style={{ display: "flex", gap: "2rem" }}>
            <a href={SITE_CONFIG.github} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "none", transition: "color 0.2s ease" }} onMouseEnter={(e) => e.currentTarget.style.color = "var(--ink)"} onMouseLeave={(e) => e.currentTarget.style.color = "var(--ink-4)"}>GitHub</a>
            <a href={SITE_CONFIG.linkedin} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "none", transition: "color 0.2s ease" }} onMouseEnter={(e) => e.currentTarget.style.color = "var(--ink)"} onMouseLeave={(e) => e.currentTarget.style.color = "var(--ink-4)"}>LinkedIn</a>
            <a href={`mailto:${SITE_CONFIG.email}`} style={{ color: "inherit", textDecoration: "none", transition: "color 0.2s ease" }} onMouseEnter={(e) => e.currentTarget.style.color = "var(--ink)"} onMouseLeave={(e) => e.currentTarget.style.color = "var(--ink-4)"}>Email</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
