"use client";

import { useRef, type CSSProperties } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { content } from "@/lib/content";
import { prefersReducedMotion } from "@/lib/scroll";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// One-stroke icons on a 24 grid. pathLength="1" lets each one draw itself.
const ICONS: Record<string, string> = {
  pin: "M12 21s6.5-5.8 6.5-11a6.5 6.5 0 0 0-13 0c0 5.2 6.5 11 6.5 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  clock: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM12 7.5V12l3 2",
  cube: "M12 3l7.5 4.25v8.5L12 20l-7.5-4.25v-8.5ZM4.5 7.25 12 11.5l7.5-4.25M12 11.5V20",
  signal: "M5 19v-3M9.5 19v-6.5M14 19V9M18.5 19V5",
};

/** Small scanner read-out under the badge. */
const READOUT = content.identity.readout;

const FACTS = content.identity.facts;

/** Where on the badge (0 top, 1 bottom) the beam reads each fact: spread evenly, one band per fact. */
const AT = FACTS.map((_, i) => (i + 0.5) / FACTS.length);

/** Timeline units: the beam's run, and when it starts. */
const SCAN = 4;
const SCAN_AT = 0.3;

/** The stamp ring: a circle of radius 46 starting at nine o'clock. */
const RING_R = 46;
const RING_PATH = `M${60 - RING_R} 60a${RING_R} ${RING_R} 0 1 1 ${RING_R * 2} 0a${RING_R} ${RING_R} 0 1 1 -${RING_R * 2} 0`;
const RING_LENGTH = Math.round(2 * Math.PI * RING_R);

function ringText() {
  const unit = `${content.identity.verdict} · ${content.identity.badgeId} · `.toUpperCase();
  // About 4.9 units per glyph at the ring's font size; repeat so the spacing stays close to natural.
  const repeats = Math.max(1, Math.round(RING_LENGTH / (unit.length * 4.9)));
  return unit.repeat(repeats);
}

export function Identity() {
  const root = useRef<HTMLElement>(null);
  const { identity, person, hero } = content;

  useGSAP(
    () => {
      const el = root.current;
      if (!el || prefersReducedMotion()) return;

      const q = <T extends Element>(sel: string) => Array.from(el.querySelectorAll<T>(sel));
      const wrap = el.querySelector<HTMLElement>(".identity__badge-wrap");
      const badge = el.querySelector<HTMLElement>(".identity__badge");
      const scan = el.querySelector<HTMLElement>(".identity__scan");
      const stamp = el.querySelector<HTMLElement>(".identity__stamp");
      const tick = el.querySelector<SVGPathElement>(".identity__tick");
      const status = el.querySelector<HTMLElement>(".identity__status");
      const count = el.querySelector<HTMLElement>(".identity__count");
      const head = q<HTMLElement>(".identity__head > *");
      const marks = q<HTMLElement>(".identity__mark");
      const rows = q<HTMLElement>(".identity__fact");
      if (!wrap || !badge || !scan || !stamp || !tick || !status || !count) return;

      const readout = { p: 1 };
      // runs on every scrubbed frame of the scan, so the text is only touched when it changes
      let shownCount = "";
      let shownStatus = "";
      const render = () => {
        const c = String(Math.round(readout.p * 100)).padStart(3, "0");
        const st = readout.p >= 1 ? READOUT.done : READOUT.reading;
        if (c !== shownCount) count.textContent = shownCount = c;
        if (st !== shownStatus) status.textContent = shownStatus = st;
      };

      // The scan, the read-out and the stamp. fromTo everywhere so a refresh can rebuild it.
      const sequence = (tl: gsap.core.Timeline, offset: number) => {
        const s = offset + SCAN_AT;
        tl.fromTo(scan, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "none" }, offset)
          .fromTo(scan, { yPercent: 0 }, { yPercent: 100, duration: SCAN, ease: "none" }, s)
          .fromTo(readout, { p: 0 }, { p: 1, duration: SCAN, ease: "none", onUpdate: render }, s);

        rows.forEach((row, i) => {
          const t = s + SCAN * AT[i];
          const rule = row.querySelector(".identity__rule");
          const path = row.querySelector(".identity__icon path");
          const dt = row.querySelector("dt");
          const dd = row.querySelector("dd");
          if (marks[i]) {
            tl.fromTo(marks[i], { opacity: 0.25, scaleX: 0.4 }, { opacity: 1, scaleX: 1, duration: 0.3 }, t);
          }
          if (rule) tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: "power2.inOut" }, t);
          if (path) {
            tl.fromTo(path, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.7, ease: "power1.inOut" }, t + 0.05);
          }
          if (dt) tl.fromTo(dt, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, t + 0.1);
          if (dd) tl.fromTo(dd, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, t + 0.18);
        });

        const end = s + SCAN;
        tl.fromTo(scan, { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "none", immediateRender: false }, end)
          // The stamp drops faster and faster and stops dead on the card.
          .fromTo(stamp, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: "none" }, end + 0.2)
          .fromTo(
            stamp,
            { scale: 1.6, rotation: -30 },
            { scale: 1, rotation: -10, duration: 0.45, ease: "power3.in" },
            end + 0.2,
          )
          .fromTo(
            wrap,
            { scale: 1 },
            { scale: 0.985, duration: 0.07, ease: "power1.out", yoyo: true, repeat: 1 },
            end + 0.65,
          )
          .fromTo(tick, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45, ease: "power2.out" }, end + 0.7);
        return tl;
      };

      const mm = gsap.matchMedia();

      mm.add("(min-width: 700px)", () => {
        // Before the pin: the heading rises and the card swings flat as the section arrives.
        gsap.fromTo(
          head,
          { opacity: 0.4, y: 32 },
          {
            opacity: 1,
            y: 0,
            ease: "none",
            stagger: 0.1,
            scrollTrigger: { trigger: el, start: "top 85%", end: "top 25%", scrub: 0.3 },
          },
        );
        gsap.fromTo(
          badge,
          { rotationY: -24, rotationX: 10, y: 56 },
          {
            rotationY: 0,
            rotationX: 0,
            y: 0,
            ease: "none",
            scrollTrigger: { trigger: el, start: "top bottom", end: "top top", scrub: 0.3 },
          },
        );

        const tl = gsap.timeline({
          defaults: { ease: "power2.out" },
          scrollTrigger: {
            trigger: el,
            start: "top top",
            end: () => `+=${Math.round(window.innerHeight * 1.1)}`,
            pin: true,
            scrub: 0.3,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onToggle: (self) => gsap.set(scan, { willChange: self.isActive ? "transform, opacity" : "auto" }),
          },
        });
        sequence(tl, 0);
        // A short hold so the stamp rests before the pin lets go.
        tl.to({}, { duration: 0.5 });
        render();
      });

      mm.add("(max-width: 699px)", () => {
        // No pin on phones: the badge settles and the scan plays as the section scrolls past, tied to
        // the scroll so it keeps pace with however fast someone scrolls (or records a reel).
        const tl = gsap.timeline({
          defaults: { ease: "power2.out" },
          scrollTrigger: {
            id: "identity-scan", // the ?reel recording mode slows down where this starts
            trigger: wrap,
            start: "top 85%",
            endTrigger: el,
            end: "bottom bottom",
            scrub: 0.3,
            invalidateOnRefresh: true,
          },
        });
        tl.fromTo(
          badge,
          { rotationY: -18, rotationX: 8, y: 28 },
          { rotationY: 0, rotationX: 0, y: 0, duration: 0.8, ease: "power3.out" },
          0,
        );
        sequence(tl, 0.4);
        render();
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      id="identity"
      ref={root}
      className="identity"
      data-nav-theme="light"
      aria-labelledby="identity-title"
    >
      <header className="identity__head">
        <p className="eyebrow">{identity.eyebrow}</p>
        <h2 id="identity-title" className="identity__title font-display">
          {identity.title}
        </h2>
      </header>

      <div className="identity__stage">
        <div className="identity__card-col">
          <div className="identity__badge-wrap">
            <div className="identity__badge">
              <span className="identity__slot" aria-hidden="true" />
              <div className="identity__badge-top" aria-hidden="true">
                <span className="font-mono">{identity.eyebrow}</span>
                <span className="identity__chip" />
              </div>
              <div className="identity__photo">
                <Image
                  src={hero.portrait}
                  alt=""
                  fill
                  sizes="(max-width: 699px) 240px, (min-width: 2000px) 420px, 290px"
                />
              </div>
              <p className="identity__name font-display chrome-text">{person.name}</p>
              <p className="identity__role">{person.role}</p>
              <div className="identity__badge-foot">
                <span className="font-mono">{identity.badgeId}</span>
                <span className="identity__barcode" aria-hidden="true" />
              </div>

              <div className="identity__marks" aria-hidden="true">
                {AT.map((at) => (
                  <span key={at} className="identity__mark" style={{ top: `${at * 100}%` }} />
                ))}
              </div>
              <div className="identity__scan" aria-hidden="true">
                <span className="identity__beam" />
              </div>
            </div>

            <div className="identity__stamp" aria-hidden="true">
              <svg viewBox="0 0 120 120">
                <defs>
                  <path id="identity-stamp-ring" d={RING_PATH} />
                </defs>
                <circle cx="60" cy="60" r="57" className="identity__stamp-outer" />
                <circle cx="60" cy="60" r="37" className="identity__stamp-inner" />
                <text>
                  <textPath href="#identity-stamp-ring" textLength={RING_LENGTH - 4} lengthAdjust="spacing">
                    {ringText()}
                  </textPath>
                </text>
                <path className="identity__tick" d="M45 61.5 55 71.5l20.5-22.5" pathLength={1} />
              </svg>
            </div>
          </div>

          <p className="identity__readout font-mono" aria-hidden="true">
            <span className="identity__status">{READOUT.done}</span>{" "}
            <span className="identity__count">100</span>%
          </p>
        </div>

        <dl className="identity__facts" style={{ "--facts": FACTS.length } as CSSProperties}>
          {FACTS.map((fact) => (
            <div key={fact.label} className="identity__fact">
              <dt className="font-mono">
                <span className="identity__rule" aria-hidden="true" />
                <svg className="identity__icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d={ICONS[fact.icon] ?? ICONS.pin} pathLength={1} />
                </svg>
                {fact.label}
              </dt>
              <dd className="font-display">{fact.value}</dd>
            </div>
          ))}
        </dl>
        <p className="sr-only">{identity.verdict}</p>
      </div>
    </section>
  );
}
