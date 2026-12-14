/**
 * 2D overlay for everything that runs at full frame rate: the water ribbon, droplets,
 * splash rings, steam puffs and embers. Drawn on a transparent canvas above the fire.
 */

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; kind: 0 | 1 | 2 }

const DROP = 0;
const STEAM = 1;
const EMBER = 2;

export interface SprayFrame {
  active: boolean;
  nozzle: { x: number; y: number };
  target: { x: number; y: number };
  /** 0..1, how much fire was put out this frame (drives steam). */
  quench: number;
}

export class BlazeEffects {
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private rings: { x: number; y: number; t: number }[] = [];
  private lastRing = 0;
  private sprayTime = 0;
  private width = 1;
  private height = 1;
  private scale = 1;
  maxParticles: number;

  constructor(private canvas: HTMLCanvasElement, lowPower: boolean) {
    this.ctx = canvas.getContext('2d')!;
    this.maxParticles = lowPower ? 380 : 900;
  }

  setSize(width: number, height: number, pixelRatio: number) {
    this.width = width;
    this.height = height;
    this.scale = pixelRatio;
    this.canvas.width = Math.round(width * pixelRatio);
    this.canvas.height = Math.round(height * pixelRatio);
  }

  private add(p: Particle) {
    if (this.particles.length < this.maxParticles) this.particles.push(p);
  }

  burst(x: number, y: number, amount: number) {
    for (let i = 0; i < amount; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 20 + Math.random() * 60;
      this.add({ x, y, vx: Math.cos(a) * s, vy: -Math.abs(Math.sin(a)) * s - 30, life: 0, max: 1.4 + Math.random(), r: 14 + Math.random() * 26, kind: STEAM });
    }
  }

  /** `sources` are fire points (px) with strengths; embers rise from them toward the cursor a little. */
  step(dt: number, time: number, spray: SprayFrame, sources: { x: number; y: number; s: number }[], cursor: { x: number; y: number } | null, emberRate: number) {
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    const unit = Math.min(this.width, this.height) / 900;

    // Embers.
    const total = sources.reduce((sum, s) => sum + s.s, 0);
    if (total > 0) {
      let budget = emberRate * dt * total;
      while (budget > 0) {
        if (Math.random() < budget) {
          let pick = Math.random() * total;
          const src = sources.find(s => (pick -= s.s) <= 0) ?? sources[0];
          this.add({
            x: src.x + (Math.random() - 0.5) * 120 * unit, y: src.y - Math.random() * 40 * unit,
            vx: (Math.random() - 0.5) * 30, vy: -(60 + Math.random() * 110) * unit,
            life: 0, max: 1.2 + Math.random() * 1.6, r: (1.2 + Math.random() * 2.2) * unit, kind: EMBER,
          });
        }
        budget -= 1;
      }
    }

    // Water.
    let curve: { x: number; y: number }[] = [];
    if (spray.active) {
      this.sprayTime += dt;
      const { nozzle: n, target: t } = spray;
      const dist = Math.hypot(t.x - n.x, t.y - n.y);
      const c = { x: (n.x + t.x) / 2, y: (n.y + t.y) / 2 - dist * 0.2 };
      const segments = 28;
      for (let i = 0; i <= segments; i++) {
        const s = i / segments;
        const a = (1 - s) * (1 - s);
        const b = 2 * (1 - s) * s;
        const d = s * s;
        curve.push({ x: a * n.x + b * c.x + d * t.x, y: a * n.y + b * c.y + d * t.y });
      }
      // Droplets shed along the stream.
      for (let i = 0; i < 9; i++) {
        const k = 4 + Math.floor(Math.random() * (segments - 4));
        const p = curve[k];
        const q = curve[k + 1] ?? curve[k];
        this.add({
          x: p.x, y: p.y, vx: (q.x - p.x) * 14 + (Math.random() - 0.5) * 60, vy: (q.y - p.y) * 14 + (Math.random() - 0.5) * 40,
          life: 0, max: 0.35 + Math.random() * 0.4, r: (1.2 + Math.random() * 2.4) * unit, kind: DROP,
        });
      }
      // Splash burst at the impact point.
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
        const s = (90 + Math.random() * 220) * unit;
        this.add({ x: t.x, y: t.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.3 + Math.random() * 0.35, r: (1.4 + Math.random() * 2.2) * unit, kind: DROP });
      }
      if (time - this.lastRing > 0.11) {
        this.rings.push({ x: t.x, y: t.y, t: time });
        this.lastRing = time;
      }
      if (spray.quench > 0) {
        const puffs = spray.quench * 3;
        for (let i = 0; i < puffs; i++) {
          if (Math.random() > puffs - i) break;
          this.add({
            x: t.x + (Math.random() - 0.5) * 50 * unit, y: t.y - 10 * unit, vx: (Math.random() - 0.5) * 40, vy: -(40 + Math.random() * 60) * unit,
            life: 0, max: 0.9 + Math.random() * 0.9, r: (16 + Math.random() * 22) * unit, kind: STEAM,
          });
        }
      }
    } else {
      this.sprayTime = 0;
    }

    // Integrate and draw particles: steam first (under), then drops, then embers (additive).
    const gravity = 900 * unit;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.max) { this.particles.splice(i, 1); continue; }
      if (p.kind === DROP) p.vy += gravity * dt;
      else if (p.kind === STEAM) { p.vx *= 0.97; p.vy *= 0.985; p.r += dt * 26 * unit; }
      else {
        p.vx += Math.sin(time * 3 + p.y * 0.02) * 40 * dt;
        if (cursor) {
          const dx = cursor.x - p.x;
          const dy = cursor.y - p.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 260 * 260) { p.vx += dx * 0.9 * dt; p.vy += dy * 0.3 * dt; }
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    ctx.globalCompositeOperation = 'source-over';
    for (const p of this.particles) {
      if (p.kind !== STEAM) continue;
      const k = p.life / p.max;
      const puff = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      puff.addColorStop(0, `rgba(226,232,234,${(1 - k) * 0.32})`);
      puff.addColorStop(1, 'rgba(226,232,234,0)');
      ctx.fillStyle = puff;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }

    // Ribbon: tapered polygon, pale-cyan edge, white core, pulsing width, flowing dashes.
    if (curve.length) {
      const pulse = 1 + 0.12 * Math.sin(this.sprayTime * 38);
      const ramp = Math.min(1, this.sprayTime * 6);
      const ribbon = (widthAt: (s: number) => number) => {
        const left: { x: number; y: number }[] = [];
        const right: { x: number; y: number }[] = [];
        for (let i = 0; i < curve.length; i++) {
          const p = curve[i];
          const q = curve[Math.min(curve.length - 1, i + 1)];
          const o = curve[Math.max(0, i - 1)];
          let tx = q.x - o.x;
          let ty = q.y - o.y;
          const len = Math.hypot(tx, ty) || 1;
          tx /= len; ty /= len;
          const w = widthAt(i / (curve.length - 1));
          left.push({ x: p.x - ty * w, y: p.y + tx * w });
          right.push({ x: p.x + ty * w, y: p.y - tx * w });
        }
        ctx.beginPath();
        ctx.moveTo(left[0].x, left[0].y);
        for (const p of left) ctx.lineTo(p.x, p.y);
        for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
        ctx.closePath();
      };
      const visible = Math.max(2, Math.floor(curve.length * ramp));
      curve = curve.slice(0, visible);
      ctx.fillStyle = 'rgba(150,220,255,0.55)';
      ribbon(s => (9 - 3 * s + 6 * s * s) * unit * pulse);
      ctx.fill();
      ctx.lineWidth = 2 * unit;
      ctx.strokeStyle = 'rgba(8,20,28,0.9)';
      ctx.stroke();
      ctx.fillStyle = 'rgba(245,252,255,0.92)';
      ribbon(s => (3.4 - 1.2 * s) * unit * pulse);
      ctx.fill();
      // Flow streaks.
      ctx.setLineDash([10 * unit, 16 * unit]);
      ctx.lineDashOffset = -this.sprayTime * 900 * unit;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.4 * unit;
      ctx.beginPath();
      ctx.moveTo(curve[0].x, curve[0].y);
      for (const p of curve) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (const p of this.particles) {
      if (p.kind !== DROP) continue;
      const k = p.life / p.max;
      ctx.fillStyle = `rgba(200,240,255,${1 - k})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      const k = (time - ring.t) / 0.45;
      if (k >= 1) { this.rings.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(220,248,255,${(1 - k) * 0.8})`;
      ctx.lineWidth = 2 * unit;
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y, (8 + k * 46) * unit, (3 + k * 14) * unit, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      if (p.kind !== EMBER) continue;
      const k = p.life / p.max;
      const a = (1 - k) * (0.6 + 0.4 * Math.sin(time * 20 + p.x));
      ctx.fillStyle = `rgba(255,${Math.round(150 - 90 * k)},40,${a})`;
      ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  clear() {
    this.particles = [];
    this.rings = [];
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}
