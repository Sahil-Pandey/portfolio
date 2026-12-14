/*
 * Real-time sound design for the Ignition intro — all synthesized, no files.
 * Drone bed and data blips while the board powers up, whooshes for each falling note,
 * thuds and sizzle on landing, zaps when fire reaches the die, a riser into the overload,
 * a sub boom, metallic title slams, a chime on ready, and a blade "shing" on Enter.
 */
const OVERLOAD = 3.1;

export class IntroSfx {
  private readonly ctx: AudioContext;
  private readonly out: GainNode;
  private readonly verb: ConvolverNode;
  private readonly noise: AudioBuffer;
  private offset = 0; // ctx.currentTime − engine time
  private started = false;
  private crackle?: GainNode;
  private lastLand = 0;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    comp.connect(ctx.destination);
    this.out = ctx.createGain();
    this.out.gain.value = 0.8;
    this.out.connect(comp);
    this.verb = ctx.createConvolver();
    this.verb.buffer = this.impulse(2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.42;
    this.verb.connect(wet).connect(this.out);
    this.noise = this.makeNoise(2);
  }

  get isStarted() { return this.started; }

  /** Begin the score-less sound bed in sync with the engine clock. */
  start(engineTime: number) {
    if (this.started) return;
    this.started = true;
    this.offset = this.ctx.currentTime - engineTime;
    const at = (t: number) => this.offset + t;
    const now = this.ctx.currentTime;

    if (engineTime < OVERLOAD - 0.2) {
      // drone bed, opening up toward the overload, then cut dead for the hit
      const bed = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 3;
      lp.frequency.setValueAtTime(130, now);
      lp.frequency.exponentialRampToValueAtTime(1100, at(OVERLOAD - 0.05));
      bed.gain.setValueAtTime(0, now);
      bed.gain.linearRampToValueAtTime(0.2, now + 1.4);
      bed.gain.linearRampToValueAtTime(0.3, at(OVERLOAD - 0.06));
      bed.gain.linearRampToValueAtTime(0, at(OVERLOAD));
      lp.connect(bed); this.send(bed, 0.4);
      for (const [type, freq] of [['sawtooth', 55], ['sawtooth', 55.35], ['sawtooth', 82.6], ['sine', 36.7]] as const) {
        const o = this.ctx.createOscillator();
        o.type = type; o.frequency.value = freq;
        const g = this.ctx.createGain(); g.gain.value = type === 'sine' ? 0.9 : 0.32;
        o.connect(g).connect(lp);
        o.start(now); o.stop(at(OVERLOAD) + 0.05);
      }
      // power-up data blips as the traces draw in
      for (let i = 0; i < 16; i++) {
        const t = 0.08 + i * 0.06 + Math.random() * 0.03;
        if (t < engineTime) continue;
        this.blip(at(t), 1300 + Math.random() * 1700, (Math.random() - 0.5) * 1.6);
      }
      // riser into the overload
      const rStart = Math.max(engineTime, 2.15);
      if (rStart < OVERLOAD) this.riser(at(rStart), at(OVERLOAD));
    }

    // fire crackle, swelling while notes burn
    const src = this.ctx.createBufferSource();
    src.buffer = this.makeCrackle(3);
    src.loop = true;
    const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    this.crackle = this.ctx.createGain();
    const c = this.crackle.gain;
    c.setValueAtTime(0, now);
    c.linearRampToValueAtTime(engineTime < 2 ? 0.55 : 0.4, Math.max(now + 0.4, at(1.6)));
    c.linearRampToValueAtTime(0.8, Math.max(now + 0.5, at(OVERLOAD - 0.1)));
    c.linearRampToValueAtTime(0.28, Math.max(now + 0.6, at(OVERLOAD + 1.2)));
    src.connect(hp).connect(this.crackle);
    this.send(this.crackle, 0.15);
    src.start(now);

    if (engineTime >= OVERLOAD) this.pad(now + 0.05);
  }

  note(pan: number, hero: boolean) {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const dur = hero ? 1.1 : 0.85;
    const src = this.noiseSource(t, dur + 0.1);
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(hero ? 3200 : 2600, t);
    bp.frequency.exponentialRampToValueAtTime(hero ? 260 : 380, t + dur);
    const g = this.env(t, hero ? 0.5 : 0.16, dur * 0.65, dur * 0.35);
    src.connect(bp).connect(g);
    this.send(this.pan(g, pan), hero ? 0.35 : 0.2);
    if (hero) { // low "fwoomp" of flame passing the lens
      const o = this.osc('sine', 120, t);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.7);
      const og = this.env(t + 0.25, 0.35, 0.3, 0.5);
      o.connect(og); this.send(this.pan(og, pan * 0.5), 0.2);
      o.stop(t + 1.2);
    }
  }

  land(pan: number) {
    if (!this.started) return;
    const t = Math.max(this.ctx.currentTime, this.lastLand + 0.04);
    this.lastLand = t;
    const p = this.pan(this.ctx.createGain(), pan * 0.8);
    this.send(p, 0.3);
    const o = this.osc('sine', 140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.2);
    o.connect(this.env(t, 0.55, 0.004, 0.32)).connect(p);
    o.stop(t + 0.5);
    const n = this.noiseSource(t, 0.7);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
    n.connect(lp).connect(this.env(t, 0.32, 0.002, 0.1)).connect(p);
    const n2 = this.noiseSource(t, 0.8);
    const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3800;
    n2.connect(hp).connect(this.env(t + 0.02, 0.09, 0.05, 0.6)).connect(p);
  }

  arrive() {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const o = this.osc('sawtooth', 240, t);
    o.frequency.exponentialRampToValueAtTime(1700, t + 0.13);
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 3;
    const g = this.env(t, 0.09, 0.01, 0.18);
    o.connect(bp).connect(g);
    this.send(g, 0.35);
    o.stop(t + 0.3);
  }

  overload() {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    // crack
    const c = this.noiseSource(t, 0.2);
    const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
    const cg = this.env(t, 0.8, 0.001, 0.07); c.connect(hp).connect(cg); this.send(cg, 0.5);
    // sub boom
    const o = this.osc('sine', 86, t);
    o.frequency.exponentialRampToValueAtTime(26, t + 1.9);
    const og = this.env(t, 1.0, 0.006, 2.4); o.connect(og); this.send(og, 0.25);
    o.stop(t + 3.2);
    // debris body
    const n = this.noiseSource(t, 2.2);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8;
    lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(140, t + 1.6);
    const ng = this.env(t, 0.55, 0.004, 1.5); n.connect(lp).connect(ng); this.send(ng, 0.7);
    this.pad(t + 0.45);
  }

  slam(strength = 1) {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const o = this.osc('sine', 72, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.25);
    const og = this.env(t, 0.6 * strength, 0.003, 0.42); o.connect(og); this.send(og, 0.2);
    o.stop(t + 0.8);
    [[196, 0.11, 1.1], [541, 0.07, 0.75], [1058, 0.05, 0.5], [1734, 0.035, 0.32], [2610, 0.02, 0.2]].forEach(([f, a, d]) => {
      const p = this.osc('sine', f * (strength < 1 ? 1.12 : 1), t);
      const g = this.env(t, a * strength, 0.002, d); p.connect(g); this.send(g, 0.55);
      p.stop(t + d * 4);
    });
    const n = this.noiseSource(t, 0.12);
    const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
    const ng = this.env(t, 0.3 * strength, 0.001, 0.035); n.connect(hp).connect(ng); this.send(ng, 0.3);
  }

  ready() {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    [[659.3, 0], [987.8, 0.09], [1318.5, 0.18]].forEach(([f, d]) => {
      const o = this.osc('sine', f, t + d);
      const g = this.env(t + d, 0.05, 0.01, 1.5); o.connect(g); this.send(g, 0.7);
      o.stop(t + d + 3);
    });
  }

  hover() {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const o = this.osc('triangle', 1500, t);
    const g = this.env(t, 0.035, 0.002, 0.05); o.connect(g); this.send(g, 0.2);
    o.stop(t + 0.15);
  }

  slash() {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const n = this.noiseSource(t, 0.8);
    const hp = this.ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.Q.value = 0.9;
    hp.frequency.setValueAtTime(700, t); hp.frequency.exponentialRampToValueAtTime(9000, t + 0.32);
    const g = this.env(t, 0.42, 0.12, 0.35); n.connect(hp).connect(g); this.send(g, 0.4);
    [2217, 3322, 4980].forEach((f, i) => {
      const o = this.osc('sine', f, t + 0.1);
      const og = this.env(t + 0.1, 0.03 / (i + 1), 0.002, 0.7); o.connect(og); this.send(og, 0.8);
      o.stop(t + 1.5);
    });
  }

  fadeOut(seconds = 1.8) {
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.linearRampToValueAtTime(0, t + seconds);
    setTimeout(() => { try { this.out.disconnect(); } catch { /* gone */ } }, (seconds + 0.5) * 1000);
  }

  /* ---------- building blocks ---------- */

  private send(node: AudioNode, wet: number) {
    node.connect(this.out);
    if (wet > 0) {
      const g = this.ctx.createGain(); g.gain.value = wet;
      node.connect(g).connect(this.verb);
    }
  }

  private pan(node: AudioNode, pan: number) {
    if (!this.ctx.createStereoPanner) return node;
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(p);
    return p;
  }

  private osc(type: OscillatorType, freq: number, t: number) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    o.start(t);
    return o;
  }

  /** Gain node with attack → exponential decay. */
  private env(t: number, peak: number, attack: number, decay: number) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay * 3);
    return g;
  }

  private noiseSource(t: number, dur: number) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.start(t, Math.random() * 1.4, Math.min(dur, 2));
    return s;
  }

  private blip(t: number, freq: number, pan: number) {
    const o = this.osc('sine', freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.03);
    const g = this.env(t, 0.045, 0.002, 0.025);
    o.connect(g);
    this.send(this.pan(g, pan), 0.4);
    o.stop(t + 0.15);
  }

  private riser(t0: number, t1: number) {
    const n = this.ctx.createBufferSource();
    n.buffer = this.noise; n.loop = true;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2;
    bp.frequency.setValueAtTime(300, t0); bp.frequency.exponentialRampToValueAtTime(6000, t1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.32, t1 - 0.02); g.gain.linearRampToValueAtTime(0, t1);
    n.connect(bp).connect(g); this.send(g, 0.3);
    n.start(t0); n.stop(t1 + 0.05);
    const o = this.osc('sawtooth', 160, t0);
    o.frequency.exponentialRampToValueAtTime(980, t1);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(0.06, t1 - 0.02); og.gain.linearRampToValueAtTime(0, t1);
    o.connect(lp).connect(og); this.send(og, 0.3);
    o.stop(t1 + 0.05);
  }

  /** Warm D-minor shimmer after the overload, under the title. */
  private pad(t: number) {
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11, t + 0.9); g.gain.linearRampToValueAtTime(0.07, t + 4); g.gain.linearRampToValueAtTime(0.05, t + 12);
    lp.connect(g); this.send(g, 0.6);
    for (const f of [73.4, 146.8, 220, 293.7, 349.2, 440]) {
      for (const d of [-5, 5]) {
        const o = this.osc(f < 100 ? 'sine' : 'sawtooth', f, t);
        o.detune.value = d;
        const og = this.ctx.createGain(); og.gain.value = f < 100 ? 0.5 : 0.06;
        o.connect(og).connect(lp);
        o.stop(t + 30);
      }
    }
  }

  private makeNoise(seconds: number) {
    const b = this.ctx.createBuffer(1, Math.round(seconds * this.ctx.sampleRate), this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  private makeCrackle(seconds: number) {
    const sr = this.ctx.sampleRate;
    const b = this.ctx.createBuffer(2, Math.round(seconds * sr), sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < d.length; i++) {
        if (Math.random() < 0.0011) {
          const amp = Math.pow(Math.random(), 2.2) * 0.9;
          const len = 30 + Math.random() * 160;
          for (let k = 0; k < len && i + k < d.length; k++) d[i + k] += (Math.random() * 2 - 1) * amp * Math.exp(-k / (len * 0.25));
        }
        d[i] += (Math.random() * 2 - 1) * 0.012; // faint roar
      }
    }
    return b;
  }

  private impulse(seconds: number) {
    const sr = this.ctx.sampleRate;
    const b = this.ctx.createBuffer(2, Math.round(seconds * sr), sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2);
    }
    return b;
  }
}

