"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { content } from "@/lib/content";
import { prefersReducedMotion } from "@/lib/scroll";
import { Dial } from "@/components/sections/contact";

const topics = ["Website development", "AI agents & automation", "Full-stack application", "Career opportunity", "Something else"];

function TopicSelect({ value, onChange, invalid, triggerRef }: {
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onOutside);
    return () => document.removeEventListener("pointerdown", onOutside);
  }, [open]);

  function show() {
    setActive(Math.max(0, topics.indexOf(value)));
    setOpen(true);
  }

  function choose(index: number) {
    onChange(topics[index]);
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }

  function onKey(event: KeyboardEvent<HTMLButtonElement>) {
    const key = event.key;
    if (key === "Tab") { setOpen(false); return; }
    if (key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); return; }
    if (key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End") {
      event.preventDefault();
      if (!open) { show(); return; }
      setActive(i => key === "Home" ? 0 : key === "End" ? topics.length - 1 : (i + (key === "ArrowDown" ? 1 : -1) + topics.length) % topics.length);
      return;
    }
    if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (open) choose(active); else show();
      return;
    }
    if (key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      const next = topics.findIndex(topic => topic.toLowerCase().startsWith(key.toLowerCase()));
      if (next >= 0) { event.preventDefault(); setActive(next); setOpen(true); }
    }
  }

  return (
    <div className="contact-page__field">
      <span id={id + "-label"}>Interested in</span>
      <div ref={root} className="contact-page__select" data-open={open}>
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          className="contact-page__select-trigger"
          aria-labelledby={id + "-label"}
          aria-controls={id + "-options"}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-required="true"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? id + "-error" : undefined}
          aria-activedescendant={open ? id + "-option-" + active : undefined}
          data-placeholder={!value}
          onClick={() => open ? setOpen(false) : show()}
          onKeyDown={onKey}
          onBlur={event => { if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) setOpen(false); }}
        >
          <span>{value || "Select your topic"}</span>
          <span className="contact-page__select-chevron" aria-hidden="true" />
        </button>
        <input type="hidden" name="subject" value={value} />
        <div hidden={!open} id={id + "-options"} role="listbox" aria-labelledby={id + "-label"} className="contact-page__select-menu">
          {topics.map((topic, index) => (
            <div key={topic} id={id + "-option-" + index} role="option" aria-selected={value === topic} data-active={open && active === index}
              className="contact-page__select-option" onMouseDown={event => event.preventDefault()}
              onMouseEnter={() => setActive(index)} onClick={() => choose(index)}>
              <span>{topic}</span>
              {value === topic && <span className="contact-page__select-check" aria-hidden="true" />}
            </div>
          ))}
        </div>
      </div>
      {invalid && <span id={id + "-error"} className="contact-page__field-error" role="alert">Please select a topic.</span>}
    </div>
  );
}

export function ContactPage() {
  const root = useRef<HTMLElement>(null);
  const subjectTrigger = useRef<HTMLButtonElement>(null);
  const [subject, setSubject] = useState("");
  const [subjectInvalid, setSubjectInvalid] = useState(false);
  const [status, setStatus] = useState<{ kind: "idle" | "sending" | "success" | "error"; message: string }>({ kind: "idle", message: "" });
  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.fromTo(".contact-page__reveal", { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .85, stagger: .09, ease: "power3.out" });
    gsap.fromTo(".contact-page__form", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: .95, delay: .18, ease: "expo.out" });
  }, { scope: root });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === "sending") return;
    if (!subject) { setSubjectInvalid(true); subjectTrigger.current?.focus(); return; }
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setStatus({ kind: "sending", message: "Sending your message…" });
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await res.json();
      if (!res.ok) throw new Error(result.message || "Could not send your message. Please try again.");
      setStatus({ kind: "success", message: "Message sent. Thank you for reaching out!" });
      form.reset();
      setSubject("");
      setSubjectInvalid(false);
    } catch (error) {
      setStatus({ kind: "error", message: error instanceof Error ? error.message : "Could not send your message. Please try again." });
    }
  }

  return (
    <main id="main" ref={root} className="contact contact-page" data-live>
      <div className="contact-page__grid">
        <section className="contact-page__intro" aria-labelledby="contact-page-title">
          <div className="contact__head"><Dial /></div>
          <a href="/" className="contact-page__back contact-page__reveal">← Back to portfolio</a>
          <p className="eyebrow contact-page__reveal">Get in touch</p>
          <h1 id="contact-page-title" className="contact-page__title font-display chrome-text contact-page__reveal">Let's build something that moves.</h1>
          <p className="contact-page__description contact-page__reveal">Have a project in mind, an idea to explore, or a role you think we should talk about? Tell me a little about it.</p>
          <div className="contact-page__details contact-page__reveal">
            <div><span className="eyebrow">Based in</span><p>{content.person.location}</p></div>
            <div><span className="eyebrow">Connect</span><p><a className="contact__email" href="https://www.linkedin.com/in/ashish-pimple-569338b9/" target="_blank" rel="noopener noreferrer">LinkedIn <span className="cta-arrow" aria-hidden="true" /></a></p></div>
          </div>
        </section>
        <form className="contact-page__form" onSubmit={submit} aria-busy={status.kind === "sending"}>
          <h2 className="font-display contact-page__form-title">Tell me about your project.</h2>
          <div className="contact-page__fields">
            <label className="contact-page__field">Name <input name="name" autoComplete="name" required maxLength={100} placeholder="Your name" /></label>
            <label className="contact-page__field">Email <input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label>
            <label className="contact-page__field"><span>Company <span className="contact-page__optional">(optional)</span></span><input name="company" autoComplete="organization" maxLength={100} placeholder="Your company" /></label>
            <TopicSelect value={subject} invalid={subjectInvalid} triggerRef={subjectTrigger} onChange={value => { setSubject(value); setSubjectInvalid(false); }} />
            <label className="contact-page__field contact-page__wide">Message <textarea name="message" required minLength={10} maxLength={3000} rows={5} placeholder="Tell me what you're working on…" /></label>
            <div className="contact-page__trap" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          </div>
          <div className="contact-page__form-bottom">
            <button className="pill pill--large contact__cta" type="submit" disabled={status.kind === "sending"}><span className="contact__sheen" aria-hidden="true"/><span className="contact__cta-label">{status.kind === "sending" ? "Sending…" : "Send message"}</span>{status.kind !== "sending" && <span className="cta-arrow contact__cta-arrow" aria-hidden="true" />}</button>
            <p className="contact-page__status" data-kind={status.kind} role={status.kind === "error" ? "alert" : "status"} aria-live="polite">{status.message}</p>
          </div>
        </form>
      </div>
      <footer className="contact__bar"><span>&copy; {content.contact.copyrightYear} {content.person.name}</span><a href="/">Portfolio</a><a href="https://www.linkedin.com/in/ashish-pimple-569338b9/" target="_blank" rel="noopener noreferrer">LinkedIn</a></footer>
    </main>
  );
}

