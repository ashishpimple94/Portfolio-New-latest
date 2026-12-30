# Rohit: a portfolio template

A dark, single-page portfolio for a creative developer, made by Biios. The demo person, projects and covers are
fictional; the covers are generated art and the portrait is a drawn silhouette, so nothing needs a licence or a
model release.

## What is on the page

| Section | What it does |
|---|---|
| Intro | A spark drops into the dark and bounces, grows into "!", tips over and the name tumbles out of it (the "!" becomes the I, or opens out into the middle letter when the name has no I). The name holds, a field of dust fills the screen and gathers into a particle portrait, and the name settles under it as the hero's big word. About 8 s, and it always plays: there is no skip button (only the system "reduce motion" setting skips it). |
| Hero | The particle portrait (the dots shy away from the pointer and lift off as you scroll), the name in chrome letters, the role and two short lines. |
| Deck | Pinned while you scroll: 14 cards start gathered in one stack, fan out around a shared corner into a full pinwheel, then fold up like a crown into a tilted 3D ring that keeps spinning. Drag it (mouse or touch) or use the arrow keys to spin it; the caption names the card facing you. |
| About | The page turns light: a small paper window opens out of the dark until it fills the screen, then a short statement fills in word by word and an ember line draws under its last words. |
| Identity | Pinned: a scanner beam runs down an ID badge and each fact (city, experience, speciality, languages) appears beside it with a self-drawing icon, then a "verified" stamp drops on. On phones it plays once without pinning. |
| Index | A dark sheet rises over the light section; three featured projects are cards that stack as you scroll, each earlier card shrinking and dimming under the next. |
| Services | The heading wipes in, the four cards swing in like doors and their text stands up onto them; below, the tools drift past in one slow marquee row. |
| Contact | The figures roll up like an odometer, the closing line rises word by word over a slow dial, the main button leans toward the pointer, and the footer shows the local time. |
| Throughout | A thin progress line at the top; the nav slides away while you scroll down and back when you scroll up, and its text inverts over the light sections. The pointer is the normal system cursor everywhere. |

## Run it

```bash
npm install
npm run dev                       # add ?intro=0 to the URL to skip the intro while editing (dev only)
npm run build && npm run start
```

## Recording a reel

Open the page with `?reel` (for example `https://<your site>/?reel`) and start the screen recording. The intro
plays (about 8 s), then the page scrolls itself to the footer: slower through the orbit, the About window, the
ID scan and the stacking cards, quicker in between. The whole run takes 40 s. `?reel=30` to `?reel=60` sets
another length; the intro keeps its 8 s and the scrolling speeds up or slows down to fit. Scrolling by hand is
ignored while it runs, and Escape stops it. Normal visits are not affected.

Scrolling by hand works too: after the intro, a steady slow scroll of about two to three seconds per screen
reaches the footer in roughly 30 s. The scroll-driven parts follow the scroll at any speed.

## Making it yours

| What | Where |
|---|---|
| Name, role, location, time zone, email, availability | `content.person` in `lib/content.ts` |
| A word for the name to flip into letter by letter before the portrait, such as "Portfolio" (empty keeps the name as the hero word; the flip adds about 2 s to the intro) | `content.intro.word` |
| Portrait | `content.hero.portrait`. Use a photo on a dark background, lit from the front or the side, about 1000 x 1250 px. Light areas become dots and dark areas stay empty, so a black backdrop matters. |
| Projects, their covers and which appear in the index | `content.projects` (covers are 3:4, about 1440 x 1920 px so they stay sharp on large Retina screens; `featured` puts a project in the index; `href` adds a "View project" pill to its card, which the demo content does not use yet, so it has not been seen on screen) |
| Deck, about, identity, index, services and contact copy | `content.deck`, `content.statement`, `content.identity`, `content.work`, `content.services` (with `tools` for the marquee), `content.contact` (with `stats`) |
| The intro's timing | `runIntro` in `components/hero/hero.tsx` (each step is labelled) |
| The `?reel` pacing (seconds per stretch) | `STOPS` at the top of `components/reel.tsx` |
| The deck's choreography (when it fans, folds; tilt; spin speed) | constants at the top of `components/deck/deck.tsx` |
| Card size and look | `app/deck.css` (`--card-w`) |
| How the layout grows on large screens (iMac, Studio Display) | `--xl` in `app/globals.css`: 1px up to a 1680 x 900 window, larger above it. Sizes written as `calc(N * var(--xl))` grow with it |
| Colours and fonts | `app/globals.css` (`@theme`) and `app/layout.tsx` |
| Regenerate the demo covers and silhouette | `npm run covers` (`design/scripts/make-covers.mjs`) |

Names of 3 to 8 letters work best in the intro. If the name has an I, the spark becomes it; otherwise the spark
straightens into a bar and the middle letter opens out of it.

## Notes

- Visitors cannot skip the intro. `?intro=0` skips it only under `npm run dev` (it is ignored in production
  builds), and the system "reduce motion" setting skips it everywhere. With reduced motion nothing scrubs or
  spins by itself; the deck shows the finished ring, which can still be turned by hand.
- The deck uses CSS 3D (`preserve-3d`). Do not add `opacity`, `filter`, `overflow`, `clip-path` or blend modes to
  `.deck__ring`, `.card`, or anything between `.deck__stage` and the cards: browsers flatten the scene when you do.
  The gathered stack and the pinwheel are drawn in plain 2D, so they show even where 3D is flattened.
- Scroll triggers are measured top to bottom. The deck creates its pin in a `useEffect`, after the sections below
  have created theirs in `useGSAP`, so its trigger has `refreshPriority: 1` and the deck refreshes ScrollTrigger once
  it exists. Keep that if you add pinned sections.
- `NEXT_DIST_DIR=.next-check npm run build` builds into a separate folder, so a local check never touches the
  folder a running review server serves.
- The intro, hero and deck were checked in Chromium (desktop and phone) and Firefox. The sections below the deck
  were checked in Chromium only (desktop, laptop, phone and reduced motion). Headless WebKit on Linux flattens all
  CSS 3D, so the deck's fold and ring, and the Services cards' swing, could not be checked for Safari here; check
  them once on a real iPhone or Mac.
- A build with `NEXT_DIST_DIR` set adds its folder to `include` in `tsconfig.json`; remove those lines afterwards.

## Contact page and email

The `/contact` page posts to the Node.js route `/api/contact`. Nodemailer sends the inquiry to your configured inbox with the visitor's email as Reply-To. Copy `.env.example` to `.env.local`, set SMTP_HOST, SMTP_PORT (465 or 587), SMTP_USER, SMTP_PASS, SMTP_FROM and CONTACT_TO, then restart Next.js. For Hostinger Email, use smtp.hostinger.com on port 465 (SSL/TLS), or port 587 (STARTTLS). Use your full Hostinger mailbox address as SMTP_USER and SMTP_FROM, and the mailbox password as SMTP_PASS (not your Hostinger account password). Keep credentials server-side and never commit `.env.local`. If SMTP is not configured, the form reports that delivery is unavailable rather than falsely claiming success. The built-in in-memory rate limiter is best-effort; use a shared edge/proxy limiter in multi-instance production deployments.

To check SMTP without sending an email, run `npm run smtp:check` in the project directory. It loads the Next.js production environment and verifies the connection and authentication. It never prints the password. For production, configure the same values in Hostinger's Node.js website dashboard under Environment variables, apply the changes, and restart the app. The server logs identify missing variable names or SMTP error codes (e.g. EAUTH, ETIMEDOUT), without logging credentials or submitted messages.

## Hostinger production deployment

Use Node.js 22.x, `npm ci`, `npm run build`, and `npm run start`. Production builds use Webpack so Next.js can use its SWC WASM fallback on hosts where native SWC requires a newer GLIBC. Native SWC warnings may still appear before the fallback loads. The server needs access to the fallback package if it is not already cached. The original Tailwind styles are compiled into `app/globals.hostinger.css` for the production build; local Turbopack development still uses `app/globals.css`. Run `npm run css:compile` locally after editing global Tailwind styles or adding utility classes and commit the generated stylesheet. The original Latin Montserrat and Geist fonts are hosted locally, so production builds do not fetch Google Fonts. The font licenses are in `app/fonts/`.

