"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { Volume2, VolumeX } from "lucide-react";
import { FallenCrest } from "@/components/ui/Primitives";
import { CinematicAudio } from "./angel/audio";

const INTRO_STORAGE_KEY = "fallen_intro_seen_v6";

const SCENES = [
  "/assets/cinematic/angel1-blood-moon.jpg",
  "/assets/cinematic/angel2-descent.jpg",
  "/assets/cinematic/angel3-wing-expansion.jpg",
  "/assets/cinematic/angel4-wing-sweep.jpg",
] as const;

interface FeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  phase: number;
  alpha: number;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
}

export function CinematicIntro() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [muted, setMuted] = useState(false);
  const [chapter, setChapter] = useState("I — THE BLOOD MOON");

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sceneRefs = useRef<Array<HTMLImageElement | null>>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const brandRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const audioRef = useRef<CinematicAudio | null>(null);
  const hasPlayedRef = useRef(false);

  const finishIntro = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Ignore storage restrictions.
    }
    if (tlRef.current) {
      tlRef.current.kill();
      tlRef.current = null;
    }
    audioRef.current?.fadeOutAndDispose();
    audioRef.current = null;
    setVisible(false);
    document.body.style.overflow = "";
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  // Play once per browser session on the public landing page ("/").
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

  // Listen for "Replay Intro" trigger from landing page / settings.
  useEffect(() => {
    const handleReplay = () => {
      try {
        sessionStorage.removeItem(INTRO_STORAGE_KEY);
      } catch {
        // ignore
      }
      hasPlayedRef.current = true;
      setChapter("I — THE BLOOD MOON");
      setVisible(true);
    };
    window.addEventListener("fallen:replay-intro", handleReplay);
    return () => window.removeEventListener("fallen:replay-intro", handleReplay);
  }, []);

  // Main 2D layered painting + Canvas FX + GSAP timeline
  useEffect(() => {
    if (!visible || !canvasRef.current) return;
    document.body.style.overflow = "hidden";

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isMobile = window.innerWidth < 768;
    let w = window.innerWidth;
    let h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // Preload all 4 paintings quietly
    SCENES.forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    // Live FX state controlled by GSAP
    const fx = {
      shockRadius: 0,
      shockAlpha: 0,
      slashProgress: 0,
      slashAlpha: 0,
      fogAlpha: 0.42,
      shake: 0,
      progress: 0,
      windBoost: 1,
    };

    const featherCount = isMobile ? 42 : 95;
    const feathers: FeatherParticle[] = Array.from({ length: featherCount }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 45,
      vy: 38 + Math.random() * 80,
      size: 6 + Math.random() * 16,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 2.2,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.55,
    }));

    const emberCount = isMobile ? 55 : 130;
    const embers: EmberParticle[] = Array.from({ length: emberCount }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 28,
      vy: -(24 + Math.random() * 75),
      size: 1.2 + Math.random() * 2.8,
      alpha: 0.35 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
    }));

    let bolts: LightningBolt[] = [];
    let lightningTimer = 1.1;

    const spawnLightning = () => {
      const startX = w * (0.12 + Math.random() * 0.76);
      const pts = [{ x: startX, y: 0 }];
      let x = startX;
      let y = 0;
      const steps = 9;
      for (let i = 1; i <= steps; i++) {
        x += (Math.random() - 0.5) * 90;
        y += (h * 0.58) / steps;
        pts.push({ x, y });
      }
      bolts.push({ points: pts, life: 0, maxLife: 0.22 });
    };

    const burstFeathers = (strength: number) => {
      const cx = w * 0.5;
      const cy = h * 0.45;
      for (const f of feathers) {
        const dx = f.x - cx;
        const dy = f.y - cy;
        const len = Math.max(20, Math.hypot(dx, dy));
        f.vx += (dx / len) * (220 + Math.random() * 340) * strength;
        f.vy += (dy / len) * (150 + Math.random() * 260) * strength;
        f.spin *= 1.8;
      }
    };

    const drawFeather = (f: FeatherParticle) => {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.globalAlpha = f.alpha;
      const s = f.size;

      // Dark obsidian feather silhouette with faint crimson rim edge
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.42, -s * 0.45, s * 0.36, s * 0.55, 0, s);
      ctx.bezierCurveTo(-s * 0.36, s * 0.55, -s * 0.42, -s * 0.45, 0, -s);
      ctx.fillStyle = "#08060a";
      ctx.fill();
      ctx.strokeStyle = "rgba(220, 20, 60, 0.32)";
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // Faint central rachis line
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.92);
      ctx.lineTo(0, s * 0.95);
      ctx.strokeStyle = "rgba(255, 90, 105, 0.22)";
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.restore();
    };

    // Start subtle optional dark audio drone
    const audio = new CinematicAudio();
    audio.setMuted(muted);
    audio.start();
    audioRef.current = audio;

    // ── GSAP Master Cinematic Choreography (~11.4s) ─────────────────────────
    const [s1, s2, s3, s4] = sceneRefs.current;
    const tl = gsap.timeline({
      defaults: { ease: "power2.out" },
      onComplete: finishIntro,
    });
    tlRef.current = tl;

    tl.to(fx, { progress: 1, duration: 11.2, ease: "none" }, 0);

    // Scene 1: Blood Moon (0.0s → 2.6s)
    tl.call(() => setChapter("I — THE BLOOD MOON"), undefined, 0);
    if (s1) {
      tl.fromTo(
        s1,
        { opacity: 0, scale: 1.09, y: 12 },
        { opacity: 1, scale: 1.02, y: 0, duration: 2.5, ease: "power2.out" },
        0,
      );
    }
    tl.call(() => spawnLightning(), undefined, 1.3);

    // Scene 2: The Descent (2.2s → 4.9s)
    tl.call(() => setChapter("II — THE DESCENT"), undefined, 2.25);
    if (s2) {
      tl.fromTo(
        s2,
        { opacity: 0, scale: 1.08, y: -26 },
        { opacity: 1, scale: 1.01, y: 0, duration: 2.6, ease: "power2.out" },
        2.2,
      );
    }
    if (s1) tl.to(s1, { opacity: 0, duration: 0.9 }, 2.45);
    tl.call(() => spawnLightning(), undefined, 3.5);

    // Scene 3: Wing Expansion — Main Highlight (4.6s → 7.4s)
    tl.call(() => {
      setChapter("III — THE WING EXPANSION");
      spawnLightning();
      audio.triggerBassImpact(1.1);
      burstFeathers(0.8);
    }, undefined, 4.6);
    if (s3) {
      tl.fromTo(
        s3,
        { opacity: 0, scale: 0.97 },
        { opacity: 1, scale: 1.06, duration: 2.8, ease: "power2.out" },
        4.55,
      );
    }
    if (s2) tl.to(s2, { opacity: 0, duration: 0.65 }, 4.7);
    tl.to(fx, { shockRadius: 1, shockAlpha: 0.92, duration: 1.45, ease: "power2.out" }, 4.7)
      .to(fx, { shockAlpha: 0, duration: 0.55 }, 5.6)
      .to(fx, { shake: 8, windBoost: 1.9, duration: 0.2 }, 4.65)
      .to(fx, { shake: 0, windBoost: 1.2, duration: 1.1 }, 4.9);

    // Scene 4: Wing Sweep — Crimson Energy Climax (7.0s → 8.8s)
    tl.call(() => {
      setChapter("IV — THE WING SWEEP");
      spawnLightning();
      audio.triggerBassImpact(1.4);
      burstFeathers(1.65);
    }, undefined, 7.0);
    if (s4) {
      tl.fromTo(
        s4,
        { opacity: 0, scale: 1.12 },
        { opacity: 1, scale: 1.03, duration: 1.6, ease: "power3.out" },
        6.95,
      );
    }
    if (s3) tl.to(s3, { opacity: 0.28, duration: 0.55 }, 7.05);
    tl.to(fx, { slashProgress: 1, slashAlpha: 1, duration: 0.55, ease: "power3.out" }, 7.18)
      .to(fx, { slashAlpha: 0, duration: 0.65 }, 7.72)
      .to(fx, { shake: 15, windBoost: 2.6, duration: 0.16 }, 7.22)
      .to(fx, { shake: 0, windBoost: 1.0, duration: 0.8 }, 7.45);

    if (flashRef.current) {
      tl.fromTo(
        flashRef.current,
        { opacity: 0 },
        { opacity: 0.62, duration: 0.1, ease: "power2.out" },
        7.24,
      ).to(flashRef.current, { opacity: 0, duration: 0.55, ease: "power2.in" }, 7.35);
    }

    // Scene 5: Metallic THE FALLENS Logo Reveal (angel stays subtly behind)
    tl.call(() => setChapter("V — THE FALLENS"), undefined, 8.45);
    if (s4) tl.to(s4, { opacity: 0, duration: 0.85 }, 8.35);
    if (s3) tl.to(s3, { opacity: 0.34, scale: 1.09, duration: 1.8, ease: "power1.out" }, 8.4);
    if (brandRef.current) {
      tl.fromTo(
        brandRef.current,
        { opacity: 0, scale: 0.9, y: 14 },
        { opacity: 1, scale: 1, y: 0, duration: 0.85, ease: "power3.out" },
        8.5,
      );
    }

    // Scene 6: Smooth dissolve straight into public landing page ("/")
    if (rootRef.current) {
      tl.to(rootRef.current, { opacity: 0, duration: 0.85, ease: "power2.inOut" }, 10.6);
    }

    // 60fps Canvas Render Loop
    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      elapsed += dt;

      ctx.clearRect(0, 0, w, h);

      // Subtle drifting crimson atmospheric mist along bottom
      const mistGrad = ctx.createLinearGradient(0, h * 0.58, 0, h);
      mistGrad.addColorStop(0, "rgba(18, 4, 8, 0)");
      mistGrad.addColorStop(0.55, `rgba(92, 10, 22, ${0.18 * fx.fogAlpha})`);
      mistGrad.addColorStop(1, "rgba(6, 3, 6, 0.72)");
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, h * 0.55, w, h * 0.45);

      // Procedural crimson lightning flashes
      lightningTimer -= dt;
      if (lightningTimer <= 0 && elapsed < 8.4) {
        spawnLightning();
        lightningTimer = 1.9 + Math.random() * 2.5;
      }
      bolts = bolts.filter((b) => {
        b.life += dt;
        const a = 1 - b.life / b.maxLife;
        if (a <= 0) return false;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 70, 90, ${a * 0.85})`;
        ctx.shadowColor = "#dc143c";
        ctx.shadowBlur = 18;
        ctx.lineWidth = 2.4 * a;
        ctx.beginPath();
        b.points.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.restore();
        return true;
      });

      // Expanding crimson shockwave ring on Scene 3 (Wing Expansion)
      if (fx.shockAlpha > 0.01) {
        const cx = w * 0.5;
        const cy = h * 0.44;
        const rad = fx.shockRadius * Math.max(w, h) * 0.62;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 55, 75, ${fx.shockAlpha * 0.85})`;
        ctx.shadowColor = "#ff1e3a";
        ctx.shadowBlur = 32;
        ctx.lineWidth = Math.max(2, (1 - fx.shockRadius) * 26);
        ctx.stroke();
        ctx.restore();
      }

      // Dynamic diagonal crimson slash beam on Scene 4 (Wing Sweep)
      if (fx.slashAlpha > 0.01) {
        ctx.save();
        const reach = fx.slashProgress * w * 1.45;
        ctx.translate(w * 0.5, h * 0.52);
        ctx.rotate(-0.42);
        const grad = ctx.createLinearGradient(-reach / 2, 0, reach / 2, 0);
        grad.addColorStop(0, "rgba(220,20,60,0)");
        grad.addColorStop(0.5, `rgba(255,220,220,${fx.slashAlpha})`);
        grad.addColorStop(1, "rgba(220,20,60,0)");
        ctx.fillStyle = grad;
        ctx.shadowColor = "#ff143c";
        ctx.shadowBlur = 42;
        ctx.fillRect(-reach / 2, -16 * fx.slashAlpha, reach, 32 * fx.slashAlpha);
        ctx.restore();
      }

      // Glowing rising embers
      for (const e of embers) {
        e.x += (e.vx + Math.sin(elapsed * 2 + e.phase) * 18) * dt * fx.windBoost;
        e.y += e.vy * dt * fx.windBoost;
        if (e.y < -10) {
          e.y = h + 10;
          e.x = Math.random() * w;
        }
        ctx.save();
        ctx.globalAlpha = e.alpha * (0.55 + 0.45 * Math.sin(elapsed * 5 + e.phase));
        ctx.fillStyle = "#ff454f";
        ctx.shadowColor = "#dc143c";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Tumbling black feathers
      for (const f of feathers) {
        f.x += (f.vx + Math.sin(elapsed * 1.7 + f.phase) * 32) * dt * fx.windBoost;
        f.y += f.vy * dt * fx.windBoost;
        f.vx *= Math.pow(0.88, dt);
        f.angle += f.spin * dt;
        if (f.y > h + 30 || f.x < -60 || f.x > w + 60) {
          f.x = Math.random() * w;
          f.y = -25 - Math.random() * 40;
          f.vx = (Math.random() - 0.5) * 45;
          f.vy = 38 + Math.random() * 80;
        }
        drawFeather(f);
      }

      // Camera shake offset applied to stage wrapper
      if (stageRef.current) {
        if (fx.shake > 0.2) {
          const sx = (Math.random() - 0.5) * fx.shake;
          const sy = (Math.random() - 0.5) * fx.shake;
          stageRef.current.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
        } else {
          stageRef.current.style.transform = "translate3d(0,0,0)";
        }
      }

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${fx.progress})`;
      }
    };
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      tl.kill();
      audio.fadeOutAndDispose();
      document.body.style.overflow = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label="The Fallens — Fallen Angel 2D Cinematic Introduction"
      className="fixed inset-0 z-[100] h-screen w-screen overflow-hidden bg-[#030205] select-none"
    >
      {/* Layered full-bleed paintings stage */}
      <div ref={stageRef} className="absolute inset-0 h-screen w-screen">
        {SCENES.map((src, idx) => (
          <img
            key={src}
            ref={(el) => {
              sceneRefs.current[idx] = el;
            }}
            src={src}
            alt=""
            className="absolute inset-0 h-screen w-screen object-cover object-center opacity-0 will-change-transform"
          />
        ))}
      </div>

      {/* Live 60fps HTML5 Canvas FX (lightning, fog, feathers, embers, shockwave, slash) */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-10 h-screen w-screen" />

      {/* Crimson impact flash */}
      <div
        ref={flashRef}
        className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-br from-rose-200 via-crimson to-black opacity-0 mix-blend-screen"
      />

      {/* Scene 5 — Metallic THE FALLENS Logo Reveal */}
      <div
        ref={brandRef}
        className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-6 opacity-0"
      >
        <div className="relative flex flex-col items-center text-center">
          <div className="pointer-events-none absolute -inset-20 rounded-full bg-crimson/25 blur-[100px]" />
          <FallenCrest className="relative mb-5 h-16 w-16 text-crimson drop-shadow-[0_0_28px_rgba(220,20,60,0.95)]" />
          <h1
            className="relative whitespace-nowrap font-display text-4xl font-extrabold tracking-[0.18em] text-transparent sm:text-7xl sm:tracking-[0.22em]"
            style={{
              backgroundImage:
                "linear-gradient(180deg, #ffffff 0%, #d4d4d8 44%, #71717a 76%, #dc143c 100%)",
              WebkitBackgroundClip: "text",
              filter: "drop-shadow(0 0 34px rgba(220,20,60,0.68))",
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

      {/* Subtle cinema vignette */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_42%,rgba(3,2,5,0.74)_100%)]" />

      {/* Minimal HUD controls */}
      <div className="absolute left-5 top-5 z-30 flex items-center gap-2.5 sm:left-7 sm:top-6">
        <span className="h-1.5 w-1.5 rounded-full bg-crimson shadow-[0_0_10px_#dc143c]" />
        <span className="font-tactical text-[10px] font-semibold uppercase tracking-[0.28em] text-zinc-200/90 sm:text-xs">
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

      {/* Bottom progress bar */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-30 h-[2px] bg-white/10">
        <div
          ref={progressRef}
          className="h-full origin-left bg-gradient-to-r from-crimson/40 via-crimson to-rose-300"
          style={{ transform: "scaleX(0)" }}
        />
      </div>
    </div>
  );
}
