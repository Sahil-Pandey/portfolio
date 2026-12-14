/**
 * Comic-style server hall painted on a 2D canvas: three rows of racks receding to a
 * vanishing point, with an LED grid (one LED per "microservice", 1,000+ in total).
 * The static paint is cached; LEDs are repainted at ~12 fps on top of it.
 */

export interface RackSlot {
  /** Hotspot index this rack belongs to (front row only), or -1. */
  hotspot: number;
  /** Rack box in canvas pixels. */
  x: number; y: number; w: number; h: number;
}

interface Led { x: number; y: number; s: number; hotspot: number; phase: number; depth: number }

export type LedMode = 'alarm' | 'live' | 'resolved';

export class RackHall {
  readonly canvas: HTMLCanvasElement;
  private base: HTMLCanvasElement;
  private leds: Led[] = [];
  private width = 1;
  private height = 1;
  front: RackSlot[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.base = document.createElement('canvas');
  }

  get ledCount() { return this.leds.length; }

  /** Layout the hall. `hotspotCount` racks in the front row become hotspots. */
  layout(width: number, height: number, hotspotCount: number, compact: boolean) {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.canvas.width = this.base.width = this.width;
    this.canvas.height = this.base.height = this.height;
    this.leds = [];
    this.front = [];
    const ctx = this.base.getContext('2d')!;
    const W = this.width;
    const H = this.height;
    const vp = { x: W * (compact ? 0.4 : 0.56), y: H * 0.36 };

    // Background: cold hall, warm floor.
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#06090b');
    bg.addColorStop(0.55, '#0b0d0e');
    bg.addColorStop(1, '#1a0d07');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Ceiling cable trays and floor tiles converge on the vanishing point.
    ctx.strokeStyle = '#1c2326';
    ctx.lineWidth = Math.max(1, W / 900);
    for (let i = -6; i <= 6; i++) {
      const fx = vp.x + i * W * 0.16;
      ctx.beginPath(); ctx.moveTo(vp.x, vp.y); ctx.lineTo(fx + i * W * 0.2, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(vp.x, vp.y); ctx.lineTo(fx + i * W * 0.2, 0); ctx.stroke();
    }
    for (let k = 1; k < 9; k++) {
      const t = Math.pow(k / 9, 1.8);
      const y = vp.y + (H - vp.y) * t;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      const yc = vp.y - vp.y * t;
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.moveTo(0, yc); ctx.lineTo(W, yc); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Three rows: far, middle, front. Each row is a band of racks facing the camera.
    const rows = compact
      ? [
          { count: 5, top: 0.3, bottom: 0.52, span: [0.06, 0.94], depth: 2 },
          { count: 4, top: 0.27, bottom: 0.64, span: [0.02, 0.98], depth: 1 },
          { count: hotspotCount, top: 0.36, bottom: 0.8, span: [0.04, 0.66], depth: 0 },
        ]
      : [
          { count: 9, top: 0.24, bottom: 0.5, span: [0.22, 0.84], depth: 2 },
          { count: 7, top: 0.2, bottom: 0.62, span: [0.12, 0.92], depth: 1 },
          { count: hotspotCount, top: 0.32, bottom: 0.84, span: [0.4, 0.775], depth: 0 },
        ];

    for (const row of rows) {
      const left = row.span[0] * W;
      const right = row.span[1] * W;
      const gap = (right - left) * (row.depth === 0 ? 0.035 : 0.025);
      const w = (right - left - gap * (row.count - 1)) / row.count;
      const top = row.top * H;
      const h = (row.bottom - row.top) * H;
      const shade = [1, 0.62, 0.38][row.depth];
      for (let i = 0; i < row.count; i++) {
        const x = left + i * (w + gap);
        this.paintRack(ctx, x, top, w, h, shade, row.depth);
        const slot: RackSlot = { hotspot: row.depth === 0 ? i : -1, x, y: top, w, h };
        if (row.depth === 0) this.front.push(slot);
        // LED grid inside the rack face.
        const cols = row.depth === 0 ? 6 : row.depth === 1 ? 5 : 4;
        const rowsN = row.depth === 0 ? 16 : row.depth === 1 ? 14 : 12;
        const padX = w * 0.16;
        const padY = h * 0.1;
        const cellW = (w - padX * 2) / cols;
        const cellH = (h - padY * 2) / rowsN;
        const frontSpan = rows[2].span;
        const across = ((x + w / 2) / W - frontSpan[0]) / (frontSpan[1] - frontSpan[0]);
        const owner = row.depth === 0 ? i : Math.floor(Math.min(0.999, Math.max(0, across)) * hotspotCount);
        for (let r = 0; r < rowsN; r++) {
          for (let c = 0; c < cols; c++) {
            this.leds.push({
              x: x + padX + (c + 0.5) * cellW,
              y: top + padY + (r + 0.5) * cellH,
              s: Math.max(1.5, Math.min(cellW, cellH) * (row.depth === 0 ? 0.32 : 0.28)),
              hotspot: Math.max(0, Math.min(hotspotCount - 1, owner)),
              phase: Math.random() * Math.PI * 2,
              depth: row.depth,
            });
          }
        }
      }
      // Darken the row behind with a haze band so depth reads.
      if (row.depth > 0) {
        ctx.fillStyle = row.depth === 2 ? '#05070866' : '#05070833';
        ctx.fillRect(0, top - h * 0.05, W, h * 1.1);
      }
    }

    // Floor shine and vignette.
    const floor = ctx.createLinearGradient(0, H * 0.7, 0, H);
    floor.addColorStop(0, '#00000000');
    floor.addColorStop(1, '#000000aa');
    ctx.fillStyle = floor;
    ctx.fillRect(0, H * 0.7, W, H * 0.3);
    const vignette = ctx.createRadialGradient(W * 0.45, H * 0.45, H * 0.2, W * 0.45, H * 0.5, W * 0.75);
    vignette.addColorStop(0, '#00000000');
    vignette.addColorStop(1, '#000000c0');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  private paintRack(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, shade: number, depth: number) {
    const ink = Math.max(1.5, w / 70);
    const body = ctx.createLinearGradient(x, y, x + w, y);
    const c = (v: number) => Math.round(v * shade);
    body.addColorStop(0, `rgb(${c(52)},${c(62)},${c(68)})`);
    body.addColorStop(0.45, `rgb(${c(34)},${c(41)},${c(46)})`);
    body.addColorStop(1, `rgb(${c(18)},${c(21)},${c(24)})`);
    ctx.fillStyle = body;
    ctx.fillRect(x, y, w, h);
    // Door frame and inner panel.
    ctx.strokeStyle = `rgba(${c(10)},${c(12)},${c(14)},0.9)`;
    ctx.lineWidth = Math.max(1, ink * 0.6);
    ctx.strokeRect(x + w * 0.08, y + h * 0.05, w * 0.78, h * 0.82);
    // Cold key light on the left edge, hard shadow on the right (comic shading).
    ctx.fillStyle = `rgba(${c(150)},${c(205)},${c(225)},${0.55 * shade})`;
    ctx.fillRect(x, y, Math.max(1.5, w * 0.025), h);
    ctx.fillStyle = `rgba(${c(170)},${c(200)},${c(210)},0.4)`;
    ctx.fillRect(x, y, w, Math.max(2, h * 0.014));
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x + w * 0.86, y, w * 0.14, h);
    // Vents.
    ctx.strokeStyle = `rgba(${c(60)},${c(70)},${c(74)},0.45)`;
    ctx.lineWidth = Math.max(1, ink * 0.4);
    const vents = depth === 0 ? 3 : 2;
    for (let v = 0; v < vents; v++) {
      const vy = y + h * (0.9 + v * 0.025);
      ctx.beginPath(); ctx.moveTo(x + w * 0.14, vy); ctx.lineTo(x + w * 0.8, vy); ctx.stroke();
    }
    // Ink outline.
    ctx.strokeStyle = '#000';
    ctx.lineWidth = ink;
    ctx.strokeRect(x, y, w, h);
  }

  /**
   * Repaint LEDs. `health[i]` is 0..100 for each hotspot; `restoredAt[i]` is the time it
   * went green (seconds) or -1; `sweep` is 0..1 for the final all-green wave.
   */
  paint(time: number, mode: LedMode, health: number[], restoredAt: number[], sweep: number) {
    const ctx = this.canvas.getContext('2d')!;
    ctx.drawImage(this.base, 0, 0);
    const W = this.width;
    for (const led of this.leds) {
      let color: string;
      const blink = Math.sin(time * (led.depth === 0 ? 7 : 5) + led.phase) > -0.2;
      if (mode === 'resolved' || (sweep > 0 && led.x / W < sweep * 1.15 - 0.1)) {
        color = blink || led.phase > 1 ? '#3dff8f' : '#1f9c58';
      } else {
        const h = health[led.hotspot] ?? 0;
        const since = restoredAt[led.hotspot] ?? -1;
        const slot = this.front[led.hotspot];
        const dist = slot ? Math.hypot(led.x - (slot.x + slot.w / 2), led.y - (slot.y + slot.h / 2)) / W : 0;
        const ripple = since >= 0 && time - since > dist * 3.2;
        if (mode === 'live' && ripple) color = blink ? '#3dff8f' : '#2bd673';
        else if (mode === 'live' && h > 0) color = blink ? (led.phase > 4 ? '#ffb02e' : '#ff3b2f') : '#5a1410';
        else color = led.phase > 3.6 ? (blink ? '#ffb02e' : '#4a2a08') : (blink ? '#ff3b2f' : '#4a100c');
      }
      ctx.fillStyle = color;
      ctx.fillRect(led.x - led.s / 2, led.y - led.s / 2, led.s, led.s);
    }
  }
}
