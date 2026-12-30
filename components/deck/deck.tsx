"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content } from "@/lib/content";
import { prefersReducedMotion } from "@/lib/scroll";

gsap.registerPlugin(ScrollTrigger);

const projects = content.projects;
const N = projects.length;
const STEP = 360 / N;

// Scroll choreography, as fractions of the pinned distance
const FAN = [0.05, 0.44] as const; // the deck fans out into a pinwheel
const TURN = [0.36, 0.62] as const; // the pinwheel turns a little while it is open
const RING = [0.56, 0.88] as const; // the pinwheel folds into the spinning ring
const TILT_X = -16; // view from slightly above
const TILT_Z = -9; // and the ring leans a little, like the reference
const AUTO_SPEED = 11; // degrees per second once the ring has formed

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (v: number, [a, b]: readonly [number, number]) => clamp01((v - a) / (b - a));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

export function Deck() {
  const root = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const nowRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const section = root.current!;
    const stage = stageRef.current!;
    const ring = ringRef.current!;
    const now = nowRef.current!;
    const cards = Array.from(ring.querySelectorAll<HTMLElement>(".card"));
    const reduced = prefersReducedMotion();

    // small, fixed jitter so the gathered deck looks like a real stack of cards
    const jitter = cards.map((_, i) => ((i * 37) % 11) / 11 - 0.5);

    const state = { p: reduced ? 1 : 0 };
    let spin = 0;
    let velocity = reduced ? 0 : AUTO_SPEED;
    let hovering = false;
    let w = 0;
    let h = 0;
    let radius = 0;
    let lastFront = -1;
    let lastStage = "";

    // drag state (used by render and the pointer handlers below)
    let dragging = false;
    let pending: { id: number; x: number; y: number } | null = null;
    let lastX = 0;
    let lastT = 0;
    let dragVel = 0;

    const measure = () => {
      const r = cards[0].getBoundingClientRect();
      // the cards may be transformed, so read the CSS size instead of the box
      const cs = getComputedStyle(cards[0]);
      w = parseFloat(cs.width) || r.width;
      h = parseFloat(cs.height) || r.height;
      const gap = Math.max(6, w * 0.045);
      // Keep the five-project orbit spacious without changing the fan/fold choreography.
      radius = Math.max(w * 1.2, (w + gap) / (2 * Math.tan(Math.PI / N)));
    };
    measure();

    // One 3D frame for every stage. The ring's axis is the frame's Y axis; each card stands on the ring at
    // angle phi, hinged on its bottom edge. Tipped flat (u = 1) and seen from the top (frame rotateX 90deg),
    // the cards lie in the screen plane, so the gathered deck and the pinwheel are this same formula:
    // radius 0 and a half-card sideways shift put every card's bottom-left corner on the centre.
    // Folding then means: radius grows, the cards stand up, the frame tips back to the ring view.
    const render = (dt: number) => {
      const p = state.p;
      const f = easeInOut(range(p, FAN));
      const turn = easeInOut(range(p, TURN)) * 34;
      const c = reduced ? 1 : range(p, RING);
      // the fold runs on overlapping curves so the cards never pass through each other
      const grow = easeInOut(range(c, [0, 0.78]));
      const rise = easeInOut(range(c, [0.08, 0.92]));
      const tip = easeInOut(range(c, [0.04, 1]));
      const q = easeInOut(c);

      // spin: drift on its own once the ring exists, plus whatever the drag added
      if (!dragging) {
        const target = reduced ? 0 : hovering ? AUTO_SPEED * 0.35 : AUTO_SPEED;
        velocity += (target - velocity) * (1 - Math.exp(-dt * 1.6));
        spin += velocity * dt * q;
      }
      // a full ring looks the same every 360 degrees, so keep the number small while it is formed;
      // scrolling back then unwinds at most half a turn
      if (q > 0.999) spin = wrap(spin);

      // the gathered deck sits centred; as it fans, the shared corner slides to the centre
      const gx = (-w / 2) * (1 - f);
      const gy = (h / 2) * (1 - f);
      // Before the fold starts, the same picture is drawn with plain 2D transforms, so the stack and the
      // pinwheel still show in a browser that flattens 3D (it looks identical where 3D works).
      const flat2d = c <= 0;
      const frameX = 90 + (TILT_X - 90) * tip;
      const scale = 1 - 0.16 * q;
      ring.style.transform = flat2d
        ? `translate(${gx}px, ${gy}px)`
        : `translate(${gx}px, ${gy}px) rotateZ(${TILT_Z * tip}deg) rotateX(${frameX}deg) scale(${scale})`;

      const r = radius * grow;
      const ex = (w / 2) * (1 - grow);
      const flat = -90 * (1 - rise);
      const half = h / 2;
      const stackGap = 1 - q;

      let front = 0;
      let best = 999;
      for (let i = 0; i < N; i++) {
        const phi = i * STEP * f + turn + jitter[i] * 5 * (1 - f) + spin * q;
        cards[i].style.transform = flat2d
          ? `rotate(${phi}deg) translate(${ex}px, ${-half}px) translateZ(${-i * 0.8}px)`
          : `rotateY(${phi}deg) translateZ(${r}px) translateX(${ex}px) ` +
            `translateY(${half}px) rotateX(${flat}deg) translateY(${-half}px) translateZ(${-i * 0.8 * stackGap}px)`;
        const facing = Math.abs(wrap(i * STEP + turn + spin));
        if (facing < best) {
          best = facing;
          front = i;
        }
      }

      // the caption under the ring names the card that faces you
      if (q > 0.9 && front !== lastFront) {
        lastFront = front;
        const pr = projects[front];
        now.textContent = `${String(front + 1).padStart(2, "0")}  ${pr.name}  ·  ${pr.kind}  ·  ${pr.year}`;
      }
      const stageName = q > 0.85 ? "ring" : f > 0.2 ? "fan" : "stack";
      if (stageName !== lastStage) {
        lastStage = stageName;
        section.dataset.stage = stageName;
      }
    };

    // drag to spin: horizontal drags turn the ring, vertical ones keep scrolling the page

    const onDown = (e: PointerEvent) => {
      if (section.dataset.stage !== "ring") return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pending = { id: e.pointerId, x: e.clientX, y: e.clientY };
      lastX = e.clientX;
      lastT = performance.now();
      dragVel = 0;
      if (e.pointerType === "mouse") {
        dragging = true;
        stage.setPointerCapture(e.pointerId);
        section.classList.add("is-dragging");
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!pending || e.pointerId !== pending.id) return;
      if (!dragging) {
        const dx = e.clientX - pending.x;
        const dy = e.clientY - pending.y;
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) <= Math.abs(dy)) {
          pending = null; // a vertical swipe: let the page scroll
          return;
        }
        dragging = true;
        stage.setPointerCapture(e.pointerId);
        section.classList.add("is-dragging");
      }
      const t = performance.now();
      const dx = e.clientX - lastX;
      const degPerPx = 150 / Math.max(320, window.innerWidth);
      spin += dx * degPerPx;
      const dtm = Math.max(1, t - lastT) / 1000;
      dragVel = dragVel * 0.6 + ((dx * degPerPx) / dtm) * 0.4;
      lastX = e.clientX;
      lastT = t;
    };
    const onUp = (e: PointerEvent) => {
      if (!pending || e.pointerId !== pending.id) return;
      if (dragging) {
        // a pause before letting go means the ring was held still, not thrown
        if (performance.now() - lastT > 80) dragVel = 0;
        velocity = Math.max(-260, Math.min(260, dragVel));
        if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
      }
      dragging = false;
      pending = null;
      section.classList.remove("is-dragging");
    };
    const onEnter = () => (hovering = true);
    const onLeave = () => (hovering = false);

    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointerleave", onLeave);

    // keyboard: arrows turn the ring when it has focus
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") velocity = Math.max(-260, Math.min(260, velocity - 90));
      else if (e.key === "ArrowRight") velocity = Math.max(-260, Math.min(260, velocity + 90));
      else return;
      e.preventDefault();
    };
    stage.addEventListener("keydown", onKey);

    // render only while the section is near the screen
    let active = false;
    let last = performance.now();
    const tick = () => {
      const t = performance.now();
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      render(dt);
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !active) {
          active = true;
          last = performance.now();
          gsap.ticker.add(tick);
        } else if (!entry.isIntersecting && active) {
          active = false;
          gsap.ticker.remove(tick);
        }
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(section);
    render(0);

    const ctx = gsap.context(() => {
      if (reduced) return;
      gsap.to(state, {
        p: 1,
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: () => `+=${window.innerHeight * (window.innerWidth < 700 ? 2.3 : 2.7)}`,
          pin: true,
          scrub: 0.3,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          // This effect runs after the sections' useGSAP (layout) effects, so those triggers exist
          // already. Measuring this pin first keeps their start points below its spacer.
          refreshPriority: 1,
        },
      });
    }, section);
    if (!reduced) ScrollTrigger.refresh();

    const onResize = () => {
      measure();
      render(0);
    };
    window.addEventListener("resize", onResize);

    return () => {
      ctx.revert();
      io.disconnect();
      if (active) gsap.ticker.remove(tick);
      window.removeEventListener("resize", onResize);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("keydown", onKey);
    };
  }, []);

  const d = content.deck;

  return (
    <section ref={root} id="deck" className="deck" data-stage="stack" data-count={N} aria-labelledby="deck-title">
      <div className="deck__frame">
        <header className="deck__head">
          <p className="eyebrow">{d.eyebrow}</p>
          <p className="deck__count" aria-hidden="true">
            {String(N).padStart(2, "0")} projects
          </p>
        </header>

        <div
          ref={stageRef}
          className="deck__stage"
          tabIndex={0}
          role="group"
          aria-roledescription="carousel"
          aria-label={`${d.title}. Use the left and right arrow keys to turn it.`}
        >
          <div ref={ringRef} className="deck__ring">
            {projects.map((p, i) => (
              <article key={p.slug} className="card" style={{ zIndex: N - i }} aria-label={`${p.name}, ${p.kind}, ${p.year}`}>
                <div className="card__face card__front">
                  <Image
                    src={p.cover}
                    alt=""
                    fill
                    sizes="(max-width: 699px) 120px, (min-width: 2000px) 270px, 200px"
                    className="card__img"
                    draggable={false}
                    priority={i < 2}
                  />
                  <span className="card__shade" />
                  <span className="card__num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="card__label">
                    <b>{p.name}</b>
                    <em>{p.kind}</em>
                  </span>
                </div>
                <div className="card__face card__back" aria-hidden="true">
                  <Image src={p.cover} alt="" fill sizes="(max-width: 699px) 120px, (min-width: 2000px) 270px, 200px" className="card__img" draggable={false} />
                  <span className="card__back-shade" />
                </div>
              </article>
            ))}
          </div>
        </div>

        <footer className="deck__foot">
          <h2 id="deck-title" className="deck__title">
            {d.title}
          </h2>
          <p ref={nowRef} className="deck__now" aria-live="off" />
          <p className="deck__hint">
            <span className="deck__hint-scroll">
              <i className="deck__mouse" aria-hidden="true" />
              {d.hintScroll}
            </span>
          </p>
        </footer>
      </div>
    </section>
  );
}
