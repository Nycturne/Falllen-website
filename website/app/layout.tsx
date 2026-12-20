import type { Metadata } from "next";
import { Cinzel, Inter, Rajdhani } from "next/font/google";
import "./globals.css";
import { getServerSession } from "@/lib/auth";
import { getEnvStatus, getServerEnv } from "@/lib/env";
import { CinematicIntro } from "@/components/intro/CinematicIntro";
import { AppShell } from "@/components/layout/AppShell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-cinzel",
  display: "swap",
});

const rajdhani = Rajdhani({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-rajdhani",
  display: "swap",
});

export const metadata: Metadata = {
  title: "The Fallens — Official Gaming Clan Portal",
  description:
    "The Fallens official gaming clan ecosystem. Competitive roster, leaderboards, match tracking, announcements, and Creativethefallen Discord bot control.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();
  const env = getServerEnv();
  const envStatus = getEnvStatus();

  return (
    <html
      lang="en"
      className={`${inter.variable} ${cinzel.variable} ${rajdhani.variable}`}
    >
      <head>
        <link rel="preload" as="image" href="/assets/cinematic/scene1-blood-moon.jpg" />
        <link rel="preload" as="image" href="/assets/cinematic/scene2-samurai-silhouette.jpg" />
        <link rel="preload" as="image" href="/assets/cinematic/scene3-katana-draw.jpg" />
        <link rel="preload" as="image" href="/assets/cinematic/scene4-slash-burst.jpg" />
      </head>
      <body className="font-sans antialiased fallen-backdrop text-zinc-100 selection:bg-crimson/40 selection:text-white">
        <CinematicIntro />
        <AppShell
          user={session}
          discordInviteUrl={env.discordInviteUrl || null}
          firebaseReady={envStatus.firebaseConfigured}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}
