# Anithix — Award-Winning Polish Roadmap

A prioritized list of improvements to push the site from "very good" to **Awwwards SOTD / FWA** level.
Ordered by **impact ÷ effort**. Tackle P0 first.

---

## Where it stands today ✅
- Cinematic loader (letter reveal + gradient bar + system readout)
- Split-canvas 3D: planet drift → asteroid → ship intercept → laser → procedural explosion → orbiting debris
- Bloom + nebula + deep parallax starfield
- Horizontal-scroll Products with tilt cards, scroll rail
- 3D-tilt Contact form with cursor glow + black-hole success state
- Footer with ship docking over animated wireframe terrain

This is already top ~10% of marketing sites. The list below closes the gap to the top 1%.

---

## P0 — Highest impact, do these first

### 1. Sound design (the #1 thing most "almost-award" sites skip)
Award juries consistently reward **tasteful, optional** audio.
- Soft ambient space drone (loops, very low volume)
- A *whoosh* + *boom* synced to the asteroid impact
- Subtle laser "pew" on fire, UI tick on hover/click
- **Muted by default**, with an elegant sound toggle (top-right, animated waveform icon)
- Use Howler.js or the Web Audio API. Respect `prefers-reduced-motion` → also default-mute.

### 2. Custom cursor
A bespoke cursor is an instant "this is crafted" signal.
- Small dot that follows instantly + a larger ring that lags (spring)
- Ring **scales up + label appears** on interactive elements ("VIEW", "DRAG", "SEND")
- Magnetic pull toward buttons (button nudges toward cursor within ~40px)
- Hide on touch devices.

### 3. Page-load reveal choreography
Right now content appears; it should *arrive*.
- After preloader exits, stagger the hero in: eyebrow → headline words (mask-reveal, not fade) → subcopy → nav
- Use a clip-path / `overflow:hidden` line-mask reveal for headings (text slides up from behind an invisible line). This single technique reads as "premium" more than any other.

### 4. Accessibility + reduced motion (juries actively test this)
- `prefers-reduced-motion`: freeze the 3D scene at a hero still, disable parallax/auto-scroll-anim, keep content readable
- Full keyboard nav + visible focus rings (you already added focus glow — extend to nav, cards, buttons)
- Alt text, proper heading order, `aria-label`s on icon buttons
- Color-contrast pass on the dim grey body text over busy backgrounds (some copy is hard to read over the planet/terrain — add a subtle scrim behind text blocks)

---

## P1 — Big visual lifts

### 5. Mouse-parallax camera (cinematic depth)
Tie a *tiny* camera offset to mouse position (lerped) in both canvases. The planet/ship subtly shift as you move the mouse → the scene feels volumetric and alive, not a flat render. Amplitude ~0.15 units, heavily damped.

### 6. Text legibility scrims
Several screenshots show body copy fighting the background (planet, terrain). Add a soft radial/linear gradient scrim *behind text columns only* — `radial-gradient` from `rgba(8,8,10,0.55)` to transparent. Keeps the "floating in space" look but makes copy crisp.

### 7. Scroll-velocity reactive 3D
Feed scroll velocity into the scene: faster scroll → ship banks harder, thruster stretches more, slight motion-blur (via a cheap trail or a `MotionBlur` postprocessing pass). Makes scrolling feel physical.

### 8. Product cards: live micro-interactions
- The product mockups (Graviton chat, Atom phone) could have a looping subtle "live" animation (a cursor blink, a value ticking) instead of static images
- On hover: parallax layers inside the card (foreground UI floats above background) — you have the tilt, add depth layers

### 9. Section transitions
Between Hero → Products → Contact, add a brief color-temperature shift in the nebula/bloom (warm at impact, cool violet in products, deep indigo at contact). Subconsciously signals "new chapter."

---

## P2 — Refinement & credibility

### 10. Real content credibility
- Replace placeholder stats ("1.2k", "99.9%") with real or believable framed numbers
- Add a tiny "trusted by / built with" strip (logos) — even tech-stack badges (Next.js, Three.js, etc.) add legitimacy
- Timeline/About pages: make sure they match this quality bar (the 3D scene only covers home)

### 11. Navbar polish
- Active-section indicator (underline/dot that slides to the current section as you scroll)
- Scroll-progress hairline at the very top of the page
- Navbar background blur intensifies after scrolling past hero

### 12. Footer finish
- The giant `ANITHIX` watermark + ship docking is great — make the ship's final docked pose line up *centered* on the watermark for a "logo formed by the ship" moment
- Add `→` arrow hover-slide on the email CTA and ecosystem links
- Newsletter capture (single input + arrow button) is a common award-site footer element

### 13. Performance (juries note jank)
- Target 60fps. Two full WebGL canvases + bloom is heavy — profile on a mid laptop
- Use `dpr={[1, 1.5]}` cap, `frameloop="demand"` where possible, lower bloom `kernelSize` on small screens
- Lazy-mount the 3D only after preloader; pause `useFrame` work when the canvas is offscreen (it always is on-screen here, but pause when tab hidden via `document.hidden`)
- Compress GLBs with Draco/meshopt; serve KTX2 textures
- Add a low-power fallback (detect via `navigator.hardwareConcurrency` / failed WebGL) → static hero image

### 14. Mobile experience (often where award sites lose)
- The whole flight choreography must degrade gracefully on phones (smaller planet, simpler/looped ship path, no horizontal-scroll trap)
- Touch: horizontal Products should respond to swipe, not fight vertical scroll
- Test the loader + form on a real phone

---

## P3 — The "signature moment" (what gets it shared)

### 15. One unforgettable interaction
Award winners have *one* thing people screenshot/share. Candidates for Anithix:
- **The asteroid impact** is your hero moment — make it the most polished 2 seconds on the site (sound + shake + flash + debris + a brief slow-mo via scroll-resistance at the impact frame)
- Or a **"recruit the ship"** easter egg: click the docked footer ship → it does a barrel roll / fires once
- Or **konami-code / logo-click** → warp-speed starfield burst

### 16. SEO / share polish
- Custom OG image (a rendered still of the hero scene) so links unfurl beautifully
- Favicon + animated theme-color
- `<title>` and meta already good — add structured data (Organization schema)

---

## Suggested order of execution
1. Reduced-motion + a11y pass (P0-4) — *non-negotiable for juries*
2. Heading mask-reveal choreography (P0-3) — *biggest perceived-quality jump*
3. Custom cursor (P0-2)
4. Text scrims for legibility (P1-6) — *fixes a real readability issue visible now*
5. Sound design + toggle (P0-1)
6. Mouse-parallax camera (P1-5)
7. Navbar active indicator + scroll progress (P2-11)
8. Performance + mobile pass (P2-13, P2-14)
9. Signature moment polish (P3-15)
10. OG image + SEO (P3-16)

---

## Quick wins you can ship in <30 min each
- Top-of-page scroll progress hairline
- `→` hover-slide on all CTAs/links
- Text scrim behind hero + contact copy
- Navbar blur-on-scroll
- Custom OG image
- Reduced-motion media query that pauses the heaviest animations
