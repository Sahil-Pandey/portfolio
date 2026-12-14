import type { GameStore } from '../game-store';
import { BlazeEffects } from './effects';
import type { FireRenderer } from './fireRenderer';
import { addFloorFuel, addFuelBlob } from './fuel';
import { RackHall } from './racks';
import { blazeLines, blazeServices } from './services';
import { afterIntro } from '../afterIntro';
import { afterTrack, glideTo } from '../glide';

type Phase = 'waiting' | 'armed' | 'demo' | 'play' | 'resolving' | 'resolved';

// Firefighter sprite geometry (pixels in the 460×870 source image).
const SPRITE = { w: 460, h: 870, pivot: { x: 105, y: 330 }, tip: { x: 18, y: 285 } };
const BASE_ANGLE = Math.atan2(SPRITE.tip.y - SPRITE.pivot.y, SPRITE.tip.x - SPRITE.pivot.x);
const ARM_MIN = -28 * Math.PI / 180;
const ARM_MAX = 34 * Math.PI / 180;

const DRAIN = 42;          // health per second at the centre of the spray
const DEMO_DRAIN = 110;
const REGROW = 5;          // health per second, after 2 s untouched
const DEMO_DELAY = 14000;  // ms of idling before the firefighter plays it himself

function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return String(Math.floor(whole / 60)).padStart(2, '0') + ':' + String(whole % 60).padStart(2, '0');
}

export function connectBlaze(root: HTMLElement, store: GameStore) {
  const found = root.querySelector<HTMLElement>('[data-blaze]');
  if (!found) return () => {};
  const track: HTMLElement = found;
  const section = track.closest<HTMLElement>('#ebay')!;
  const stage = track.querySelector<HTMLElement>('[data-blaze-stage]')!;
  const plateCanvas = track.querySelector<HTMLCanvasElement>('[data-blaze-plate]')!;
  const fireCanvas = track.querySelector<HTMLCanvasElement>('[data-blaze-fire]')!;
  const fxCanvas = track.querySelector<HTMLCanvasElement>('[data-blaze-fx]')!;
  const hotspotEls = [...track.querySelectorAll<HTMLButtonElement>('[data-hotspot]')];
  const hero = track.querySelector<HTMLElement>('[data-blaze-hero]')!;
  const arm = hero.querySelector<HTMLElement>('.bz-arm')!;
  const body = hero.querySelector<HTMLImageElement>('.bz-body')!;
  const bubble = track.querySelector<HTMLElement>('[data-blaze-bubble]')!;
  const restoredLabel = track.querySelector<HTMLElement>('[data-blaze-restored]')!;
  const timerLabel = track.querySelector<HTMLElement>('[data-blaze-timer]')!;
  const log = track.querySelector<HTMLOListElement>('[data-blaze-log]')!;
  const stamp = track.querySelector<HTMLElement>('[data-blaze-stamp]')!;
  const mttr = track.querySelector<HTMLElement>('[data-blaze-mttr]')!;
  const instrument = section.querySelector<HTMLElement>('[data-instrument]');
  const startButton = track.querySelector<HTMLButtonElement>('[data-blaze-start]');
  const continueButton = track.querySelector<HTMLButtonElement>('[data-blaze-continue]');
  const hint = track.querySelector<HTMLElement>('[data-blaze-hint]');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const header = root.querySelector<HTMLElement>('.site-header');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compactQuery = matchMedia('(max-width: 767px)');
  const scope = new AbortController();
  const on = { signal: scope.signal };

  const hall = new RackHall(plateCanvas);
  let fire: FireRenderer | null = null;
  let effects: BlazeEffects | null = null;

  let compact = compactQuery.matches;
  let count = compact ? 3 : blazeServices.length;
  let health: number[] = [];
  let restoredAt: number[] = [];
  let lastHit: number[] = [];
  let phase: Phase = 'waiting';
  let armedAt = 0;
  let startedAt = 0;
  let resolvedAt = 0;
  let sweep = 0;
  let demoIndex = 0;
  let demoTarget = { x: 0, y: 0 };
  let pointer: { x: number; y: number } | null = null;
  let pointerDown = false;
  let keySpray: number | null = null;
  let tapTarget: number | null = null; // rack being hosed after a tap/click, until it's out
  let fKey = false;
  let wasSpraying = false;
  let visible = false;
  let raf = 0;
  let last = 0;
  let lastPaint = -1;
  let size = { w: 1, h: 1 };
  let slowFrames = 0;
  let quality = 1;
  let staticMode = false;
  let restored = 0;
  let audio: { ctx: AudioContext; gain: GainNode } | null = null;
  let framesMode = false;
  let loading = false;

  const isStatic = () => reduced.matches || store.getState().recruiter;

  // ---------- layout ----------
  function hotspotPoint(i: number) {
    const slot = hall.front[i];
    if (!slot) return { x: 0, y: 0 };
    return { x: slot.x + slot.w / 2, y: slot.y + slot.h * 0.55 };
  }

  function layout() {
    compact = compactQuery.matches;
    const nextCount = compact ? 3 : blazeServices.length;
    if (nextCount !== count || !health.length) {
      count = nextCount;
      reset();
    }
    const rect = stage.getBoundingClientRect();
    size = { w: Math.max(1, rect.width), h: Math.max(1, rect.height) };
    hall.layout(size.w, size.h, count, compact);
    hotspotEls.forEach((el, i) => {
      el.hidden = i >= count;
      const slot = hall.front[i];
      if (!slot) return;
      el.style.left = (slot.x + slot.w / 2) + 'px';
      el.style.top = slot.y + 'px';
      el.style.width = slot.w + 'px';
      el.style.height = slot.h + 'px';
    });
    const ratio = Math.min(devicePixelRatio || 1, 1) * quality * (compact ? 0.75 : 1);
    fire?.setSize(size.w, size.h, ratio);
    effects?.setSize(size.w, size.h, Math.min(devicePixelRatio || 1, 1.5));
    lastPaint = -1;
    paintPlate(performance.now() / 1000, true);
  }

  function reset() {
    health = Array.from({ length: count }, (_, i) => 100 - (i % 2) * 8);
    restoredAt = Array(count).fill(-1);
    lastHit = Array(count).fill(0);
    restored = 0;
    hotspotEls.forEach(el => { el.dataset.state = 'burning'; el.style.setProperty('--health', '1'); });
  }

  function paintPlate(time: number, force = false) {
    if (!force && time - lastPaint < 1 / 8) return;
    lastPaint = time;
    const mode = phase === 'resolved' || staticMode ? 'resolved' : phase === 'waiting' ? 'alarm' : 'live';
    hall.paint(time, mode, health, restoredAt, sweep);
    fire?.backdropChanged();
  }

  // ---------- dialogue, HUD ----------
  function say(line: string) {
    if (bubble.textContent !== line) {
      bubble.textContent = line;
      bubble.classList.remove('is-new');
      void bubble.offsetWidth;
      bubble.classList.add('is-new');
    }
  }

  function setPose(pose: string) {
    if (hero.dataset.pose === pose) return;
    hero.dataset.pose = pose;
    hero.classList.remove('is-squash');
    void hero.offsetWidth;
    hero.classList.add('is-squash');
    if (framesMode) updateFrame();
  }

  function step(index: number) {
    instrument?.dispatchEvent(new CustomEvent('instrumentstep', { detail: index }));
  }

  function restore(i: number, time: number) {
    restoredAt[i] = time;
    restored += 1;
    const el = hotspotEls[i];
    el.dataset.state = 'restored';
    el.querySelector('[data-latency]')!.textContent = blazeServices[i].baseline + 'ms';
    const p = hotspotPoint(i);
    effects?.burst(p.x, p.y - size.h * 0.05, compact ? 10 : 18);
    const entry = document.createElement('li');
    entry.textContent = clock(time - startedAt) + ' ' + blazeServices[i].id + ' · mitigated';
    log.prepend(entry);
    restoredLabel.textContent = restored + '/' + count;
    stage.classList.remove('is-pulse');
    void stage.offsetWidth;
    stage.classList.add('is-pulse');
    if (restored === 2) step(1);
    if (restored === count - 1) say(blazeLines.last);
    else if (restored < count) say(blazeLines.mid);
    if (restored === count) win(time);
  }

  function win(time: number) {
    phase = 'resolved';
    resolvedAt = time;
    const seconds = Math.max(0, time - startedAt);
    mttr.textContent = clock(seconds);
    stamp.hidden = false;
    stage.dataset.phase = 'resolved';
    step(2);
    setPose('victory');
    say(blazeLines.win);
    store.getState().visit('firefighter');
    stopHiss();
    tapTarget = null;
    if (continueButton) continueButton.hidden = false;
  }

  // ---------- input ----------
  function localPoint(event: PointerEvent) {
    const rect = stage.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function takeControl() {
    if (phase === 'armed' || phase === 'demo' || phase === 'waiting') {
      if (!startedAt) startedAt = performance.now() / 1000;
      phase = 'play';
      stage.dataset.phase = 'play';
      if (restored === 0) say(finePointer.matches ? blazeLines.armedMouse : blazeLines.armed);
      if (hint) hint.textContent = finePointer.matches ? 'Hold to spray · or click a rack · Tab + Enter works too' : 'Tap a burning rack to spray it · swipe to scroll';
    }
  }

  stage.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return; // touch: swipes scroll the page, taps go to the racks
    pointer = localPoint(event);
  }, on);
  stage.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse') return;
    if ((event.target as HTMLElement).closest('a, button, .bz-caption')) return;
    if (phase === 'resolved' || staticMode) return;
    pointer = localPoint(event);
    pointerDown = true;
    takeControl();
    stage.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }, on);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    stage.addEventListener(name, () => { pointerDown = false; }, on);
  }
  stage.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse' && !pointerDown) pointer = null; }, on);

  hotspotEls.forEach((el, i) => {
    el.addEventListener('keydown', event => {
      if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
        event.preventDefault();
        if (phase === 'resolved' || staticMode) return;
        takeControl();
        keySpray = i;
      }
    }, on);
    el.addEventListener('keyup', event => { if (event.key === 'Enter' || event.key === ' ') keySpray = null; }, on);
    el.addEventListener('blur', () => { if (keySpray === i) keySpray = null; }, on);
    el.addEventListener('click', event => {
      event.preventDefault();
      if (phase === 'resolved' || staticMode || health[i] <= 0) return;
      takeControl();
      tapTarget = i; // the firefighter keeps the water on this rack until it's out
    }, on);
  });
  startButton?.addEventListener('click', () => {
    if (phase === 'resolved' || staticMode) return;
    takeControl();
    setPose('ready');
  }, on);
  continueButton?.addEventListener('click', () => glideTo(afterTrack(track, header?.offsetHeight ?? 0)), on);

  document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'f' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (!visible || staticMode || phase === 'resolved') return;
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    takeControl();
    fKey = true;
  }, on);
  document.addEventListener('keyup', event => { if (event.key.toLowerCase() === 'f') fKey = false; }, on);

  // ---------- puppet ----------
  function heroGeometry() {
    const rect = body.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const scale = rect.height / SPRITE.h;
    return {
      pivot: { x: rect.left - stageRect.left + SPRITE.pivot.x * scale, y: rect.top - stageRect.top + SPRITE.pivot.y * scale },
      length: Math.hypot(SPRITE.tip.x - SPRITE.pivot.x, SPRITE.tip.y - SPRITE.pivot.y) * scale,
    };
  }

  let armAngle = 0;
  function aimAt(target: { x: number; y: number } | null, dt: number, forced?: number) {
    const g = heroGeometry();
    let goal = 0;
    if (forced !== undefined) goal = forced;
    else if (target) {
      const want = Math.atan2(target.y - g.pivot.y, target.x - g.pivot.x);
      let delta = want - BASE_ANGLE;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      goal = Math.min(ARM_MAX, Math.max(ARM_MIN, delta));
    }
    armAngle += (goal - armAngle) * Math.min(1, dt * 14);
    arm.style.transform = `rotate(${armAngle}rad)`;
    hero.style.setProperty('--lean', (armAngle * 0.06) + 'rad');
    const a = BASE_ANGLE + armAngle;
    return { x: g.pivot.x + Math.cos(a) * g.length, y: g.pivot.y + Math.sin(a) * g.length };
  }

  // Optional pose frames (Appendix A). Opt in by adding data-pose-frames to the hero element
  // once /public/figures/firefighter/{idle,ready,aim-low,aim-mid,aim-high,victory}.png exist.
  const frameNames = ['idle', 'ready', 'aim-low', 'aim-mid', 'aim-high', 'victory'] as const;
  if (hero.hasAttribute('data-pose-frames')) {
    framesMode = true;
    hero.dataset.frames = '';
    frameNames.forEach(name => { const img = new Image(); img.src = '/figures/firefighter/' + name + '.png'; });
  }
  function updateFrame() {
    if (!framesMode) return;
    const pose = hero.dataset.pose;
    let name: string = pose === 'victory' ? 'victory' : pose === 'idle' ? 'idle' : 'ready';
    if (pose === 'spray') name = armAngle < -0.12 ? 'aim-high' : armAngle > 0.16 ? 'aim-low' : 'aim-mid';
    const src = '/figures/firefighter/' + name + '.png';
    if (!body.src.endsWith(src)) body.src = src;
  }

  // ---------- audio ----------
  function startHiss() {
    if (!store.getState().sound || typeof AudioContext === 'undefined') return;
    try {
      if (!audio) {
        const ctx = new AudioContext();
        const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 3200;
        filter.Q.value = 0.7;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        source.connect(filter).connect(gain).connect(ctx.destination);
        source.start();
        audio = { ctx, gain };
      }
      void audio.ctx.resume();
      audio.gain.gain.setTargetAtTime(0.05, audio.ctx.currentTime, 0.04);
    } catch { /* sound is optional */ }
  }
  function stopHiss() {
    if (audio) audio.gain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.06);
  }

  // ---------- frame ----------
  function scrollProgress() {
    const top = header?.offsetHeight ?? 0;
    const rect = track.getBoundingClientRect();
    const range = track.offsetHeight - stage.offsetHeight;
    return range > 10 ? (top - rect.top) / range : 0;
  }

  function frame(now: number) {
    raf = 0;
    if (!visible || staticMode || document.hidden) return;
    raf = requestAnimationFrame(frame);
    const time = now / 1000;
    const dt = Math.min(0.05, last ? time - last : 0.016);
    last = time;

    // Frame-time guard: drop resolution once if the GPU struggles.
    if (dt > 0.024) slowFrames += 1; else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames > 40 && quality > 0.7) {
      quality = 0.7;
      slowFrames = 0;
      if (fire) fire.uniforms.uBackLayer.value = 0;
      layout();
    }

    const progress = scrollProgress();
    if (phase === 'waiting' && progress > -0.02) {
      phase = 'armed';
      armedAt = now;
      stage.dataset.phase = 'armed';
      say(blazeLines.ready);
    }
    if (phase === 'armed' && now - armedAt > DEMO_DELAY) {
      phase = 'demo';
      startedAt = time;
      stage.dataset.phase = 'demo';
      say(blazeLines.demo);
    }
    if ((progress > 0.97 || track.getBoundingClientRect().bottom < (header?.offsetHeight ?? 0) + stage.offsetHeight * 0.5) &&
        phase !== 'resolved' && phase !== 'waiting') {
      if (!startedAt) startedAt = time;
      phase = 'resolving';
    }

    // Who is spraying where?
    let target: { x: number; y: number } | null = pointer;
    let spraying = false;
    let rate = DRAIN;
    if (phase === 'demo' || phase === 'resolving') {
      while (demoIndex < count && health[demoIndex] <= 0) demoIndex++;
      if (demoIndex < count) {
        const p = hotspotPoint(demoIndex);
        demoTarget.x += (p.x + Math.sin(time * 6) * size.w * 0.012 - demoTarget.x) * Math.min(1, dt * 12);
        demoTarget.y += (p.y + Math.cos(time * 5) * size.h * 0.02 - demoTarget.y) * Math.min(1, dt * 12);
        target = demoTarget;
        spraying = Math.hypot(demoTarget.x - p.x, demoTarget.y - p.y) < size.w * 0.06;
        rate = phase === 'resolving' ? 320 : DEMO_DRAIN;
      }
    } else if (phase === 'play') {
      if (tapTarget !== null && health[tapTarget] <= 0) tapTarget = null;
      if (tapTarget !== null && !pointerDown) {
        target = hotspotPoint(tapTarget);
        spraying = true;
        rate = DRAIN * 1.6; // a deliberate tap should feel decisive
      } else if (keySpray !== null && health[keySpray] > 0) {
        target = hotspotPoint(keySpray);
        spraying = true;
      } else if (pointerDown || fKey) {
        spraying = Boolean(pointer) || fKey;
        if (!pointer && fKey) {
          const next = health.findIndex(h => h > 0);
          target = next >= 0 ? hotspotPoint(next) : null;
        }
      }
    }
    if (phase === 'resolved') spraying = false;

    // Pose and nozzle.
    if (phase === 'resolved') setPose('victory');
    else if (spraying) setPose('spray');
    else if (phase === 'play' || phase === 'demo') setPose('ready');
    else setPose('idle');
    const nozzle = aimAt(phase === 'resolved' ? null : target, dt, phase === 'resolved' ? 0.62 : undefined);
    if (framesMode) updateFrame();

    if (spraying && !wasSpraying) {
      hero.classList.remove('is-recoil');
      stage.classList.remove('is-shake');
      void hero.offsetWidth;
      hero.classList.add('is-recoil');
      stage.classList.add('is-shake');
      if (phase === 'play') startHiss();
    }
    if (!spraying && wasSpraying) stopHiss();
    wasSpraying = spraying;

    // Extinguish.
    let quench = 0;
    if (spraying && target) {
      const radius = Math.min(size.w, size.h) * (compact ? 0.16 : 0.1);
      for (let i = 0; i < count; i++) {
        if (health[i] <= 0) continue;
        const p = hotspotPoint(i);
        const d = Math.hypot(target.x - p.x, target.y - p.y) / radius;
        if (d > 1) continue;
        const drained = rate * (1 - 0.6 * d * d) * dt;
        health[i] = Math.max(0, health[i] - drained);
        lastHit[i] = time;
        quench += drained / (rate * dt);
        if (health[i] <= 0) restore(i, time);
      }
    }
    for (let i = 0; i < count; i++) {
      if (phase === 'play' && health[i] > 0 && health[i] < 100 && time - lastHit[i] > 2) {
        health[i] = Math.min(100, health[i] + REGROW * dt);
      }
      const el = hotspotEls[i];
      el.style.setProperty('--health', (health[i] / 100).toFixed(3));
      if (health[i] > 0) {
        const latency = Math.round(blazeServices[i].baseline * 4 + health[i] * 9 + Math.sin(time * 3 + i) * 20);
        const label = el.querySelector('[data-latency]')!;
        const text = latency + 'ms';
        if (label.textContent !== text) label.textContent = text;
      }
    }
    if (phase === 'resolving' && restored === count) phase = 'resolved';
    if (phase === 'resolved') sweep = Math.min(1, (time - resolvedAt) / 1.2);
    if ((phase === 'play' || phase === 'demo' || phase === 'resolving') && startedAt) {
      const text = clock(time - startedAt);
      if (timerLabel.textContent !== text) timerLabel.textContent = text;
    }

    // Fuel: floor band scaled by remaining fire, plus one blob per burning rack.
    const remaining = health.slice(0, count).reduce((a, b) => a + b, 0) / (count * 100);
    if (fire) {
      const fuel = fire.fuel;
      fuel.fill(0);
      addFloorFuel(fuel, Math.min(1, remaining * 1.5), time, compact ? 0.09 : 0.1);
      for (let i = 0; i < count; i++) {
        if (health[i] <= 0) continue;
        const slot = hall.front[i];
        if (!slot) continue;
        const strength = Math.pow(health[i] / 100, 0.6);
        addFuelBlob(fuel, (slot.x + slot.w / 2) / size.w, 1 - (slot.y + slot.h * 0.62) / size.h, (slot.w / size.w) * 0.5, (slot.h / size.h) * 0.3, strength);
        addFuelBlob(fuel, (slot.x + slot.w / 2) / size.w, 1 - (slot.y + slot.h * 0.95) / size.h, (slot.w / size.w) * 0.7, 0.05, strength * 0.8);
      }
      fire.uniforms.uIntensity.value = 0.25 + 0.75 * Math.min(1, remaining * 3);
      hero.style.setProperty('--rim', (remaining * (0.75 + 0.25 * Math.sin(time * 17))).toFixed(3));
      paintPlate(time);
      fire.render(time);
    }

    if (effects) {
      const sources = [];
      for (let i = 0; i < count; i++) {
        if (health[i] > 0) { const p = hotspotPoint(i); sources.push({ x: p.x, y: p.y - size.h * 0.12, s: health[i] / 100 }); }
      }
      if (remaining > 0) sources.push({ x: size.w * (0.2 + 0.6 * Math.random()), y: size.h * 0.95, s: remaining * 1.5 });
      effects.step(dt, time, { active: spraying && Boolean(target), nozzle, target: target ?? nozzle, quench: Math.min(1, quench) },
        sources, pointer, compact ? 40 : 90);
    }
  }

  function start() {
    if (!raf && visible && !staticMode) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  // ---------- static (reduced motion / recruiter) ----------
  function applyMode() {
    const next = isStatic();
    staticMode = next;
    track.toggleAttribute('data-static', next);
    if (next) {
      cancelAnimationFrame(raf);
      raf = 0;
      stopHiss();
      for (let i = 0; i < count; i++) {
        health[i] = 0;
        hotspotEls[i].dataset.state = 'restored';
        hotspotEls[i].style.setProperty('--health', '0');
        hotspotEls[i].querySelector('[data-latency]')!.textContent = blazeServices[i].baseline + 'ms';
      }
      restoredLabel.textContent = count + '/' + count;
      stamp.hidden = false;
      mttr.textContent = '—';
      stage.dataset.phase = 'resolved';
      setPose('victory');
      say(blazeLines.win);
      fire?.dispose(); fire = null;
      effects?.clear(); effects = null;
      paintPlate(0, true);
      step(2);
      return;
    }
    if (!fire && !loading && near) {
      // three.js loads only when the visitor is about 1.5 screens away from the level.
      loading = true;
      void import('./fireRenderer').then(({ FireRenderer: Renderer }) => {
        loading = false;
        if (staticMode || scope.signal.aborted || fire) return;
        try {
          fire = new Renderer(fireCanvas, { backdrop: plateCanvas, lowPower: compact });
        } catch {
          fire = null; // No WebGL: the 2D plate stays visible and the game still works.
        }
        track.toggleAttribute('data-gl', Boolean(fire));
        layout();
      }).catch(() => { loading = false; });
    }
    track.toggleAttribute('data-gl', Boolean(fire));
    effects ??= new BlazeEffects(fxCanvas, compact);
    if (phase === 'resolved' && mttr.textContent === '—') {
      phase = 'waiting'; stamp.hidden = true; reset(); restoredLabel.textContent = '0/' + count; log.replaceChildren();
      startedAt = 0; sweep = 0; demoIndex = 0; stage.dataset.phase = 'waiting'; setPose('idle');
      tapTarget = null;
      if (continueButton) continueButton.hidden = true;
    }
    layout();
    start();
  }

  // Fetch the WebGL renderer ahead of arrival, not at page load (keeps first load light on mobile data).
  let near = false;
  const nearObserver = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !near) { near = true; nearObserver.disconnect(); if (!staticMode) applyMode(); }
  }, { rootMargin: '150% 0px' });
  afterIntro(() => nearObserver.observe(track), scope.signal);

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && staticMode) store.getState().visit('firefighter');
    if (visible) start();
    else { stopHiss(); pointerDown = false; }
  }, { threshold: 0.05 });
  observer.observe(stage);

  const resize = new ResizeObserver(() => layout());
  resize.observe(stage);
  const unsubscribe = store.subscribe((state, previous) => {
    if (state.recruiter !== previous.recruiter) applyMode();
    if (!state.sound) stopHiss();
  });
  reduced.addEventListener('change', applyMode, on);
  compactQuery.addEventListener('change', () => layout(), on);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); else stopHiss(); }, on);

  reset();
  restoredLabel.textContent = '0/' + count;
  applyMode();

  return () => {
    scope.abort();
    observer.disconnect();
    nearObserver.disconnect();
    resize.disconnect();
    unsubscribe();
    cancelAnimationFrame(raf);
    fire?.dispose();
    effects?.clear();
    if (audio) void audio.ctx.close().catch(() => {});
  };
}
