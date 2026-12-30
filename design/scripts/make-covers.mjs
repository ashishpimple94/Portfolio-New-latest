// Generates the 14 project covers and the particle portrait silhouette.
// Run from the project root: node design/scripts/make-covers.mjs
// Pure SVG strings rasterized with sharp. Seeded, so reruns give identical images. No text anywhere.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const W = 900;
const H = 1200;
// Covers are drawn at 900x1200 and rasterized 1.6x larger (1440x1920), so the case-study images stay
// sharp on Retina iMac and Studio Display screens. Next resizes them per screen, so smaller ones get less.
const SCALE = 1.6;
const C = {
  ember: "#ff5b2e", cobalt: "#2f5bff", lime: "#c6ff3d", pink: "#ff4fa3", teal: "#0fb5a3",
  violet: "#7b5cff", cream: "#f3e9d2", red: "#e8202a", ink: "#0c0c11", chrome: "#d9d6f2",
};

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n) => Math.round(n * 10) / 10;

const blurDefs = [20, 40, 70, 100, 140]
  .map((s) => `<filter id="b${s}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${s}"/></filter>`)
  .join("");

function cover(n, body, defs = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>${blurDefs}${defs}
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${n}" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1"/></filter>
<clipPath id="frame"><rect width="${W}" height="${H}"/></clipPath></defs>
<g clip-path="url(#frame)">${body}</g>
<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.32" style="mix-blend-mode:overlay"/>
</svg>`;
}

const rect = (fill) => `<rect width="${W}" height="${H}" fill="${fill}"/>`;
const circ = (x, y, r, fill, extra = "") => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" ${extra}/>`;

const covers = [];

// 01 mesh gradient blobs, ember and pink on ink, with a crisp cream ring
covers.push([
  "Blurred ember, hot pink and violet mesh blobs on near-black with a thin cream ring.",
  () => rect(C.ink) +
    `<g filter="url(#b100)">${circ(240, 280, 330, C.ember)}${circ(700, 520, 300, C.pink)}${circ(260, 930, 340, C.violet)}${circ(760, 1050, 220, C.ember)}</g>` +
    `<g filter="url(#b40)">${circ(560, 300, 130, "#ffd1a0")}</g>` +
    `<circle cx="450" cy="610" r="250" fill="none" stroke="${C.cream}" stroke-width="10"/>` +
    circ(450, 610, 26, C.cream),
]);

// 02 concentric rings, cobalt on cream
covers.push([
  "Off-centre concentric rings in cobalt and cream with an ember ring and an ink core.",
  () => {
    let s = rect(C.cream);
    const cols = [C.cobalt, C.cream];
    for (let i = 12; i >= 1; i--) {
      let col = cols[i % 2];
      if (i === 5) col = C.ember;
      s += circ(320, 470, i * 68, col);
    }
    return s + circ(320, 470, 34, C.ink);
  },
]);

// 03 sun over horizon with banded cut-outs
covers.push([
  "Sunset sun with slatted cut-outs over a horizon, violet to pink sky, ink ground with ember reflection lines.",
  () => {
    let s = rect("url(#sky)");
    s += `<circle cx="450" cy="640" r="290" fill="url(#sun)"/>`;
    for (let i = 0; i < 7; i++) s += `<rect x="100" y="${520 + i * 30}" width="700" height="${5 + i * 3.5}" fill="url(#sky)"/>`;
    s += `<rect y="760" width="${W}" height="${H - 760}" fill="${C.ink}"/>`;
    for (let i = 0; i < 9; i++) {
      const w = 520 - i * 48;
      s += `<rect x="${450 - w / 2}" y="${790 + i * 38}" width="${w}" height="${Math.max(4, 16 - i * 1.4)}" fill="${i % 2 ? C.pink : C.ember}"/>`;
    }
    return s;
  },
  `<linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="760"><stop offset="0" stop-color="${C.violet}"/><stop offset="0.6" stop-color="#c04bd0"/><stop offset="1" stop-color="${C.pink}"/></linearGradient>
<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd23d"/><stop offset="0.5" stop-color="${C.ember}"/><stop offset="1" stop-color="${C.red}"/></linearGradient>`,
]);

// 04 waves
covers.push([
  "Stacked sine-wave bands in acid lime and teal separated by ink.",
  () => {
    let s = rect(C.ink);
    const cols = [C.lime, C.ink, C.teal, C.ink];
    for (let i = 0; i < 13; i++) {
      const base = 60 + i * 95, amp = 46, ph = i * 0.7;
      let d = `M0 ${H} L0 ${f(base + amp * Math.sin(ph))}`;
      for (let x = 0; x <= W; x += 15) d += ` L${x} ${f(base + amp * Math.sin((x / W) * Math.PI * 3 + ph))}`;
      d += ` L${W} ${H} Z`;
      s += `<path d="${d}" fill="${cols[i % 4]}"/>`;
    }
    return s;
  },
]);

// 05 halftone, pink on cream
covers.push([
  "Pink halftone dot field swelling toward the upper right on cream, with a cobalt disc.",
  () => {
    let s = rect(C.cream);
    const step = 50;
    for (let y = 25; y < H; y += step) for (let x = 25 + ((y / step) % 2) * 25; x < W + 25; x += step) {
      const d = Math.hypot(x - 650, y - 330) / 900;
      const r = Math.max(0, 27 * (1 - d * 1.15));
      if (r > 2.5) s += circ(x, y, r, C.pink);
    }
    return s + circ(230, 930, 150, C.cobalt);
  },
]);

// 06 geometric cut-outs
covers.push([
  "Paper-cut geometry: cobalt disc, red quarter circle, ink half circle, lime square, pink semicircle on cream.",
  () => rect(C.cream) +
    circ(330, 400, 250, C.cobalt) +
    `<path d="M${W} ${H} L${W} ${H - 560} A560 560 0 0 0 ${W - 560} ${H} Z" fill="${C.red}"/>` +
    `<path d="M0 ${H} A230 230 0 0 1 460 ${H} Z" fill="${C.ink}"/>` +
    `<rect x="630" y="110" width="190" height="190" fill="${C.lime}"/>` +
    `<path d="M560 700 A110 110 0 0 1 780 700 Z" fill="${C.pink}"/>`,
]);

// 07 chrome sphere
covers.push([
  "Lavender chrome sphere with a hard horizon reflection and ember glow over cobalt fading to ink.",
  () => rect("url(#bg7)") +
    `<ellipse cx="450" cy="905" rx="270" ry="40" fill="${C.ink}" opacity="0.8" filter="url(#b20)"/>` +
    `<circle cx="450" cy="560" r="320" fill="url(#chrome)"/>` +
    `<circle cx="450" cy="560" r="320" fill="url(#shade)"/>` +
    `<ellipse cx="350" cy="380" rx="90" ry="55" fill="#fff" opacity="0.85" transform="rotate(-30 350 380)" filter="url(#b20)"/>`,
  `<linearGradient id="bg7" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.cobalt}"/><stop offset="1" stop-color="${C.ink}"/></linearGradient>
<linearGradient id="chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="${C.chrome}"/><stop offset="0.52" stop-color="#262250"/><stop offset="0.66" stop-color="${C.ember}"/><stop offset="1" stop-color="${C.chrome}"/></linearGradient>
<radialGradient id="shade" cx="0.4" cy="0.35" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#05051a" stop-opacity="0.75"/></radialGradient>`,
]);

// 08 tile grid
covers.push([
  "Bauhaus grid of twelve tiles with quarter circles, half discs and dots in mixed palette colours.",
  () => {
    const r = rng(8);
    const pairs = [[C.cobalt, C.cream], [C.ember, C.ink], [C.lime, C.violet], [C.pink, C.ink], [C.cream, C.red], [C.teal, C.ink], [C.violet, C.cream], [C.ink, C.lime], [C.red, C.cream], [C.cream, C.cobalt], [C.ink, C.pink], [C.lime, C.teal]];
    let s = "";
    const T = 300;
    for (let i = 0; i < 12; i++) {
      const x = (i % 3) * T, y = Math.floor(i / 3) * T, [bg, fg] = pairs[i];
      s += `<rect x="${x}" y="${y}" width="${T}" height="${T}" fill="${bg}"/>`;
      const kind = (i * 5 + Math.floor(r() * 3)) % 4, rot = Math.floor(r() * 4) * 90;
      let shape;
      if (kind === 0) shape = `<path d="M0 0 L${T} 0 A${T} ${T} 0 0 1 0 ${T} Z" fill="${fg}"/>`;
      else if (kind === 1) shape = circ(T / 2, T / 2, 105, fg);
      else if (kind === 2) shape = `<path d="M0 ${T} A${T / 2} ${T / 2} 0 0 1 ${T} ${T} Z" fill="${fg}"/>`;
      else shape = `<path d="M0 0 H${T / 2} A${T / 2} ${T / 2} 0 0 1 ${T / 2} ${T} H0 Z" fill="${fg}"/>`;
      s += `<g transform="translate(${x} ${y}) rotate(${rot} ${T / 2} ${T / 2})">${shape}</g>`;
    }
    return s;
  },
]);

// 09 spiral
covers.push([
  "Two interleaved fat spirals, acid lime and hot pink, on near-black.",
  () => {
    let s = rect(C.ink);
    for (const [off, col] of [[0, C.lime], [Math.PI, C.pink]]) {
      let d = "";
      for (let t = 0.3; t < 52; t += 0.08) {
        const rr = (t * 92) / (2 * Math.PI) + 6;
        const x = 450 + rr * Math.cos(t + off), y = 600 + rr * Math.sin(t + off);
        d += `${d ? "L" : "M"}${f(x)} ${f(y)} `;
      }
      s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="38" stroke-linecap="round"/>`;
    }
    return s;
  },
]);

// 10 teal mesh with cream ring
covers.push([
  "Bright teal ground with lime, cobalt and pink blurred blobs and a heavy cream arc.",
  () => rect(C.teal) +
    `<g filter="url(#b100)">${circ(200, 200, 280, C.lime)}${circ(760, 900, 340, C.cobalt)}${circ(700, 260, 200, C.pink)}${circ(160, 980, 220, C.violet)}</g>` +
    `<path d="M170 760 A300 300 0 1 1 730 760" fill="none" stroke="${C.cream}" stroke-width="64" stroke-linecap="round"/>`,
]);

// 11 arches
covers.push([
  "Nested rainbow arches in ember, pink, cream, red and lime rising from the bottom on cobalt.",
  () => {
    let s = rect(C.cobalt);
    const cols = [C.ember, C.pink, C.cream, C.red, C.lime, C.ink];
    for (let i = 0; i < 6; i++) {
      const w = 800 - i * 130, r = w / 2, top = 1200 - 860 + i * 65 + 0;
      s += `<path d="M${450 - r} ${H} V${top + r} A${r} ${r} 0 0 1 ${450 + r} ${top + r} V${H} Z" fill="${cols[i]}"/>`;
    }
    return s;
  },
]);

// 12 diagonal stripes with inverted disc
covers.push([
  "Diagonal violet and ink stripes with a large disc of ember and cream stripes cut out of them.",
  () => {
    const stripes = (a, b) => {
      let s = rect(a);
      for (let i = -12; i < 14; i++) s += `<rect x="${i * 120}" y="-600" width="60" height="2400" fill="${b}"/>`;
      return `<g transform="rotate(-35 450 600)">${s.replaceAll(`width="${W}" height="${H}"`, `x="-1000" y="-1000" width="3000" height="3000"`)}</g>`;
    };
    return stripes(C.violet, C.ink) + `<g clip-path="url(#disc)">${stripes(C.ember, C.cream)}</g>`;
  },
  `<clipPath id="disc"><circle cx="450" cy="520" r="290"/></clipPath>`,
]);

// 13 halftone sphere
covers.push([
  "Near-black halftone dots shaped into a lit sphere on signal red.",
  () => {
    let s = rect(C.red);
    const step = 34, cx = 450, cy = 580, R = 340;
    for (let y = cy - R; y <= cy + R; y += step) for (let x = cx - R + ((Math.round((y - cy) / step) % 2) * step) / 2; x <= cx + R; x += step) {
      const dx = (x - cx) / R, dy = (y - cy) / R, d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2);
      const lit = Math.max(0, (-dx * 0.5 - dy * 0.6 + nz * 0.62));
      const r = 3 + 15 * (1 - lit);
      s += circ(x, y, r, C.ink);
    }
    return s + `<circle cx="${cx}" cy="${cy}" r="${R + 50}" fill="none" stroke="${C.cream}" stroke-width="8"/>`;
  },
]);

// 14 twisting squares
covers.push([
  "Nested squares twisting inward in teal, pink, cream and violet on near-black.",
  () => {
    let s = rect(C.ink);
    const cols = [C.teal, C.pink, C.cream, C.violet];
    let side = 900;
    for (let i = 0; i < 14; i++) {
      s += `<rect x="${-side / 2}" y="${-side / 2}" width="${f(side)}" height="${f(side)}" fill="${cols[i % 4]}" stroke="${C.ink}" stroke-width="5" transform="translate(450 600) rotate(${i * 8})"/>`;
      side *= 0.86;
    }
    return s;
  },
]);

// Silhouette: side profile facing right. Pure black ground, no noise, no vignette.
function silhouette() {
  const skin = `M500 95 C640 95 715 190 712 300 C712 330 722 355 724 375 C722 392 706 398 702 412 C718 445 765 478 782 508 C788 524 770 534 748 534 C738 536 735 542 738 552 C748 560 752 568 738 574 C728 578 726 582 736 590 C744 598 742 612 728 620 C718 626 716 636 722 650 C732 672 726 700 700 722 C672 744 630 748 600 740 C596 790 612 840 650 880 C720 940 800 960 870 1020 C925 1070 940 1170 940 1250 L60 1250 C60 1170 75 1070 130 1020 C200 960 300 930 345 870 C352 800 346 730 335 650 C250 580 215 470 230 340 C250 190 370 95 500 95 Z`;
  const face = `M712 300 C712 330 722 355 724 375 C722 392 706 398 702 412 C718 445 765 478 782 508 C788 524 770 534 748 534 C738 536 735 542 738 552 C748 560 752 568 738 574 C728 578 726 582 736 590 C744 598 742 612 728 620 C718 626 716 636 722 650 C732 672 726 700 700 722 C672 744 630 748 600 740`;
  const hair = `M712 300 C730 200 665 110 500 104 C350 104 235 200 225 370 C220 470 250 540 300 578 C330 540 335 470 372 430 C420 400 520 402 600 362 C660 335 700 335 712 300 Z`;
  const r = rng(77);
  const curls = [];
  const arc = [[690, 215, 52], [640, 150, 56], [575, 118, 58], [500, 112, 56], [430, 118, 56], [362, 150, 56], [305, 205, 54], [268, 275, 50], [250, 350, 48], [255, 430, 44], [700, 270, 38], [455, 175, 44], [540, 180, 44], [370, 215, 44], [615, 215, 44]];
  for (const [x, y, rad] of arc) curls.push([x + (r() - 0.5) * 8, y + (r() - 0.5) * 8, rad]);
  const strokes = curls.map(([x, y, rad]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="none" stroke="url(#rimH)" stroke-width="12"/>`).join("");
  const fills = curls.map(([x, y, rad]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="url(#hairFill)"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1250" viewBox="0 0 1000 1250">
<defs>
<filter id="bl8" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>
<filter id="bl14" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="bl30" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="30"/></filter>
<clipPath id="skin"><path d="${skin}"/></clipPath>
<linearGradient id="key" gradientUnits="userSpaceOnUse" x1="225" y1="0" x2="760" y2="0"><stop offset="0" stop-color="#262626"/><stop offset="0.45" stop-color="#3c3c3c"/><stop offset="0.8" stop-color="#8a8a8a"/><stop offset="1" stop-color="#d0d0d0"/></linearGradient>
<linearGradient id="rimH" gradientUnits="userSpaceOnUse" x1="230" y1="0" x2="730" y2="0"><stop offset="0" stop-color="#555"/><stop offset="0.5" stop-color="#bdbdbd"/><stop offset="1" stop-color="#fff"/></linearGradient>
<linearGradient id="hairFill" gradientUnits="userSpaceOnUse" x1="260" y1="420" x2="690" y2="120"><stop offset="0" stop-color="#2e2e2e"/><stop offset="1" stop-color="#7a7a7a"/></linearGradient>
<linearGradient id="chest" gradientUnits="userSpaceOnUse" x1="0" y1="820" x2="0" y2="1060"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.5"/></linearGradient>
<radialGradient id="cheek" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0.6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1000" height="1250" fill="#000"/>
<g clip-path="url(#skin)">
<path d="${skin}" fill="url(#key)"/>
<rect x="0" y="800" width="1000" height="450" fill="url(#chest)"/>
<ellipse cx="610" cy="560" rx="150" ry="200" fill="url(#cheek)"/>
<ellipse cx="560" cy="650" rx="120" ry="80" fill="url(#cheek)" opacity="0.6"/>
<ellipse cx="655" cy="405" rx="42" ry="18" fill="#000" opacity="0.3" filter="url(#bl8)"/>
<ellipse cx="590" cy="775" rx="120" ry="40" fill="#000" opacity="0.5" filter="url(#bl14)"/>
<ellipse cx="450" cy="780" rx="60" ry="170" fill="#000" opacity="0.35" filter="url(#bl30)"/>
<path d="${face}" fill="none" stroke="#fff" stroke-width="38" opacity="0.5" filter="url(#bl14)"/>
<path d="${face}" fill="none" stroke="#fff" stroke-width="12"/>
<path d="M650 880 C720 940 800 960 870 1020" fill="none" stroke="#fff" stroke-width="22" opacity="0.5" filter="url(#bl8)"/>
<path d="M595 745 C596 790 612 840 650 880" fill="none" stroke="#e6e6e6" stroke-width="8" opacity="0.7"/>
<ellipse cx="445" cy="520" rx="34" ry="58" fill="#303030" stroke="#8a8a8a" stroke-width="6"/>
<path d="M440 490 C455 500 456 540 440 552" fill="none" stroke="#5a5a5a" stroke-width="6" stroke-linecap="round"/>
</g>
<path d="${hair}" fill="url(#hairFill)"/>
${strokes}${fills}
</svg>`;
}

await mkdir("public/covers", { recursive: true });
await mkdir("public/portrait", { recursive: true });

for (let i = 0; i < covers.length; i++) {
  const n = i + 1;
  const [, draw, defs] = covers[i];
  const svg = cover(n, draw(), defs ?? "");
  const file = `public/covers/${String(n).padStart(2, "0")}.webp`;
  await sharp(Buffer.from(svg), { density: 72 * SCALE }).webp({ quality: 80, effort: 6 }).toFile(file);
  console.log(file, covers[i][0]);
}
await sharp(Buffer.from(silhouette())).webp({ quality: 92, effort: 6 }).toFile("public/portrait/silhouette.webp");
console.log("public/portrait/silhouette.webp");
