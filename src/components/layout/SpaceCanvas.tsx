"use client";

import { useEffect, useRef, useState, Suspense, Component, type ReactNode, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations, Environment } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, Noise, ChromaticAberration, DepthOfField } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { KernelSize } from "postprocessing";
import * as THREE from "three";
import { useReducedMotion } from "@/components/providers/ReducedMotionProvider";
import { useSound } from "@/components/providers/SoundProvider";

const SPACESHIP = "/models/spaceship.glb";
const PLANET = "/models/planet.glb";
const ASTEROID = "/models/asteroid.glb";
const DEBRIS = "/models/debris.glb";

// ── Error boundary for 3D Assets ─────────────────────────────────────────────
class ModelBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// Fallback sphere if GLTF fails to load
function FallbackSphere({ color, size = 1.0 }: { color: string; size?: number }) {
  return (
    <mesh>
      <sphereGeometry args={[size, 32, 32]} />
      <meshStandardMaterial color={color} roughness={0.8} />
    </mesh>
  );
}

// GLTF Primitive Loader Helper
function GLB({ path, scale }: { path: string; scale: number }) {
  const { scene } = useGLTF(path);
  const cloned = useMemo(() => scene.clone(), [scene]);
  return <primitive object={cloned} scale={scale} />;
}

// ── Terrain and StarDust (from original Footer) ──────────────────────────────
function Terrain({ opacity }: { opacity: number }) {
  const geom = useMemo(() => {
    const size = 32;
    const segments = 45;
    const g = new THREE.PlaneGeometry(size, size, segments, segments);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = (Math.sin(x * 0.22) * Math.cos(y * 0.22) * 1.6 + 
                Math.sin(x * 0.5) * Math.sin(y * 0.5) * 0.6 + 
                Math.cos(x * 0.12) * 0.8) * 0.62;
      pos.setZ(i, z);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  return (
    <mesh geometry={geom} rotation={[-Math.PI / 2.3, 0, 0]} position={[0, -3.2, 0]} visible={opacity > 0.01}>
      <meshStandardMaterial
        color="#080312"
        wireframe
        emissive="#8b5cf6"
        emissiveIntensity={1.3}
        roughness={0.25}
        metalness={0.8}
        transparent
        opacity={opacity}
      />
    </mesh>
  );
}

function seededRandom(seed:number) {
  let value=seed>>>0;
  return ()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296};
}

function StarDust({ opacity }: { opacity: number }) {
  const points = useMemo(() => {
    const random=seededRandom(41);
    const count = 70;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3]     = (random() - 0.5) * 22;
      arr[i * 3 + 1] = random() * 5 - 2;
      arr[i * 3 + 2] = (random() - 0.5) * 22;
    }
    return arr;
  }, []);

  return (
    <points visible={opacity > 0.01}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[points, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        color="#a78bfa"
        size={0.065}
        transparent
        opacity={opacity * 0.8}
        sizeAttenuation
      />
    </points>
  );
}

// ── Deep Layered Starfield ───────────────────────────────────────────────────
// Three parallax depth layers of stars that drift slowly + react subtly to scroll.
function DeepStarfield({ scrollProgress }: { scrollProgress: number }) {
  const groupRef = useRef<THREE.Group>(null);

  // Build 3 layers: far (tiny dim), mid, near (few bright)
  const layers = useMemo(() => {
    const random=seededRandom(83);
    const make = (count: number, spread: number, depth: number, sizeBase: number, tint: THREE.Color) => {
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3]     = (random() - 0.5) * spread;
        pos[i * 3 + 1] = (random() - 0.5) * spread;
        pos[i * 3 + 2] = -depth - random() * spread * 0.5;
        // slight per-star color variance toward white/blue/violet
        const v = 0.7 + random() * 0.3;
        col[i * 3]     = THREE.MathUtils.lerp(tint.r, 1, random() * 0.5) * v;
        col[i * 3 + 1] = THREE.MathUtils.lerp(tint.g, 1, random() * 0.5) * v;
        col[i * 3 + 2] = THREE.MathUtils.lerp(tint.b, 1, random() * 0.5) * v;
      }
      return { pos, col, sizeBase };
    };
    return [
      make(900, 60, 18, 0.06, new THREE.Color("#8b9bff")), // far
      make(450, 45, 10, 0.10, new THREE.Color("#c4b5fd")), // mid
      make(160, 35, 4,  0.16, new THREE.Color("#ffffff")), // near bright
    ];
  }, []);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    // Very slow rotation + scroll-driven parallax push
    groupRef.current.rotation.z += delta * 0.005;
    groupRef.current.rotation.y = scrollProgress * 0.3;
    // gentle breathing drift
    groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.08) * 0.5;
  });

  return (
    <group ref={groupRef}>
      {layers.map((layer, li) => (
        <points key={li}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[layer.pos, 3]} />
            <bufferAttribute attach="attributes-color" args={[layer.col, 3]} />
          </bufferGeometry>
          <pointsMaterial
            vertexColors
            size={layer.sizeBase}
            transparent
            opacity={0.9}
            sizeAttenuation
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      ))}
    </group>
  );
}

// ── Volumetric Nebula Clouds ─────────────────────────────────────────────────
// Soft additive billboards that drift behind the planet for depth + color wash.
function NebulaCloud({
  position, scale, color, opacity, speed,
}: {
  position: [number, number, number];
  scale: number;
  color: string;
  opacity: number;
  speed: number;
}) {
  const ref = useRef<THREE.Sprite>(null);

  // Radial-gradient sprite texture generated once
  const texture = useMemo(() => {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(255,255,255,0.55)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.18)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  }, []);

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.position.x = position[0] + Math.sin(t * speed) * 0.6;
    ref.current.position.y = position[1] + Math.cos(t * speed * 0.7) * 0.4;
    const mat = ref.current.material as THREE.SpriteMaterial;
    mat.opacity = opacity * (0.8 + Math.sin(t * speed * 1.3) * 0.2);
  });

  return (
    <sprite ref={ref} position={position} scale={[scale, scale, 1]}>
      <spriteMaterial
        map={texture}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </sprite>
  );
}

function Nebula() {
  return (
    <group position={[0, 0, -12]}>
      <NebulaCloud position={[-6, 3, 0]}  scale={14} color="#6d28d9" opacity={0.18} speed={0.05} />
      <NebulaCloud position={[7, -2, -2]} scale={16} color="#3b0764" opacity={0.16} speed={0.04} />
      <NebulaCloud position={[2, 5, -4]}  scale={12} color="#1e3a8a" opacity={0.13} speed={0.06} />
      <NebulaCloud position={[-3, -5, 1]} scale={13} color="#581c87" opacity={0.14} speed={0.045} />
    </group>
  );
}

// ── Debris Data Seed ─────────────────────────────────────────────────────────
const DEBRIS_COUNT = 80;
function seeded(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}
// Establish individual orbit radii, speeds, inclinations, and sizes for asteroid remnants
const DEBRIS_DATA = Array.from({ length: DEBRIS_COUNT }, (_, i) => {
  const radius = 1.3 + seeded(i * 3 + 0) * 1.5;         // Orbit radius around planet
  const speed = 0.35 + seeded(i * 3 + 1) * 0.9;         // Rotation speed
  const phase = seeded(i * 3 + 2) * Math.PI * 2;        // Phase offset
  const inclination = (seeded(i * 5 + 0) - 0.5) * 0.5;  // Orbit tilt
  const scale = 0.06 + seeded(i * 7 + 1) * 0.16;        // Size
  const heat = 0.3 + seeded(i * 11 + 3) * 0.7;          // Cooling emissive glow
  return { radius, speed, phase, inclination, scale, heat };
});


// ── Atmosphere Shader ────────────────────────────────────────────────────────
const AtmosphereShader = {
  uniforms: {
    color: { value: new THREE.Color("#8b5cf6") },
  },
  vertexShader: `
    varying vec3 vNormal;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 color;
    varying vec3 vNormal;
    void main() {
      float intensity = pow(0.7 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.5);
      gl_FragColor = vec4(color, 1.0) * intensity * 1.5;
    }
  `,
};

// ── Cinematic R3F Background Scene Controller ────────────────────────────────
function BackgroundSpaceScene({ scrollProgress, isReduced }: { scrollProgress: number, isReduced: boolean }) {
  const planetRef = useRef<THREE.Group>(null);
  const asteroidRef = useRef<THREE.Group>(null);
  const asteroidGlowRef = useRef<THREE.Mesh>(null);
  const explosionLightRef = useRef<THREE.PointLight>(null);
  const explosionGroupRef = useRef<THREE.Group>(null);
  const flashCoreRef = useRef<THREE.Mesh>(null);
  const shockwaveRef = useRef<THREE.Mesh>(null);
  const debrisRefs    = useRef<(THREE.Group | null)[]>(Array(DEBRIS_COUNT).fill(null));
  const impactParticlesRef = useRef<THREE.Points>(null);
  
  const currentScroll = useRef(0);
  const localTime = useRef(0);
  
  const { playSfx } = useSound();
  const hasPlayedImpact = useRef(false);

  // Travel path limits
  const ASTEROID_START   = { x: 4.5, y: -0.3, z: 1.5 };  // from right, lower
  const ASTEROID_EXPLODE = { x: 2.2, y: -0.6, z: 1.3 };  // explodes lower so full explosion visible

  // Planet: starts center, moves left on scroll
  const PLANET_START = { x: 0.0,  y: -0.2, z: -1.0 };
  const PLANET_END   = { x: -2.8, y: -0.5, z: -1.0 };
  const PLANET_SCALE = 1.4;

  // Seed impact particles pos/vel
  const impactParticlesPos = useMemo(() => {
    return new Float32Array(80 * 3);
  }, []);

  const impactParticlesVel = useMemo(() => {
    const random=seededRandom(163);
    const arr = new Float32Array(80 * 3);
    for (let i = 0; i < 80; i++) {
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(random() * 2 - 1);
      const speed = 0.6 + random() * 2.4;
      arr[i * 3]     = Math.sin(phi) * Math.cos(theta) * speed;
      arr[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
      arr[i * 3 + 2] = Math.cos(phi) * speed;
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    currentScroll.current = THREE.MathUtils.lerp(currentScroll.current, scrollProgress, 0.08);
    const p = currentScroll.current;
    
    // Time Dilation (Slow-Mo Impact at p = 0.11 -> 0.15)
    const isImpactZone = p > 0.11 && p < 0.15;
    const timeScale = isImpactZone ? 0.15 : 1.0;
    localTime.current += delta * timeScale;
    const t = localTime.current;

    // 1. Planet
    if (planetRef.current) {
      if (!isReduced) planetRef.current.rotation.y += delta * 0.05;
      const driftFactor = THREE.MathUtils.clamp(p / 0.20, 0, 1);
      const easedDrift = 1 - Math.pow(1 - driftFactor, 3);
      planetRef.current.position.x = THREE.MathUtils.lerp(PLANET_START.x, PLANET_END.x, easedDrift);
      planetRef.current.position.y = THREE.MathUtils.lerp(PLANET_START.y, PLANET_END.y, easedDrift);
      planetRef.current.position.z = PLANET_START.z;
      planetRef.current.scale.setScalar(PLANET_SCALE);
      planetRef.current.visible = p < 0.45;
    }

    // 2. Asteroid
    const isAsteroidAlive = p >= 0.05 && p < 0.13;
    const asteroidFactor = THREE.MathUtils.clamp((p - 0.05) / 0.08, 0, 1);
    const easedAsteroid = Math.pow(asteroidFactor, 3);

    const ax = THREE.MathUtils.lerp(ASTEROID_START.x, ASTEROID_EXPLODE.x, easedAsteroid);
    const ay = THREE.MathUtils.lerp(ASTEROID_START.y, ASTEROID_EXPLODE.y, easedAsteroid);
    const az = THREE.MathUtils.lerp(ASTEROID_START.z, ASTEROID_EXPLODE.z, easedAsteroid);

    if (asteroidRef.current) {
      asteroidRef.current.visible = isAsteroidAlive;
      asteroidRef.current.position.set(ax, ay, az);
      asteroidRef.current.scale.setScalar(0.55);
      if (!isReduced) {
        const spin = 0.3 + easedAsteroid * 1.2;
        asteroidRef.current.rotation.x += delta * spin;
        asteroidRef.current.rotation.z += delta * spin * 0.6;
      }
    }

    if (asteroidGlowRef.current) {
      const glowMat = asteroidGlowRef.current.material as THREE.MeshStandardMaterial;
      glowMat.emissiveIntensity = 2 + easedAsteroid * 6;
      glowMat.opacity = isAsteroidAlive ? 0.1 + easedAsteroid * 0.4 : 0;
    }

    // 3. Explosion — fully procedural: white core flash + emissive fireball blobs + shockwave
    const exploding = p >= 0.12 && p < 0.24;
    const ef = THREE.MathUtils.clamp((p - 0.12) / 0.12, 0, 1);
    const EX = ASTEROID_EXPLODE.x, EY = ASTEROID_EXPLODE.y, EZ = ASTEROID_EXPLODE.z;

    // Trigger Impact SFX once per scroll pass
    if (p >= 0.12 && !hasPlayedImpact.current) {
      playSfx("impact");
      hasPlayedImpact.current = true;
    } else if (p < 0.10) {
      hasPlayedImpact.current = false;
    }

    // Procedural fireball — cluster of emissive blobs that billow out & fade (bloom = fire)
    if (explosionGroupRef.current) {
      explosionGroupRef.current.visible = exploding;
      if (exploding) {
        const grow = ef < 0.25 ? (ef / 0.25) * 0.7 : 0.7 + (ef - 0.25) * 0.3;
        const fade = ef > 0.45 ? 1 - (ef - 0.45) / 0.55 : 1;
        explosionGroupRef.current.position.set(EX, EY, EZ);
        explosionGroupRef.current.rotation.y += delta * 0.6;
        explosionGroupRef.current.scale.setScalar(grow);
        // fade each blob's emissive material
        explosionGroupRef.current.children.forEach((child) => {
          const mesh = child as THREE.Mesh;
          const m = mesh.material as THREE.MeshStandardMaterial;
          if (m) {
            m.opacity = fade;
            m.emissiveIntensity = (3 + (1 - ef) * 5) * fade;
          }
        });
      }
    }

    // Core flash — a blinding white-hot sphere on the first frames (bloom turns it to a flare)
    if (flashCoreRef.current) {
      const flashActive = ef < 0.35;
      flashCoreRef.current.visible = exploding && flashActive;
      if (flashActive) {
        const f = ef / 0.35;
        flashCoreRef.current.position.set(EX, EY, EZ);
        flashCoreRef.current.scale.setScalar(0.15 + f * 0.7);
        const m = flashCoreRef.current.material as THREE.MeshBasicMaterial;
        m.opacity = Math.pow(1 - f, 1.5);
      }
    }

    // Shockwave ring — thin torus expanding outward, fades as it grows
    if (shockwaveRef.current) {
      shockwaveRef.current.visible = exploding;
      if (exploding) {
        const r = 0.1 + ef * 1.8;
        shockwaveRef.current.position.set(EX, EY, EZ);
        shockwaveRef.current.scale.set(r, r, r);
        shockwaveRef.current.lookAt(state.camera.position);
        const m = shockwaveRef.current.material as THREE.MeshBasicMaterial;
        m.opacity = Math.max(0, (1 - ef) * 0.7);
      }
    }

    if (explosionLightRef.current) {
      // Bright on first frames, decays fast for a real "flash" feel
      explosionLightRef.current.intensity = exploding ? Math.max(0, Math.pow(1 - ef, 2) * 40) : 0;
      explosionLightRef.current.position.set(EX, EY, EZ);
    }

    // 4. Impact Particles
    if (impactParticlesRef.current) {
      const isExploding = p >= 0.12 && p < 0.24;
      impactParticlesRef.current.visible = isExploding;
      if (isExploding) {
        const posAttr = impactParticlesRef.current.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < 80; i++) {
          const vx = impactParticlesVel[i * 3];
          const vy = impactParticlesVel[i * 3 + 1];
          const vz = impactParticlesVel[i * 3 + 2];
          posAttr.setXYZ(
            i,
            ASTEROID_EXPLODE.x + vx * ef * 1.8,
            ASTEROID_EXPLODE.y + vy * ef * 1.8,
            ASTEROID_EXPLODE.z + vz * ef * 1.8
          );
        }
        posAttr.needsUpdate = true;
        const mat = impactParticlesRef.current.material as THREE.PointsMaterial;
        mat.opacity = Math.max(0, 1 - ef);
        mat.size = 0.09 * Math.max(0, 1 - ef * 0.5);
      }
    }

    // 5. Camera Shake (Perfect synchronization with foreground) + Mouse Parallax
    // Sharp impact shake — brief, small, decays fast. Driven by shared clock `t`
    // so the two canvases shake in perfect lockstep (no double-vision wobble).
    const shakeWindow = p > 0.13 && p < 0.18;
    const shakeEnv = shakeWindow ? Math.pow(1 - (p - 0.13) / 0.05, 2) : 0;
    const shakeAmt = isReduced ? 0 : shakeEnv * 0.05;

    // Mouse Parallax (Far layer moves less than foreground)
    const targetCamX = isReduced ? 0 : (state.pointer.x * 0.3);
    const targetCamY = isReduced ? 0 : (state.pointer.y * 0.3);

    if (shakeAmt > 0.0005) {
      state.camera.position.x = targetCamX + Math.sin(t * 55) * shakeAmt;
      state.camera.position.y = targetCamY + Math.cos(t * 70) * shakeAmt * 0.6;
    } else {
      state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, targetCamX, delta * 4);
      state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetCamY, delta * 4);
    }

    // 6. Asteroid Remnants
    const hasExploded = p >= 0.13;
    const explodedProgress = THREE.MathUtils.clamp((p - 0.13) / 0.35, 0, 1);
    const planetX = planetRef.current ? planetRef.current.position.x : PLANET_START.x;
    const planetY = planetRef.current ? planetRef.current.position.y : PLANET_START.y;
    const planetZ = planetRef.current ? planetRef.current.position.z : PLANET_START.z;

    debrisRefs.current.forEach((dr, i) => {
      if (!dr) return;
      dr.visible = hasExploded && p < 0.45;
      if (hasExploded) {
        const d = DEBRIS_DATA[i];
        const angle = d.phase + (t * d.speed) * 0.8;
        const rx = Math.cos(angle) * d.radius;
        const rz = Math.sin(angle) * d.radius;
        const ry = Math.sin(angle) * d.radius * d.inclination;
        const scaleIn = Math.min(1, explodedProgress * 5);
        const radiusMultiplier = THREE.MathUtils.lerp(0.1, 1.0, Math.sin((explodedProgress * Math.PI) / 2));
        dr.position.set(
          planetX + rx * radiusMultiplier,
          planetY + ry * radiusMultiplier,
          planetZ + rz * radiusMultiplier
        );
        if (!isReduced) {
          dr.rotation.x += delta * 1.5;
          dr.rotation.y += delta * 0.8;
        }
        dr.scale.setScalar(d.scale * scaleIn * PLANET_SCALE);
      }
    });
  });

  const footerFadeProgress = Math.max(0, Math.min(1, (scrollProgress - 0.80) / 0.15));
  const terrainOpacity = footerFadeProgress * 0.50;

  return (
    <>
      <ambientLight intensity={1.8} />
      <pointLight position={[0, 6, 6]} intensity={3.5} color="#c084fc" />
      <directionalLight position={[4, 5, 5]} intensity={2.5} color="#38bdf8" />
      <directionalLight position={[0, 4, 8]} intensity={3.0} color="#ffffff" />

      {/* Deep parallax starfield + volumetric nebula */}
      <DeepStarfield scrollProgress={scrollProgress} />
      <Nebula />

      <group ref={planetRef} position={[PLANET_START.x, PLANET_START.y, PLANET_START.z]}>
        <ModelBoundary fallback={<FallbackSphere color="#8b5cf6" size={PLANET_SCALE} />}>
          <GLB path={PLANET} scale={1} />
        </ModelBoundary>
        {/* Planet Fresnel Atmosphere Rim-light */}
        <mesh scale={1.03}>
          <sphereGeometry args={[PLANET_SCALE, 64, 64]} />
          <shaderMaterial
            args={[AtmosphereShader]}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      <group ref={asteroidRef} position={[ASTEROID_START.x, ASTEROID_START.y, ASTEROID_START.z]}>
        <ModelBoundary fallback={<FallbackSphere color="#27272a" size={0.35} />}>
          <GLB path={ASTEROID} scale={1} />
        </ModelBoundary>
        <mesh ref={asteroidGlowRef}>
          <sphereGeometry args={[0.55, 24, 24]} />
          <meshStandardMaterial
            color="#ff2200"
            emissive="#ff1100"
            emissiveIntensity={2}
            transparent
            opacity={0}
            side={THREE.BackSide}
            depthWrite={false}
          />
        </mesh>
      </group>

      <pointLight ref={explosionLightRef} position={[2.2, 0.5, 1.3]} intensity={0} color="#ff8c3a" distance={8} />
      {/* Procedural fireball — emissive blob cluster (bloom renders this as real fire) */}
      <group ref={explosionGroupRef} visible={false}>
        {Array.from({ length: 9 }).map((_, i) => {
          const a = seeded(i * 4) * Math.PI * 2;
          const r = 0.12 + seeded(i * 4 + 1) * 0.28;
          const bx = Math.cos(a) * r;
          const by = (seeded(i * 4 + 2) - 0.5) * 0.5;
          const bz = Math.sin(a) * r * 0.6;
          const sz = 0.18 + seeded(i * 4 + 3) * 0.22;
          // gradient from white-hot center → orange → deep red edge
          const col = i < 3 ? "#fff0c0" : i < 6 ? "#ff8a2b" : "#ff3d12";
          return (
            <mesh key={i} position={[bx, by, bz]} scale={sz}>
              <sphereGeometry args={[1, 12, 12]} />
              <meshStandardMaterial
                color={col} emissive={col} emissiveIntensity={4}
                transparent opacity={1} toneMapped={false} depthWrite={false}
              />
            </mesh>
          );
        })}
      </group>

      {/* White-hot core flash — bloom turns this into a blinding flare */}
      <mesh ref={flashCoreRef} visible={false}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color="#fff3e0" transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>

      {/* Expanding shockwave ring */}
      <mesh ref={shockwaveRef} visible={false}>
        <ringGeometry args={[0.7, 1, 48]} />
        <meshBasicMaterial color="#ffb070" transparent opacity={0} side={THREE.DoubleSide} toneMapped={false} depthWrite={false} />
      </mesh>

      <points ref={impactParticlesRef} visible={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[impactParticlesPos, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#06b6d4"
          size={0.09}
          transparent
          opacity={1.0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {Array.from({ length: DEBRIS_COUNT }).map((_, i) => (
        <group key={`debris-${i}`} ref={(el) => { debrisRefs.current[i] = el; }} visible={false}>
          <ModelBoundary fallback={
            <mesh>
              <dodecahedronGeometry args={[0.15, 0]} />
              <meshStandardMaterial
                color="#2e2e33"
                emissive="#d44000"
                emissiveIntensity={DEBRIS_DATA[i].heat * 0.25}
                roughness={0.9}
              />
            </mesh>
          }>
            <GLB path={DEBRIS} scale={1} />
          </ModelBoundary>
        </group>
      ))}

      <Terrain opacity={terrainOpacity} />
      <StarDust opacity={terrainOpacity} />
      <Environment preset="night" />

      {/* Cinematic post-processing — bloom makes the explosion, lava-debris & planet glow */}
      {!isReduced && (
        <EffectComposer multisampling={0}>
          <DepthOfField focusDistance={0.02} focalLength={0.15} bokehScale={1.5} />
          <Bloom
            intensity={1.1}
            luminanceThreshold={0.55}
            luminanceSmoothing={0.3}
            mipmapBlur
            kernelSize={KernelSize.LARGE}
          />
          <Noise opacity={0.03} blendFunction={BlendFunction.OVERLAY} />
          <ChromaticAberration offset={new THREE.Vector2(0.0004, 0.0004)} blendFunction={BlendFunction.NORMAL} />
          <Vignette eskil={false} offset={0.25} darkness={0.85} />
        </EffectComposer>
      )}
    </>
  );
}

// ── Cinematic R3F Foreground Scene Controller ────────────────────────────────
function ForegroundSpaceScene({ scrollProgress, isReduced }: { scrollProgress: number, isReduced: boolean }) {
  const spaceshipRef = useRef<THREE.Group>(null);
  const thrustersRef = useRef<THREE.Group>(null);
  const laserRef      = useRef<THREE.Group>(null);
  const laserLightRef = useRef<THREE.PointLight>(null);

  const currentScroll = useRef(0);
  const localTime = useRef(0);
  const easterEggTime = useRef(0);
  
  const { playSfx } = useSound();
  const hasPlayedLaser = useRef(false);
  
  // Preload spaceship animations
  const { scene: shipScene, animations: shipAnims } = useGLTF(SPACESHIP);
  const { actions: shipActions } = useAnimations(shipAnims, spaceshipRef);

  useEffect(() => {
    if (shipActions) {
      const actionName = Object.keys(shipActions)[0];
      if (actionName && shipActions[actionName]) {
        shipActions[actionName]?.play();
      }
    }
  }, [shipActions]);

  useEffect(() => {
    const handler = () => { easterEggTime.current = 2.0; };
    window.addEventListener("easterEgg", handler);
    return () => window.removeEventListener("easterEgg", handler);
  }, []);

  // Asteroid explosion center for blasters focus
  const ASTEROID_EXPLODE = { x: 2.2, y: -0.6, z: 1.3 };

  useFrame((state, delta) => {
    currentScroll.current = THREE.MathUtils.lerp(currentScroll.current, scrollProgress, 0.08);
    const p = currentScroll.current;
    
    // Time Dilation
    const isImpactZone = p > 0.11 && p < 0.15;
    const timeScale = isImpactZone ? 0.15 : 1.0;
    localTime.current += delta * timeScale;
    const t = localTime.current;

    // 1. Camera Shake + Mouse Parallax
    const shakeWindow = p > 0.13 && p < 0.18;
    const shakeEnv = shakeWindow ? Math.pow(1 - (p - 0.13) / 0.05, 2) : 0;
    const shakeAmt = isReduced ? 0 : shakeEnv * 0.05;

    // Mouse Parallax (Foreground moves more than far layer for 3D separation)
    const targetCamX = isReduced ? 0 : (state.pointer.x * 0.6);
    const targetCamY = isReduced ? 0 : (state.pointer.y * 0.6);

    if (shakeAmt > 0.0005) {
      state.camera.position.x = targetCamX + Math.sin(t * 55) * shakeAmt;
      state.camera.position.y = targetCamY + Math.cos(t * 70) * shakeAmt * 0.6;
    } else {
      state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, targetCamX, delta * 5);
      state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetCamY, delta * 5);
    }

    // 2. Spaceship Scroll Flight Path & Thruster Scale
    let sx = 0;
    let sy = 0.4;
    let sz = 2.0;
    let sRotX = 0;
    let sRotY = 0;
    let sRotZ = 0;
    let currentScale = 0.07;

    let targetScaleXY = 1.0;
    let targetScaleZ = 1.0;

    const ax = ASTEROID_EXPLODE.x;
    const ay = ASTEROID_EXPLODE.y;
    const az = ASTEROID_EXPLODE.z;

    if (p < 0.20) {
      if (p < 0.05) {
        // Idle: bottom-left area, hovering calmly
        sx = -0.6 + Math.sin(t * 0.9) * 0.06;
        sy = -0.5 + Math.sin(t * 1.1) * 0.05;
        sz = 1.5;
        sRotY = Math.PI * 0.15;
        sRotX = Math.sin(t * 1.0) * 0.02;
        sRotZ = Math.cos(t * 0.8) * 0.02;

        targetScaleZ = 0.85 + Math.sin(t * 22) * 0.15;
        targetScaleXY = 0.9;
        currentScale = 0.07;
      } else if (p >= 0.05 && p < 0.16) {
        // Active intercept engines thrust flare
        const interceptF = THREE.MathUtils.clamp((p - 0.05) / 0.11, 0, 1);
        const interceptE = 1 - Math.pow(1 - interceptF, 2);
        sx = THREE.MathUtils.lerp(-0.6, 0.4, interceptE) + Math.sin(t * 0.9) * 0.03;
        sy = THREE.MathUtils.lerp(-0.5, 0.0, interceptE) + Math.sin(t * 1.1) * 0.03;
        sz = 1.5;
        const dx = ax - sx, dy = ay - sy, dz2 = az - sz;
        sRotY = Math.atan2(dx, dz2);
        sRotX = -Math.atan2(dy, Math.sqrt(dx * dx + dz2 * dz2)) * 0.5;
        sRotZ = Math.sin(t * 1.2) * 0.01;

        targetScaleZ = 1.35 + interceptF * 0.6 + Math.sin(t * 30) * 0.15;
        targetScaleXY = 1.1;
        currentScale = 0.07;
      } else {
        // After firing — ship turns left and flies offscreen left
        const transitionF = (p - 0.16) / 0.04;
        const transitionE = transitionF * transitionF; // accelerate offscreen
        sx = THREE.MathUtils.lerp(0.4, -8.0, transitionE) + Math.sin(t * 0.9) * 0.04 * (1 - transitionF);
        sy = THREE.MathUtils.lerp(0.0, -1.2, transitionE) + Math.sin(t * 1.1) * 0.04 * (1 - transitionF);
        sz = THREE.MathUtils.lerp(1.5, 1.8, transitionE);
        sRotY = -Math.PI * 0.5; // facing left
        sRotX = Math.sin(t * 1.0) * 0.02 * (1 - transitionF);
        sRotZ = Math.cos(t * 0.8) * 0.01 * (1 - transitionF);

        targetScaleZ = 0.9 + transitionF * 1.5 + Math.sin(t * 22) * 0.1;
        targetScaleXY = 0.95 + transitionF * 0.2;
        currentScale = 0.07;
      }
      
    } else if (p >= 0.20 && p < 0.80) {
      // PRODUCTS SWOOP: Swoop LEFT-TO-RIGHT DIAGONALLY, sleek scale, aerodynamic banking
      const factor = (p - 0.20) / 0.60;
      const eased = factor * factor * (3 - 2 * factor); // smoothstep
      
      sx = THREE.MathUtils.lerp(-8.0, 8.0, eased);
      sy = THREE.MathUtils.lerp(-1.2, 1.2, eased) + Math.sin(factor * Math.PI) * 0.25;
      sz = 1.8 + Math.sin(factor * Math.PI) * 0.65; // Swoops up to sz = 2.45 (sleek distance, no screen blocking)

      sRotY = Math.PI / 2; // Facing right (flying left-to-right)
      sRotZ = 0.15 + Math.cos(factor * Math.PI) * 0.1; // pitch up along travel direction
      sRotX = -0.35 * Math.sin(factor * Math.PI); // Aerodynamic banking wing roll towards camera

      // Heavy active swoop exhaust trails
      const swoopThrust = 1.5 + Math.sin(factor * Math.PI) * 0.6 + Math.sin(t * 26) * 0.15;
      targetScaleZ = swoopThrust;
      targetScaleXY = 1.25;

      // Sleek dynamic scale: peaks at 0.105 in the center (beautiful and realistic!)
      currentScale = 0.07 + Math.sin(factor * Math.PI) * 0.035;
      
    } else if (p >= 0.80 && p < 0.85) {
      // SMOOTH TRANSITION TO FOOTER: Glides naturally offscreen to the right from top height
      const factor = (p - 0.80) / 0.05;
      sx = THREE.MathUtils.lerp(8.0, 15.0, factor);
      sy = THREE.MathUtils.lerp(1.2, 0.4, factor); // Starts at 1.2 height and slides down to 0.4
      sz = THREE.MathUtils.lerp(1.8, 2.0, factor);
      sRotY = THREE.MathUtils.lerp(Math.PI / 2, -Math.PI / 2, factor); // Turn around offscreen to face left
      sRotZ = 0;
      sRotX = 0;

      targetScaleZ = 1.0;
      targetScaleXY = 1.0;
      currentScale = 0.07;
      
    } else {
      // FOOTER DOCKING & LANDING: Merge with time-based 12-second loop
      const factor = THREE.MathUtils.clamp((p - 0.85) / 0.15, 0, 1);
      const eased = factor * factor * (3 - 2 * factor);
      
      // Scroll destination coordinate in Footer (center)
      const scrollSx = THREE.MathUtils.lerp(15.0, 0.0, eased); // start merging from offscreen right
      const scrollSy = THREE.MathUtils.lerp(0.4, 0.15, eased);
      const scrollSz = THREE.MathUtils.lerp(2.0, 2.0, eased);
      
      const cycle = 12;
      const loopP = t % cycle;
      
      let loopSx = 0;
      let loopSy = 0.25;
      const loopSz = 2.0;
      let loopRotX = 0;
      let loopRotY = -Math.PI / 2;
      let loopRotZ = 0;

      let loopScaleZ = 1.0;
      let loopScaleXY = 1.0;
      
      if (loopP < 3.0) {
        // Cruise-in from right
        const lf = loopP / 3.0;
        const le = 1 - Math.pow(1 - lf, 3);
        loopSx = 15.0 - le * 15.0;
        loopSy = 0.4 + Math.sin(t * 1.8) * 0.06;
        loopRotY = -Math.PI / 2;
        loopRotX = Math.sin(t * 1.8) * 0.03;
        loopRotZ = 0.12 * (1 - lf);
        loopScaleZ = 1.35 + Math.sin(t * 25) * 0.12;
        loopScaleXY = 1.1;
      } else if (loopP >= 3.0 && loopP < 4.5) {
        // Dock rotation
        const lf = (loopP - 3.0) / 1.5;
        const le = Math.sin((lf * Math.PI) / 2);
        loopSx = 0;
        loopSy = 0.25 + Math.sin(t * 1.5) * 0.08;
        loopRotY = -Math.PI / 2 * (1 - le);
        loopRotX = Math.sin(t * 1.5) * 0.03;
        loopRotZ = Math.cos(t * 2.0) * 0.02;
        loopScaleZ = THREE.MathUtils.lerp(1.35, 0.45, le) + Math.sin(t * 12) * 0.05;
        loopScaleXY = THREE.MathUtils.lerp(1.1, 0.8, le);
      } else if (loopP >= 4.5 && loopP < 8.5) {
        // Center assembly hold hover
        loopSx = 0;
        loopSy = 0.25 + Math.sin(t * 1.2) * 0.09;
        loopRotY = Math.sin(t * 0.4) * 0.05;
        loopRotX = Math.sin(t * 1.2) * 0.03;
        loopRotZ = Math.cos(t * 1.8) * 0.03;
        loopScaleZ = 0.45 + Math.sin(t * 12) * 0.08;
        loopScaleXY = 0.8;
      } else if (loopP >= 8.5 && loopP < 9.5) {
        // Pivot left thruster charge
        const lf = (loopP - 8.5) / 1.0;
        const le = lf * lf;
        loopSx = 0;
        loopSy = 0.25 - le * 0.2 + Math.sin(t * 3.0) * 0.05;
        loopRotY = -Math.PI / 2 * le;
        loopRotX = -0.08 * le;
        loopScaleZ = 0.45 + le * 1.65 + Math.sin(t * 40) * 0.12;
        loopScaleXY = 0.8 + le * 0.55;
      } else if (loopP >= 9.5 && loopP < 11.0) {
        // Hyper-acceleration takeoff left (igniting warp speed!)
        const lf = (loopP - 9.5) / 1.5;
        const le = Math.pow(lf, 2.5);
        loopSx = -le * 18.0;
        loopSy = 0.05 + le * 1.2 + Math.sin(t * 5.0) * 0.04;
        loopRotY = -Math.PI / 2;
        loopRotX = 0.08 * lf;
        loopRotZ = 0.45 * lf;
        loopScaleZ = 2.1 + lf * 2.1 + Math.sin(t * 55) * 0.18;
        loopScaleXY = 1.35 + lf * 0.25;
      } else {
        // Offscreen cooldown hidden
        loopSx = -99.0;
        loopSy = -99.0;
        loopScaleZ = 0;
        loopScaleXY = 0;
      }

      // Merge scroll-based positioning into time-driven loop
      const mergeFactor = THREE.MathUtils.clamp((p - 0.90) / 0.10, 0, 1);
      sx = THREE.MathUtils.lerp(scrollSx, loopSx, mergeFactor);
      sy = THREE.MathUtils.lerp(scrollSy, loopSy, mergeFactor);
      sz = THREE.MathUtils.lerp(scrollSz, loopSz, mergeFactor);
      
      // Ship banking derived from scroll delta (velocity) to lean into the turn
      // We calculate a pseudo-velocity from the loop t step
      // In a real scenario you'd track scrollDelta, but here we can derive it from p.
      const scrollVelocityBank = isReduced ? 0 : (state.pointer.x * -0.4); // Add pointer bank too

      sRotX = THREE.MathUtils.lerp(Math.sin(t * 2.0) * 0.03, loopRotX, mergeFactor);
      sRotY = THREE.MathUtils.lerp(-Math.PI * 0.4, loopRotY, mergeFactor);
      const factorSwoop = (p - 0.20) / 0.60;
      sRotZ = THREE.MathUtils.lerp(-0.25 * Math.sin(factorSwoop * Math.PI * 2), loopRotZ, mergeFactor) + scrollVelocityBank;

      // Easter Egg Override
      if (easterEggTime.current > 0 && !isReduced) {
        easterEggTime.current -= delta;
        const progress = 1.0 - (easterEggTime.current / 2.0); // 0 to 1 over 2s
        const ease = 1 - Math.pow(1 - progress, 4); // expoOut
        sRotZ += ease * Math.PI * 4; // Two barrel rolls
      }

      targetScaleZ = THREE.MathUtils.lerp(1.2, loopScaleZ, mergeFactor);
      targetScaleXY = THREE.MathUtils.lerp(1.0, loopScaleXY, mergeFactor);
      currentScale = 0.07;
    }

    // Control visibility and positioning
    if (spaceshipRef.current) {
      const isOffscreenInFooter = p >= 0.85 && sx < -50;
      spaceshipRef.current.visible = !isOffscreenInFooter;
      spaceshipRef.current.position.set(sx, sy, sz);
      spaceshipRef.current.rotation.set(sRotX, sRotY, sRotZ);
      spaceshipRef.current.scale.setScalar(currentScale);
    }

    if (thrustersRef.current) {
      thrustersRef.current.scale.set(targetScaleXY, targetScaleXY, targetScaleZ);
    }

    // 3. Firing Lasers
    if (laserRef.current) {
      const isScrollFiring = p >= 0.08 && p < 0.13;
      const isEggFiring = easterEggTime.current > 1.0 && easterEggTime.current < 1.3;
      const isFiring = isScrollFiring || isEggFiring;
      
      laserRef.current.visible = isFiring;

      // Trigger Laser SFX once per scroll pass
      if (isScrollFiring && !hasPlayedLaser.current) {
        playSfx("laser");
        hasPlayedLaser.current = true;
      } else if (p < 0.06 || p > 0.15) {
        hasPlayedLaser.current = false; // Reset when out of range
      }

      if (isEggFiring && easterEggTime.current > 1.25 && !hasPlayedLaser.current) {
        playSfx("laser");
        hasPlayedLaser.current = true;
      }

      if (laserLightRef.current) {
        laserLightRef.current.intensity = isFiring ? 8 + Math.sin(t * 40) * 4 : 0;
      }

      if (isFiring) {
        const burst = (t * 22) % 1;
        const shipForward = new THREE.Vector3();
        if (spaceshipRef.current) {
          spaceshipRef.current.getWorldDirection(shipForward);
        }
        
        const noseX = sx + shipForward.x * 0.25;
        const noseY = sy + shipForward.y * 0.25;
        const noseZ = sz + shipForward.z * 0.25;
        const dx = ax - noseX;
        const dy = ay - noseY;
        const dz = az - noseZ;
        
        laserRef.current.position.set(noseX + dx * burst, noseY + dy * burst, noseZ + dz * burst);
        laserRef.current.scale.set(1.0, 1.0, 1.8);
        const dir = new THREE.Vector3(dx, dy, dz).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        laserRef.current.setRotationFromQuaternion(quat);
        if (laserLightRef.current) {
          laserLightRef.current.position.set(noseX + dx * 0.5, noseY + dy * 0.5, noseZ + dz * 0.5);
        }
      }
    }
  });

  return (
    <>
      <ambientLight intensity={1.8} />
      <directionalLight position={[4, 5, 5]} intensity={2.5} color="#38bdf8" />
      <directionalLight position={[0, 4, 8]} intensity={3.0} color="#ffffff" />
      <pointLight ref={laserLightRef} position={[0, 0, 2]} intensity={0} color="#06b6d4" distance={8} />

      <group ref={spaceshipRef} position={[-0.6, -0.5, 1.5]} scale={0.07}>
        <primitive object={shipScene} />
        {/* Twin thruster flames */}
        <group ref={thrustersRef}>
          {/* Left Engine Plume */}
          <group position={[-0.15, 0.02, 0.48]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh>
              <cylinderGeometry args={[0.038, 0.0, 0.6, 8]} />
              <meshStandardMaterial color="#06b6d4" emissive="#00f0ff" emissiveIntensity={6} transparent opacity={0.6} toneMapped={false} depthWrite={false} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.014, 0.0, 0.52, 8]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
          </group>
          {/* Right Engine Plume */}
          <group position={[0.15, 0.02, 0.48]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh>
              <cylinderGeometry args={[0.038, 0.0, 0.6, 8]} />
              <meshStandardMaterial color="#06b6d4" emissive="#00f0ff" emissiveIntensity={6} transparent opacity={0.6} toneMapped={false} depthWrite={false} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.014, 0.0, 0.52, 8]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Cyber Blaster lasers */}
      <group ref={laserRef} visible={false}>
        <group position={[-0.14, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.024, 0.024, 1.0, 8]} />
            <meshStandardMaterial color="#06b6d4" emissive="#06b6d4" emissiveIntensity={3} transparent opacity={0.65} toneMapped={false} depthWrite={false} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.008, 0.008, 1.05, 8]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
        </group>
        <group position={[0.14, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.024, 0.024, 1.0, 8]} />
            <meshStandardMaterial color="#06b6d4" emissive="#06b6d4" emissiveIntensity={3} transparent opacity={0.65} toneMapped={false} depthWrite={false} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.008, 0.008, 1.05, 8]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
        </group>
      </group>

      <Environment preset="night" />

      {/* Bloom on foreground — makes laser beams + thruster flames glow hot */}
      {!isReduced && (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={1.4}
            luminanceThreshold={0.4}
            luminanceSmoothing={0.4}
            mipmapBlur
            kernelSize={KernelSize.LARGE}
          />
          <Noise opacity={0.035} blendFunction={BlendFunction.OVERLAY} />
        </EffectComposer>
      )}
    </>
  );
}

// ── Global Canvas Wrap Export with Split-Canvas Architecture ─────────────────
export function SpaceCanvas() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const isReduced = useReducedMotion();

  useEffect(() => {
    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) return;
      const progress = window.scrollY / docHeight;
      setScrollProgress(progress);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      {/* Background Canvas: renders BEHIND the layout text/cards */}
      <div className="fixed inset-0 pointer-events-none z-0 w-full h-screen">
        <Canvas
          camera={{ position: [0, 0, 4], fov: 55 }}
          gl={{
            antialias: true,
            alpha: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.1,
           }}
          dpr={[1, 2]}
        >
          <Suspense fallback={null}>
            <BackgroundSpaceScene scrollProgress={scrollProgress} isReduced={isReduced} />
          </Suspense>
        </Canvas>
      </div>

      {/* Foreground Canvas: renders IN FRONT OF the layout cards but under Navbar */}
      <div className="fixed inset-0 pointer-events-none z-25 w-full h-screen">
        <Canvas
          camera={{ position: [0, 0, 4], fov: 55 }}
          gl={{
            antialias: true,
            alpha: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.1,
           }}
          dpr={[1, 2]}
        >
          <Suspense fallback={null}>
            <ForegroundSpaceScene scrollProgress={scrollProgress} isReduced={isReduced} />
          </Suspense>
        </Canvas>
      </div>
    </>
  );
}

// Preload models for immediate startup performance
useGLTF.preload(SPACESHIP);
useGLTF.preload(PLANET);
useGLTF.preload(ASTEROID);
useGLTF.preload(DEBRIS);
