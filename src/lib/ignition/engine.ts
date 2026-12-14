import { fontStack } from '../fonts';
/*
 * IGNITION — the opening shot.
 *
 * A motherboard seen in perspective. Cyan data races along the traces into the die.
 * Burning banknotes tumble out of the dark and land on the board; every landing sets a
 * trace on fire and the fire runs for the core. When enough heat arrives the die
 * overloads: flash, shake, a pixel shockwave, and the camera swings overhead while the
 * board re-boots in the four level colours (eBay, CME, Intel, VIT).
 *
 * Plain 2D canvas: every glow is a pre-rendered sprite, nothing uses shadowBlur or filters.
 */

export type IgnitionCue = 'overload' | 'title' | 'ready';
export type IgnitionEvent = { type: 'spawn'; pan: number; hero: boolean } | { type: 'land'; pan: number } | { type: 'arrive' };

type V3 = [number, number, number];
type Pt = { x: number; y: number; z: number; s: number };

interface Trace {
  pts: [number, number][]; // outer pad → die
  cum: number[];
  len: number;
  width: number;
  side: number; // 0 top, 1 right, 2 bottom, 3 left
  pulse: number; // phase offset
  heat: number; // 0..1 lingering glow after a burn passed
}

interface Burn { trace: Trace; s0: number; s: number; v: number; done: boolean }

interface Note {
  t0: number; dur: number;
  x0: number; y0: number; z0: number;
  tx: number; ty: number;
  rot: V3; spin: V3; flatZ: number;
  burn0: number;
  landed: boolean;
  blown: boolean; bx: number; by: number; bz: number; vx: number; vy: number; vz: number;
  corners: [number, number][] | null; back: boolean;
  shade: number;
  size: number;
  spawned: boolean;
}

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; kind: number }

const TAU = Math.PI * 2;
const OVERLOAD = 3.1;
const TITLE = 3.3;
const READY = 4.05;
const LEVELS = ['#ff7a3c', '#7ff0bd', '#8cc8ff', '#b77dff']; // top eBay · right CME · bottom Intel · left VIT

const ease = {
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t: number) => 1 - Math.pow(1 - t, 3),
};
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('2d context unavailable');
  return [c, g] as const;
}

/** Soft plume puff: no hot core, so overlapping puffs merge into one flame body. */
function puff(color: string, size = 64) {
  const [c, g] = canvas(size, size);
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, color + 'cc');
  grad.addColorStop(0.35, color + '66');
  grad.addColorStop(1, color + '00');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function glow(color: string, size = 64, core = 0.18) {
  const [c, g] = canvas(size, size);
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(core, color);
  grad.addColorStop(0.45, color + '55');
  grad.addColorStop(1, color + '00');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/* ---------- banknote sprites (front/back, several burn stages) ---------- */

const NOTE_W = 240;
const NOTE_H = 104;
const BURN_STAGES = 7;

function noteFace(back: boolean) {
  const [c, g] = canvas(NOTE_W, NOTE_H);
  const paper = g.createLinearGradient(0, 0, NOTE_W, NOTE_H);
  paper.addColorStop(0, back ? '#7c9160' : '#9ab37a');
  paper.addColorStop(0.5, back ? '#5e7448' : '#7a955c');
  paper.addColorStop(1, back ? '#455a35' : '#5a7444');
  g.fillStyle = paper;
  g.fillRect(0, 0, NOTE_W, NOTE_H);
  // guilloche
  g.strokeStyle = 'rgba(236,246,210,.22)';
  g.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    g.beginPath();
    for (let x = 0; x <= NOTE_W; x += 6) {
      const y = NOTE_H / 2 + Math.sin(x / 13 + i * 0.6) * (10 + i * 1.4) + Math.cos(x / 31 + i) * 6;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.strokeStyle = 'rgba(246,236,196,.85)';
  g.lineWidth = 3;
  g.strokeRect(6, 6, NOTE_W - 12, NOTE_H - 12);
  g.lineWidth = 1;
  g.strokeRect(11, 11, NOTE_W - 22, NOTE_H - 22);
  g.fillStyle = 'rgba(250,246,222,.95)';
  g.textBaseline = 'middle';
  if (!back) {
    // seal
    g.beginPath(); g.arc(150, NOTE_H / 2, 30, 0, TAU); g.fillStyle = 'rgba(28,40,22,.6)'; g.fill();
    g.strokeStyle = 'rgba(226,240,196,.6)'; g.lineWidth = 2; g.stroke();
    g.beginPath(); g.arc(150, NOTE_H / 2, 24, 0, TAU); g.lineWidth = 1; g.stroke();
    g.fillStyle = 'rgba(255,248,224,1)';
    g.font = '700 26px ' + fontStack('display');
    g.textAlign = 'center';
    g.fillText('SP', 150, NOTE_H / 2 + 1);
    g.font = '800 30px ' + fontStack('display');
    g.textAlign = 'left';
    g.fillText('100', 20, 30);
    g.textAlign = 'right';
    g.fillText('100', NOTE_W - 18, NOTE_H - 26);
    g.font = '600 8px ' + fontStack('mono');
    g.textAlign = 'left';
    g.fillText('ON THE LINE RESERVE NOTE', 20, NOTE_H - 22);
    g.fillText('SERIAL 0xFFFF·0001', 20, NOTE_H - 13);
  } else {
    g.font = '800 54px ' + fontStack('display');
    g.textAlign = 'center';
    g.fillStyle = 'rgba(214,232,178,.28)';
    g.fillText('100', NOTE_W / 2, NOTE_H / 2 + 2);
    g.font = '600 9px ' + fontStack('mono');
    g.fillStyle = 'rgba(226,240,196,.7)';
    g.fillText('IN UPTIME WE TRUST', NOTE_W / 2, NOTE_H - 20);
  }
  if (back) {
    // pre-mirror: the back face is seen through an affine map with negative determinant
    const [m, mg] = canvas(NOTE_W, NOTE_H);
    mg.translate(NOTE_W, 0); mg.scale(-1, 1); mg.drawImage(c, 0, 0);
    return m;
  }
  return c;
}

/** Burn field: 0 at the igniting corner (bottom-right), ~1 at the far corner, with ragged noise. */
function burnField(seed: number) {
  const r = rng(seed);
  const waves = Array.from({ length: 5 }, () => [r() * 0.09 + 0.03, r() * 40 + 10, r() * TAU] as const);
  return (x: number, y: number) => {
    const u = 1 - x / NOTE_W, v = 1 - y / NOTE_H;
    let d = Math.hypot(u * 1.25, v * 0.9) / 1.54;
    for (const [a, f, p] of waves) d += a * Math.sin((x + y * 0.7) / f + p) * 0.5;
    return d;
  };
}

function burnStages(face: HTMLCanvasElement, field: (x: number, y: number) => number) {
  const stages: { img: HTMLCanvasElement; rim: [number, number][] }[] = [];
  for (let k = 0; k < BURN_STAGES; k++) {
    const level = 0.2 + (k / (BURN_STAGES - 1)) * 0.6;
    const [c, g] = canvas(NOTE_W, NOTE_H);
    g.drawImage(face, 0, 0);
    const img = g.getImageData(0, 0, NOTE_W, NOTE_H);
    const d = img.data;
    const rim: [number, number][] = [];
    for (let y = 0; y < NOTE_H; y++) {
      for (let x = 0; x < NOTE_W; x++) {
        const f = field(x, y) - level;
        const i = (y * NOTE_W + x) * 4;
        if (f < 0) { d[i + 3] = 0; continue; }
        if (f < 0.03) { // glowing rim
          const h = 1 - f / 0.03;
          d[i] = 255; d[i + 1] = 150 + 100 * h; d[i + 2] = 60 + 140 * h * h; d[i + 3] = 255;
          if (h > 0.4 && (x * 7 + y * 13) % 17 === 0) rim.push([x, y]);
        } else if (f < 0.11) { // char
          const h = (f - 0.03) / 0.08;
          d[i] = d[i] * h * 0.6 + 30 * (1 - h); d[i + 1] = d[i + 1] * h * 0.55 + 10 * (1 - h); d[i + 2] = d[i + 2] * h * 0.5;
        } else if (f < 0.22) { // scorch
          const h = (f - 0.11) / 0.11;
          d[i] = d[i] * (0.55 + 0.45 * h) + 18 * (1 - h); d[i + 1] *= 0.5 + 0.5 * h; d[i + 2] *= 0.45 + 0.55 * h;
        }
      }
    }
    g.putImageData(img, 0, 0);
    if (!rim.length) rim.push([NOTE_W - 2, NOTE_H - 2]);
    stages.push({ img: c, rim });
  }
  return stages;
}

/* ---------- engine ---------- */

export class IgnitionEngine {
  private readonly cv: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly cue: (cue: IgnitionCue) => void;
  private readonly emit: (event: IgnitionEvent) => void;
  private readonly r = rng(20260214);
  private w = 0; private h = 0; private dpr = 1; private unit = 1;
  private t = 0; private last = 0; private raf = 0;
  private fired = new Set<IgnitionCue>();
  private traces: Trace[] = [];
  private samples: { trace: Trace; s: number; x: number; y: number }[] = [];
  private parts: { x: number; y: number; w: number; h: number; rot: number; tone: number }[] = [];
  private dots: [number, number][] = [];
  private notes: Note[] = [];
  private burns: Burn[] = [];
  private flames: Particle[] = [];
  private embers: Particle[] = [];
  private smoke: Particle[] = [];
  private rings: { x: number; y: number; t0: number; big: boolean }[] = [];
  private heat = 0;
  private exitAt = -1;
  private sprites: Record<string, HTMLCanvasElement> = {};
  private faces: { img: HTMLCanvasElement; rim: [number, number][] }[][] = [];
  private grain!: CanvasPattern | null;
  private cam = { theta: 1.08, dist: 4.25, yaw: -0.22, f: 1, cx: 0, cy: 0, shakeX: 0, shakeY: 0 };
  private disposed = false;
  private quality = 1; // drops to 0.5 on devices that can't hold frame rate
  private frameEma = 1 / 60;
  private workEma = 0;
  private jitterEma = 0;
  private prevRaw = 1 / 60;
  private frames = 0;
  private readonly onResize = () => this.resize();

  constructor(cv: HTMLCanvasElement, cue: (cue: IgnitionCue) => void, emit: (event: IgnitionEvent) => void = () => undefined) {
    const g = cv.getContext('2d', { alpha: false });
    if (!g) throw new Error('2d context unavailable');
    this.cv = cv; this.g = g; this.cue = cue; this.emit = emit;
    this.buildBoard();
    this.buildSprites();
    this.buildNotes();
    this.resize();
    addEventListener('resize', this.onResize);
  }

  start() {
    this.last = performance.now();
    const loop = (now: number) => {
      if (this.disposed) return;
      const raw = (now - this.last) / 1000;
      const dt = Math.min(0.05, raw);
      this.last = now;
      const w0 = performance.now();
      this.step(dt);
      this.draw();
      this.adapt(raw, (performance.now() - w0) / 1000);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /**
   * Adaptive quality: halve particles and render at 1× DPR when the device is genuinely
   * struggling — heavy per-frame work, or long AND uneven frames. A display or browser that is
   * simply capped at 30 Hz gives steady 33 ms frames and must not trigger it.
   */
  private adapt(raw: number, work: number) {
    if (this.quality < 1 || raw > 0.25) return; // ignore tab switches / one-off hitches
    this.frames++;
    this.frameEma += (raw - this.frameEma) * 0.08;
    this.workEma += (work - this.workEma) * 0.08;
    this.jitterEma += (Math.abs(raw - this.prevRaw) - this.jitterEma) * 0.08;
    this.prevRaw = raw;
    if (this.frames < 45) return;
    if (this.workEma > 0.011 || (this.frameEma > 0.024 && this.jitterEma > 0.004)) {
      this.quality = 0.5;
      this.resize();
    }
  }

  /** Jump the timeline forward (used when the visitor skips the build-up). */
  skipTo(time: number) {
    this.t = Math.max(this.t, time);
  }

  exit() { this.exitAt = this.t; }

  get time() { return this.t; }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this.onResize);
    this.cv.width = this.cv.height = 1;
  }

  /* ----- construction ----- */

  private buildBoard() {
    const r = this.r;
    const DIE = 0.3;
    const sides: { n: [number, number]; t: [number, number]; span: number; count: number; reach: number }[] = [
      { n: [0, -1], t: [1, 0], span: 0.24, count: 9, reach: 1.45 },
      { n: [1, 0], t: [0, 1], span: 0.24, count: 8, reach: 2.4 },
      { n: [0, 1], t: [1, 0], span: 0.24, count: 9, reach: 1.45 },
      { n: [-1, 0], t: [0, 1], span: 0.24, count: 8, reach: 2.4 },
    ];
    sides.forEach((side, si) => {
      for (let i = 0; i < side.count; i++) {
        const p = -side.span + (2 * side.span * i) / (side.count - 1);
        const sg = Math.sign(p) || (r() < 0.5 ? -1 : 1);
        const [nx, ny] = side.n, [tx, ty] = side.t;
        const A: [number, number] = [nx * DIE + tx * p, ny * DIE + ty * p];
        const lead = 0.06 + r() * 0.1;
        const B: [number, number] = [A[0] + nx * lead, A[1] + ny * lead];
        const fan = Math.abs(p) * (2.2 + r() * 1.4) + r() * 0.08;
        const C: [number, number] = [B[0] + nx * fan + tx * sg * fan, B[1] + ny * fan + ty * sg * fan];
        const run = side.reach * (0.45 + r() * 0.6);
        const D: [number, number] = [C[0] + nx * run, C[1] + ny * run];
        const pts: [number, number][] = [D, C, B, A];
        if (r() < 0.45) { // extra dog-leg near the pad
          const k = 0.12 + r() * 0.2;
          const E: [number, number] = [D[0] + nx * k + tx * sg * k, D[1] + ny * k + ty * sg * k];
          pts.unshift(E);
        }
        this.addTrace(pts, 0.007 + r() * 0.01, si);
      }
    });
    // long buses that don't touch the die, purely for density
    for (let i = 0; i < 14; i++) {
      const y = -1.35 + r() * 2.7, x0 = -3 + r() * 1.2, len = 1.2 + r() * 2.2;
      if (Math.abs(y) < 0.55) continue;
      const k = 0.15 + r() * 0.2, s = r() < 0.5 ? -1 : 1;
      this.addTrace([[x0, y], [x0 + len, y], [x0 + len + k, y + s * k], [x0 + len + k + 0.8, y + s * k]], 0.005 + r() * 0.006, y < 0 ? 0 : 2, true);
    }
    for (const trace of this.traces) {
      for (let s = 0; s <= trace.len; s += 0.035) {
        const [x, y] = this.along(trace, s);
        this.samples.push({ trace, s, x, y });
      }
    }
    for (let i = 0; i < 46; i++) {
      const x = -3.2 + r() * 6.4, y = -2 + r() * 4;
      if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) continue;
      this.parts.push({ x, y, w: 0.05 + r() * 0.07, h: 0.025 + r() * 0.03, rot: r() < 0.5 ? 0 : Math.PI / 2, tone: r() });
    }
    for (let i = 0; i < 520; i++) this.dots.push([-3.6 + r() * 7.2, -2.4 + r() * 4.8]);
  }

  private addTrace(pts: [number, number][], width: number, side: number, bus = false) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.traces.push({ pts, cum, len: cum[cum.length - 1], width, side, pulse: this.r() * 3, heat: bus ? -1 : 0 });
  }

  private along(tr: Trace, s: number): [number, number] {
    s = clamp(s, 0, tr.len);
    let i = 1;
    while (i < tr.cum.length - 1 && tr.cum[i] < s) i++;
    const a = tr.pts[i - 1], b = tr.pts[i];
    const k = (s - tr.cum[i - 1]) / Math.max(1e-6, tr.cum[i] - tr.cum[i - 1]);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  }

  private buildSprites() {
    this.sprites = {
      white: glow('#fff6dc', 64, 0.3),
      yellow: glow('#ffd36a', 64),
      orange: glow('#ff7a26', 64),
      red: glow('#c2280e', 64, 0.08),
      cyan: glow('#6fe6ff', 64),
      f0: puff('#fff1c2'), f1: puff('#ffc04a'), f2: puff('#ff6a1a'), f3: puff('#a8220c'),
      purple: glow('#b77dff', 64),
      smoke: (() => {
        const [c, g] = canvas(96, 96);
        const grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
        grad.addColorStop(0, 'rgba(70,58,52,.55)');
        grad.addColorStop(1, 'rgba(40,32,30,0)');
        g.fillStyle = grad; g.fillRect(0, 0, 96, 96);
        return c;
      })(),
      ...Object.fromEntries(LEVELS.map((color, i) => ['level' + i, glow(color, 64)])),
    };
    const front = noteFace(false), back = noteFace(true);
    for (let v = 0; v < 3; v++) {
      const field = burnField(91 + v * 17);
      const mirrored = (x: number, y: number) => field(NOTE_W - 1 - x, y);
      this.faces.push(burnStages(front, field), burnStages(back, mirrored));
    }
    const [n, ng] = canvas(128, 128);
    const img = ng.createImageData(128, 128);
    const r = rng(7);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = r() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 13;
    }
    ng.putImageData(img, 0, 0);
    this.grain = this.g.createPattern(n, 'repeat');
  }

  private buildNotes() {
    const r = this.r;
    const count = 16;
    const make = (t0: number, tx: number, ty: number, size: number, z0: number, x0: number, y0: number, dur: number): Note => ({
      t0, dur, x0, y0, z0, tx, ty,
      rot: [r() * TAU, r() * TAU, r() * TAU], spin: [(r() - 0.5) * 7, (r() - 0.5) * 6, (r() - 0.5) * 4], flatZ: r() * TAU,
      burn0: 0.14 + r() * 0.26,
      landed: false, blown: false, bx: 0, by: 0, bz: 0, vx: 0, vy: 0, vz: 0,
      corners: null, back: false, shade: 1, size, spawned: false,
    });
    for (let i = 0; i < count; i++) {
      let tx = 0, ty = 0;
      do { tx = -2.2 + r() * 4.4; ty = -1.25 + r() * 2.45; } while (Math.abs(tx) < 0.6 && Math.abs(ty) < 0.55);
      const t0 = 0.35 + (i / count) * 1.85 + r() * 0.15;
      this.notes.push(make(t0, tx, ty, 1.15 + r() * 0.3, 2.8 + r() * 1.0, tx + (r() - 0.5) * 1.0, ty + (r() - 0.5) * 0.6 - 0.45, 1.2 + r() * 0.45));
    }
    // hero notes that tumble past close to the lens and land on the near edge
    [[0.75, -1.0], [1.35, 0.95], [1.85, -0.25], [2.3, 0.45]].forEach(([t0, tx]) => {
      this.notes.push(make(t0, tx, 1.0 + r() * 0.25, 1.62, 2.5, tx * 0.35, 0.25, 1.15));
    });
  }

  private resize() {
    const w = innerWidth, h = innerHeight;
    let dpr = this.quality < 1 ? 1 : Math.min(devicePixelRatio || 1, 1.5);
    const budget = 2.6e6;
    if (w * h * dpr * dpr > budget) dpr = Math.max(1, Math.sqrt(budget / (w * h)));
    this.w = w; this.h = h; this.dpr = dpr;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.unit = Math.min(w, h) / 1000;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ----- camera ----- */

  private project(X: number, Y: number, Z = 0): Pt {
    const c = this.cam;
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
    const x = X * cs - Y * sn, y = X * sn + Y * cs;
    const st = Math.sin(c.theta), ct = Math.cos(c.theta);
    // camera at (0, d·sinθ, d·cosθ) looking at the origin; the board's far edge (−Y) recedes
    const dy = y - c.dist * st, dz = Z - c.dist * ct;
    const zc = -(dy * st + dz * ct); // depth along view
    const yc = dy * ct - dz * st;
    const k = c.f / Math.max(0.15, zc);
    return { x: c.cx + x * k + c.shakeX, y: c.cy + yc * k + c.shakeY, z: zc, s: k };
  }

  /* ----- simulation ----- */

  private step(dt: number) {
    this.t += dt;
    const t = this.t;
    const r = this.r;
    if (t >= OVERLOAD && !this.fired.has('overload')) this.fire('overload');
    if (t >= TITLE && !this.fired.has('title')) this.fire('title');
    if (t >= READY && !this.fired.has('ready')) this.fire('ready');

    // camera: tilted dolly, then swing overhead after the overload
    const swing = ease.inOut(clamp((t - OVERLOAD) / 1.05));
    const c = this.cam;
    c.theta = 1.08 - 0.98 * swing + Math.sin(t * 0.4) * 0.015;
    c.dist = 3.55 - 0.4 * clamp(t / OVERLOAD) + 1.0 * swing;
    c.yaw = -0.22 + t * 0.035 - 0.1 * swing;
    const portrait = this.h > this.w * 1.1;
    // portrait phones: push in so the board fills the frame instead of floating small in the middle
    c.f = portrait ? Math.min(this.w * 1.15, this.h * 0.75) : Math.min(this.w * 0.66, this.h * 1.22);
    c.cx = this.w / 2;
    c.cy = this.h * ((portrait ? 0.56 : 0.6) - 0.1 * swing);
    const shake = t > OVERLOAD ? Math.exp(-(t - OVERLOAD) * 5) * 16 * this.unit : t > 2.75 && t < OVERLOAD ? 1.6 * this.unit : 0;
    c.shakeX = (r() - 0.5) * shake; c.shakeY = (r() - 0.5) * shake;

    for (const n of this.notes) this.stepNote(n, dt);

    for (const b of this.burns) {
      if (b.done) continue;
      b.v += dt * 2.2;
      b.s += b.v * dt;
      if (b.s >= b.trace.len) {
        b.s = b.trace.len; b.done = true;
        this.heat = Math.min(1, this.heat + 0.12);
        if (this.t < OVERLOAD) this.emit({ type: 'arrive' });
        const [x, y] = this.along(b.trace, b.trace.len);
        const p = this.project(x, y);
        for (let i = 0; i < 10; i++) this.spark(p.x, p.y, 1.6);
      } else if (r() < 0.75) {
        const [x, y] = this.along(b.trace, b.s);
        const p = this.project(x, y);
        this.flame(p.x, p.y, 0.55);
        if (r() < 0.25) this.spark(p.x, p.y, 0.8);
      }
      if (!b.done) b.trace.heat = 1;
    }
    for (const tr of this.traces) if (tr.heat > 0) tr.heat = Math.max(0.0001, tr.heat - dt * 0.18);

    // die crackle before the overload
    if (t > 2.6 && t < OVERLOAD) {
      const p = this.project(0, 0);
      if (r() < 0.5) this.spark(p.x + (r() - 0.5) * 60 * this.unit, p.y + (r() - 0.5) * 40 * this.unit, 1.2);
    }
    // idle life after the title
    if (t > OVERLOAD + 0.6 && r() < dt * 22) {
      const x = r() * this.w, y = this.h + 10;
      this.embers.push({ x, y, vx: (r() - 0.5) * 20, vy: -40 - r() * 70, life: 0, max: 2.5 + r() * 2.5, size: 1 + r() * 2.2, kind: 0 });
    }

    const upd = (list: Particle[], drag: number, rise: number) => {
      let j = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.life += dt;
        if (p.life >= p.max) continue;
        p.vx *= 1 - drag * dt; p.vy = p.vy * (1 - drag * dt) - rise * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        list[j++] = p;
      }
      list.length = j;
    };
    upd(this.flames, 1.6, 260 * this.unit);
    upd(this.embers, 0.6, 30 * this.unit);
    upd(this.smoke, 0.5, 18 * this.unit);
    const capF = 900 * this.quality, capE = 420 * this.quality;
    if (this.flames.length > capF) this.flames.splice(0, this.flames.length - capF);
    if (this.embers.length > capE) this.embers.splice(0, this.embers.length - capE);
    if (this.smoke.length > 90) this.smoke.splice(0, this.smoke.length - 90);
  }

  private fire(cue: IgnitionCue) {
    this.fired.add(cue);
    if (cue === 'overload') {
      this.rings.push({ x: 0, y: 0, t0: this.t, big: true });
      this.heat = 1;
      const p = this.project(0, 0);
      for (let i = 0; i < 90; i++) this.spark(p.x, p.y, 3.2);
      for (const n of this.notes) {
        if (n.blown) continue;
        const [x, y] = n.landed ? [n.tx, n.ty] : this.noteXY(n);
        const d = Math.hypot(x, y) || 1;
        n.blown = true; n.bx = x; n.by = y; n.bz = n.landed ? 0 : this.noteZ(n);
        const kick = 2.6 + this.r() * 2.4;
        n.vx = (x / d) * kick; n.vy = (y / d) * kick; n.vz = 1.4 + this.r() * 2.2;
      }
    }
    this.cue(cue);
  }

  private noteP(n: Note) { return clamp((this.t - n.t0) / n.dur); }
  private noteZ(n: Note) { const p = this.noteP(n); return n.z0 * (1 - p * p); }
  private noteXY(n: Note): [number, number] { const p = ease.out(this.noteP(n)); return [n.x0 + (n.tx - n.x0) * p, n.y0 + (n.ty - n.y0) * p]; }

  private stepNote(n: Note, dt: number) {
    const t = this.t;
    if (t < n.t0) { n.corners = null; return; }
    if (!n.spawned) {
      n.spawned = true;
      const p = this.project(n.x0, n.y0, n.z0);
      this.emit({ type: 'spawn', pan: clamp((p.x / Math.max(1, this.w)) * 2 - 1, -1, 1), hero: n.size > 1.55 });
    }
    let X: number, Y: number, Z: number;
    const rot = n.rot;
    if (n.blown) {
      n.vz -= dt * 3.2;
      n.bx += n.vx * dt; n.by += n.vy * dt; n.bz = Math.max(-0.5, n.bz + n.vz * dt);
      for (let k = 0; k < 3; k++) rot[k] += n.spin[k] * dt * 1.6;
      X = n.bx; Y = n.by; Z = n.bz;
    } else {
      const p = this.noteP(n);
      [X, Y] = this.noteXY(n);
      Z = this.noteZ(n);
      const settle = clamp((p - 0.82) / 0.18);
      for (let k = 0; k < 3; k++) rot[k] += n.spin[k] * dt * (1 - settle);
      if (settle > 0) {
        const flat = [0, 0, n.flatZ];
        for (let k = 0; k < 2; k++) {
          const target = Math.round(rot[k] / Math.PI) * Math.PI + flat[k];
          rot[k] += (target - rot[k]) * Math.min(1, dt * 14 * settle);
        }
      }
      if (p >= 1 && !n.landed) this.land(n);
    }
    // orientation → corners
    const [a, b, c] = rot;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    const m = [
      cb * cc, sa * sb * cc - ca * sc,
      cb * sc, sa * sb * sc + ca * cc,
      -sb, sa * cb,
    ];
    const hw = 0.28 * n.size, hh = 0.122 * n.size;
    const local: [number, number][] = [[-hw, -hh], [hw, -hh], [-hw, hh]];
    n.corners = local.map(([u, v]) => {
      const p = this.project(X + m[0] * u + m[1] * v, Y + m[2] * u + m[3] * v, Z + m[4] * u + m[5] * v);
      return [p.x, p.y] as [number, number];
    });
    const nz = ca * cb; // normal z component → lighting
    n.shade = 0.82 + 0.18 * Math.abs(nz);
    const [p0, p1, p2] = n.corners;
    n.back = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]) < 0;
    if (Z > 0.03 || n.blown) {
      // flames trail from the burning edge
      const stage = this.noteStage(n);
      const rate = n.blown ? 0.5 : 1;
      for (let i = 0; i < 4; i++) {
        if (this.r() > rate) continue;
        const [sx, sy] = stage.rim[(this.r() * stage.rim.length) | 0];
        const q = this.mapNote(n, sx, sy);
        this.flame(q[0], q[1], 1.15 * n.size);
      }
      if (this.r() < 0.18) {
        const [sx, sy] = stage.rim[(this.r() * stage.rim.length) | 0];
        const q = this.mapNote(n, sx, sy);
        this.smokePuff(q[0], q[1]);
      }
    } else if (this.r() < 0.7) {
      const stage = this.noteStage(n);
      const [sx, sy] = stage.rim[(this.r() * stage.rim.length) | 0];
      const q = this.mapNote(n, sx, sy);
      this.flame(q[0], q[1], 0.7);
      if (this.r() < 0.08) this.smokePuff(q[0], q[1]);
    }
  }

  private noteStage(n: Note) {
    const idx = this.notes.indexOf(n);
    const burn = clamp(n.burn0 + (this.t - n.t0) * 0.26);
    const set = this.faces[(idx % 3) * 2 + (n.back ? 1 : 0)];
    return set[Math.min(BURN_STAGES - 1, Math.floor(burn * BURN_STAGES))];
  }

  private mapNote(n: Note, sx: number, sy: number): [number, number] {
    const [p0, p1, p2] = n.corners!;
    const u = sx / NOTE_W, v = sy / NOTE_H;
    return [p0[0] + (p1[0] - p0[0]) * u + (p2[0] - p0[0]) * v, p0[1] + (p1[1] - p0[1]) * u + (p2[1] - p0[1]) * v];
  }

  private land(n: Note) {
    n.landed = true;
    { const lp = this.project(n.tx, n.ty); this.emit({ type: 'land', pan: clamp((lp.x / Math.max(1, this.w)) * 2 - 1, -1, 1) }); }
    this.rings.push({ x: n.tx, y: n.ty, t0: this.t, big: false });
    let best = this.samples[0], bd = Infinity;
    for (const s of this.samples) {
      if (s.trace.heat < 0) continue;
      const d = (s.x - n.tx) ** 2 + (s.y - n.ty) ** 2;
      if (d < bd) { bd = d; best = s; }
    }
    this.burns.push({ trace: best.trace, s0: best.s, s: best.s, v: 0.9 + this.r() * 0.6, done: false });
    // a second trace catches if there is one close by
    let second: typeof best | null = null, sd = Infinity;
    for (const s of this.samples) {
      if (s.trace === best.trace || s.trace.heat < 0) continue;
      const d = (s.x - n.tx) ** 2 + (s.y - n.ty) ** 2;
      if (d < sd) { sd = d; second = s; }
    }
    if (second && sd < 0.09) this.burns.push({ trace: second.trace, s0: second.s, s: second.s, v: 0.7 + this.r() * 0.5, done: false });
    const p = this.project(n.tx, n.ty);
    for (let i = 0; i < 16; i++) this.spark(p.x, p.y, 1.4);
    for (let i = 0; i < 3; i++) this.smokePuff(p.x, p.y);
  }

  private flame(x: number, y: number, power: number) {
    const r = this.r, u = this.unit;
    if (this.quality < 1 && r() > this.quality) return;
    this.flames.push({ x: x + (r() - 0.5) * 6 * u, y, vx: (r() - 0.5) * 40 * u, vy: (-30 - r() * 60) * u, life: 0, max: 0.3 + r() * 0.45 * power, size: (20 + r() * 30) * u * (0.45 + power * 0.6), kind: 0 });
  }

  private spark(x: number, y: number, power: number) {
    if (this.quality < 1 && this.r() > this.quality) return;
    const r = this.r, u = this.unit, a = r() * TAU, v = (60 + r() * 260) * power * u;
    this.embers.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * u, life: 0, max: 0.5 + r() * 1.1, size: (1 + r() * 2.2) * Math.max(1, u * 1.4), kind: 1 });
  }

  private smokePuff(x: number, y: number) {
    const r = this.r, u = this.unit;
    this.smoke.push({ x, y, vx: (r() - 0.5) * 20 * u, vy: (-20 - r() * 30) * u, life: 0, max: 2 + r() * 1.6, size: (60 + r() * 70) * u, kind: 0 });
  }

  /* ----- rendering ----- */

  private draw() {
    const g = this.g, t = this.t, w = this.w, h = this.h, u = this.unit;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = '#050407';
    g.fillRect(0, 0, w, h);

    const intro = clamp(t / 0.9);
    const swing = clamp((t - OVERLOAD) / 1.05);
    const boardDim = t < OVERLOAD ? 1 : 1 - 0.42 * ease.inOut(swing);

    // substrate: faint glow under the die and a dotted solder-mask grid
    const core = this.project(0, 0);
    const halo = g.createRadialGradient(core.x, core.y, 0, core.x, core.y, Math.max(w, h) * 0.6);
    const heatTint = this.heat;
    halo.addColorStop(0, `rgba(${40 + 90 * heatTint},${30 + 20 * heatTint},${60 - 30 * heatTint},${0.55 * intro})`);
    halo.addColorStop(1, 'rgba(5,4,7,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, w, h);

    g.fillStyle = `rgba(120,170,190,${0.22 * intro * boardDim})`;
    for (const [x, y] of this.dots) {
      const p = this.project(x, y);
      if (p.z < 0.3) continue;
      const s = Math.max(0.6, p.s * 0.006);
      g.fillRect(p.x, p.y, s, s);
    }

    // SMD parts
    for (const part of this.parts) {
      const cs = Math.cos(part.rot), sn = Math.sin(part.rot);
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => this.project(part.x + (a * part.w * cs - b * part.h * sn) / 2, part.y + (a * part.w * sn + b * part.h * cs) / 2));
      if (q.some(p => p.z < 0.3)) continue;
      g.beginPath();
      q.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.closePath();
      g.fillStyle = part.tone < 0.5 ? `rgba(34,30,40,${0.9 * intro})` : `rgba(48,40,30,${0.9 * intro})`;
      g.fill();
      g.strokeStyle = `rgba(190,200,210,${0.22 * intro * boardDim})`;
      g.lineWidth = 1;
      g.stroke();
    }

    // traces: base copper
    const drawIn = ease.out(clamp((t - 0.05) / 0.95));
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const tr of this.traces) {
      const bus = tr.heat < 0;
      const visible = bus ? tr.len * clamp(drawIn * 1.2 - 0.2) : tr.len * drawIn;
      this.path(tr, 0, visible);
      g.strokeStyle = bus ? `rgba(70,110,130,${0.35 * boardDim})` : `rgba(95,150,170,${0.5 * boardDim})`;
      g.lineWidth = Math.max(1, tr.width * this.cam.f * 0.32);
      g.stroke();
    }

    g.globalCompositeOperation = 'lighter';
    // cyan data pulses running into the die (before the overload)
    if (t < OVERLOAD + 0.2) {
      const fade = 1 - clamp((t - OVERLOAD) / 0.2);
      for (const tr of this.traces) {
        if (tr.heat < 0) continue;
        const s = ((t * 1.25 + tr.pulse) % 2.2) / 2.2 * (tr.len + 0.5) - 0.25;
        if (s < 0 || s > tr.len * drawIn) continue;
        this.path(tr, Math.max(0, s - 0.32), s);
        g.strokeStyle = `rgba(111,230,255,${0.55 * fade * intro})`;
        g.lineWidth = Math.max(1.2, tr.width * this.cam.f * 0.45);
        g.stroke();
        const [x, y] = this.along(tr, s);
        const p = this.project(x, y);
        this.sprite('cyan', p.x, p.y, 26 * u * fade);
      }
    }

    // fire racing along traces (cools off once the board re-boots)
    const cool = 1 - clamp((t - OVERLOAD - 0.15) / 0.9);
    for (const b of this.burns) {
      const tr = b.trace;
      if (cool <= 0) break;
      this.path(tr, b.s0, b.s);
      g.strokeStyle = `rgba(255,80,24,${(0.18 + 0.4 * Math.max(0, tr.heat)) * cool})`;
      g.lineWidth = Math.max(2, tr.width * this.cam.f * 0.75);
      g.stroke();
      if (!b.done || this.t - OVERLOAD < 0) {
        this.path(tr, Math.max(b.s0, b.s - 0.45), b.s);
        g.strokeStyle = `rgba(255,200,110,${0.95 * cool})`;
        g.lineWidth = Math.max(1.4, tr.width * this.cam.f * 0.4);
        g.stroke();
      }
      if (!b.done) {
        const [x, y] = this.along(tr, b.s);
        const p = this.project(x, y);
        this.sprite('orange', p.x, p.y, 70 * u);
        this.sprite('white', p.x, p.y, 20 * u);
      }
    }

    // after the overload: the board re-boots in the four level colours, energy flowing outward
    if (t > OVERLOAD) {
      const on = clamp((t - OVERLOAD - 0.1) / 0.6);
      for (const tr of this.traces) {
        if (tr.heat < 0) continue;
        const color = LEVELS[tr.side];
        const k = ((t - OVERLOAD) * 0.85 + tr.pulse) % 1.6 / 1.6;
        const s = tr.len * (1 - k);
        this.path(tr, Math.max(0, s - 0.5), Math.min(tr.len, s + 0.05));
        g.strokeStyle = color;
        g.globalAlpha = 0.6 * on;
        g.lineWidth = Math.max(1.2, tr.width * this.cam.f * 0.5);
        g.stroke();
        g.globalAlpha = 1;
        const [x, y] = this.along(tr, s);
        const p = this.project(x, y);
        this.sprite('level' + tr.side, p.x, p.y, 30 * u * on);
      }
    }

    // pads at the trace ends
    for (const tr of this.traces) {
      if (tr.heat < 0) continue;
      const [x, y] = tr.pts[0];
      const p = this.project(x, y);
      const lit = t > OVERLOAD ? 'level' + tr.side : tr.heat > 0.05 ? 'orange' : 'cyan';
      this.sprite(lit, p.x, p.y, (t > OVERLOAD ? 22 : 14) * u * drawIn);
    }

    // landing shock rings and the overload shockwave (pixel-quantised)
    for (const ring of this.rings) {
      const age = t - ring.t0;
      const life = ring.big ? 1.3 : 0.55;
      if (age > life) continue;
      const k = age / life;
      const radius = ring.big ? 0.35 + ease.out(k) * 6.5 : 0.05 + ease.out(k) * 0.42;
      const steps = ring.big ? 150 : 40;
      const px = Math.max(3, Math.round((ring.big ? 7 : 4) * u * 1.2));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * TAU;
        const p = this.project(ring.x + Math.cos(a) * radius, ring.y + Math.sin(a) * radius);
        if (p.z < 0.25) continue;
        const qx = Math.round(p.x / px) * px, qy = Math.round(p.y / px) * px;
        g.fillStyle = ring.big ? (i % 2 ? '#b77dff' : '#f1e1ff') : '#ffb060';
        g.globalAlpha = (1 - k) * (ring.big ? 0.95 : 0.7);
        g.fillRect(qx, qy, px, px);
        if (ring.big && i % 3 === 0) {
          const p2 = this.project(ring.x + Math.cos(a) * radius * 0.9, ring.y + Math.sin(a) * radius * 0.9);
          g.fillStyle = '#ff8a3c';
          g.fillRect(Math.round(p2.x / px) * px, Math.round(p2.y / px) * px, px, px);
        }
      }
      g.globalAlpha = 1;
    }

    // die
    g.globalCompositeOperation = 'source-over';
    this.drawDie();

    // smoke (normal blend), then notes, then fire on top
    for (const p of this.smoke) {
      const k = p.life / p.max;
      g.globalAlpha = Math.sin(k * Math.PI) * 0.5;
      const s = p.size * (0.6 + k);
      g.drawImage(this.sprites.smoke, p.x - s / 2, p.y - s / 2, s, s);
    }
    g.globalAlpha = 1;

    const order = this.notes.filter(n => n.corners).sort((a, b) => (b.blown ? b.bz : b.landed ? 0 : this.noteZ(b)) - (a.blown ? a.bz : a.landed ? 0 : this.noteZ(a)));
    // shadows of airborne notes on the board
    for (const n of order) {
      if (n.landed || n.blown) continue;
      const [X, Y] = this.noteXY(n);
      const z = this.noteZ(n);
      const p = this.project(X, Y);
      g.globalAlpha = 0.35 * (1 - z / n.z0);
      g.fillStyle = '#000';
      g.beginPath();
      g.ellipse(p.x, p.y, 0.2 * p.s, 0.1 * p.s * Math.cos(this.cam.theta) + 1, 0, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    // fire backlight so the bills read against the dark
    g.globalCompositeOperation = 'lighter';
    for (const n of order) {
      const [p0, p1, p2] = n.corners!;
      const cx = (p1[0] + p2[0]) / 2, cy = (p1[1] + p2[1]) / 2;
      const span = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      g.globalAlpha = n.landed && !n.blown ? 0.22 : 0.42;
      this.sprite('orange', cx, cy, span * 1.45);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    for (const n of order) this.drawNote(n);

    g.globalCompositeOperation = 'lighter';
    const f = this.flames;
    for (const p of f) {
      const k = p.life / p.max;
      const key = k < 0.12 ? 'f0' : k < 0.38 ? 'f1' : k < 0.68 ? 'f2' : 'f3';
      const s = p.size * (1.15 - k * 0.5);
      g.globalAlpha = 0.75 * (1 - k * k);
      g.drawImage(this.sprites[key], p.x - s / 2, p.y - s / 2, s, s);
    }
    for (const p of this.embers) {
      const k = p.life / p.max;
      g.globalAlpha = (1 - k) * (0.6 + 0.4 * Math.sin(p.life * 40 + p.x));
      g.fillStyle = p.kind ? (k < 0.3 ? '#fff4c8' : '#ffae4a') : '#ff9a52';
      g.fillRect(p.x, p.y, p.size, p.size);
    }
    g.globalAlpha = 1;

    // overload flash
    if (t > OVERLOAD - 0.05) {
      const k = clamp((t - OVERLOAD + 0.05) / 0.55);
      const a = (1 - k) * (1 - k) * 0.9;
      if (a > 0.003) {
        const flash = g.createRadialGradient(core.x, core.y, 0, core.x, core.y, Math.max(w, h) * 0.9);
        flash.addColorStop(0, `rgba(255,245,230,${a})`);
        flash.addColorStop(0.35, `rgba(255,140,60,${a * 0.7})`);
        flash.addColorStop(1, `rgba(120,60,200,${a * 0.25})`);
        g.fillStyle = flash;
        g.fillRect(0, 0, w, h);
      }
    }

    g.globalCompositeOperation = 'source-over';
    // vignette + scanline-free film grain
    const vig = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,.78)');
    g.fillStyle = vig;
    g.fillRect(0, 0, w, h);
    if (this.grain && this.quality === 1) {
      g.save();
      g.translate((this.r() * 128) | 0, (this.r() * 128) | 0);
      g.fillStyle = this.grain;
      g.fillRect(-128, -128, w + 256, h + 256);
      g.restore();
    }
    // letterbox bars ease away after the title
    const bar = h * 0.085 * (1 - ease.inOut(clamp((t - TITLE) / 0.8)));
    if (bar > 0.5) {
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, bar);
      g.fillRect(0, h - bar, w, bar);
    }
    // exit: a white-hot slash flash
    if (this.exitAt >= 0) {
      const k = clamp((t - this.exitAt) / 0.5);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = (1 - k) * 0.6;
      g.fillStyle = '#ffd9a8';
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
  }

  private path(tr: Trace, s0: number, s1: number) {
    const g = this.g;
    g.beginPath();
    if (s1 <= s0) return;
    const [x0, y0] = this.along(tr, s0);
    let p = this.project(x0, y0);
    g.moveTo(p.x, p.y);
    for (let i = 1; i < tr.pts.length; i++) {
      if (tr.cum[i] <= s0) continue;
      if (tr.cum[i] >= s1) break;
      p = this.project(tr.pts[i][0], tr.pts[i][1]);
      g.lineTo(p.x, p.y);
    }
    const [x1, y1] = this.along(tr, s1);
    p = this.project(x1, y1);
    g.lineTo(p.x, p.y);
  }

  private sprite(key: string, x: number, y: number, size: number) {
    if (size < 0.5) return;
    this.g.drawImage(this.sprites[key], x - size / 2, y - size / 2, size, size);
  }

  private drawDie() {
    const g = this.g, t = this.t, u = this.unit;
    const S = 0.3;
    const corners = [[-S, -S], [S, -S], [S, S], [-S, S]].map(([x, y]) => this.project(x, y));
    const lift = [[-S, -S], [S, -S], [S, S], [-S, S]].map(([x, y]) => this.project(x * 0.92, y * 0.92, 0.05));
    const intro = clamp((t - 0.15) / 0.7);
    if (intro <= 0) return;
    g.globalAlpha = intro;
    // package
    g.beginPath(); corners.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath();
    g.fillStyle = '#0d0b12'; g.fill();
    g.strokeStyle = 'rgba(160,170,190,.35)'; g.lineWidth = 1; g.stroke();
    // lid (raised slightly — reads as 3D while tilted)
    g.beginPath(); lift.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath();
    const c = this.project(0, 0, 0.05);
    const heat = this.heat;
    const pulse = 0.5 + 0.5 * Math.sin(t * (4 + heat * 10));
    const lid = g.createLinearGradient(lift[0].x, lift[0].y, lift[2].x, lift[2].y);
    lid.addColorStop(0, `rgb(${34 + 120 * heat},${30 + 40 * heat},${44})`);
    lid.addColorStop(1, `rgb(${18 + 70 * heat},${16 + 12 * heat},${26})`);
    g.fillStyle = lid; g.fill();
    g.strokeStyle = `rgba(${200 + 55 * heat},${170 - 40 * heat},${255 - 140 * heat},.7)`;
    g.lineWidth = 1.5; g.stroke();
    // monogram, drawn in the plane of the lid
    const a = this.project(-0.12, 0, 0.05), b = this.project(0.12, 0, 0.05), d = this.project(0, 0.12, 0.05);
    g.save();
    g.setTransform(
      this.dpr * (b.x - a.x) / 100, this.dpr * (b.y - a.y) / 100,
      this.dpr * (d.x - c.x) / 50, this.dpr * (d.y - c.y) / 50,
      this.dpr * c.x, this.dpr * c.y,
    );
    g.font = '700 46px ' + fontStack('display');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = `rgba(${230 + 25 * heat},${220 - 30 * heat},${255 - 120 * heat},${0.75 + 0.25 * pulse * heat})`;
    g.fillText('SP', 0, 2);
    g.font = '500 7px ' + fontStack('mono');
    g.fillStyle = 'rgba(220,220,235,.55)';
    g.fillText('ON·THE·LINE  //  REV 26', 0, 34);
    g.restore();
    g.globalAlpha = 1;
    // heat glow on top
    g.globalCompositeOperation = 'lighter';
    const glowSize = (120 + 260 * heat + 60 * pulse * heat) * u;
    this.sprite(heat > 0.6 ? 'orange' : 'purple', c.x, c.y, glowSize * intro);
    if (this.t > OVERLOAD) this.sprite('white', c.x, c.y, 90 * u * (0.6 + 0.4 * pulse));
    if (this.t > 2.6 && this.t < OVERLOAD + 0.15) {
      // electric arcs between die corners and nearby pins
      g.strokeStyle = 'rgba(214,180,255,.85)';
      g.lineWidth = 1.4;
      for (let k = 0; k < 3; k++) {
        const from = lift[(this.r() * 4) | 0];
        const ang = this.r() * TAU, len = 0.4 + this.r() * 0.5;
        const to = this.project(Math.cos(ang) * len, Math.sin(ang) * len);
        g.beginPath(); g.moveTo(from.x, from.y);
        for (let j = 1; j < 6; j++) {
          const q = j / 6;
          g.lineTo(from.x + (to.x - from.x) * q + (this.r() - 0.5) * 18 * u, from.y + (to.y - from.y) * q + (this.r() - 0.5) * 18 * u);
        }
        g.lineTo(to.x, to.y);
        g.stroke();
      }
    }
    g.globalCompositeOperation = 'source-over';
  }

  private drawNote(n: Note) {
    if (!n.corners) return;
    const g = this.g;
    const [p0, p1, p2] = n.corners;
    const stage = this.noteStage(n);
    const d = this.dpr;
    g.save();
    g.setTransform(
      d * (p1[0] - p0[0]) / NOTE_W, d * (p1[1] - p0[1]) / NOTE_W,
      d * (p2[0] - p0[0]) / NOTE_H, d * (p2[1] - p0[1]) / NOTE_H,
      d * p0[0], d * p0[1],
    );
    g.globalAlpha = 1;
    g.globalAlpha = n.shade;
    g.drawImage(stage.img, 0, 0);
    g.restore();
  }
}
