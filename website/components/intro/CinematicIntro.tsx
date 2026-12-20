"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { Volume2, VolumeX } from "lucide-react";
import { FallenCrest } from "@/components/ui/Primitives";
import { createGothicEnvironment } from "./angel/gothicEnvironment";
import { createFallenAngel } from "./angel/fallenAngel";
import { CinematicAudio } from "./angel/audio";
import {
  POST_FX_FRAGMENT,
  POST_FX_VERTEX,
  SHOCKWAVE_FRAGMENT,
  SHOCKWAVE_VERTEX,
  WING_SLASH_FRAGMENT,
  WING_SLASH_VERTEX,
} from "./angel/shaders";

const INTRO_STORAGE_KEY = "fallen_intro_seen_v5";

export function CinematicIntro() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [muted, setMuted] = useState(false);
  const [chapter, setChapter] = useState("I — THE BLOOD MOON");
  const [videoFallback, setVideoFallback] = useState(false);
  const [brandShown, setBrandShown] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const brandRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const audioRef = useRef<CinematicAudio | null>(null);
  const hasPlayedRef = useRef(false);

  const finishIntro = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Ignore storage denial.
    }
    if (tlRef.current) {
      tlRef.current.kill();
      tlRef.current = null;
    }
    audioRef.current?.fadeOutAndDispose();
    audioRef.current = null;
    setVisible(false);
    setBrandShown(false);
    document.body.style.overflow = "";
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  // Show once per browser session on the public landing page ("/").
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname !== "/") return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      try {
        sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
      } catch {
        // ignore
      }
      return;
    }

    let seen = false;
    try {
      seen = sessionStorage.getItem(INTRO_STORAGE_KEY) === "1";
    } catch {
      seen = false;
    }

    if (!seen && !hasPlayedRef.current) {
      hasPlayedRef.current = true;
      setVisible(true);
    }
  }, [pathname]);

  // Listen for "Replay 3D Intro" event from landing page or settings.
  useEffect(() => {
    const handleReplay = () => {
      try {
        sessionStorage.removeItem(INTRO_STORAGE_KEY);
      } catch {
        // ignore
      }
      hasPlayedRef.current = true;
      setVideoFallback(false);
      setBrandShown(false);
      setChapter("I — THE BLOOD MOON");
      setVisible(true);
    };
    window.addEventListener("fallen:replay-intro", handleReplay);
    return () => window.removeEventListener("fallen:replay-intro", handleReplay);
  }, []);

  // Main WebGL 3D scene + GSAP choreography
  useEffect(() => {
    if (!visible || !canvasHostRef.current) return;

    document.body.style.overflow = "hidden";
    const host = canvasHostRef.current;
    const isMobile = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      // Fallback to pre-rendered video if WebGL is unavailable on device
      setVideoFallback(true);
      return;
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x030205, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    host.innerHTML = "";
    host.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100vw";
    renderer.domElement.style.height = "100vh";

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x090205, 0.028);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
    camera.position.set(0, 1.8, 17.5);
    camera.lookAt(0, 1.4, -7);

    // ── Dramatic Dark-Fantasy Lighting ──────────────────────────────────────
    const ambient = new THREE.AmbientLight(0x280910, 0.85);
    scene.add(ambient);

    // Massive crimson backlight radiating from the blood moon
    const moonBackLight = new THREE.PointLight(0xff182e, 14, 65, 1.2);
    moonBackLight.position.set(0, 5.2, -18);
    scene.add(moonBackLight);

    // Cold silver-blue edge rim from ruined sky above
    const topRimLight = new THREE.DirectionalLight(0x8899bb, 1.1);
    topRimLight.position.set(0, 16, 4);
    scene.add(topRimLight);

    // Dynamic front-side crimson fill reacting to wing expansion & lightning
    const crimsonFill = new THREE.PointLight(0xdc143c, 2.5, 40, 1.4);
    crimsonFill.position.set(0, 1.8, 3.5);
    scene.add(crimsonFill);

    // ── Environment & Articulated Fallen Angel ──────────────────────────────
    const env = createGothicEnvironment(isMobile);
    scene.add(env.group);

    const angel = createFallenAngel(isMobile);
    scene.add(angel.root);
    scene.add(angel.feathers);

    // ── Expanding Crimson Energy Shockwave Ring (Scene 4 highlight) ─────────
    const shockUniforms = {
      uProgress: { value: 0 },
      uIntensity: { value: 0 },
      uTime: { value: 0 },
    };
    const shockMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 32),
      new THREE.ShaderMaterial({
        vertexShader: SHOCKWAVE_VERTEX,
        fragmentShader: SHOCKWAVE_FRAGMENT,
        uniforms: shockUniforms,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    shockMesh.position.set(0, 1.8, -5.8);
    scene.add(shockMesh);

    // ── Wing Sweep Crimson Energy Slash (Scene 5 transition) ───────────────
    const slashUniforms = {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
    };
    const slashMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 18),
      new THREE.ShaderMaterial({
        vertexShader: WING_SLASH_VERTEX,
        fragmentShader: WING_SLASH_FRAGMENT,
        uniforms: slashUniforms,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    slashMesh.position.set(0, 1.6, 2.8);
    scene.add(slashMesh);

    // ── Post-Processing: Bloom + Chromatic Aberration + Distortion + Flash ──
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      isMobile ? 0.55 : 0.78,
      0.52,
      0.28,
    );
    composer.addPass(bloomPass);

    const postFxPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uChromatic: { value: 0.0015 },
        uRedFlash: { value: 0 },
        uDistortion: { value: 0 },
        uVignette: { value: 0.62 },
        uTime: { value: 0 },
      },
      vertexShader: POST_FX_VERTEX,
      fragmentShader: POST_FX_FRAGMENT,
    });
    composer.addPass(postFxPass);

    // Start subtle optional dark audio drone
    const audio = new CinematicAudio();
    audio.setMuted(muted);
    audio.start();
    audioRef.current = audio;

    // Animated control state driven by GSAP master timeline
    const state = {
      moonOpacity: 0,
      moonPulse: 0,
      skyOpacity: 0,
      angelVisibility: 0,
      descentY: 9.2,
      wingSpread: 0.14,
      wingSweep: 0,
      eyeGlow: 0,
      auraIntensity: 0,
      wind: 0.45,
      flash: 0,
      camZ: 17.5,
      camY: 1.8,
      camX: 0,
      lookY: 1.6,
      shake: 0,
      chromatic: 0.0015,
      redFlash: 0,
      distortion: 0,
      shockProgress: 0,
      shockIntensity: 0,
      slashProgress: 0,
      slashOpacity: 0,
      progress: 0,
      overlayOpacity: 1,
    };

    const tl = gsap.timeline({
      defaults: { ease: "power2.out" },
      onComplete: finishIntro,
    });
    tlRef.current = tl;

    // Progress bar spans full ~11.6s cinematic
    tl.to(state, { progress: 1, duration: 11.4, ease: "none" }, 0);

    // ── I. THE BLOOD MOON (0.0s → 1.9s) ─────────────────────────────────────
    tl.call(() => setChapter("I — THE BLOOD MOON"), undefined, 0)
      .to(state, { skyOpacity: 1, duration: 1.4, ease: "power2.inOut" }, 0.1)
      .to(state, { moonOpacity: 1, duration: 1.7, ease: "power2.out" }, 0.25)
      .to(state, { camZ: 15.2, camY: 2.1, duration: 1.9, ease: "power1.inOut" }, 0)
      .call(() => env.triggerLightning(0.85), undefined, 1.35);

    // ── II. THE DESCENT (1.9s → 4.5s) ───────────────────────────────────────
    tl.call(() => setChapter("II — THE DESCENT"), undefined, 1.9)
      .to(state, { angelVisibility: 1, duration: 0.5 }, 1.9)
      .to(state, { descentY: 0.9, duration: 2.55, ease: "power2.out" }, 1.95)
      .to(state, { wingSpread: 0.42, wind: 0.85, duration: 2.4, ease: "power1.inOut" }, 2.1)
      .to(state, { eyeGlow: 1, auraIntensity: 0.45, duration: 1.1, ease: "power2.in" }, 3.1)
      .to(state, { camZ: 11.8, camY: 1.7, lookY: 1.4, duration: 2.6, ease: "power1.inOut" }, 1.9)
      .call(() => env.triggerLightning(1.05), undefined, 3.25);

    // ── III. THE WING EXPANSION — MAIN HIGHLIGHT (4.5s → 7.0s) ──────────────
    tl.call(() => {
      setChapter("III — THE WING EXPANSION");
      env.triggerLightning(1.3);
      audio.triggerBassImpact(1.1);
      angel.burstFeathers(0.65);
    }, undefined, 4.5)
      .to(state, { wingSpread: 1.16, wind: 1.45, auraIntensity: 1.0, duration: 1.55, ease: "power3.out" }, 4.5)
      .to(state, { moonPulse: 1.0, flash: 0.9, duration: 0.28, ease: "power2.out" }, 4.65)
      .to(state, { moonPulse: 0.25, flash: 0.15, duration: 1.6, ease: "power2.out" }, 4.95)
      .to(state, { shockProgress: 1.0, shockIntensity: 1.0, duration: 1.75, ease: "power2.out" }, 4.65)
      .to(state, { distortion: 0.028, chromatic: 0.0085, shake: 0.45, duration: 0.25 }, 4.65)
      .to(state, { distortion: 0, chromatic: 0.0022, shake: 0.06, duration: 1.4, ease: "power3.out" }, 4.95)
      .to(state, { camZ: 10.6, camY: 1.9, duration: 2.2, ease: "power2.out" }, 4.6);

    // ── IV. THE WING SWEEP — CRIMSON ENERGY TEAR (7.0s → 8.6s) ──────────────
    tl.call(() => {
      setChapter("IV — THE WING SWEEP");
      env.triggerLightning(1.5);
      audio.triggerBassImpact(1.35);
      angel.burstFeathers(1.45);
    }, undefined, 7.0)
      .to(state, { wingSweep: 1.0, wind: 2.1, duration: 0.72, ease: "power4.in" }, 7.0)
      .to(state, { slashOpacity: 1, slashProgress: 1, duration: 0.62, ease: "power3.out" }, 7.22)
      .to(state, { redFlash: 0.58, chromatic: 0.018, shake: 0.78, flash: 1.2, duration: 0.16, ease: "power2.out" }, 7.42)
      .to(state, { redFlash: 0, chromatic: 0.002, shake: 0.0, flash: 0.22, slashOpacity: 0, duration: 0.85, ease: "power2.out" }, 7.6)
      .to(state, { wingSweep: 0.18, wingSpread: 0.92, camZ: 13.6, camY: 2.2, duration: 1.1, ease: "power2.out" }, 7.7);

    // ── V. METALLIC LOGO REVEAL (8.6s → 10.8s) ──────────────────────────────
    tl.call(() => {
      setChapter("V — THE FALLENS");
      setBrandShown(true);
    }, undefined, 8.55);

    if (brandRef.current) {
      tl.fromTo(
        brandRef.current,
        { opacity: 0, scale: 0.92, y: 12 },
        { opacity: 1, scale: 1, y: 0, duration: 0.85, ease: "power3.out" },
        8.6,
      );
    }

    // ── VI. DISSOLVE INTO PUBLIC LANDING PAGE (10.8s → 11.6s) ───────────────
    tl.to(state, { overlayOpacity: 0, duration: 0.85, ease: "power2.inOut" }, 10.75);

    // Render Loop
    let rafId = 0;
    const clock = new THREE.Clock();
    let elapsed = 0;
    let contextLost = false;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      setVideoFallback(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const tick = () => {
      if (contextLost) return;
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;

      // Update environment & moon shaders
      env.moonUniforms.uOpacity.value = state.moonOpacity;
      env.moonUniforms.uPulse.value = state.moonPulse;
      env.coronaUniforms.uOpacity.value = state.moonOpacity;
      env.coronaUniforms.uPulse.value = state.moonPulse + state.flash * 0.65;
      env.skyUniforms.uOpacity.value = state.skyOpacity;
      env.update(elapsed, dt);

      // Update Fallen Angel articulated wings & feathers
      angel.setState({
        visibility: state.angelVisibility,
        descentY: state.descentY,
        wingSpread: state.wingSpread,
        wingSweep: state.wingSweep,
        eyeGlow: state.eyeGlow,
        auraIntensity: state.auraIntensity,
        wind: state.wind,
        flash: Math.max(state.flash, env.skyUniforms.uFlash.value * 0.7),
      });
      angel.update(elapsed, dt);

      // Update dynamic lights
      moonBackLight.intensity = 10 + state.moonPulse * 14 + env.skyUniforms.uFlash.value * 16;
      crimsonFill.intensity = 2.0 + state.flash * 10 + state.auraIntensity * 3.0;

      // Update shockwave & wing-sweep slash planes
      shockUniforms.uProgress.value = state.shockProgress;
      shockUniforms.uIntensity.value = state.shockIntensity;
      shockUniforms.uTime.value = elapsed;
      slashUniforms.uProgress.value = state.slashProgress;
      slashUniforms.uOpacity.value = state.slashOpacity;

      // Subtle cinematic camera shake + breathing sway
      const shakeX = (Math.random() - 0.5) * state.shake * 0.75;
      const shakeY = (Math.random() - 0.5) * state.shake * 0.55;
      camera.position.set(
        state.camX + Math.sin(elapsed * 0.35) * 0.32 + shakeX,
        state.camY + Math.cos(elapsed * 0.42) * 0.16 + shakeY,
        state.camZ,
      );
      camera.lookAt(0, state.lookY, -7);

      // Post-FX uniforms
      postFxPass.uniforms.uChromatic.value = state.chromatic;
      postFxPass.uniforms.uRedFlash.value = state.redFlash;
      postFxPass.uniforms.uDistortion.value = state.distortion;
      postFxPass.uniforms.uTime.value = elapsed;

      if (rootRef.current) {
        rootRef.current.style.opacity = String(state.overlayOpacity);
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${state.progress})`;
      }

      composer.render();
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      tl.kill();
      audio.fadeOutAndDispose();
      env.dispose();
      angel.dispose();
      shockMesh.geometry.dispose();
      (shockMesh.material as THREE.Material).dispose();
      slashMesh.geometry.dispose();
      (slashMesh.material as THREE.Material).dispose();
      composer.dispose();
      renderer.dispose();
      document.body.style.overflow = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label="The Fallens — Fallen Angel 3D Cinematic Introduction"
      className="fixed inset-0 z-[100] h-screen w-screen overflow-hidden bg-[#030205] select-none"
    >
      {/* Full-viewport 3D WebGL Canvas */}
      {!videoFallback && (
        <div ref={canvasHostRef} className="absolute inset-0 h-screen w-screen" />
      )}

      {/* Optional pre-rendered video fallback if WebGL fails */}
      {videoFallback && (
        <video
          src="/assets/video/fallen-intro.mp4"
          autoPlay
          muted={muted}
          playsInline
          onEnded={finishIntro}
          onError={finishIntro}
          className="h-screen w-screen object-cover"
        />
      )}

      {/* Scene 5 — Metallic Logo Reveal (angel stays visible behind branding) */}
      <div
        ref={brandRef}
        className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-6 ${brandShown ? "" : "opacity-0"}`}
      >
        <div className="relative flex flex-col items-center text-center">
          <div className="pointer-events-none absolute -inset-20 rounded-full bg-crimson/20 blur-[100px]" />
          <FallenCrest className="relative mb-5 h-16 w-16 text-crimson drop-shadow-[0_0_28px_rgba(220,20,60,0.95)]" />
          <h1
            className="relative whitespace-nowrap font-display text-4xl font-extrabold tracking-[0.18em] text-transparent sm:text-7xl sm:tracking-[0.22em]"
            style={{
              backgroundImage:
                "linear-gradient(180deg, #ffffff 0%, #d4d4d8 44%, #71717a 76%, #dc143c 100%)",
              WebkitBackgroundClip: "text",
              filter: "drop-shadow(0 0 34px rgba(220,20,60,0.65))",
            }}
          >
            THE FALLENS
          </h1>
          <div className="mt-4 h-px w-48 bg-gradient-to-r from-transparent via-crimson to-transparent sm:w-72" />
          <p className="mt-4 font-tactical text-xs font-semibold uppercase tracking-[0.42em] text-rose-100/90 sm:text-sm">
            ONE CLAN. ONE LEGACY.
          </p>
        </div>
      </div>

      {/* Subtle Cinema Letterbox Vignette */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(3,2,5,0.72)_100%)]" />

      {/* Minimal HUD Controls */}
      <div className="absolute left-5 top-5 z-30 flex items-center gap-2.5 sm:left-7 sm:top-6">
        <span className="h-1.5 w-1.5 rounded-full bg-crimson shadow-[0_0_10px_#dc143c]" />
        <span className="font-tactical text-[10px] font-semibold uppercase tracking-[0.28em] text-zinc-300/90 sm:text-xs">
          {chapter}
        </span>
      </div>

      <div className="absolute right-5 top-5 z-30 flex items-center gap-2 sm:right-7 sm:top-6">
        <button
          type="button"
          onClick={toggleMute}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-black/45 text-zinc-200 backdrop-blur transition hover:border-crimson/60 hover:text-white"
          aria-label={muted ? "Unmute cinematic audio" : "Mute cinematic audio"}
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={finishIntro}
          className="rounded-lg border border-white/15 bg-black/45 px-4 py-2 font-tactical text-xs font-bold uppercase tracking-[0.2em] text-zinc-100 backdrop-blur transition hover:border-crimson/70 hover:bg-crimson/20 hover:text-white"
        >
          Skip Intro
        </button>
      </div>

      {/* Subtle bottom progress bar */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-30 h-[2px] bg-white/10">
        <div
          ref={progressBarRef}
          className="h-full origin-left bg-gradient-to-r from-crimson/40 via-crimson to-rose-300"
          style={{ transform: "scaleX(0)" }}
        />
      </div>
    </div>
  );
}
