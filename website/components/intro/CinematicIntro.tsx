"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { FallenCrest } from "@/components/ui/Primitives";

const INTRO_STORAGE_KEY = "fallen_intro_seen_v4";

const SCENES = [
  "/assets/cinematic/scene1-blood-moon.jpg",
  "/assets/cinematic/scene2-samurai-silhouette.jpg",
  "/assets/cinematic/scene3-katana-draw.jpg",
  "/assets/cinematic/scene4-slash-burst.jpg",
] as const;

interface MapleLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  phase: number;
  depth: number;
  alpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
}

interface FogPuff {
  x: number;
  y: number;
  radius: number;
  speed: number;
  alpha: number;
  color: string;
}

function drawMapleLeaf(
  ctx: CanvasRenderingContext2D,
  size: number,
  alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#c8102e";
  ctx.shadowColor = "rgba(220,20,60,0.6)";
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.25, -size * 0.35);
  ctx.lineTo(size * 0.9, -size * 0.45);
  ctx.lineTo(size * 0.45, 0);
  ctx.lineTo(size * 0.72, size * 0.55);
  ctx.lineTo(size * 0.12, size * 0.32);
  ctx.lineTo(0, size * 0.92);
  ctx.lineTo(-size * 0.12, size * 0.32);
  ctx.lineTo(-size * 0.72, size * 0.55);
  ctx.lineTo(-size * 0.45, 0);
  ctx.lineTo(-size * 0.9, -size * 0.45);
  ctx.lineTo(-size * 0.25, -size * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function CinematicIntro({
  alwaysAllowReplay = true,
}: {
  alwaysAllowReplay?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [chapter, setChapter] = useState("I — THE BLOOD MOON");

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const scene1Ref = useRef<HTMLImageElement | null>(null);
  const scene2Ref = useRef<HTMLImageElement | null>(null);
  const scene3Ref = useRef<HTMLImageElement | null>(null);
  const scene4Ref = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glintRef = useRef<HTMLDivElement | null>(null);
  const slashBeamRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const topCurtainRef = useRef<HTMLDivElement | null>(null);
  const bottomCurtainRef = useRef<HTMLDivElement | null>(null);
  const brandRef = useRef<HTMLDivElement | null>(null);
  const taglineRef = useRef<HTMLParagraphElement | null>(null);

  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const sparksRef = useRef<Spark[]>([]);
  const windBoostRef = useRef(1);
  const finishedRef = useRef(false);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Ignore storage access errors in strict privacy browsers
    }
    timelineRef.current?.kill();
    timelineRef.current = null;
    setVisible(false);
  }, []);

  const skipIntro = useCallback(() => {
    timelineRef.current?.kill();
    if (!overlayRef.current) {
      finishIntro();
      return;
    }
    gsap.to(overlayRef.current, {
      opacity: 0,
      duration: 0.35,
      ease: "power2.out",
      onComplete: finishIntro,
    });
  }, [finishIntro]);

  useEffect(() => {
    // Preload all 4 paintings quietly in background
    SCENES.forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });

    const launch = (force = false) => {
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced && !force) {
        try {
          sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
        } catch {
          // ignore
        }
        return;
      }
      if (!force) {
        try {
          if (sessionStorage.getItem(INTRO_STORAGE_KEY) === "1") {
            return;
          }
        } catch {
          // proceed
        }
      }
      finishedRef.current = false;
      sparksRef.current = [];
      windBoostRef.current = 1;
      setChapter("I — THE BLOOD MOON");
      setVisible(true);
    };

    launch(false);

    if (!alwaysAllowReplay) return;
    const handleReplay = () => launch(true);
    window.addEventListener("fallen:replay-intro", handleReplay);
    return () => window.removeEventListener("fallen:replay-intro", handleReplay);
  }, [alwaysAllowReplay]);

  // Live 60fps Canvas FX (drifting fog + tumbling crimson maple leaves + spark bursts)
  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isMobile = window.innerWidth < 768;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    const leafCount = isMobile ? 42 : 90;
    const leaves: MapleLeaf[] = Array.from({ length: leafCount }, () => {
      const depth = 0.4 + Math.random() * 0.9;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (0.6 + Math.random() * 1.4) * depth,
        vy: (0.55 + Math.random() * 1.15) * depth,
        size: (4 + Math.random() * 8) * depth,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.045,
        phase: Math.random() * Math.PI * 2,
        depth,
        alpha: 0.35 + Math.random() * 0.5,
      };
    });

    const fogPuffs: FogPuff[] = Array.from({ length: isMobile ? 6 : 11 }, (_, i) => ({
      x: (i / (isMobile ? 6 : 11)) * width * 1.3,
      y: height * (0.62 + Math.random() * 0.35),
      radius: 220 + Math.random() * 240,
      speed: 0.28 + Math.random() * 0.42,
      alpha: 0.08 + Math.random() * 0.08,
      color: i % 2 === 0 ? "120, 12, 26" : "24, 16, 22",
    }));

    let rafId = 0;
    let tick = 0;
    const draw = () => {
      rafId = requestAnimationFrame(draw);
      tick += 0.016;
      const wind = windBoostRef.current;
      ctx.clearRect(0, 0, width, height);

      // 1. Volumetric Drifting Fog
      for (const f of fogPuffs) {
        f.x += f.speed * wind;
        if (f.x - f.radius > width) {
          f.x = -f.radius;
        }
        const grad = ctx.createRadialGradient(f.x, f.y, 10, f.x, f.y, f.radius);
        grad.addColorStop(0, `rgba(${f.color}, ${f.alpha})`);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(f.x - f.radius, f.y - f.radius, f.radius * 2, f.radius * 2);
      }

      // 2. Tumbling Crimson Maple Leaves
      for (const l of leaves) {
        l.x += (l.vx + Math.sin(tick * 1.4 + l.phase) * 0.65) * wind;
        l.y += l.vy * (0.7 + 0.3 * wind);
        l.angle += l.spin * wind;
        if (l.x > width + 30) l.x = -30;
        if (l.y > height + 30) {
          l.y = -30;
          l.x = Math.random() * width;
        }
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.angle);
        drawMapleLeaf(ctx, l.size, l.alpha);
        ctx.restore();
      }

      // 3. Explosive Horizontal Katana Sparks
      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.14;
        s.vx *= 0.985;
        s.alpha -= s.decay;
        if (s.alpha <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = s.color;
        ctx.shadowColor = "#ff1e3c";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.size * 2.2, s.size * 0.65, Math.atan2(s.vy, s.vx), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };
    draw();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [visible]);

  // GSAP 5-Scene Continuous Cinema Choreography (~10.8s)
  useEffect(() => {
    if (!visible) return;

    const triggerSlashSparks = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const palette = ["#ffffff", "#ffd6d9", "#ff2a4b", "#dc143c", "#ff7a33"];
      const burst: Spark[] = [];
      const count = w < 768 ? 75 : 155;
      for (let i = 0; i < count; i++) {
        const px = Math.random() * w;
        const py = h * 0.5 + (Math.random() - 0.5) * 44;
        const speed = 3 + Math.random() * 16;
        const angle = (Math.random() - 0.5) * 0.85 + (Math.random() < 0.72 ? 0 : Math.PI);
        burst.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - Math.random() * 2,
          size: 1.5 + Math.random() * 3.8,
          alpha: 0.95,
          decay: 0.015 + Math.random() * 0.022,
          color: palette[Math.floor(Math.random() * palette.length)],
        });
      }
      sparksRef.current = burst;
    };

    const tl = gsap.timeline({ onComplete: finishIntro });
    timelineRef.current = tl;

    gsap.set([scene1Ref.current, scene2Ref.current, scene3Ref.current, scene4Ref.current], {
      opacity: 0,
      scale: 1.08,
    });
    gsap.set(slashBeamRef.current, { scaleX: 0, opacity: 0, transformOrigin: "0% 50%" });
    gsap.set(glintRef.current, { opacity: 0, xPercent: -120 });

    // ── SCENE 1: THE BLOOD MOON (0.0s → 2.6s) ───────────────────────────────
    tl.to(scene1Ref.current, { opacity: 1, duration: 1.15, ease: "power2.out" }, 0.05)
      .to(
        scene1Ref.current,
        { scale: 1.16, yPercent: -1.8, duration: 2.9, ease: "power1.inOut" },
        0,
      )

      // ── SCENE 2: THE SAMURAI APPEARS (2.4s → 5.1s) ────────────────────────
      .call(() => setChapter("II — THE WARRIOR"), undefined, 2.35)
      .to(windBoostRef, { current: 1.85, duration: 1.8, ease: "power2.inOut" }, 2.4)
      .to(scene2Ref.current, { opacity: 1, duration: 0.85, ease: "power2.inOut" }, 2.4)
      .to(
        scene2Ref.current,
        { scale: 1.15, yPercent: -1.5, duration: 2.8, ease: "power1.inOut" },
        2.4,
      )
      .to(scene1Ref.current, { opacity: 0, duration: 0.7 }, 2.6)

      // ── SCENE 3: THE SWORD DRAW (4.9s → 7.4s) ─────────────────────────────
      .call(() => setChapter("III — THE DRAW"), undefined, 4.85)
      .to(windBoostRef, { current: 2.5, duration: 1.4, ease: "power2.in" }, 5.0)
      .to(scene3Ref.current, { opacity: 1, duration: 0.65, ease: "power2.inOut" }, 4.9)
      .fromTo(
        scene3Ref.current,
        { scale: 1.04, xPercent: -1.2 },
        { scale: 1.16, xPercent: 1.4, duration: 2.6, ease: "power2.inOut" },
        4.9,
      )
      .to(scene2Ref.current, { opacity: 0, duration: 0.55 }, 5.1)
      // Specular metallic katana glint sweep
      .to(glintRef.current, { opacity: 0.88, duration: 0.14 }, 5.65)
      .to(glintRef.current, { xPercent: 130, duration: 0.9, ease: "power2.inOut" }, 5.65)
      .to(glintRef.current, { opacity: 0, duration: 0.25 }, 6.35)

      // ── SCENE 4: THE FINAL SLASH (7.25s → 8.4s) ───────────────────────────
      .call(() => setChapter("IV — THE SLASH"), undefined, 7.2)
      .to(windBoostRef, { current: 4.2, duration: 0.35, ease: "power4.in" }, 7.25)
      .to(scene4Ref.current, { opacity: 1, duration: 0.12, ease: "power4.in" }, 7.28)
      .fromTo(
        scene4Ref.current,
        { scale: 1.18 },
        { scale: 1.02, duration: 0.65, ease: "power3.out" },
        7.28,
      )
      .to(scene3Ref.current, { opacity: 0, duration: 0.18 }, 7.3)
      // Full-screen blazing white-crimson horizontal slash cut
      .to(slashBeamRef.current, { opacity: 1, duration: 0.04 }, 7.28)
      .to(slashBeamRef.current, { scaleX: 1.06, duration: 0.22, ease: "power4.out" }, 7.28)
      .call(triggerSlashSparks, undefined, 7.32)
      // Red-white flash + sharp horizontal camera shake
      .to(flashRef.current, { opacity: 0.78, duration: 0.06, ease: "power2.out" }, 7.32)
      .to(stageRef.current, { x: -12, y: 6, duration: 0.04, ease: "none" }, 7.32)
      .to(stageRef.current, { x: 11, y: -5, duration: 0.04, ease: "none" }, 7.36)
      .to(stageRef.current, { x: -6, y: 3, duration: 0.04, ease: "none" }, 7.4)
      .to(stageRef.current, { x: 0, y: 0, duration: 0.08, ease: "power2.out" }, 7.44)
      .to(flashRef.current, { opacity: 0, duration: 0.42, ease: "power2.out" }, 7.38)
      .to(slashBeamRef.current, { opacity: 0, duration: 0.4, ease: "power2.out" }, 7.62)
      // Split darkness closing over slash to reveal FALLEN logo
      .to([topCurtainRef.current, bottomCurtainRef.current], { opacity: 1, duration: 0.32, ease: "power2.in" }, 7.92)
      .to(scene4Ref.current, { opacity: 0, duration: 0.35 }, 7.96)
      .to(windBoostRef, { current: 1.0, duration: 1.0 }, 8.0)

      // ── SCENE 5: THE FALLENS BRANDING (8.3s → 10.7s) ──────────────────────
      .call(() => setChapter("V — THE FALLENS"), undefined, 8.25)
      .fromTo(
        brandRef.current,
        { opacity: 0, scale: 0.88, y: 16 },
        { opacity: 1, scale: 1, y: 0, duration: 0.75, ease: "power3.out" },
        8.25,
      )
      .fromTo(
        taglineRef.current,
        { opacity: 0, letterSpacing: "0.62em" },
        { opacity: 1, letterSpacing: "0.38em", duration: 0.75, ease: "power2.out" },
        8.55,
      )
      // Smooth dissolve straight into Public Landing Page
      .to(overlayRef.current, { opacity: 0, duration: 0.7, ease: "power2.inOut" }, 10.0);

    return () => {
      tl.kill();
    };
  }, [visible, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="The Fallens Samurai Cinematic Introduction"
      className="fixed inset-0 z-[100] h-screen w-screen overflow-hidden bg-black select-none"
    >
      {/* Full-viewport 100vw × 100vh edge-to-edge painted cinema stage (NO boxes, NO GIF) */}
      <div ref={stageRef} className="absolute inset-0 h-full w-full overflow-hidden">
        <img
          ref={scene1Ref}
          src={SCENES[0]}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center opacity-0 will-change-transform"
        />
        <img
          ref={scene2Ref}
          src={SCENES[1]}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center opacity-0 will-change-transform"
        />
        <img
          ref={scene3Ref}
          src={SCENES[2]}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center opacity-0 will-change-transform"
        />
        <img
          ref={scene4Ref}
          src={SCENES[3]}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center opacity-0 will-change-transform"
        />

        {/* Subtle metallic glint sweep across Scene 3 katana */}
        <div
          ref={glintRef}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 rotate-12 bg-gradient-to-r from-transparent via-white/35 to-transparent opacity-0 blur-xl"
        />
      </div>

      {/* Live 60fps Canvas FX: Volumetric Fog, Crimson Maple Leaves, Slash Sparks */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-10 h-full w-full"
      />

      {/* Cinematic edge vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.78) 100%)",
        }}
      />

      {/* Blazing full-viewport horizontal katana slash beam (Scene 4) */}
      <div
        ref={slashBeamRef}
        className="pointer-events-none absolute left-0 right-0 top-1/2 z-20 h-[6px] -translate-y-1/2 bg-gradient-to-r from-crimson via-white to-crimson opacity-0 shadow-[0_0_28px_#dc143c,0_0_72px_#ff1e42,0_0_120px_#ff6b6b]"
      />

      {/* Screen-split darkness backing for Scene 5 branding */}
      <div
        ref={topCurtainRef}
        className="pointer-events-none absolute inset-x-0 top-0 z-20 h-1/2 bg-gradient-to-b from-black via-black/95 to-[#180308]/92 opacity-0"
      />
      <div
        ref={bottomCurtainRef}
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-1/2 bg-gradient-to-t from-black via-black/95 to-[#180308]/92 opacity-0"
      />

      {/* Scene 5 — Metallic THE FALLENS Branding Reveal */}
      <div
        ref={brandRef}
        className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-6 opacity-0"
      >
        <div className="relative flex flex-col items-center text-center">
          <div className="pointer-events-none absolute -inset-16 rounded-full bg-crimson/25 blur-[95px]" />
          <FallenCrest className="relative mb-5 h-16 w-16 text-crimson drop-shadow-[0_0_26px_rgba(220,20,60,0.9)]" />
          <h1
            className="relative whitespace-nowrap font-display text-4xl font-extrabold tracking-[0.18em] text-transparent sm:text-7xl sm:tracking-[0.22em]"
            style={{
              backgroundImage:
                "linear-gradient(180deg, #ffffff 0%, #e4e4e7 48%, #71717a 78%, #dc143c 100%)",
              WebkitBackgroundClip: "text",
              filter: "drop-shadow(0 0 32px rgba(220,20,60,0.58))",
            }}
          >
            THE FALLENS
          </h1>
          <div className="fallen-divider my-5 w-64 sm:w-96" />
          <p
            ref={taglineRef}
            className="font-tactical text-sm font-semibold uppercase tracking-[0.38em] text-rose-200/90 opacity-0 sm:text-base"
          >
            One Clan. One Legacy.
          </p>
        </div>
      </div>

      {/* Red-white impact flash */}
      <div
        ref={flashRef}
        className="pointer-events-none absolute inset-0 z-40 bg-gradient-to-r from-crimson via-white to-crimson opacity-0"
      />

      {/* Minimal Chapter Indicator */}
      <div className="pointer-events-none fixed bottom-6 left-6 z-50 flex items-center gap-3">
        <span className="h-1.5 w-1.5 rounded-full bg-crimson shadow-[0_0_8px_#dc143c]" />
        <span className="font-tactical text-[11px] font-semibold uppercase tracking-[0.28em] text-zinc-200/85">
          {chapter}
        </span>
      </div>

      {/* Skip Intro Button */}
      <button
        type="button"
        onClick={skipIntro}
        className="fixed bottom-6 right-6 z-50 rounded-md border border-crimson/55 bg-black/70 px-4 py-2 font-tactical text-xs font-bold uppercase tracking-[0.22em] text-zinc-100 backdrop-blur-md transition hover:border-crimson hover:bg-crimson/25 hover:text-white focus:outline-none focus:ring-2 focus:ring-crimson"
      >
        Skip Intro
      </button>
    </div>
  );
}
