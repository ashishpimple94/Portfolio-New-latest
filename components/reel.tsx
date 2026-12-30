"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { getLenis, onIntroDone } from "@/lib/scroll";

/**
 * Recording mode for social reels. Open the page with ?reel (a 40 s reel) or ?reel=35 (30 to 60 s).
 * The intro plays as usual, then the page scrolls itself from top to bottom: slower where the
 * animation happens (the orbit, the About window, the ID scan, the stacking cards), quicker in between,
 * and it rests on the footer when the time is up. Scrolling by hand is ignored while it runs;
 * Escape stops it. Visits without ?reel are not affected.
 */

const DEFAULT_SECONDS = 40;

// Each stretch: where to scroll to, seconds to get there and seconds to rest there, at a comfortable
// pace. They are scaled together to fit the reel length.
type Stop = { to: () => number | null; travel: number; rest: number };

/** Top of a section's scroll range (its pin spacer when it is pinned), in page pixels. */
function top(id: string) {
  const el = document.getElementById(id);
  if (!el) return null;
  const box = el.closest(".pin-spacer") ?? el;
  return box.getBoundingClientRect().top + window.scrollY;
}

/** Last scroll position at which a section still fills the screen: the end of its pin or sticky stage. */
function end(id: string) {
  const el = document.getElementById(id);
  if (!el) return null;
  const box = (el.closest(".pin-spacer") ?? el).getBoundingClientRect();
  return box.top + window.scrollY + box.height - window.innerHeight;
}

const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

const STOPS: Stop[] = [
  { to: () => top("deck"), travel: 1.6, rest: 0 }, // hero dust lifts off, the stack arrives
  { to: () => end("deck"), travel: 7.4, rest: 0.8 }, // fan, pinwheel, fold, then watch the ring spin
  { to: () => top("about"), travel: 1.4, rest: 0 },
  { to: () => end("about"), travel: 3.2, rest: 0.3 }, // the window opens, the words fill in
  // on phones the scan starts before the section top (it is not pinned there), so slow down where it starts
  { to: () => Math.min(top("identity") ?? Infinity, ScrollTrigger.getById("identity-scan")?.start ?? Infinity), travel: 1.4, rest: 0 },
  { to: () => end("identity"), travel: 3.4, rest: 0.5 }, // the scan, then the stamp lands
  { to: () => top("work"), travel: 1.3, rest: 0 },
  { to: () => end("work"), travel: 3.8, rest: 0 }, // the case study cards stack up
  { to: () => top("services"), travel: 1.4, rest: 0 },
  { to: maxScroll, travel: 3, rest: 2 }, // services, then the figures roll on the footer
];

export function Reel() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("reel")) return;
    const asked = Number(params.get("reel"));
    const seconds = asked > 0 ? Math.min(60, Math.max(30, asked)) : DEFAULT_SECONDS;
    const html = document.documentElement;
    html.dataset.reel = "waiting";

    let tl: gsap.core.Timeline | null = null;
    let startCall: gsap.core.Tween | null = null;
    let smooth = 0;
    const target = { y: 0 };

    // Hand scrolling would fight the scripted scroll, so it is swallowed from the end of the intro until
    // the reel is over.
    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const scrollKeys = new Set([" ", "ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"]);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop("stopped");
      else if (scrollKeys.has(e.key)) block(e);
    };
    const opts: AddEventListenerOptions = { capture: true, passive: false };
    const listen = (on: boolean) => {
      if (on) {
        window.addEventListener("wheel", block, opts);
        window.addEventListener("touchmove", block, opts);
        window.addEventListener("keydown", onKey, true);
      } else {
        window.removeEventListener("wheel", block, opts);
        window.removeEventListener("touchmove", block, opts);
        window.removeEventListener("keydown", onKey, true);
      }
    };

    const setScroll = (y: number) => {
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
    };

    // The timeline moves a target at a steady speed per stretch; this follows it with a little damping,
    // so the speed changes between stretches ease in and out instead of jumping.
    const follow = (_time: number, deltaMs: number) => {
      const k = 1 - Math.exp(-(deltaMs / 1000) * 4);
      smooth += (target.y - smooth) * k;
      setScroll(smooth);
    };

    const stop = (state: "done" | "stopped") => {
      startCall?.kill();
      tl?.kill();
      tl = null;
      gsap.ticker.remove(follow);
      listen(false);
      html.dataset.reel = state;
    };

    const start = () => {
      const max = maxScroll();
      smooth = target.y = window.scrollY;
      // Where each stretch ends. One with nowhere to go (a section no taller than the screen, or a
      // reduced-motion layout without pins) is dropped, and the time is shared out among the rest.
      let prev = target.y;
      const legs = STOPS.map((s) => {
        const y = Math.min(max, Math.max(prev, s.to() ?? prev));
        const travel = y - prev > 4 ? s.travel : 0;
        prev = y;
        return { y, travel, rest: s.rest };
      });
      // Seconds already used by the intro (performance.now() counts from the page load).
      const left = seconds - performance.now() / 1000;
      const planned = legs.reduce((sum, l) => sum + l.travel + l.rest, 0);
      const f = gsap.utils.clamp(0.4, 2, left / planned);

      tl = gsap.timeline({ onComplete: () => stop("done") });
      for (const l of legs) {
        if (l.travel) tl.to(target, { y: l.y, duration: l.travel * f, ease: "none" });
        if (l.rest) tl.to({}, { duration: l.rest * f });
      }
      html.dataset.reel = "playing";
      gsap.ticker.add(follow);
    };

    const offIntro = onIntroDone(() => {
      // hands off the page from here on, so nothing is mid-scroll when the reel starts
      listen(true);
      // the portrait is still gathering when the intro hands over; let it settle before the page moves
      startCall = gsap.delayedCall(1.4, start);
    });

    return () => {
      offIntro();
      startCall?.kill();
      tl?.kill();
      gsap.ticker.remove(follow);
      listen(false);
      delete html.dataset.reel;
    };
  }, []);

  return null;
}
