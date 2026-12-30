// Particle portrait on a 2D canvas. Light pixels of the source image become dots; the dots start as a loose
// field of noise across the whole hero and gather into the portrait, then idle and shy away from the pointer.

type Box = { x: number; y: number; w: number; h: number };

export type ParticleOptions = {
  src: string;
  /** Where the portrait sits, from the canvas size. Return CSS pixels. */
  layout: (w: number, h: number, aspect: number) => Box;
  reduced?: boolean;
};

const BUCKETS = 8;

// Small seeded random so the stipple is the same on every load.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class ParticlePortrait {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private opts: ParticleOptions;
  private img: HTMLImageElement | null = null;
  private dpr = 1;
  private w = 0;
  private h = 0;
  private count = 0;

  // per particle
  private tx = new Float32Array(0); // target
  private ty = new Float32Array(0);
  private sx = new Float32Array(0); // scatter start
  private sy = new Float32Array(0);
  private ox = new Float32Array(0); // pointer offset
  private oy = new Float32Array(0);
  private vx = new Float32Array(0);
  private vy = new Float32Array(0);
  private size = new Float32Array(0);
  private phase = new Float32Array(0);
  // sin/cos of each dot's phase (and of 3x it), so a frame needs a handful of trig calls instead of
  // several per dot: sin(a + phase) = sin(a)cos(phase) + cos(a)sin(phase)
  private sinP = new Float32Array(0);
  private cosP = new Float32Array(0);
  private sin3P = new Float32Array(0);
  private cos3P = new Float32Array(0);
  private drift = new Float32Array(0); // sideways drift when the hero scrolls away
  private rise = new Float32Array(0); // upward drift when the hero scrolls away
  private delay = new Float32Array(0);
  private bucket = new Uint8Array(0);
  private order: Uint32Array[] = [];

  private mode: "hidden" | "scatter" | "forming" | "formed" = "hidden";
  private modeStart = 0;
  private formDuration = 1.5;
  private raf = 0;
  private running = false;
  private destroyed = false;
  private pointer = { x: -9999, y: -9999, active: false };
  private disperse = 0;
  private drawnDisperse = -1;
  private lastDraw = 0;
  // true while no dot is pushed away or springing back, so the pointer step can be skipped
  private springIdle = true;

  constructor(canvas: HTMLCanvasElement, opts: ParticleOptions) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: true })!;
    this.opts = opts;
  }

  async load() {
    const img = new Image();
    img.decoding = "async";
    img.src = this.opts.src;
    await img.decode().catch(
      () =>
        new Promise<void>((res) => {
          img.onload = () => res();
          img.onerror = () => res();
        }),
    );
    this.img = img.naturalWidth ? img : null;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.sample();
    if (!this.running) this.draw(performance.now());
  }

  private sample() {
    if (!this.img) {
      this.count = 0;
      return;
    }
    const aspect = this.img.naturalWidth / this.img.naturalHeight;
    const box = this.opts.layout(this.w, this.h, aspect);
    const small = this.w < 700;
    const maxCount = small ? 6800 : 15500;

    // Pick a grid gap that lands near maxCount: try a gap, count, adjust once.
    let gap = small ? 2.3 : 2.7;
    let pts = this.grid(box, gap);
    if (pts.length > maxCount * 1.15) {
      gap *= Math.sqrt(pts.length / maxCount);
      pts = this.grid(box, gap);
    }

    const n = pts.length / 3;
    const prev = this.count;
    const keepPositions = this.mode === "formed" && prev > 0;
    this.count = n;
    this.tx = new Float32Array(n);
    this.ty = new Float32Array(n);
    this.sx = new Float32Array(n);
    this.sy = new Float32Array(n);
    this.ox = new Float32Array(n);
    this.oy = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
    this.size = new Float32Array(n);
    this.phase = new Float32Array(n);
    this.sinP = new Float32Array(n);
    this.cosP = new Float32Array(n);
    this.sin3P = new Float32Array(n);
    this.cos3P = new Float32Array(n);
    this.drift = new Float32Array(n);
    this.rise = new Float32Array(n);
    this.delay = new Float32Array(n);
    this.springIdle = true;
    this.bucket = new Uint8Array(n);

    const rnd = mulberry32(7);
    const lists: number[][] = Array.from({ length: BUCKETS }, () => []);
    // The dot count is capped, so on screens taller than a MacBook (iMac, Studio Display) the dots spread
    // out; grow them with the portrait so it keeps the same density. 720 is the box height on a 1440x900 screen.
    const grow = small ? 1 : Math.min(1.6, Math.max(1, box.h / 720));
    for (let i = 0; i < n; i++) {
      const x = pts[i * 3];
      const y = pts[i * 3 + 1];
      const lum = pts[i * 3 + 2];
      this.tx[i] = x;
      this.ty[i] = y;
      this.sx[i] = rnd() * this.w;
      this.sy[i] = rnd() * this.h;
      this.size[i] = ((small ? 0.95 : 1.05) + lum * (small ? 0.85 : 1.05)) * grow;
      const ph = (this.phase[i] = rnd() * Math.PI * 2);
      this.sinP[i] = Math.sin(ph);
      this.cosP[i] = Math.cos(ph);
      this.sin3P[i] = Math.sin(ph * 3);
      this.cos3P[i] = Math.cos(ph * 3);
      this.drift[i] = Math.sin(ph * 5) * 90;
      this.rise[i] = 40 + (ph / 6.283) * 220;
      // top of the portrait gathers first, with some randomness, like dust settling from above
      this.delay[i] = ((y - box.y) / box.h) * 0.75 + rnd() * 0.55;
      const b = Math.min(BUCKETS - 1, Math.floor(lum * BUCKETS));
      this.bucket[i] = b;
      lists[b].push(i);
    }
    this.order = lists.map((l) => Uint32Array.from(l));
    if (keepPositions) this.modeStart = performance.now() - 100000;
  }

  /** Returns flat [x, y, lum, ...] for accepted grid cells. */
  private grid(box: Box, gap: number) {
    const cols = Math.max(1, Math.round(box.w / gap));
    const rows = Math.max(1, Math.round(box.h / gap));
    const off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    const octx = off.getContext("2d", { willReadFrequently: true })!;
    octx.drawImage(this.img!, 0, 0, cols, rows);
    const data = octx.getImageData(0, 0, cols, rows).data;
    const rnd = mulberry32(11);
    const out: number[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const k = (r * cols + c) * 4;
        const lum = (0.2126 * data[k] + 0.7152 * data[k + 1] + 0.0722 * data[k + 2]) / 255;
        const roll = rnd();
        if (lum < 0.05) continue;
        const keep = Math.pow((lum - 0.05) / 0.95, 0.75);
        if (roll > keep) continue;
        out.push(
          box.x + (c + 0.5 + (rnd() - 0.5) * 0.7) * (box.w / cols),
          box.y + (r + 0.5 + (rnd() - 0.5) * 0.7) * (box.h / rows),
          lum,
        );
      }
    }
    return out;
  }

  /** Where the dots are: hidden, loose noise, gathering, or settled into the portrait. */
  get stage() {
    return this.mode;
  }

  /** The loose field of noise that fills the hero before the portrait forms. */
  scatter() {
    this.mode = "scatter";
    this.modeStart = performance.now();
    this.start();
  }

  form(duration = 1.5) {
    this.formDuration = duration;
    this.mode = "forming";
    this.modeStart = performance.now();
    this.start();
  }

  /** Jump straight to the finished portrait. */
  formNow() {
    this.mode = "formed";
    this.modeStart = performance.now() - 100000;
    if (this.opts.reduced) this.draw(performance.now());
    else this.start();
  }

  /** 0..1 as the hero scrolls away: dots drift up and fade. */
  setDisperse(v: number) {
    this.disperse = v;
    if (!this.running) this.draw(performance.now());
  }

  setPointer(x: number, y: number, active: boolean) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.active = active;
    if (active) this.springIdle = false;
  }

  /** The portrait has settled and nothing moves it but its slow wobble. */
  private calm() {
    return this.mode === "formed" && this.springIdle && !this.pointer.active && this.disperse === this.drawnDisperse;
  }

  start() {
    if (this.destroyed) return;
    if (this.running || this.opts.reduced) {
      if (this.opts.reduced) this.draw(performance.now());
      return;
    }
    // Nothing to draw before the dust appears: clear once and wait for scatter() to start the loop.
    if (this.mode === "hidden") {
      this.draw(performance.now());
      return;
    }
    this.running = true;
    const loop = (t: number) => {
      if (!this.running) return;
      // A settled portrait only wobbles by half a pixel, slow enough that about 30 redraws a second
      // look the same as 60 or 120. Anything else (gathering, the pointer, scrolling) redraws every frame.
      if (!(this.calm() && t - this.lastDraw < 30)) this.draw(t);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.destroyed = true;
    this.stop();
  }

  private draw(now: number) {
    if (this.destroyed) return;
    const { ctx, dpr } = this;
    this.lastDraw = now;
    this.drawnDisperse = this.disperse;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.mode === "hidden" || this.count === 0) return;

    let elapsed = (now - this.modeStart) / 1000;
    if (this.mode === "forming" && elapsed > this.formDuration + 1.4) {
      this.mode = "formed";
      this.modeStart = now - 100000;
      elapsed = 100;
    }
    const time = now / 1000;
    const scatter = this.mode === "scatter";
    const forming = this.mode === "forming";
    const fieldAlpha = scatter ? Math.min(1, elapsed / 0.7) : 1;
    const p = this.pointer;
    const R = this.w < 700 ? 70 : 110;
    const R2 = R * R;
    const dis = this.disperse;
    const k = dis * dis;
    const fade = 1 - dis * 0.9;
    const reduced = !!this.opts.reduced;
    const wob = reduced ? 0 : 0.6;
    // the pointer step: push dots away, spring them back (skipped once every dot is at rest)
    const spring = !reduced && !(this.springIdle && !p.active);
    let motion = 0;

    // sines and cosines of time, shared by every dot (see sinP)
    const s06 = Math.sin(time * 0.6);
    const c06 = Math.cos(time * 0.6);
    const s05 = Math.sin(time * 0.5);
    const c05 = Math.cos(time * 0.5);
    const s09 = Math.sin(time * 0.9);
    const c09 = Math.cos(time * 0.9);
    const s08 = Math.sin(time * 0.8);
    const c08 = Math.cos(time * 0.8);
    const s3 = Math.sin(time * 3);
    const c3 = Math.cos(time * 3);

    const { sx, sy, tx, ty, ox, oy, vx, vy, size, sinP, cosP, sin3P, cos3P, drift, rise, delay } = this;
    const formDuration = this.formDuration;
    let alpha = 1;
    ctx.globalAlpha = 1;

    for (let b = 0; b < BUCKETS; b++) {
      const list = this.order[b];
      if (!list || list.length === 0) continue;
      const lum = (b + 0.5) / BUCKETS;
      const a = (0.42 + 0.58 * lum) * fade;
      ctx.fillStyle = `rgba(${236 + Math.round(lum * 19)}, ${234 + Math.round(lum * 21)}, 255, ${a.toFixed(3)})`;
      for (let j = 0; j < list.length; j++) {
        const i = list[j];
        const sp = sinP[i];
        const cp = cosP[i];
        let x: number;
        let y: number;
        let alphaScale = 1;
        if (scatter) {
          x = sx[i] + (s06 * cp + c06 * sp) * 6;
          y = sy[i] + (c05 * cp - s05 * sp) * 6;
          alphaScale = fieldAlpha * (0.62 + 0.38 * (s3 * cos3P[i] + c3 * sin3P[i]));
        } else {
          let e = 1;
          if (forming) {
            const t = (elapsed - delay[i]) / formDuration;
            e = easeInOutCubic(Math.min(1, Math.max(0, t)));
          }
          if (e < 1) {
            const ie = 6 * (1 - e);
            const sxi = sx[i] + (s06 * cp + c06 * sp) * ie;
            const syi = sy[i] + (c05 * cp - s05 * sp) * ie;
            x = sxi + (tx[i] - sxi) * e;
            y = syi + (ty[i] - syi) * e;
          } else {
            x = tx[i];
            y = ty[i];
          }
          x += (s09 * cp + c09 * sp) * wob * e;
          y += (c08 * cp - s08 * sp) * wob * e;
          alphaScale = 0.55 + 0.45 * e;

          if (spring) {
            let fx = -ox[i] * 0.06;
            let fy = -oy[i] * 0.06;
            if (p.active && e > 0.9) {
              const dx = x + ox[i] - p.x;
              const dy = y + oy[i] - p.y;
              const d2 = dx * dx + dy * dy;
              if (d2 < R2 && d2 > 0.01) {
                const d = Math.sqrt(d2);
                const f = (1 - d / R) * 2.2;
                fx += (dx / d) * f;
                fy += (dy / d) * f;
              }
            }
            const nvx = (vx[i] = (vx[i] + fx) * 0.82);
            const nvy = (vy[i] = (vy[i] + fy) * 0.82);
            const nox = (ox[i] += nvx);
            const noy = (oy[i] += nvy);
            const m = Math.abs(nox) + Math.abs(noy) + Math.abs(nvx) + Math.abs(nvy);
            if (m > motion) motion = m;
            x += nox;
            y += noy;
          }

          if (dis > 0) {
            x += drift[i] * k;
            y -= rise[i] * k;
          }
        }
        const s = size[i];
        const ga = alphaScale < 0.98 ? Math.max(0, alphaScale) : 1;
        if (ga !== alpha) {
          ctx.globalAlpha = ga;
          alpha = ga;
        }
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    }
    ctx.globalAlpha = 1;

    // every dot is back in place (within a hundredth of a pixel) and the pointer has left: stop springing
    if (spring && !p.active && motion < 0.01) {
      this.springIdle = true;
      ox.fill(0);
      oy.fill(0);
      vx.fill(0);
      vy.fill(0);
    }
  }
}
