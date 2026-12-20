import type { ReactNode } from "react";
import { cn } from "@/lib/format";

export function FallenCrest({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-8 w-8", className)}
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="20" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="24" cy="24" r="14" fill="currentColor" fillOpacity="0.14" />
      <path d="M11 33L37 13" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M19 15H30M19 15V33M19 23.5H27.5"
        stroke="#F8FAFC"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Panel({
  children,
  className,
  accent = false,
}: {
  children: ReactNode;
  className?: string;
  accent?: boolean;
}) {
  return (
    <div className={cn(accent ? "fallen-panel-crimson" : "fallen-panel", "rounded-xl p-5", className)}>
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="font-display text-lg font-semibold tracking-wider text-zinc-50">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-zinc-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  highlight = false,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: ReactNode;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        highlight ? "fallen-panel-crimson" : "fallen-panel",
        "fallen-card-hover relative overflow-hidden rounded-xl p-5",
      )}
    >
      <div className="pointer-events-none absolute -right-4 -top-4 h-20 w-20 rounded-full bg-crimson/10 blur-2xl" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-tactical text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
            {label}
          </p>
          <p className="mt-2 font-tactical text-3xl font-bold tracking-wide text-white">{value}</p>
          {sublabel && <p className="mt-1 text-xs text-zinc-500">{sublabel}</p>}
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-crimson/30 bg-crimson/10 text-crimson-bright">
          {icon}
        </div>
      </div>
    </div>
  );
}

export function RankBadge({
  name,
  color,
  className,
}: {
  name: string;
  color?: string;
  className?: string;
}) {
  const safeColor = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#A1A1AA";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-tactical text-xs font-semibold uppercase tracking-wider",
        className,
      )}
      style={{
        color: safeColor,
        borderColor: `${safeColor}55`,
        backgroundColor: `${safeColor}18`,
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: safeColor }} />
      {name}
    </span>
  );
}

export function Avatar({
  src,
  name,
  size = "md",
  className,
}: {
  src: string | null | undefined;
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const dims =
    size === "sm"
      ? "h-8 w-8 text-xs"
      : size === "lg"
        ? "h-14 w-14 text-lg"
        : size === "xl"
          ? "h-20 w-20 text-2xl"
          : "h-10 w-10 text-sm";

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        className={cn(dims, "shrink-0 rounded-full border border-white/15 object-cover", className)}
      />
    );
  }

  const initial = (name || "?").trim().charAt(0).toUpperCase();
  return (
    <div
      className={cn(
        dims,
        "flex shrink-0 items-center justify-center rounded-full border border-crimson/35 bg-gradient-to-br from-crimson/30 to-zinc-900 font-display font-bold text-zinc-100",
        className,
      )}
      aria-label={name}
    >
      {initial}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/25 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-crimson/25 bg-crimson/10 text-crimson-bright">
        {icon}
      </div>
      <h3 className="font-display text-base font-semibold text-zinc-100">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHero({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.07] pb-5">
      <div>
        <p className="font-tactical text-xs font-semibold uppercase tracking-[0.26em] text-crimson-bright">
          {eyebrow}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-wider text-white sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">{description}</p>
      </div>
      {action}
    </div>
  );
}
