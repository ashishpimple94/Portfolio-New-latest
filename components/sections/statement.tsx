"use client";

import { Fragment, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { content } from "@/lib/content";
import { prefersReducedMotion } from "@/lib/scroll";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Up to this many characters at the end of the statement get the ember underline (one to three words). */
const UNDERLINE_CHARS = 18;

/** Index of the first underlined word, picked by length so one long closing word stays alone. */
function underlineFrom(words: string[]) {
  let chars = 0;
  let i = words.length;
  while (i > 0 && words.length - i < 3) {
    const next = chars + words[i - 1].length;
    if (i < words.length && next > UNDERLINE_CHARS) break;
    chars = next + 1;
    i -= 1;
  }
  return i;
}

/** The small window before it opens, as clip-path insets in percent of the stage: [x, y]. */
function startInset(): [number, number] {
  // desktop about 34vw x 26vh, phones about 84vw x 32vh
  return window.matchMedia("(max-width: 699px)").matches ? [8, 34] : [33, 37];
}

export function Statement() {
  const root = useRef<HTMLElement>(null);
  const words = content.statement.text.trim().split(/\s+/);
  const firstUnderlined = underlineFrom(words);

  useGSAP(
    () => {
      const section = root.current;
      if (!section || prefersReducedMotion()) return;

      const win = section.querySelector<HTMLElement>(".statement__window");
      const peek = section.querySelector<HTMLElement>(".statement__peek");
      const copy = section.querySelector<HTMLElement>(".statement__text");
      const spans = gsap.utils.toArray<HTMLElement>(".statement__word");
      const lines = gsap.utils.toArray<HTMLElement>(".statement__underline");

      // Start states set outside the timeline: invalidateOnRefresh reverts the timeline on every
      // refresh, which would otherwise leave tweens that have not started at their CSS values.
      gsap.set(copy, { opacity: 0, y: 40 });
      gsap.set(spans, { opacity: 0.4 });
      gsap.set(lines, { scaleX: 0 });

      // One scrubbed timeline over the sticky stage. Its length is 1, so positions read as scroll progress.
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.3,
          invalidateOnRefresh: true,
        },
      });

      // 0 to 30%: the paper window opens from a small rounded card to the full screen
      tl.fromTo(
        win,
        {
          clipPath: () => {
            const [x, y] = startInset();
            return `inset(${y}% ${x}% ${y}% ${x}% round 28px)`;
          },
        },
        { clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "power2.inOut", duration: 0.3 },
        0,
      );
      // the word inside the window grows a little and fades as the window opens
      tl.fromTo(peek, { opacity: 1, scale: 1 }, { opacity: 0, scale: 1.18, ease: "power1.in", duration: 0.18 }, 0.03);

      // 25 to 38%: the statement rises in
      tl.fromTo(
        copy,
        { opacity: 0, y: 40 },
        { opacity: 1, y: 0, ease: "power2.out", duration: 0.13 },
        0.25,
      );

      // 38 to 78%: the words fill from 0.4 to full ink, one after another
      tl.fromTo(spans, { opacity: 0.4 }, { opacity: 1, duration: 0.08, stagger: { amount: 0.32 } }, 0.38);

      // 80 to 88%: the ember line draws under the closing words, left to right
      if (lines.length) {
        tl.fromTo(
          lines,
          { scaleX: 0 },
          { scaleX: 1, ease: "power2.inOut", duration: 0.04, stagger: 0.02 },
          0.8,
        );
      }
      // hold the finished paper screen for the rest of the section
      tl.set({}, {}, 1);
    },
    { scope: root },
  );

  return (
    <section
      id="about"
      ref={root}
      className="statement"
      aria-labelledby="about-label"
      data-nav-theme="light"
      // nav links land with the window already open and the statement in view
      data-anchor-offset="0.4"
    >
      <div className="statement__stage">
        <div className="statement__window">
          <p className="statement__peek font-display" aria-hidden="true">
            {content.statement.eyebrow}
          </p>
          <div className="statement__copy">
            <p id="about-label" className="eyebrow sr-only">
              {content.statement.eyebrow}
            </p>
            <div className="statement__text font-display">
              <p className="sr-only">{content.statement.text}</p>
              <p aria-hidden="true">
                {words.map((w, i) => {
                  const underlined = i >= firstUnderlined;
                  const last = i === words.length - 1;
                  return (
                    <Fragment key={i}>
                      <span className={underlined ? "statement__word is-underlined" : "statement__word"}>
                        {w}
                        {underlined && (
                          <span
                            className={last ? "statement__underline is-last" : "statement__underline"}
                          />
                        )}
                      </span>
                      {!last && " "}
                    </Fragment>
                  );
                })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
