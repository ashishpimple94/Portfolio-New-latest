"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content } from "@/lib/content";
import { lockScroll, markIntroDone, prefersReducedMotion, scrollToHash, unlockScroll } from "@/lib/scroll";
import { ParticlePortrait } from "./particles";

gsap.registerPlugin(ScrollTrigger);

const NAME = content.person.name.toUpperCase();
// The hero's big word: the name itself, unless content.intro.word gives a word for the name to flip into.
const WORD = (content.intro.word.trim() || content.person.name).toUpperCase();
const FLIP = WORD !== NAME;
const SLOTS = Math.max(NAME.length, WORD.length);
// The spark's "!" turns into this letter of the name: the first I, or the middle letter when there is none.
const SPARK = NAME.indexOf("I") >= 0 ? NAME.indexOf("I") : Math.floor(NAME.length / 2);
// Any other letter starts as a narrow gap the width of an I and unfolds out of the "!" when it lands.
const UNFOLD = NAME[SPARK] !== "I";

/** Where the particle portrait sits inside the hero (CSS pixels). */
function portraitBox(w: number, h: number, aspect: number) {
  const small = w < 700;
  let boxH = small ? h * 0.56 : h * 0.8;
  let boxW = boxH * aspect;
  const maxW = small ? w * 0.92 : w * 0.5;
  if (boxW > maxW) {
    boxW = maxW;
    boxH = boxW / aspect;
  }
  const top = small ? h * 0.13 : h * 0.06;
  return { x: (w - boxW) / 2, y: top, w: boxW, h: boxH };
}

/**
 * The transform that stretches the spark's stem over the ink of the letter I in `glyph`.
 * The I is drawn on a small canvas in the word's own font and its pixels are scanned, so the stem
 * lands on the real letter whatever the font. (Safari's text metrics give the advance box instead
 * of the ink, so they cannot be used for this.) Falls back to the stretch tuned for Montserrat when
 * the browser cannot measure.
 */
function stemTarget(stem: HTMLElement, glyph: HTMLElement, fs: number) {
  const fallback = { scaleY: 0.7 / 0.46 };
  const canvas = document.createElement("canvas");
  const size = Math.ceil(fs * 1.5);
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return fallback;
  const cs = getComputedStyle(glyph);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
  const m = ctx.measureText("I");
  const ascent = m.fontBoundingBoxAscent;
  const descent = m.fontBoundingBoxDescent;
  if (!ascent) return fallback;

  const ox = Math.round(fs * 0.25);
  const oy = Math.round(fs * 1.1);
  ctx.fillText("I", ox, oy);
  const px = ctx.getImageData(0, 0, size, size).data;
  let x0 = size;
  let x1 = -1;
  let y0 = size;
  let y1 = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (px[(y * size + x) * 4 + 3] > 127) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return fallback;

  // the glyph box is one line (line-height 1) centred on the slot; its baseline sits half the
  // leftover leading below the font's ascent
  const baseline = (fs - (ascent + descent)) / 2 + ascent;
  const gw = glyph.getBoundingClientRect().width;
  const inkLeft = -gw / 2 + (x0 - ox);
  const inkW = x1 + 1 - x0;
  const inkTop = baseline - (oy - y0);
  const inkH = y1 + 1 - y0;

  const ss = getComputedStyle(stem);
  const left = parseFloat(ss.left);
  const top = parseFloat(ss.top);
  const w = parseFloat(ss.width);
  const h = parseFloat(ss.height);
  if (!(w > 0 && h > 0 && inkW > 0 && inkH > 0)) return fallback;
  return {
    x: inkLeft + inkW / 2 - (left + w / 2),
    y: inkTop - top,
    scaleX: inkW / w,
    scaleY: inkH / h,
  };
}

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hero = root.current!;
    const word = wordRef.current!;
    const canvas = canvasRef.current!;
    const glow = glowRef.current!;
    const html = document.documentElement;
    const reduced = prefersReducedMotion();
    const play = html.classList.contains("intro-play") && !reduced;

    const slots = Array.from(word.querySelectorAll<HTMLElement>(".slot"));
    const glyphs = slots.map((s) => s.querySelector<HTMLElement>(".glyph")!);
    const faces = glyphs.map((g) => g.querySelector<HTMLElement>(".glyph__face")!);
    const depths = glyphs.map((g) => g.querySelector<HTMLElement>(".glyph__depth")!);
    const spark = word.querySelector<HTMLElement>(".spark")!;
    const stem = word.querySelector<HTMLElement>(".spark__stem")!;
    const dot = word.querySelector<HTMLElement>(".spark__dot")!;
    const reveals = Array.from(hero.querySelectorAll<HTMLElement>(".hero-reveal"));

    const setChar = (k: number, ch: string) => {
      faces[k].textContent = ch;
      depths[k].textContent = ch;
    };

    const particles = new ParticlePortrait(canvas, {
      src: content.hero.portrait,
      layout: portraitBox,
      reduced,
    });
    const ready = particles.load();

    let tl: gsap.core.Timeline | null = null;
    let finished = false;
    let disposed = false;
    let gatherCall: gsap.core.Tween | null = null;
    let revealTween: gsap.core.Tween | null = null;

    // Final hero state, reached on every path.
    // "natural": the intro ran to its end and the dots are still settling, so leave them be.
    // "quick": skipped with ?intro=0 (dev only): the dots gather fast and the text fades in from where it is.
    // "none": reduced motion: everything appears in place.
    const finish = (entrance: "natural" | "quick" | "none") => {
      if (finished) return;
      finished = true;
      tl?.kill();
      tl = null;
      // read before the classes change, so a half-shown line continues from where it was
      const shown = reveals.map((el) => parseFloat(getComputedStyle(el).opacity) || 0);
      for (let k = 0; k < SLOTS; k++) setChar(k, WORD[k] ?? "");
      gsap.set(slots, { clearProps: "width" });
      gsap.set(glyphs, { clearProps: "all" });
      gsap.set(faces, { clearProps: "--glint" });
      gsap.set(depths, { clearProps: "opacity" });
      gsap.set([spark, stem, dot], { clearProps: "all" });
      word.classList.remove("is-animating");
      hero.classList.add("is-done");
      hero.style.removeProperty("--wy");
      gsap.to(glow, { opacity: 0, duration: 0.4, overwrite: true });
      html.classList.remove("intro-play", "intro-running");
      html.classList.add("intro-done");
      if (entrance === "quick" && !reduced) {
        ready.then(() => {
          if (disposed) return;
          const stage = particles.stage;
          // already gathering: let it finish instead of bursting back into noise
          if (stage === "forming" || stage === "formed") return;
          if (stage === "hidden") particles.scatter();
          gatherCall = gsap.delayedCall(stage === "hidden" ? 0.35 : 0.05, () => particles.form(1.1));
        });
        gsap.set(reveals, { opacity: (i: number) => shown[i] });
        revealTween = gsap.to(reveals, { opacity: 1, y: 0, duration: 0.8, stagger: 0.06, ease: "power3.out", delay: 0.15 });
      } else if (entrance === "none") {
        ready.then(() => !disposed && particles.formNow());
        gsap.set(reveals, { opacity: 1, y: 0 });
      } else {
        gsap.set(reveals, { opacity: 1, y: 0 });
      }
      unlockScroll();
      markIntroDone();
      // Links from the dedicated contact page should reach their chosen homepage section
      // after the original intro releases its scroll lock.
      const hash = window.location.hash;
      if (["#deck", "#about", "#services", "#work", "#contact"].includes(hash)) {
        requestAnimationFrame(() => { if (!disposed) scrollToHash(hash); });
      }
    };

    const runIntro = async () => {
      html.classList.add("intro-running");
      lockScroll();
      window.scrollTo(0, 0);
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
      if (disposed || finished) return;

      const fs = parseFloat(getComputedStyle(word).fontSize);
      const measurer = measureRef.current!;
      const em = (ch: string) => {
        if (!ch) return 0;
        measurer.textContent = ch;
        return measurer.getBoundingClientRect().width / fs;
      };

      // Lay the name out first, so every letter knows where it will land.
      hero.style.setProperty("--wy", "50%");
      word.classList.add("is-animating");
      for (let k = 0; k < SLOTS; k++) {
        const ch = NAME[k] ?? "";
        setChar(k, ch);
        gsap.set(slots[k], { width: `${em(k === SPARK && UNFOLD ? "I" : ch)}em` });
      }
      gsap.set(glyphs, { xPercent: -50, opacity: 0, transformPerspective: 700 });
      const wr = word.getBoundingClientRect();
      const cx = wr.left + wr.width / 2;
      const offs = slots.map((s) => {
        const r = s.getBoundingClientRect();
        return cx - (r.left + r.width / 2);
      });
      const widths = Array.from({ length: SLOTS }, (_, k) => em(WORD[k] ?? ""));

      gsap.set(spark, { x: offs[SPARK], opacity: 1 });
      gsap.set(stem, { scaleY: 0, transformOrigin: "50% 100%" });
      gsap.set(dot, { y: -window.innerHeight * 0.62 });
      gsap.set(glow, { opacity: 0, scale: 0.7 });

      tl = gsap.timeline({ defaults: { ease: "power3.out" }, onComplete: () => finish("natural") });

      // 1. A spark drops into the dark and bounces to rest.
      tl.to(glow, { opacity: 0.55, scale: 1, duration: 1.3, ease: "power2.out" }, 0.1)
        .to(dot, { y: 0, duration: 1, ease: "bounce.out" }, 0.15)
        // 2. It grows a stem: an exclamation mark.
        .to(stem, { scaleY: 1, duration: 0.55, ease: "back.out(2.4)" }, 1.25)
        .to(glow, { opacity: 1, scale: 1.12, duration: 0.6 }, 1.25)
        // 3. It tips over and the name spills out of it.
        .to(spark, { rotation: -34, duration: 0.42, ease: "power2.inOut", transformOrigin: "50% 86%" }, 1.95)
        .to(spark, { x: 0, duration: 1.35, ease: "power3.inOut" }, 2.3)
        .to(spark, { rotation: 10, duration: 0.45, ease: "power2.inOut" }, 2.45)
        .to(spark, { rotation: 0, duration: 0.8, ease: "elastic.out(1, 0.5)" }, 2.95);

      const order = Array.from({ length: NAME.length }, (_, k) => k)
        .filter((k) => k !== SPARK)
        .sort((a, b) => Math.abs(a - SPARK) - Math.abs(b - SPARK) || a - b);
      order.forEach((k, n) => {
        const dir = k < SPARK ? -1 : 1;
        tl!.fromTo(
          glyphs[k],
          { x: offs[k] - offs[SPARK] * 0.25, y: -fs * 0.08, rotationY: -dir * 120, rotationZ: dir * -42, rotationX: 25, scale: 0.3, opacity: 0 },
          { x: 0, y: 0, rotationY: 0, rotationZ: 0, rotationX: 0, scale: 1, opacity: 1, duration: 1, ease: "back.out(1.4)" },
          2.25 + n * 0.17,
        );
      });

      // 4. The "!" straightens into the letter it stands for.
      tl.to(glow, { opacity: 0.45, scale: 1.25, duration: 1.2, ease: "power2.out" }, 4.0)
        .fromTo(faces, { "--glint": "170%" }, { "--glint": "-70%", duration: 0.8, stagger: 0.07, ease: "power2.inOut" }, 4.25);
      if (UNFOLD) {
        // the neighbours step aside while the letter opens out from the stem
        tl.to(stem, { scaleY: 0.7 / 0.46, transformOrigin: "50% 0%", duration: 0.35, ease: "power2.inOut" }, 3.75)
          .to(dot, { y: -fs * 0.1, scale: 0.5, opacity: 0, duration: 0.3, ease: "power2.in" }, 3.75)
          .to(spark, { opacity: 0, duration: 0.25, ease: "none" }, 4.02)
          .to(slots[SPARK], { width: `${em(NAME[SPARK])}em`, duration: 0.5, ease: "power3.inOut" }, 3.9)
          .fromTo(glyphs[SPARK], { scaleX: 0.18, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.5, ease: "power3.out" }, 3.95);
      } else {
        // The stem grows over the exact shape of the I, the letter switches on underneath it while it is
        // covered, and only then does the stem fade. No frame shows two half-faded shapes on top of each other.
        const box = stemTarget(stem, glyphs[SPARK], fs);
        tl.set(stem, { transformOrigin: "50% 0%" }, 3.75)
          .to(stem, { ...box, borderRadius: 0, duration: 0.35, ease: "power2.inOut" }, 3.75)
          // the dot shrinks up into the stem instead of fading, so it never turns grey
          .to(dot, { y: -fs * 0.12, scale: 0, duration: 0.24, ease: "power2.in" }, 3.75)
          .to(glyphs[SPARK], { opacity: 1, duration: 0.1, ease: "none" }, 4.06)
          .fromTo(depths[SPARK], { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power1.out" }, 4.06)
          .to(spark, { opacity: 0, duration: 0.3, ease: "power1.inOut" }, 4.16);
      }

      // 5. The name flips, letter by letter, into the word (skipped when the word is the name).
      const T = 5.25;
      for (let k = 0; FLIP && k < SLOTS; k++) {
        const from = NAME[k] ?? "";
        const to = WORD[k] ?? "";
        const t = T + k * 0.19;
        const g = glyphs[k];
        if (from === to) continue;
        if (!from) {
          tl.call(() => setChar(k, to), undefined, t);
          tl.to(slots[k], { width: `${widths[k]}em`, duration: 0.42, ease: "power3.inOut" }, t);
          tl.fromTo(
            g,
            { rotationX: -95, opacity: 0, scale: 0.6 },
            { rotationX: 0, opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.8)", immediateRender: false },
            t + 0.08,
          );
        } else if (!to) {
          tl.to(g, { rotationX: 90, opacity: 0, duration: 0.25, ease: "power2.in" }, t);
          tl.to(slots[k], { width: "0em", duration: 0.35, ease: "power3.inOut" }, t + 0.1);
        } else {
          tl.to(g, { rotationX: 90, duration: 0.16, ease: "power2.in" }, t);
          tl.call(() => setChar(k, to), undefined, t + 0.16);
          tl.to(slots[k], { width: `${widths[k]}em`, duration: 0.36, ease: "power3.inOut" }, t + 0.06);
          tl.fromTo(g, { rotationX: -90 }, { rotationX: 0, duration: 0.34, ease: "back.out(2)", immediateRender: false }, t + 0.16);
        }
      }
      const morphEnd = T + SLOTS * 0.19 + 0.45;
      if (FLIP) {
        tl.fromTo(faces, { "--glint": "170%" }, { "--glint": "-70%", duration: 0.8, stagger: 0.05, ease: "power2.inOut", immediateRender: false }, morphEnd);
      }

      // 6. A field of dust fills the screen, the word drops to its place and the dust gathers into the portrait.
      // Without a flip the name holds for a beat while its glint passes, then the dust comes.
      const finalWy = getComputedStyle(hero).getPropertyValue("--wy-final").trim() || "72%";
      const dust = FLIP ? morphEnd + 0.55 : 5.2;
      tl.to(glow, { opacity: 0, duration: 0.9, ease: "power2.out" }, dust);
      tl.call(() => void ready.then(() => !disposed && particles.scatter()), undefined, dust);
      tl.to(hero, { "--wy": finalWy, duration: 1.25, ease: "expo.inOut" }, dust + 0.15);
      tl.call(() => void ready.then(() => !disposed && particles.form(1.5)), undefined, dust + 0.75);
      tl.fromTo(reveals, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.07 }, dust + 1.0);
      tl.to({}, { duration: 0.6 }, dust + 1.4);
    };

    if (play) {
      void runIntro();
    } else {
      finish(reduced ? "none" : "quick");
    }

    // pointer: the dots shy away
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      particles.setPointer(e.clientX - r.left, e.clientY - r.top, true);
    };
    const onLeave = () => particles.setPointer(-9999, -9999, false);
    hero.addEventListener("pointermove", onMove);
    hero.addEventListener("pointerleave", onLeave);

    // only animate while the hero is on screen; off screen the canvas is hidden as well, so the
    // browser can set its large layer aside instead of carrying it through every frame
    const io = new IntersectionObserver(([entry]) => {
      canvas.style.visibility = entry.isIntersecting ? "" : "hidden";
      if (entry.isIntersecting) particles.start();
      else particles.stop();
    });
    io.observe(hero);

    let rz = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(rz);
      rz = requestAnimationFrame(() => particles.resize());
    });
    ro.observe(canvas);

    // as the hero scrolls away, the dust lifts off and the word slides up
    const ctx = gsap.context(() => {
      if (reduced) return;
      ScrollTrigger.create({
        trigger: hero,
        start: "top top",
        end: "bottom top",
        scrub: true,
        onUpdate: (self) => particles.setDisperse(self.progress),
      });
      gsap.to(stageRef.current, {
        yPercent: -18,
        ease: "none",
        scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
      });
    }, hero);

    return () => {
      disposed = true;
      tl?.kill();
      gatherCall?.kill();
      revealTween?.kill();
      ctx.revert();
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(rz);
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
      particles.destroy();
      if (!finished) unlockScroll();
    };
  }, []);

  const { person, hero: h } = content;

  return (
    <section id="top" ref={root} className="hero" aria-labelledby="hero-title">
      <canvas ref={canvasRef} className="hero__canvas" aria-hidden="true" />
      <div ref={glowRef} className="hero__glow" aria-hidden="true" />
      <h1 id="hero-title" className="sr-only">
        {person.name}, {person.role}
      </h1>

      <div ref={stageRef} className="hero__stage" aria-hidden="true">
        <div ref={wordRef} className="hero__word">
          {Array.from({ length: SLOTS }, (_, k) => (
            <span className="slot" key={k}>
              <span className="glyph">
                <span className="glyph__depth">{WORD[k] ?? ""}</span>
                <span className="glyph__face">{WORD[k] ?? ""}</span>
              </span>
              {k === SPARK ? (
                <span className="spark">
                  <span className="spark__stem" />
                  <span className="spark__dot" />
                </span>
              ) : null}
            </span>
          ))}
          <span ref={measureRef} className="glyph-measure" />
          <span className="hero__role hero-reveal">
            <i className="hero__role-dot" />
            {person.role}
          </span>
        </div>
      </div>

      <div className="hero__meta">
        <p className="hero__line hero__line--left hero-reveal">{h.lines.left}</p>
        <a className="hero__cue hero-reveal" href="#deck" aria-label="Scroll to the work">
          <span>Scroll</span>
          <i />
        </a>
        <p className="hero__line hero__line--right hero-reveal">
          {h.lines.right}
          <br />
          <span className="hero__avail">{person.availability}</span>
        </p>
      </div>

    </section>
  );
}
