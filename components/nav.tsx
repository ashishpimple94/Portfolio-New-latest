"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { content } from "@/lib/content";
import { lockScroll, onIntroDone, prefersReducedMotion, scrollToHash, unlockScroll } from "@/lib/scroll";

export function Nav({ standalone = false }: { standalone?: boolean }) {
  const barRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // Fade in once the intro has finished.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const reduce = prefersReducedMotion();
    const show = () => {
      if (reduce) gsap.set(bar, { autoAlpha: 1, y: 0 });
      else gsap.to(bar, { autoAlpha: 1, y: 0, duration: 0.9, ease: "expo.out" });
    };
    const off = standalone ? (show(), () => {}) : onIntroDone(show);
    return () => {
      off();
      gsap.killTweensOf(bar);
    };
  }, [standalone]);

  // Scroll progress line, and the bar slides away while scrolling down and back on the way up.
  useEffect(() => {
    const bar = barRef.current;
    const line = progressRef.current;
    if (!bar || !line) return;
    const still = prefersReducedMotion();
    let lastY = window.scrollY;
    let frame = 0;
    let hidden = false;
    // The page height only changes when content or the window does, so it is measured then and not on
    // every scroll frame (reading it mid-frame can force a layout).
    let max = 0;
    const measure = () => {
      max = document.documentElement.scrollHeight - window.innerHeight;
    };
    measure();
    const ro = new ResizeObserver(() => {
      measure();
      onScroll();
    });
    ro.observe(document.body);
    // GSAP owns this element's transform (the intro fade), so the slide is a yPercent tween too
    const setHidden = (h: boolean) => {
      if (h === hidden) return;
      hidden = h;
      gsap.to(bar, { yPercent: h ? -110 : 0, duration: 0.55, ease: "power3.out", overwrite: "auto" });
    };
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      line.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      const dy = y - lastY;
      if (Math.abs(dy) < 6) return;
      lastY = y;
      // keyboard focus keeps the bar down; a mouse click on a link leaves no visible focus
      setHidden(!still && y > 120 && dy > 0 && !bar.querySelector(":focus-visible"));
    };
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const onResize = () => {
      measure();
      onScroll();
    };
    // keyboard users always get the bar back
    const onFocus = (e: FocusEvent) => {
      if ((e.target as Element).matches(":focus-visible")) setHidden(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    bar.addEventListener("focusin", onFocus);
    update();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      bar.removeEventListener("focusin", onFocus);
    };
  }, []);

  // Menu overlay: Escape closes, page scroll locked, focus moves in and back out.
  useEffect(() => {
    if (!open) return;
    const toggle = toggleRef.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    // stop the smooth scroller too, and take the page behind the dialog out of the tab order
    lockScroll();
    if (barRef.current) gsap.to(barRef.current, { yPercent: 0, duration: 0.3, overwrite: "auto" });
    const behind = [document.getElementById("main"), document.getElementById("contact")].filter(
      (el): el is HTMLElement => !!el,
    );
    behind.forEach((el) => (el.inert = true));
    firstLinkRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      behind.forEach((el) => (el.inert = false));
      unlockScroll();
      toggle?.focus();
    };
  }, [open]);

  // Close the overlay if the viewport grows past the mobile breakpoint.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => {
      if (mq.matches) setOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const go = (href: string) => (e: React.MouseEvent) => {
    if (!href.startsWith("#") || standalone) { setOpen(false); return; }
    e.preventDefault();
    setOpen(false);
    // Let the overlay release the body scroll lock before scrolling.
    window.setTimeout(() => scrollToHash(href), open ? 60 : 0);
  };
  const link = (href: string) => standalone && href.startsWith("#") ? `/${href}` : href;

  return (
    <>
      <div ref={progressRef} className="scroll-progress" aria-hidden="true" />
      <header
        ref={barRef}
        className={standalone ? "site-nav site-nav--contact" : "site-nav"}
        style={{ opacity: 0, visibility: "hidden", transform: "translateY(-14px)" }}
      >
        <a href={link("#top")} onClick={go("#top")} className="site-nav__mark font-display">
          {content.person.name}
        </a>
        <nav aria-label="Primary" className="site-nav__links">
          {/* "Let's talk" below already goes to #contact */}
          {content.nav.filter((l) => l.href !== "/contact").map((l) => (
            <a key={l.href} href={link(l.href)} onClick={go(l.href)} className="site-nav__link">
              {l.label}
            </a>
          ))}
          <a href="/contact" className="pill pill--small" aria-current={standalone ? "page" : undefined}>
            Let&apos;s talk
          </a>
        </nav>
        <button
          ref={toggleRef}
          type="button"
          className="site-nav__menu"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </header>
      <div
        id="mobile-menu"
        className="menu-overlay"
        data-open={open}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        hidden={!open}
      >
        <ul>
          {content.nav.map((l, i) => (
            <li key={l.href} style={{ transitionDelay: `${i * 60}ms` }}>
              <a ref={i === 0 ? firstLinkRef : undefined} href={link(l.href)} onClick={go(l.href)} className="font-display">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <a href="/contact" className="menu-overlay__mail">
          Send a message
        </a>
      </div>
    </>
  );
}

