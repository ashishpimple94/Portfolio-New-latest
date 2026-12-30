"use client";

import { useRef, type CSSProperties, type MouseEvent } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { content } from "@/lib/content";
import { prefersReducedMotion, scrollToHash } from "@/lib/scroll";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const featured = content.projects.filter((p) => p.featured);
const total = featured.length;
const rest = content.projects.length - total;

/** Shown after the last card. */
const MORE_LINE = content.work.more.replace("{n}", String(rest));

/** How far an earlier card shrinks and darkens once the next one covers it. */
const BACK_SCALE = 0.92;
const BACK_DIM = 0.45;

/** Sticky stacking only runs when a card fits under its parking line. Keep in sync with work.css. */
const STACK_QUERY = "(min-width: 700px) and (min-height: 561px), (max-width: 699px) and (min-height: 700px)";

const pad = (n: number) => String(n).padStart(2, "0");
const parkTop = (el: Element) => parseFloat(getComputedStyle(el).top) || 0;

export function WorkIndex() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;

      // Title: one left to right wipe. Negative insets keep the descenders visible.
      gsap.fromTo(
        ".work__title",
        { clipPath: "inset(-0.2em 100% -0.3em 0%)" },
        {
          clipPath: "inset(-0.2em 0% -0.3em 0%)",
          duration: 1,
          ease: "power3.inOut",
          scrollTrigger: { trigger: ".work__title", start: "top 85%", once: true },
        },
      );

      const items = gsap.utils.toArray<HTMLElement>(".work-stack__item");

      // Text lines rise in once as each card arrives.
      items.forEach((item) => {
        const lines = item.querySelectorAll<HTMLElement>(".work-card__line");
        gsap.fromTo(
          lines,
          { y: 24, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.7,
            ease: "power3.out",
            stagger: 0.06,
            scrollTrigger: { trigger: item, start: "top 80%", once: true },
          },
        );
      });

      const mm = gsap.matchMedia();
      mm.add(STACK_QUERY, () => {
        items.forEach((item, i) => {
          const card = item.querySelector<HTMLElement>(".work-card");
          const media = item.querySelector<HTMLElement>(".work-card__parallax");

          // Cover drifts slower than the card while the card rises into its spot.
          if (media) {
            gsap.fromTo(
              media,
              { yPercent: -7 },
              {
                yPercent: 7,
                ease: "none",
                scrollTrigger: {
                  trigger: item,
                  start: "top bottom",
                  end: () => `top ${parkTop(item)}px`,
                  scrub: true,
                  invalidateOnRefresh: true,
                },
              },
            );
          }

          // Shrink and dim this card while the next one slides over it.
          const next = items[i + 1];
          const dim = item.querySelector<HTMLElement>(".work-card__dim");
          if (!next || !card || !dim) return;
          const layer = (on: boolean) =>
            gsap.set([card, dim], { willChange: on ? "transform, opacity" : "auto" });
          gsap
            .timeline({
              defaults: { ease: "none" },
              scrollTrigger: {
                trigger: next,
                start: () => `top ${Math.min(window.innerHeight, parkTop(item) + item.offsetHeight)}px`,
                end: () => `top ${parkTop(next)}px`,
                scrub: true,
                invalidateOnRefresh: true,
                onToggle: (self) => layer(self.isActive),
              },
            })
            .to(card, { scale: BACK_SCALE }, 0)
            .to(dim, { opacity: BACK_DIM }, 0);
        });

        return () => {
          items.forEach((item) =>
            item
              .querySelectorAll<HTMLElement>(".work-card, .work-card__dim")
              .forEach((el) => el.style.removeProperty("will-change")),
          );
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  const toOrbit = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    scrollToHash("#deck");
  };

  return (
    <section id="work" ref={root} className="work" aria-labelledby="work-title">
      <header className="work__head">
        <p className="eyebrow">{content.work.eyebrow}</p>
        <h2 id="work-title" className="work__title font-display">
          {content.work.title}
        </h2>
      </header>

      <ul className="work-stack">
        {featured.map((p, i) => {
          const external = p.href ? /^https?:\/\//.test(p.href) : false;
          return (
            <li
              key={p.slug}
              id={"work-" + p.slug}
              className="work-stack__item"
              style={{ "--i": i } as CSSProperties}
            >
              <article
                className={"work-card" + (i % 2 === 1 ? " work-card--flip" : "")}
                aria-label={content.work.cardLabel
                  .replace("{name}", p.name)
                  .replace("{i}", String(i + 1))
                  .replace("{total}", String(total))}
              >
                <div className="work-card__media">
                  <div className="work-card__parallax">
                    <Image src={p.cover} alt="" fill sizes="(max-width: 699px) 100vw, (min-width: 2000px) 700px, 480px" />
                  </div>
                </div>
                <div className="work-card__body">
                  <p className="work-card__num work-card__line font-display chrome-text" aria-hidden="true">
                    {pad(i + 1)}
                  </p>
                  <h3 className="work-card__name work-card__line font-display">{p.name}</h3>
                  <p className="work-card__meta work-card__line font-mono">
                    {p.kind}
                    <span className="work-card__cta-arrow" aria-hidden="true">{"\u2197"}</span>
                        <span className="sr-only">, </span>
                    {p.year}
                  </p>
                  {p.role ? <p className="work-card__role work-card__line">{p.role}</p> : null}
                  {p.summary ? <p className="work-card__summary work-card__line">{p.summary}</p> : null}
                  {p.href ? (
                    <div className="work-card__line">
                      <a
                        className="pill pill--small work-card__cta"
                        href={p.href}
                        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      >
                        {content.work.cta}
                        <span aria-hidden="true"> ↗</span>
                        <span className="sr-only">
                          {": " + p.name + (external ? `, ${content.work.newTab}` : "")}
                        </span>
                      </a>
                    </div>
                  ) : null}
                </div>
                <span className="work-card__dim" aria-hidden="true" />
              </article>
            </li>
          );
        })}
        {/* room for the last card to hold before the stack scrolls away */}
        <li className="work-stack__tail" aria-hidden="true" />
      </ul>

      {rest > 0 ? (
        <p className="work__more">
          <a className="work__more-link" href="#deck" onClick={toOrbit}>
            <span aria-hidden="true">↑ </span>
            {MORE_LINE}
          </a>
        </p>
      ) : null}
    </section>
  );
}
