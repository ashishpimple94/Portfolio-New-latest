import type Lenis from "lenis";

// Shared handles between the smooth scroller, the intro and the links.

let lenis: Lenis | null = null;
let locked = false;

export function setLenis(instance: Lenis | null) {
  lenis = instance;
  if (lenis && locked) lenis.stop();
}

export function getLenis() {
  return lenis;
}

/** Stops page scrolling (the intro calls this while it plays). */
export function lockScroll() {
  locked = true;
  lenis?.stop();
  document.documentElement.classList.add("is-locked");
}

export function unlockScroll() {
  locked = false;
  lenis?.start();
  document.documentElement.classList.remove("is-locked");
}

/** Smooth-scrolls to a hash target such as "#work"; falls back to the browser when Lenis is off. */
export function scrollToHash(hash: string) {
  const el = hash === "#top" ? document.body : document.querySelector(hash);
  if (!el) return;
  // A tall scroll-driven section can ask to be entered partway in (fraction of its scroll length).
  const target = el as HTMLElement;
  const frac = Number(target.dataset.anchorOffset || 0);
  const offset = frac > 0 ? frac * Math.max(0, target.offsetHeight - window.innerHeight) : 0;
  if (lenis) lenis.scrollTo(target, { offset, duration: 1.6 });
  else (el as HTMLElement).scrollIntoView({ behavior: "smooth" });
}

// Intro completion, so the nav and other pieces can wait for it.
let introDone = false;
const introListeners = new Set<() => void>();

export function markIntroDone() {
  if (introDone) return;
  introDone = true;
  introListeners.forEach((fn) => fn());
  introListeners.clear();
}

export function onIntroDone(fn: () => void) {
  if (introDone) {
    fn();
    return () => {};
  }
  introListeners.add(fn);
  return () => introListeners.delete(fn);
}

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
