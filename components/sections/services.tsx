"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { content } from "@/lib/content";
import { prefersReducedMotion } from "@/lib/scroll";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Label for the tools marquee (no field for it in content.ts yet). */
const TOOLS_LABEL = content.services.toolsLabel;
/** How far a card starts turned away, in degrees, and how far below its place, in px. */
const SWING = { yaw: 55, below: 60 } as const;
/** Each half of the marquee holds at least this many words, so it covers wide screens. */
const MIN_WORDS = 8;

export function Services() {
  const root = useRef<HTMLElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const { eyebrow, title, items } = content.services;
  const toolList = content.services.tools;

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;

      // Eyebrow rises, then the heading is uncovered left to right, once.
      gsap.from(".services__head .eyebrow", {
        opacity: 0,
        y: 16,
        duration: 0.7,
        ease: "power3.out",
        clearProps: "opacity,transform",
        scrollTrigger: { trigger: ".services__head", start: "top 88%", once: true },
      });
      gsap.fromTo(
        ".services__title",
        { clipPath: "inset(-20% 100% -20% -4%)" },
        {
          clipPath: "inset(-20% -4% -20% -4%)",
          duration: 1.1,
          ease: "power3.inOut",
          delay: 0.1,
          clearProps: "clipPath",
          scrollTrigger: { trigger: ".services__title", start: "top 88%", once: true },
        },
      );

      // Cards swing in like doors, hinged on their outer edge, scrubbed with scroll.
      gsap.utils.toArray<HTMLElement>(".service").forEach((li, i) => {
        const swing = li.querySelector<HTMLElement>(".service__swing");
        if (!swing) return;
        const left = i % 2 === 0;
        const lag = left ? 0 : 0.15;

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: li,
            start: "top 96%",
            end: "top 71%",
            scrub: 0.3,
            onToggle: (self) => gsap.set(swing, { willChange: self.isActive ? "transform, opacity" : "auto" }),
          },
        });
        tl.fromTo(
          swing,
          { rotationY: left ? SWING.yaw : -SWING.yaw, y: SWING.below, transformOrigin: left ? "0% 50%" : "100% 50%" },
          { rotationY: 0, y: 0, duration: 1, ease: "power2.out" },
          lag,
        ).fromTo(swing, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "none" }, lag);

        // Once it has landed, its number, name and text stand up onto it, on time.
        gsap.from(li.querySelectorAll(".service__word"), {
          rotationX: -60,
          y: 14,
          opacity: 0,
          transformPerspective: 600,
          transformOrigin: "50% 100%",
          duration: 0.8,
          stagger: 0.12,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: { trigger: li, start: "clamp(top 69%)", toggleActions: "play none none reverse" },
        });
      });
    },
    { scope: root },
  );

  // Pause the marquee while it is off screen or the tab is hidden.
  useEffect(() => {
    const el = tools.current;
    if (!el) return;
    let onScreen = false;
    const sync = () => {
      const off = String(!onScreen || document.hidden);
      if (el.dataset.off !== off) el.dataset.off = off;
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      },
      { rootMargin: "100px 0px" },
    );
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  const reps = Math.max(1, Math.ceil(MIN_WORDS / Math.max(1, toolList.length)));
  const mainStyle = { "--dur": `${toolList.length * reps * 4.5}s` } as CSSProperties;

  const toolWords = (copy: number) =>
    toolList.map((t, i) => (
      <li key={`${copy}-${t}`} className="services__tool">
        <span className={`services__word font-display${i % 2 === 0 ? " chrome-text" : " services__word--outline"}`}>
          {t}
        </span>
        <span className="services__mark" aria-hidden="true" />
      </li>
    ));

  return (
    <section id="services" ref={root} className="services" aria-labelledby="services-title">
      <div className="services__head">
        <p className="eyebrow">{eyebrow}</p>
        <h2 id="services-title" className="services__title font-display">
          {title}
        </h2>
      </div>

      <ol className="services__grid">
        {items.map((s, i) => (
          <li key={s.name} className="service">
            <div className="service__swing">
              <div className="service__card" tabIndex={0} role="group" aria-labelledby={`services-item-${i}`}>
                <span className="service__num service__word font-mono" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 id={`services-item-${i}`} className="service__name service__word font-display">
                  {s.name}
                </h3>
                <p className="service__text service__word">{s.text}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div ref={tools} className="services__tools" role="group" aria-label={TOOLS_LABEL} tabIndex={0}>
        <div className="services__row">
          <div className="services__track" style={mainStyle}>
            {/* Real list first; every repeat after it is decoration. */}
            <div className="services__half">
              <ul className="services__set">{toolWords(0)}</ul>
              {Array.from({ length: reps - 1 }, (_, r) => (
                <ul key={r} className="services__set services__copy" aria-hidden="true">
                  {toolWords(r + 1)}
                </ul>
              ))}
            </div>
            <div className="services__half services__copy" aria-hidden="true">
              {Array.from({ length: reps }, (_, r) => (
                <ul key={r} className="services__set">
                  {toolWords(reps + r)}
                </ul>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
