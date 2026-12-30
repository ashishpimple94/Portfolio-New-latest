"use client";

import { useRef, useState, type FormEvent } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { content } from "@/lib/content";
import { prefersReducedMotion } from "@/lib/scroll";
import { Dial } from "@/components/sections/contact";

const topics = ["Website development", "AI agents & automation", "Full-stack application", "Career opportunity", "Something else"];

export function ContactPage() {
  const root = useRef<HTMLElement>(null);
  const [status, setStatus] = useState<{ kind: "idle" | "sending" | "success" | "error"; message: string }>({ kind: "idle", message: "" });
  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.fromTo(".contact-page__reveal", { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .85, stagger: .09, ease: "power3.out" });
    gsap.fromTo(".contact-page__form", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: .95, delay: .18, ease: "expo.out" });
  }, { scope: root });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === "sending") return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setStatus({ kind: "sending", message: "Sending your message…" });
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await res.json();
      if (!res.ok) throw new Error(result.message || "Could not send your message. Please try again.");
      setStatus({ kind: "success", message: "Message sent. Thank you for reaching out!" });
      form.reset();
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
            <div><span className="eyebrow">Connect</span><p><a className="contact__email" href="https://www.linkedin.com/in/ashish-pimple-569338b9/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a></p></div>
          </div>
        </section>
        <form className="contact-page__form" onSubmit={submit} aria-busy={status.kind === "sending"}>
          <h2 className="font-display contact-page__form-title">Tell me about your project.</h2>
          <div className="contact-page__fields">
            <label className="contact-page__field">Name <input name="name" autoComplete="name" required maxLength={100} placeholder="Your name" /></label>
            <label className="contact-page__field">Email <input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label>
            <label className="contact-page__field"><span>Company <span className="contact-page__optional">(optional)</span></span><input name="company" autoComplete="organization" maxLength={100} placeholder="Your company" /></label>
            <label className="contact-page__field">Interested in <span className="contact-page__select"><select name="subject" required defaultValue=""><option value="" disabled>Select your topic</option>{topics.map(topic => <option key={topic}>{topic}</option>)}</select></span></label>
            <label className="contact-page__field contact-page__wide">Message <textarea name="message" required minLength={10} maxLength={3000} rows={5} placeholder="Tell me what you're working on…" /></label>
            <div className="contact-page__trap" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          </div>
          <div className="contact-page__form-bottom">
            <button className="pill pill--large contact__cta" type="submit" disabled={status.kind === "sending"}><span className="contact__sheen" aria-hidden="true"/><span className="contact__cta-label">{status.kind === "sending" ? "Sending…" : "Send message"}</span><span className="contact__cta-arrow" aria-hidden="true">{status.kind !== "sending" ? "\u2197" : ""}</span></button>
            <p className="contact-page__status" data-kind={status.kind} role={status.kind === "error" ? "alert" : "status"} aria-live="polite">{status.message}</p>
          </div>
        </form>
      </div>
      <footer className="contact__bar"><span>&copy; {content.contact.copyrightYear} {content.person.name}</span><a href="/">Portfolio</a><a href="https://www.linkedin.com/in/ashish-pimple-569338b9/" target="_blank" rel="noopener noreferrer">LinkedIn</a></footer>
    </main>
  );
}

