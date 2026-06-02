# Anithix — The Masterplan to a Site People *Obsess* Over

This is the deep playbook: the actual techniques studios like **Active Theory, Resn,
Locomotive, Unseen Studio, Cuberto, Aristide Benoist, Olivier Larose** use to win
Awwwards SOTD / FWA / CSS Design Awards. Not generic advice — the specific craft.

Read top to bottom. The first half is *philosophy* (why sites feel premium), the
second half is the *technique catalogue* (how to build each effect).

---

## PART 0 — The mindset shift

A good site **shows** content. A winning site **performs** it. Every pixel either:
1. Reacts to the user (hover, scroll, mouse, drag), or
2. Anticipates them (telegraphs what's clickable, where to go next), or
3. Rewards them (a payoff when they do the thing).

The feeling you're chasing: **"how did they do that?"** every 3–4 seconds, without
ever feeling gimmicky. Restraint is the secret. One stunning moment beats ten busy ones.

### The 5 senses of a premium site
- **Weight** — things have inertia. Nothing snaps; everything eases, overshoots slightly, settles.
- **Depth** — parallax layers, real shadows, z-stacking, fog. The screen has *volume*.
- **Continuity** — elements morph/transition between states; nothing teleports.
- **Responsiveness** — sub-16ms feedback on every input. Lag = cheap.
- **Surprise** — one or two moments that break the pattern (the impact, an easter egg).

---

## PART 1 — Motion craft (this is 60% of the "wow")

### 1.1 Easing is everything
Stop using `ease`/`linear`. Premium motion uses **custom cubic-beziers** and **springs**:
- Default UI ease: `cubic-bezier(0.16, 1, 0.3, 1)` (expo-out — fast start, long luxurious settle)
- Entrance: `cubic-bezier(0.22, 1, 0.36, 1)`
- Springs for anything interactive (framer `useSpring`, stiffness 100–200, damping 20–30)
- **Overshoot** on key reveals (a tiny scale 1.0→1.03→1.0) — reads as "alive"

### 1.2 Mask reveals (the #1 premium tell)
Never fade text in. **Reveal it from behind a mask.**
- Wrap each line in `overflow:hidden`; the line itself starts `translateY(110%)` and slides to `0`
- Stagger lines by ~80ms, words by ~30ms, letters by ~15ms (use only ONE granularity per element)
- Use `clip-path: inset(...)` for image reveals — image is revealed by an expanding window, not opacity
- Library shortcut: **SplitType** (splits text into lines/words/chars) + framer/GSAP

### 1.3 Scroll is your timeline, not a trigger
- Don't just "fade in on enter." **Scrub** animations to scroll position (you already do this for the ship — extend it everywhere)
- Pin sections and play a mini-story as the user scrolls through (GSAP ScrollTrigger pin, or your sticky+useScroll pattern)
- **Scroll velocity** drives intensity: fast scroll → motion blur, skew, ship banks harder, images skew ~5deg then spring back (`skewY` tied to velocity is a classic Locomotive move)

### 1.4 Stagger choreography
When a group appears, never all-at-once. Cascade with intent:
- Cards: stagger 60–100ms, each rising 20px + fading, with a subtle scale 0.96→1
- Nav items on load: stagger 40ms
- The eye should be *led* through the composition in a deliberate order

### 1.5 Magnetic & elastic interactions
- **Magnetic buttons**: button translates toward the cursor when within ~50px, springs back on leave
- **Elastic / gooey hover**: links stretch slightly toward cursor (SVG filter `feGaussianBlur`+`feColorMatrix` for the "goo")
- **Sticky cursor**: the custom cursor *snaps onto* and outlines a hovered button (morphs to its shape)

---

## PART 2 — The custom cursor (do this — huge ROI)

A bespoke cursor is the fastest "this is crafted" signal. Build:
- **Dot** (8px) follows the mouse with zero lag (instant)
- **Ring** (40px) follows with a spring lag (stiffness ~150, damping ~15)
- States via `data-cursor` attributes on elements:
  - `hover` → ring scales to 2x, dot hides
  - `drag` → ring becomes "← DRAG →" label
  - `view` → ring fills, shows "VIEW"
  - `text` → ring becomes a thin I-beam
- **Magnetic**: when over a button, the ring eases toward the button's center, not the raw cursor
- **Blend mode**: `mix-blend-mode: difference` so it inverts over any background (a signature look)
- Hide entirely on touch / coarse pointers.

---

## PART 3 —3D / WebGL depth (your strength — push it)

### 3.1 Post-processing stack (beyond bloom)
You have bloom. Add, tastefully:
- **Depth of field** — blur the far planet slightly so the ship/foreground pops (`@react-three/postprocessing` `DepthOfField`)
- **Chromatic aberration** — *very* subtle (offset 0.0005) at screen edges; cranks up briefly during the impact for a "lens stress" feel
- **Film grain / noise** — a faint animated grain overlay unifies the whole frame and hides banding (juries love a filmic grain)
- **Vignette** — you have it; animate its darkness during the impact
- **God rays** from the explosion flash (postprocessing `GodRays`) — cinematic

### 3.2 Real-feeling materials
- Give the planet a subtle **fresnel rim light** (atmosphere glow at the edge) — a custom shader `pow(1 - dot(normal, viewDir), 3)` in violet. This single touch makes a planet look *real*.
- Animated **normal-map flow** on the planet surface (slowly scrolling) so it's not static
- The ship: add an **environment map** reflection so its metal catches the nebula colors

### 3.3 Particles with purpose
- Replace any "floating dust" with **GPU instanced particles** that react to mouse (push away from cursor) — `InstancedMesh` + a simple force in `useFrame`
- The impact debris could leave **fading trails** (store last N positions, draw a line)
- A **volumetric-ish nebula** via layered noise-scrolling planes instead of flat sprites (shader-based fbm noise)

### 3.4 The signature 3D moment
Pick ONE and make it flawless:
- **Slow-mo at impact**: as the asteroid hits, briefly *resist* the scroll (the scene slows, time dilates, a white flash, then snaps back to speed). This is the share-worthy beat.
- A **morphing transition** where the planet's debris reassembles into the product logos.

---

## PART 4 — Typography (where amateurs are exposed)

### 4.1 Type as a graphic element
- **Oversized display type** that bleeds off-screen (you do this with the footer ANITHIX — extend the confidence)
- **Variable font weight animation** on hover (e.g. weight 400→700 on the nav item under the cursor) — needs a variable font
- **Kinetic type**: words that react to scroll velocity (skew, spacing expands), or a marquee that speeds up/reverses with scroll direction
- **Outline ↔ fill** transitions on big headings as they enter

### 4.2 Hierarchy & rhythm
- A strict type scale (e.g. 1.25 modular scale). Inconsistent sizes are the #1 amateur tell.
- Generous, *intentional* whitespace. Premium = confident emptiness, not packed.
- Letter-spacing: tighten large display (`-0.03em`), open small uppercase labels (`0.25em`)
- Mono font for "system" labels (you do this — keep it consistent everywhere)

### 4.3 Numbers & detail
- **Tabular-nums** on any animated counter (no width jitter — you fixed this in the loader, apply everywhere)
- Counters that **count up** when scrolled into view (stats, "5,035,357 light-years")

---

## PART 5 — Color, light & atmosphere

- **Limited palette, used boldly.** You have it: ink/violet/accent/live-green. Don't add more — go *deeper* with what you have.
- **Color temperature shifts per section** — warm at impact, cool violet in products, deep indigo at contact. Subliminally signals chapters.
- **Glow discipline**: glow should mean "energy/interactive." Don't glow everything or it means nothing.
- **Dynamic gradients**: a slow-drifting mesh-gradient behind sections (animated CSS or a shader) adds life without distraction.
- **Dark-mode depth**: true blacks kill depth. Use near-blacks (`#08080a`) with subtle blue/violet ambient so shadows read.

---

## PART 6 — The details that win juries

### 6.1 Sound (most "almost" sites skip — your biggest opportunity)
- Ambient space drone (loops, ~15% volume)
- Impact: layered *whoosh* (approach) → *boom* (hit) → low rumble (aftermath)
- Laser: short synthy *pew*
- UI: soft tick on hover, a warmer click on action, a confirming chime on form submit
- **Muted by default**, animated waveform toggle. Web Audio API or Howler.

### 6.2 Loading & first impression
- Your loader is good. Make the *exit* spectacular: the loader doesn't just fade — it **transitions into** the hero (the progress bar becomes the scroll indicator, or the letters fly to their nav positions).
- Preload critical assets; show real progress for the heavy GLBs.

### 6.3 Micro-feedback everywhere
- Every button: hover (lift + glow), active (press-down 0.97), focus (ring)
- Form fields: focus glow (done), validation states, a satisfying submit animation (you have the black hole — make sure it's *earned* and delightful)
- Links: animated underline that draws from left, or a swap-text hover

### 6.4 Easter eggs (the share trigger)
- Click the docked footer ship → barrel roll + a single laser shot
- Konami code → warp-speed starfield burst
- Console message for devs (`console.log` ASCII art + "we're hiring")
- Hidden interaction nobody expects — this is what gets it *tweeted*.

### 6.5 The "alive when idle" rule
If the user stops scrolling, the page must still breathe: drifting stars, the ship hovering with micro-motion, a slow nebula churn, a blinking cursor in a mockup. **Never fully static.**

---

## PART 7 — Performance (juries DO notice jank)

- **Lock 60fps.** Two WebGL canvases + bloom is heavy. Profile on a mid laptop & a phone.
- Cap `dpr={[1, 1.5]}`; drop bloom kernel on small screens.
- `frameloop="demand"` where the scene is static; pause `useFrame` when `document.hidden`.
- Draco/meshopt-compress GLBs; KTX2 textures.
- Lazy-init 3D after the preloader.
- **Low-power fallback**: detect weak GPU / no WebGL → serve a gorgeous static hero still. (A site that *crashes* on a weak machine scores 0.)
- Aim Lighthouse perf ≥ 85 even with the 3D (use `next/dynamic`, defer, and a poster image).

---

## PART 8 — Accessibility & responsive (non-negotiable for juries)

- `prefers-reduced-motion`: freeze 3D to a still, kill parallax/auto-anim, keep all content readable & navigable.
- Full keyboard nav, visible focus, logical heading order, alt text, `aria-label`s.
- **Contrast**: your body copy fights busy backgrounds — add text scrims (radial dark gradient behind copy columns). This is a *real, visible* issue right now.
- **Mobile**: the flight choreography must degrade — smaller/simpler on phones, swipe-friendly products (no scroll-trap), test the form & loader on a real device.
- Respect `prefers-color-scheme` if you ever offer light mode.

---

## PART 9 — Content & credibility

- Replace placeholder stats with believable framed numbers.
- A subtle "built with / trusted by" strip adds legitimacy.
- Real, confident copy — short, punchy, no filler. (You already fixed the "swoosh" line.)
- Make About/Timeline pages match this quality bar — don't let secondary pages drop off a cliff.
- Custom **OG share image** (a rendered still of the hero) so links unfurl beautifully — this is *literally* how the site gets discovered/shared.

---

## PART 10 — Execution order (impact ÷ effort)

**Phase 1 — Foundation & fixes (ship this week)**
1. Reduced-motion + a11y + contrast scrims  ← fixes a real readability issue
2. Heading mask-reveal choreography everywhere  ← biggest perceived-quality jump
3. Custom cursor (dot + spring ring + states + magnetic)
4. Top scroll-progress hairline, navbar blur-on-scroll, link hover-slides

**Phase 2 — The senses (the "wow")**
5. Sound design + elegant toggle
6. Mouse-parallax camera in both canvases
7. Scroll-velocity reactivity (skew/blur/ship-bank)
8. Film grain + subtle chromatic aberration + DoF on the far planet

**Phase 3 — The signature**
9. Slow-mo impact moment (the share beat)
10. Planet fresnel rim-light shader + animated surface
11. One easter egg (footer ship interaction)
12. Counters that count up; kinetic type touches

**Phase 4 — Ship-ready**
13. Performance pass + low-power fallback + mobile choreography
14. Custom OG image, favicon, structured data
15. Cross-browser/device QA, final contrast & keyboard audit

---

## The honest truth
You don't need *all* of this. Pick the **mask reveals + custom cursor + sound + one
signature moment (slow-mo impact) + contrast fixes**, execute them *flawlessly*, and
you'll have a site that genuinely competes. **Polish on five things beats half-doing
fifteen.** Restraint and craft win — not feature count.
