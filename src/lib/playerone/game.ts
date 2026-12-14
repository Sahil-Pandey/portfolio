/**
 * "Final Semester" — the boss fight inside the Player One cabinet.
 * Side view, like the art: the student on the left, the boss on the right.
 * Each of the four projects drops as a power-up as the boss weakens.
 * Logical resolution is 256×136 (the cabinet screen's shape); drawn 1:1 to an
 * offscreen canvas and scaled up with nearest-neighbour for crisp pixels.
 */

export const GW = 256;
export const GH = 136;
const FLOOR = 122;

type Palette = Record<string, string>;
const PAL: Palette = {
  K: '#0b0614', P: '#9b5cff', D: '#5b2a9e', L: '#e6d4ff', W: '#ffffff', G: '#d4ff3a', R: '#ff4d8a', S: '#ffcfa8', B: '#3a2a66', C: '#6ff4ff',
};

const HERO = [
  '...KKKK...',
  '..KBBBBK..',
  '..KSSSSK..',
  '..KKSKSK..',
  '...KSSK...',
  '..KPPPPKKK',
  '.KPPPPPGGG',
  '.KPLPPPKK.',
  '..KPPPPK..',
  '..KBBBBK..',
  '..KB..BK..',
  '.KKB..BKK.',
];

const BOSS = [
  '...L..............L...',
  '...PL............LP...',
  '....PP..PPPPPP..PP....',
  '.....PPPPPPPPPPPP.....',
  '....PPPPPPPPPPPPPP....',
  '...PPPWWPPPPPPWWPPP...',
  '...PPPWRPPPPPPRWPPP...',
  '...PPPPPPPPPPPPPPPP...',
  '..PPPPPKKKKKKKKPPPPP..',
  '..PPPPPKWKWWKWKPPPPP..',
  'PPPPPPPPKKKKKKPPPPPPPP',
  'P.PPPPPPPPPPPPPPPPPP.P',
  'P..PPPPPDPPPPDPPPPP..P',
  'PP..PPPPPPPPPPPPPP..PP',
  '.....PPPPPPPPPPPP.....',
  '.....PPP......PPP.....',
  '....PPPP......PPPP....',
  '...PPPPP......PPPPP...',
];

const BUG = [
  'G.....G',
  '.GGGGG.',
  'GGKGKGG',
  '.GGGGG.',
  'G.G.G.G',
];

function sprite(rows: string[], override?: Partial<Palette>) {
  const canvas = document.createElement('canvas');
  canvas.width = rows[0].length;
  canvas.height = rows.length;
  const ctx = canvas.getContext('2d')!;
  rows.forEach((row, y) => [...row].forEach((key, x) => {
    if (key === '.') return;
    ctx.fillStyle = override?.[key] ?? PAL[key];
    ctx.fillRect(x, y, 1, 1);
  }));
  return canvas;
}

export const POWERUPS = [
  { id: 'grid', name: 'Flipkart Grid', effect: 'Spread shot', color: '#d4ff3a', glyph: 'G' },
  { id: 'chat', name: 'Chatty', effect: 'Rapid fire', color: '#86efbe', glyph: 'C' },
  { id: 'covid', name: 'CoviDB', effect: 'Shield', color: '#ff6b7d', glyph: '+' },
  { id: 'music', name: 'Homie Music', effect: 'Beat drop · slow-mo', color: '#ffb78e', glyph: '♪' },
] as const;

export type GameEvent =
  | { type: 'hit' } | { type: 'bosshit' } | { type: 'shoot' } | { type: 'powerup'; index: number }
  | { type: 'drop'; index: number } | { type: 'warn' } | { type: 'win'; seconds: number } | { type: 'lose' } | { type: 'phase'; phase: number };

interface Bullet { x: number; y: number; vx: number; vy: number }
interface Bug { x: number; y: number; vx: number; vy: number; wob: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; color: string }
interface Token { x: number; y: number; index: number; t: number }

export interface Input { up: boolean; down: boolean; left: boolean; right: boolean; fire: boolean; target: { x: number; y: number } | null }

export class FinalSemester {
  readonly view: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private hero = sprite(HERO);
  private boss = sprite(BOSS);
  private bossFlash = sprite(BOSS, { P: '#ffffff', D: '#ffffff', L: '#ffffff' });
  private bug = sprite(BUG);
  mode: 'demo' | 'play' | 'won' | 'lost' = 'demo';
  px = 34; py = 84;
  hearts = 3;
  bossHp = 110;
  readonly bossMax = 110;
  bossY = 60;
  time = 0;
  playTime = 0;
  private fireCd = 0;
  private attackCd = 1.2;
  private fanCd = 2.6;
  private laser: { y: number; t: number } | null = null;
  private invuln = 0;
  private flash = 0;
  private shake = 0;
  private bullets: Bullet[] = [];
  private bugs: Bug[] = [];
  private sparks: Spark[] = [];
  private tokens: Token[] = [];
  private dropped = 0;
  readonly effects = { spread: 0, rapid: 0, shield: false, slow: 0 };
  private phase = 1;
  private events: GameEvent[] = [];

  constructor() {
    this.view = document.createElement('canvas');
    this.view.width = GW;
    this.view.height = GH;
    this.ctx = this.view.getContext('2d')!;
  }

  reset(mode: 'demo' | 'play') {
    this.mode = mode;
    this.px = 34; this.py = 84; this.hearts = 3; this.bossHp = this.bossMax; this.playTime = 0;
    this.bullets = []; this.bugs = []; this.sparks = []; this.tokens = [];
    this.dropped = 0; this.phase = 1; this.laser = null; this.invuln = 0; this.attackCd = 1.4; this.fanCd = 3;
    Object.assign(this.effects, { spread: 0, rapid: 0, shield: false, slow: 0 });
  }

  drain() { const e = this.events; this.events = []; return e; }

  private emit(event: GameEvent) { this.events.push(event); }

  private burst(x: number, y: number, color: string, count: number, speed = 60) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random());
      this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.4 + Math.random() * 0.5, color });
    }
  }

  private demoInput(): Input {
    // Attract mode: dodge the nearest threat, drift toward the boss's height, always fire.
    let targetY = this.bossY + 27;
    const threat = this.bugs.filter(b => b.x > this.px - 4 && b.x < this.px + 60).sort((a, b) => a.x - b.x)[0];
    if (threat && Math.abs(threat.y - this.py) < 18) targetY = threat.y > this.py ? this.py - 24 : this.py + 24;
    if (this.laser) targetY = this.laser.y > 70 ? 40 : 104;
    return { up: false, down: false, left: false, right: false, fire: true, target: { x: 36 + Math.sin(this.time * 0.7) * 10, y: Math.max(28, Math.min(112, targetY)) } };
  }

  step(dt: number, input: Input) {
    this.time += dt;
    if (this.mode === 'won' || this.mode === 'lost') { this.updateSparks(dt); return; }
    const control = this.mode === 'demo' ? this.demoInput() : input;
    if (this.mode === 'play') this.playTime += dt;
    const slow = this.effects.slow > 0 ? 0.45 : 1;

    // Player
    const speed = 92;
    if (control.target) {
      const dx = control.target.x - this.px;
      const dy = control.target.y - this.py;
      this.px += Math.max(-speed * dt, Math.min(speed * dt, dx * 8 * dt));
      this.py += Math.max(-speed * dt, Math.min(speed * dt, dy * 8 * dt));
    }
    if (control.up) this.py -= speed * dt;
    if (control.down) this.py += speed * dt;
    if (control.left) this.px -= speed * dt;
    if (control.right) this.px += speed * dt;
    this.px = Math.max(12, Math.min(110, this.px));
    this.py = Math.max(28, Math.min(FLOOR - 12, this.py));

    // Firing
    this.fireCd -= dt;
    if (control.fire && this.fireCd <= 0) {
      this.fireCd = this.effects.rapid > 0 ? 0.07 : 0.17;
      const y = this.py + 1;
      this.bullets.push({ x: this.px + 10, y, vx: 210, vy: 0 });
      if (this.effects.spread > 0) {
        this.bullets.push({ x: this.px + 10, y, vx: 200, vy: -48 }, { x: this.px + 10, y, vx: 200, vy: 48 });
      }
      if (this.mode === 'play') this.emit({ type: 'shoot' });
    }
    for (const key of ['spread', 'rapid', 'slow'] as const) this.effects[key] = Math.max(0, this.effects[key] - dt);

    // Boss movement and attacks
    const hpFrac = this.bossHp / this.bossMax;
    const nextPhase = hpFrac < 0.2 ? 3 : hpFrac < 0.5 ? 2 : 1;
    if (nextPhase !== this.phase) { this.phase = nextPhase; if (this.mode === 'play') this.emit({ type: 'phase', phase: nextPhase }); }
    this.bossY = 40 + Math.sin(this.time * (0.9 + this.phase * 0.25)) * (14 + this.phase * 4);
    const bx = 202;
    const mouth = { x: bx - 8, y: this.bossY + 30 };
    this.attackCd -= dt * slow;
    this.fanCd -= dt * slow;
    if (this.attackCd <= 0) {
      this.attackCd = [0, 0.95, 0.7, 0.45][this.phase];
      const a = Math.atan2(this.py - mouth.y, this.px - mouth.x);
      const v = 58 + this.phase * 10;
      this.bugs.push({ x: mouth.x, y: mouth.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, wob: Math.random() * 6 });
    }
    if (this.fanCd <= 0) {
      this.fanCd = [0, 2.8, 2.2, 1.6][this.phase];
      const n = this.phase === 1 ? 3 : 5;
      for (let i = 0; i < n; i++) {
        const a = Math.PI + (i - (n - 1) / 2) * 0.26;
        this.bugs.push({ x: mouth.x, y: mouth.y, vx: Math.cos(a) * 52, vy: Math.sin(a) * 52, wob: i });
      }
    }
    if (this.phase >= 2 && !this.laser && Math.random() < dt * 0.22) {
      this.laser = { y: this.py, t: 0 };
      if (this.mode === 'play') this.emit({ type: 'warn' });
    }
    if (this.laser) {
      this.laser.t += dt;
      if (this.laser.t > 0.85 && this.laser.t < 1.15 && Math.abs(this.py - this.laser.y) < 9) this.damage();
      if (this.laser.t > 1.2) this.laser = null;
    }

    // Bullets vs boss
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt;
      const hit = b.x > bx - 30 && b.x < bx + 32 && b.y > this.bossY + 2 && b.y < this.bossY + 52;
      if (hit) {
        this.bullets.splice(i, 1);
        this.bossHp = Math.max(this.mode === 'demo' ? 30 : 0, this.bossHp - 1);
        this.flash = 0.06;
        this.burst(b.x, b.y, '#e6d4ff', 3, 40);
        if (this.mode === 'play') this.emit({ type: 'bosshit' });
        if (this.mode === 'demo' && this.bossHp <= 30) this.bossHp = this.bossMax;
        continue;
      }
      if (b.x > GW + 4 || b.y < 0 || b.y > GH) this.bullets.splice(i, 1);
    }

    // Power-up drops at 80/60/40/20%
    const thresholds = [0.8, 0.6, 0.4, 0.2];
    if (this.dropped < 4 && hpFrac <= thresholds[this.dropped]) {
      this.tokens.push({ x: bx - 30, y: this.bossY + 28, index: this.dropped, t: 0 });
      if (this.mode === 'play') this.emit({ type: 'drop', index: this.dropped });
      this.dropped++;
    }
    for (let i = this.tokens.length - 1; i >= 0; i--) {
      const t = this.tokens[i];
      t.t += dt;
      t.x -= 34 * dt;
      t.y += Math.sin(t.t * 4) * 12 * dt;
      if (Math.abs(t.x - this.px) < 13 && Math.abs(t.y - this.py) < 14) {
        this.tokens.splice(i, 1);
        if (t.index === 0) this.effects.spread = 9;
        if (t.index === 1) this.effects.rapid = 9;
        if (t.index === 2) this.effects.shield = true;
        if (t.index === 3) this.effects.slow = 7;
        this.burst(this.px, this.py, POWERUPS[t.index].color, 18, 70);
        if (this.mode === 'play') this.emit({ type: 'powerup', index: t.index });
      } else if (t.x < -10) this.tokens.splice(i, 1);
    }

    // Bugs vs player
    this.invuln = Math.max(0, this.invuln - dt);
    for (let i = this.bugs.length - 1; i >= 0; i--) {
      const g = this.bugs[i];
      g.x += g.vx * dt * slow;
      g.y += (g.vy + Math.sin(this.time * 6 + g.wob) * 10) * dt * slow;
      if (Math.abs(g.x - this.px) < 9 && Math.abs(g.y - this.py) < 10) {
        this.bugs.splice(i, 1);
        this.damage();
        continue;
      }
      // Code bullets squash bugs too.
      const hitBy = this.bullets.findIndex(b => Math.abs(b.x - g.x) < 8 && Math.abs(b.y - g.y) < 6);
      if (hitBy >= 0) { this.bullets.splice(hitBy, 1); this.bugs.splice(i, 1); this.burst(g.x, g.y, '#d4ff3a', 6, 50); continue; }
      if (g.x < -8 || g.y < 10 || g.y > GH + 8) this.bugs.splice(i, 1);
    }

    this.updateSparks(dt);
    this.flash = Math.max(0, this.flash - dt);
    this.shake = Math.max(0, this.shake - dt);

    if (this.mode === 'play' && this.bossHp <= 0) {
      this.mode = 'won';
      this.bugs = [];
      this.laser = null;
      for (let k = 0; k < 6; k++) this.burst(bx + (Math.random() - 0.5) * 50, this.bossY + 27 + (Math.random() - 0.5) * 40, k % 2 ? '#9b5cff' : '#e6d4ff', 26, 110);
      this.emit({ type: 'win', seconds: this.playTime });
    }
  }

  private damage() {
    if (this.invuln > 0) return;
    if (this.effects.shield) { this.effects.shield = false; this.invuln = 0.8; this.burst(this.px, this.py, '#ff6b7d', 14, 60); return; }
    if (this.mode === 'demo') { this.invuln = 1; return; }
    this.hearts -= 1;
    this.invuln = 1.3;
    this.shake = 0.25;
    this.burst(this.px, this.py, '#ff4d8a', 16, 70);
    this.emit({ type: 'hit' });
    if (this.hearts <= 0) { this.mode = 'lost'; this.bugs = []; this.laser = null; this.emit({ type: 'lose' }); }
  }

  private updateSparks(dt: number) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 60 * dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
  }

  draw() {
    const c = this.ctx;
    const t = this.time;
    c.save();
    if (this.shake > 0) c.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 3));
    // Background: deep purple with a pixel starfield and a beat pulse in slow-mo.
    c.fillStyle = this.effects.slow > 0 && Math.sin(t * 12) > 0.6 ? '#1d0c38' : '#12071f';
    c.fillRect(-4, -4, GW + 8, GH + 8);
    c.fillStyle = '#2a1450';
    for (let i = 0; i < 40; i++) {
      const x = (i * 53 + Math.floor(t * (8 + (i % 3) * 6))) % GW;
      const y = (i * 29) % (FLOOR - 20) + 14;
      c.fillRect(GW - x, y, 1, 1);
    }
    // Floor tiles, like the art.
    for (let x = 0; x < GW; x += 12) {
      c.fillStyle = (x / 12) % 2 ? '#4b2386' : '#3a1a6b';
      c.fillRect(x - ((t * 20) % 12), FLOOR, 11, 5);
      c.fillStyle = '#24104a';
      c.fillRect(x - ((t * 20) % 12), FLOOR + 6, 11, 8);
    }

    // Laser warning / beam ("DEADLINE")
    if (this.laser) {
      if (this.laser.t < 0.85) {
        c.fillStyle = Math.floor(this.laser.t * 12) % 2 ? '#ff4d8a' : '#ff4d8a55';
        for (let x = 0; x < GW; x += 6) c.fillRect(x, Math.round(this.laser.y), 3, 1);
        c.font = '7px "Pixelify Sans", monospace';
        c.fillText('DEADLINE', 112, Math.round(this.laser.y) - 3);
      } else {
        c.fillStyle = '#ff4d8a';
        c.fillRect(0, Math.round(this.laser.y) - 3, GW, 6);
        c.fillStyle = '#ffd6e6';
        c.fillRect(0, Math.round(this.laser.y) - 1, GW, 2);
      }
    }

    // Boss
    if (this.mode !== 'won') {
      const img = this.flash > 0 ? this.bossFlash : this.boss;
      c.drawImage(img, 169, Math.round(this.bossY), 66, 54);
    }

    // Tokens: little project cartridges.
    for (const token of this.tokens) {
      const p = POWERUPS[token.index];
      const x = Math.round(token.x) - 5;
      const y = Math.round(token.y) - 6;
      c.fillStyle = '#0b0614'; c.fillRect(x - 1, y - 1, 12, 14);
      c.fillStyle = p.color; c.fillRect(x, y, 10, 12);
      c.fillStyle = '#0b0614'; c.fillRect(x + 2, y + 2, 6, 5);
      c.fillStyle = p.color;
      c.font = '7px "Pixelify Sans", monospace';
      c.fillText(p.glyph, x + 3, y + 7);
      if (Math.floor(t * 6) % 2) { c.fillStyle = '#ffffff'; c.fillRect(x + 1, y + 1, 1, 1); }
    }

    // Bugs
    for (const g of this.bugs) c.drawImage(this.bug, Math.round(g.x) - 7, Math.round(g.y) - 5, 14, 10);

    // Bullets: little lime code dashes
    c.fillStyle = '#d4ff3a';
    for (const b of this.bullets) { const x = Math.round(b.x); const y = Math.round(b.y); c.fillRect(x, y - 2, 1, 1); c.fillRect(x - 1, y - 1, 1, 1); c.fillRect(x, y, 1, 1); c.fillRect(x + 2, y - 2, 1, 3); c.fillRect(x + 4, y - 2, 1, 1); c.fillRect(x + 5, y - 1, 1, 1); c.fillRect(x + 4, y, 1, 1); }

    // Hero
    if (!(this.invuln > 0 && Math.floor(t * 16) % 2) && this.mode !== 'lost') {
      c.drawImage(this.hero, Math.round(this.px) - 10, Math.round(this.py) - 12, 20, 24);
      if (this.effects.shield) {
        c.strokeStyle = '#ff6b7d';
        c.beginPath(); c.arc(Math.round(this.px), Math.round(this.py), 15, 0, Math.PI * 2); c.stroke();
      }
    }

    // Sparks
    for (const s of this.sparks) { c.fillStyle = s.color; c.fillRect(Math.round(s.x), Math.round(s.y), 1, 1); }

    // HUD: hearts and boss bar, like the cabinet art.
    for (let i = 0; i < 3; i++) {
      c.fillStyle = i < this.hearts ? '#ff4d8a' : '#3a1a4a';
      const x = 6 + i * 9;
      c.fillRect(x, 16, 3, 2); c.fillRect(x + 4, 16, 3, 2); c.fillRect(x, 18, 7, 2); c.fillRect(x + 1, 20, 5, 1); c.fillRect(x + 2, 21, 3, 1); c.fillRect(x + 3, 22, 1, 1);
    }
    c.fillStyle = '#d4ff3a';
    c.font = '7px "Pixelify Sans", monospace';
    c.fillText('FINAL SEMESTER', 6, 10);
    c.fillStyle = '#2a1450'; c.fillRect(68, 5, 120, 5);
    c.fillStyle = '#d4ff3a'; c.fillRect(68, 5, Math.round(120 * this.bossHp / this.bossMax), 5);
    c.fillStyle = '#0b0614'; for (let x = 68; x < 188; x += 6) c.fillRect(x, 5, 1, 5);
    let fx = 196;
    for (const [key, color, label] of [['spread', '#d4ff3a', 'G'], ['rapid', '#86efbe', 'C'], ['shield', '#ff6b7d', '+'], ['slow', '#ffb78e', '♪']] as const) {
      const on = key === 'shield' ? this.effects.shield : this.effects[key] > 0;
      if (!on) continue;
      c.fillStyle = color; c.fillRect(fx, 3, 9, 9);
      c.fillStyle = '#0b0614'; c.fillText(label, fx + 2, 10);
      fx += 11;
    }
    if (this.mode === 'demo' && Math.floor(t * 2) % 2) {
      c.fillStyle = '#ffffff';
      c.fillText('INSERT COIN', 104, 34);
    }
    c.restore();
  }
}
