"use client";

import { useRef, useSyncExternalStore } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { content } from "@/lib/content";
import { prefersReducedMotion, scrollToHash } from "@/lib/scroll";

gsap.registerPlugin(ScrollTrigger, useGSAP);

function formatTime() {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: content.person.timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function subscribe(cb: () => void) {
  const id = window.setInterval(cb, 30_000);
  return () => window.clearInterval(id);
}

/* Odometer: each digit window shows a column of 0 to 9 twice (20 rows).
   A column rests on the second run, so it always travels when it rolls. */
const ROWS = Array.from({ length: 20 }, (_, i) => String(i % 10));
const restPercent = (digit: number) => -(10 + digit) * 5;

function Odometer({ value, suffix }: { value: number; suffix: string }) {
  const text = String(value);
  return (
    <span className="contact__stat-value font-display">
      <span className="sr-only">{`${text}${suffix}`}</span>
      <span aria-hidden="true" className="contact__odo">
        {text.split("").map((ch, i) =>
          /\d/.test(ch) ? (
            <span key={i} className="contact__digit">
              {/* Rendered at the final digit, so no-JS and reduced motion show the real number. */}
              <span
                className="contact__digit-col"
                data-digit={ch}
                style={{ transform: `translateY(${restPercent(Number(ch))}%)` }}
              >
                {ROWS.map((g, k) => (
                  <span key={k}>{g}</span>
                ))}
              </span>
            </span>
          ) : (
            <span key={i}>{ch}</span>
          ),
        )}
        {suffix && <span className="contact__suffix">{suffix}</span>}
      </span>
    </span>
  );
}

/* Dial geometry: viewBox 1000, centre 500. Rounded so server and client markup match. */
const C = 500;
const RINGS = [
  { r: 496, o: 0.1 },
  { r: 404, o: 0.07 },
  { r: 300, o: 0.055 },
  { r: 196, o: 0.04 },
];
const r2 = (n: number) => Number(n.toFixed(2));
const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
const pt = (r: number, deg: number) => `${r2(C + r * Math.cos(rad(deg)))} ${r2(C + r * Math.sin(rad(deg)))}`;
const ARC = `M ${pt(496, -16)} A 496 496 0 0 1 ${pt(496, 16)}`;

export function Dial() {
  return (
    <div className="contact__dial" aria-hidden="true">
      <div className="contact__dial-group">
        <svg viewBox="0 0 1000 1000" className="contact__dial-svg">
          {RINGS.map(({ r, o }) => (
            <circle
              key={r}
              cx={C}
              cy={C}
              r={r}
              fill="none"
              stroke="#f4f3f8"
              strokeOpacity={o}
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <div className="contact__dial-arc">
          <svg viewBox="0 0 1000 1000" className="contact__dial-svg">
            <path
              d={ARC}
              fill="none"
              stroke="#ff5b2e"
              strokeOpacity="0.8"
              strokeWidth="1.5"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

/** Magnetic pull limits, in px. */
const PULL = 0.2;
const MAX_X = 8;
const MAX_Y = 5;

export function Contact() {
  const root = useRef<HTMLElement>(null);
  // Empty on the server and during hydration, then the live time.
  const time = useSyncExternalStore(subscribe, formatTime, () => "");
  const year = new Date().getFullYear();

  useGSAP(
    () => {
      const el = root.current;
      if (!el || prefersReducedMotion()) return;
      const q = gsap.utils.selector(el);
      const one = (sel: string) => el.querySelector<HTMLElement>(sel);
      // Reveals that a keyboard focus inside the footer plays at once.
      const reveals: gsap.core.Timeline[] = [];
      const playAll = () => reveals.forEach((t) => t.play());
      el.addEventListener("focusin", playAll);
      const cleanups: (() => void)[] = [() => el.removeEventListener("focusin", playAll)];

      /* Stats: digits roll up left to right, the suffix pops in last. */
      const statsRow = one(".contact__stats");
      const cols = q<HTMLElement>(".contact__digit-col");
      const suffixes = q<HTMLElement>(".contact__suffix");
      const labels = q<HTMLElement>(".contact__stat-label");
      if (statsRow && cols.length) {
        const stats = gsap.timeline({ paused: true });
        reveals.push(stats);
        gsap.set(cols, { y: 0, yPercent: 0 });
        gsap.set(suffixes, { autoAlpha: 0, scale: 0.4, transformOrigin: "0% 100%" });
        gsap.set(labels, { autoAlpha: 0, y: 10 });
        stats.add(() => gsap.set(cols, { willChange: "transform" }), 0);
        cols.forEach((col, i) => {
          stats.to(
            col,
            { yPercent: restPercent(Number(col.dataset.digit ?? "0")), duration: 1.5, ease: "expo.out" },
            i * 0.09,
          );
        });
        stats.to(labels, { autoAlpha: 1, y: 0, duration: 0.7, ease: "power3.out", stagger: 0.06 }, 0.15);
        const settled = (cols.length - 1) * 0.09 + 0.8;
        stats.to(suffixes, { autoAlpha: 1, scale: 1, duration: 0.5, ease: "back.out(2.4)" }, settled);
        stats.add(() => gsap.set(cols, { willChange: "auto" }));
        ScrollTrigger.create({
          trigger: statsRow,
          start: "clamp(top 85%)",
          onEnter: () => stats.play(),
          onLeave: () => stats.play(),
        });
      }

      /* Headline: eyebrow fades up, then each word rises out of its mask. */
      const head = one(".contact__head");
      const eyebrow = one(".contact__eyebrow");
      const words = q<HTMLElement>(".contact__word-inner");
      const dialGroup = one(".contact__dial-group");
      if (head) {
        const intro = gsap.timeline({ paused: true });
        reveals.push(intro);
        if (eyebrow) {
          gsap.set(eyebrow, { autoAlpha: 0, y: 16 });
          intro.to(eyebrow, { autoAlpha: 1, y: 0, duration: 0.6, ease: "power3.out" }, 0);
        }
        gsap.set(words, { yPercent: 110 });
        intro.to(words, { yPercent: 0, duration: 0.9, ease: "expo.out", stagger: 0.06 }, 0.08);
        if (dialGroup) {
          gsap.set(dialGroup, { autoAlpha: 0, scale: 1.1 });
          intro.to(dialGroup, { autoAlpha: 1, scale: 1, duration: 1.8, ease: "power2.out" }, 0);
        }
        ScrollTrigger.create({
          trigger: head,
          start: "clamp(top 80%)",
          onEnter: () => intro.play(),
          onLeave: () => intro.play(),
        });
      }

      /* Dial: slight scrubbed parallax, and the arc only turns while the footer is on screen. */
      const dial = one(".contact__dial");
      if (dial) {
        gsap.fromTo(
          dial,
          { yPercent: -4 },
          {
            yPercent: 4,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top bottom",
              end: "bottom bottom",
              scrub: true,
              invalidateOnRefresh: true,
            },
          },
        );
      }
      ScrollTrigger.create({
        trigger: el,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => el.toggleAttribute("data-live", self.isActive),
      });

      /* Actions, socials and the bottom bar fade up with a short stagger. */
      const actions = one(".contact__actions");
      const lower = [
        ...q<HTMLElement>(".contact__actions > *"),
        ...q<HTMLElement>(".contact__socials li"),
        ...q<HTMLElement>(".contact__bar > *"),
      ];
      if (actions && lower.length) {
        // Opacity only (not visibility), so the links stay focusable before they show.
        gsap.set(lower, { opacity: 0, y: 16 });
        const rest = gsap.timeline({ paused: true });
        reveals.push(rest);
        rest.to(lower, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out", stagger: 0.04 });
        ScrollTrigger.create({
          trigger: actions,
          start: "clamp(top 90%)",
          onEnter: () => rest.play(),
          onLeave: () => rest.play(),
        });
      }

      /* Magnetic pull on the main button (mouse only). Moves the wrapper, never the cursor. */
      const zone = one(".contact__magnet");
      const mover = one(".contact__magnet-inner");
      if (zone && mover) {
        const toX = gsap.quickTo(mover, "x", { duration: 0.6, ease: "power3.out" });
        const toY = gsap.quickTo(mover, "y", { duration: 0.6, ease: "power3.out" });
        const onMove = (e: PointerEvent) => {
          if (e.pointerType !== "mouse") return;
          const r = zone.getBoundingClientRect();
          toX(gsap.utils.clamp(-MAX_X, MAX_X, (e.clientX - (r.left + r.width / 2)) * PULL));
          toY(gsap.utils.clamp(-MAX_Y, MAX_Y, (e.clientY - (r.top + r.height / 2)) * PULL));
        };
        const onLeave = () => {
          toX(0);
          toY(0);
        };
        zone.addEventListener("pointermove", onMove);
        zone.addEventListener("pointerleave", onLeave);
        cleanups.push(() => {
          zone.removeEventListener("pointermove", onMove);
          zone.removeEventListener("pointerleave", onLeave);
        });
      }

      return () => cleanups.forEach((fn) => fn());
    },
    { scope: root },
  );

  const { person, contact } = content;
  const words = contact.title.split(" ");
  const city = person.location.split(",")[0].trim();

  return (
    <footer id="contact" ref={root} className="contact" aria-labelledby="contact-title">
      <ul className="contact__stats" aria-label="In numbers">
        {contact.stats.map((s) => (
          <li key={s.label} className="contact__stat">
            <Odometer value={s.value} suffix={s.suffix} />
            <span className="contact__stat-label">{s.label}</span>
          </li>
        ))}
      </ul>

      <div className="contact__head">
        <Dial />
        <p className="eyebrow contact__eyebrow">{contact.eyebrow}</p>
        <h2 id="contact-title" className="contact__title font-display">
          <span className="sr-only">{contact.title}</span>
          <span aria-hidden="true">
            {words.map((w, i) => (
              <span key={i}>
                <span className="contact__word">
                  <span className="contact__word-inner chrome-text">{w}</span>
                </span>
                {i < words.length - 1 ? " " : null}
              </span>
            ))}
          </span>
        </h2>
      </div>

      <div className="contact__actions">
        <span className="contact__magnet">
          <span className="contact__magnet-inner">
            <a href="/contact" className="pill pill--large contact__cta">
              <span className="contact__sheen" aria-hidden="true" />
              <span className="contact__cta-label">{contact.cta}</span>
            </a>
          </span>
        </span>
        <a href="/contact" className="contact__email">
          Send a message
        </a>
      </div>
      <ul className="contact__socials" aria-label="Social links">
        {contact.socials.map((s) => (
          <li key={s.label}>
            <a href={s.href} target="_blank" rel="noopener noreferrer">
              {s.label}
            </a>
          </li>
        ))}
      </ul>
      <div className="contact__bar">
        <span>
          &copy; {year} {person.name}
        </span>
        <span className="font-mono" suppressHydrationWarning>
          {time ? `${time} in ${city}` : "local time"}
        </span>
        <button type="button" onClick={() => scrollToHash("#top")} className="contact__top">
          Back to top
        </button>
        <span>{contact.credit}</span>
      </div>
    </footer>
  );
}
