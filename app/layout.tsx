import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { content } from "@/lib/content";
import "./globals.css";
import "./hero.css";
import "./deck.css";
import "./sections.css";
import "./about.css";
import "./identity.css";
import "./work.css";
import "./services.css";
import "./contact.css";

// The chrome intro word and big headings: a round, heavy geometric sans
const display = localFont({
  src: "./fonts/montserrat-latin.woff2",
  weight: "100 900",
  variable: "--font-display",
  display: "swap",
});

const sans = localFont({ src: "./fonts/geist-latin.woff2", weight: "100 900", variable: "--font-sans", display: "swap" });
const mono = localFont({ src: "./fonts/geist-mono-latin.woff2", weight: "100 900", variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: content.meta.title,
  description: content.meta.description,
  openGraph: { title: content.meta.title, description: content.meta.description, type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#050507",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Before paint: mark that JS runs, and whether the intro will play, so the first frame already shows either
// the black intro stage or the finished hero. Visitors always get the intro unless they ask for reduced motion;
// ?intro=0 skips it only in `npm run dev`, for editing.
const DEV = process.env.NODE_ENV !== "production";
const boot = `(function(){var DEV=${DEV};try{var d=document.documentElement;d.classList.add('js');var q=new URLSearchParams(location.search);var skip=location.pathname!=='/'||(DEV&&q.get('intro')==='0')||matchMedia('(prefers-reduced-motion: reduce)').matches;d.classList.add(skip?'intro-skip':'intro-play');if('scrollRestoration' in history)history.scrollRestoration='manual';}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
