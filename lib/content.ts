// Portfolio copy, project links, and visual assets live here.

export type Project = {
  slug: string;
  name: string;
  kind: string;
  year: string;
  /** 3:4 cover, about 1440 x 1920 px so it stays sharp on large Retina screens. Shown on the deck cards and in the work list preview. */
  cover: string;
  /** Shown as a card in the Index when featured. */
  featured?: boolean;
  summary?: string;
  role?: string;
  href?: string;
};

export const content = {
  meta: {
    title: "Ashish Pimple, creative developer",
    description:
      "Ashish Pimple designs and builds websites that move: interfaces, motion and 3D for brands and products.",
  },

  person: {
    /** The name the intro spells. Works best at 3 to 8 letters; an "I" in it becomes the spark's exclamation mark. */
    name: "Ashish",
    role: "Creative Developer",
    location: "Pune, India",
    timeZone: "Asia/Kolkata",
    availability: "Booking projects for 2027",
    email: "hello@example.com",
  },

  intro: {
    /**
     * A word the name flips into, letter by letter, before the portrait appears (for example "Portfolio").
     * Leave it empty to keep the name on screen as the hero's big word.
     */
    word: "",
  },

  hero: {
    /**
     * The particle portrait samples this image: light areas become dots, dark areas stay empty.
     * Use a photo on a dark background, lit from the front or the side (PNG or WebP, about 1000 x 1250).
     * Keep the drawn silhouette until Ashish supplies his own portrait.
     */
    portrait: "/portrait/silhouette.webp",
    lines: {
      left: "Design and code for brands that like to move",
      right: "Interfaces, motion and 3D",
    },
  },

  nav: [
    { label: "Work", href: "#deck" },
    { label: "About", href: "#about" },
    { label: "Services", href: "#services" },
    { label: "Contact", href: "/contact" },
  ],

  deck: {
    eyebrow: "Selected work",
    title: "Five projects, one orbit",
    hintScroll: "Scroll slowly",
  },

  statement: {
    eyebrow: "About",
    text:
      "I turn bold ideas into fast, careful interfaces, from the first sketch to the last line of code, for brands that want to be remembered.",
  },

  /** The ID badge that a scanner reads in the About section, one fact at a time. */
  identity: {
    eyebrow: "Identity",
    title: "Scanning the person behind the pixels",
    badgeId: "ASH-0427",
    /** The scanner read-out under the badge, while reading and once done. */
    readout: { reading: "Scanning", done: "Verified" },
    /** The badge already shows the name and role, and the hero the availability, so these add new facts only. */
    facts: [
      { icon: "pin", label: "Based in", value: "Pune, India" },
      { icon: "clock", label: "Experience", value: "6 years on the web" },
      { icon: "cube", label: "Speciality", value: "Motion, WebGL and front-end" },
      { icon: "signal", label: "Languages", value: "English, Hindi and Marathi" },
    ],
    verdict: "Identity verified",
  },

  work: {
    eyebrow: "Index",
    title: "Case studies",
    cta: "View project",
    /** After the last card; {n} is the number of projects not featured here. */
    more: "Plus {n} more in the orbit above",
    /** Screen-reader label for each card; {name}, {i} and {total} are filled in. */
    cardLabel: "{name}, project {i} of {total}",
    newTab: "opens in a new tab",
  },

  services: {
    eyebrow: "Services",
    title: "What I can do for you",
    /** Drifts past in a slow marquee under the services. */
    toolsLabel: "Tools I work with",
    tools: ["Next.js", "React", "GSAP", "Three.js", "WebGL", "TypeScript", "Figma", "Framer", "Blender", "Node.js"],
    items: [
      {
        name: "Web design",
        text: "Art direction, layouts and design systems for sites that feel made for you, not picked from a template.",
      },
      {
        name: "Development",
        text: "Next.js and React builds that load fast, score well and stay easy for your team to edit.",
      },
      {
        name: "Motion and 3D",
        text: "Scroll stories, WebGL scenes and small interactions that make people stay a little longer.",
      },
      {
        name: "Brand systems",
        text: "Logos, type and colour that hold together on a phone screen, a deck and a shop window.",
      },
    ],
  },

  contact: {
    /** Figures that roll up like an odometer above the closing line. */
    stats: [
      { value: 48, suffix: "+", label: "Projects shipped" },
      { value: 32, suffix: "", label: "Clients in 9 countries" },
      { value: 12, suffix: "", label: "Awards and mentions" },
    ],
    eyebrow: "Contact",
    title: "Let's build something that moves.",
    cta: "Start a project",
    socials: [
      { label: "Instagram", href: "https://instagram.com/" },
      { label: "LinkedIn", href: "https://www.linkedin.com/in/ashish-pimple-569338b9/" },
      { label: "Dribbble", href: "https://dribbble.com/" },
      { label: "GitHub", href: "https://github.com/" },
    ],
    credit: "Template by Biios",
  },

  projects: [
    {
      slug: "altsiq", name: "AltsIQ — Altro", kind: "AI Investment Intelligence", year: "2026",
      cover: "/covers/02.webp", featured: true, href: "https://altro.stradit.com",
      role: "Next.js · FastAPI · AWS · Docker",
      summary: "An AI-powered digital worker for alternative investment intelligence, helping teams organise investment information, review documents and streamline research workflows.",
    },
    {
      slug: "fundscan", name: "FundScan — Furo", kind: "AI Fund Intelligence", year: "2026",
      cover: "/covers/09.webp", featured: true, href: "https://furo.stradit.com",
      role: "Next.js · Python · FastAPI · AWS",
      summary: "An AI-driven fund research workspace that turns complex fund information into accessible insights, supporting document analysis and investment research workflows.",
    },
    {
      slug: "aml", name: "AML — Kyro", kind: "AI Compliance Agent", year: "2026",
      cover: "/covers/12.webp", featured: true, href: "https://kyro.stradit.com",
      role: "Next.js · FastAPI · AWS EC2 · CI/CD",
      summary: "An AI-powered anti-money-laundering digital worker designed to assist compliance teams with risk assessment, review of alerts and investigation workflows.",
    },
    {
      slug: "itsm", name: "ITSM — L1 L2 L3", kind: "AI IT Service Management", year: "2026",
      cover: "/covers/08.webp", featured: true, href: "https://itsm.stradit.com",
      role: "Next.js · Python · FastAPI · AWS",
      summary: "A multi-level AI service desk solution supporting L1, L2 and L3 IT operations, from incident triage and troubleshooting to escalation and resolution workflows.",
    },
    {
      slug: "zorvyn", name: "Zorvyn AI", kind: "Social Media Agent", year: "2026",
      cover: "/covers/01.webp", featured: true, href: "https://zorvyn.metrova.in",
      role: "Full-stack development · Generative AI · AWS",
      summary: "Metrova’s AI-powered social media workspace for generating on-brand visuals, platform-specific captions and hashtags, planning campaigns and scheduling content across channels.",
    },
  ] satisfies Project[] as Project[],
};
