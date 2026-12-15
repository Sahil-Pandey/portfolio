import type { GameStore } from '../game-store';
import { siliconFrames } from '../silicon/runtime';
import { defects } from './circuit';
import type { InspectionScene, Rect } from './scene';
import { diveStops } from './stages';
import { fontStack } from '../fonts';
import { afterIntro } from '../afterIntro';
import { afterTrack, glideTo } from '../glide';

const DIVE_END = 0.33;      // share of the track used by the dive
const BLEND = 0.08;         // share of the bench used to shrink the macro view into place
const SCAN_SECONDS = 2.2;

function timecode(ms: number) {
  const frames = Math.floor(ms * 0.024);
  return [Math.floor(frames / 86400), Math.floor(frames / 1440) % 60, Math.floor(frames / 24) % 60, frames % 24]
    .map(value => String(value).padStart(2, '0')).join(':');
}

export function connectInspection(root: HTMLElement, store: GameStore) {
  const found = root.querySelector<HTMLElement>('[data-inspect]');
  if (!found) return () => {};
  const track: HTMLElement = found;
  const section = track.closest<HTMLElement>('#intel')!;
  const experience = track.closest<HTMLElement>('.experience') ?? root;
  const stage = track.querySelector<HTMLElement>('[data-inspect-stage]')!;
  const canvas = track.querySelector<HTMLCanvasElement>('[data-inspect-canvas]')!;
  const overlay = track.querySelector<HTMLCanvasElement>('[data-inspect-overlay]')!;
  const readout = track.querySelector<HTMLElement>('[data-inspect-readout]')!;
  const railButtons = [...track.querySelectorAll<HTMLButtonElement>('[data-jump]')];
  const bench = track.querySelector<HTMLElement>('[data-inspect-bench]')!;
  const macroEl = track.querySelector<HTMLElement>('[data-inspect-macro]')!;
  const screens = [...track.querySelectorAll<HTMLElement>('[data-screen]')];
  const monitorStates = [...track.querySelectorAll<HTMLElement>('[data-monitor-state]')];
  const timecodes = [...track.querySelectorAll<HTMLElement>('[data-timecode]')];
  const stageButtons = [...track.querySelectorAll<HTMLButtonElement>('[data-stage]')];
  const result = track.querySelector<HTMLElement>('[data-inspect-result]')!;
  const metric = track.querySelector<HTMLElement>('[data-inspect-metric]')!;
  const addressBar = track.querySelector<HTMLElement>('[data-address-bar]')!;
  const address = track.querySelector<HTMLElement>('[data-address]')!;
  const addressLog = track.querySelector<HTMLElement>('[data-address-log]')!;
  const overclock = track.querySelector<HTMLButtonElement>('[data-inspect-overclock]')!;
  const clockLabel = track.querySelector<HTMLElement>('[data-inspect-clock]')!;
  const header = root.querySelector<HTMLElement>('.site-header');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compactQuery = matchMedia('(max-width: 767px)');
  const shortViewport = matchMedia('(max-height: 480px)');
  const scope = new AbortController();
  const on = { signal: scope.signal };
  const octx = overlay.getContext('2d')!;

  let scene: InspectionScene | null = null;
  let loading = false;
  let sceneUnavailable = false;
  let visible = false;
  let raf = 0;
  let staticMode = false;
  let compact = compactQuery.matches;
  let size = { w: 1, h: 1 };
  let currentStage = -1;
  let stageStarted = 0;
  let lens: { x: number; y: number } | null = null;
  let passed = false;
  let passedAt = 0;
  let addressDone = false;
  let slowFrames = 0;
  let lowTier = compact;
  let primed = false;
  let lastTimecode = 0;
  let last = 0;
  let scanClock = [0, 0, 0, 0];
  // detected[camera][defect]
  const detected = [0, 1, 2, 3].map(() => defects.map(() => false));
  const highlight = defects.map(() => 0);

  const isStatic = () => sceneUnavailable || reduced.matches || shortViewport.matches || store.getState().recruiter;

  function headerHeight() { return header?.offsetHeight ?? 0; }
  function progress() {
    const range = track.offsetHeight - stage.offsetHeight;
    return range > 10 ? Math.min(1, Math.max(0, (headerHeight() - track.getBoundingClientRect().top) / range)) : 1;
  }
  function jumpTo(p: number) {
    const range = track.offsetHeight - stage.offsetHeight;
    const top = track.getBoundingClientRect().top + scrollY - headerHeight();
    window.scrollTo({ top: top + range * p + 2, behavior: 'instant' });
  }

  // ---------- guide: progress bar + skip / continue (runs on scroll, independent of WebGL) ----------
  const progressBar = track.querySelector<HTMLElement>('[data-inspect-progress]');
  const skipButton = track.querySelector<HTMLButtonElement>('[data-inspect-skip]');
  const skipLabel = track.querySelector<HTMLElement>('[data-inspect-skip-label]');
  let guideRaf = 0;
  function updateGuide() {
    guideRaf = 0;
    const p = progress();
    progressBar?.style.setProperty('--p', p.toFixed(4));
    const done = p > 0.9;
    skipButton?.toggleAttribute('data-done', done);
    if (skipLabel) skipLabel.textContent = done ? 'Continue' : 'Skip ahead';
  }
  window.addEventListener('scroll', () => { if (!guideRaf) guideRaf = requestAnimationFrame(updateGuide); }, { ...on, passive: true });
  skipButton?.addEventListener('click', () => glideTo(afterTrack(track, headerHeight())), on);

  function rectOf(element: Element): Rect {
    const s = stage.getBoundingClientRect();
    const r = element.getBoundingClientRect();
    return { x: Math.round(r.left - s.left), y: Math.round(r.top - s.top), w: Math.round(r.width), h: Math.round(r.height) };
  }

  function layout() {
    compact = compactQuery.matches;
    const r = stage.getBoundingClientRect();
    size = { w: Math.max(1, Math.round(r.width)), h: Math.max(1, Math.round(r.height)) };
    const ratio = Math.min(devicePixelRatio || 1, lowTier ? 1 : 1.5);
    scene?.setSize(size.w, size.h, ratio);
    overlay.width = Math.round(size.w * ratio);
    overlay.height = Math.round(size.h * ratio);
    octx.setTransform(ratio, 0, 0, ratio, 0, 0);
    primed = false;
  }

  function setStage(index: number, time: number) {
    if (index === currentStage) return;
    currentStage = index;
    stageStarted = time;
    scanClock = [0, 0, 0, 0];
    bench.dataset.stage = String(index);
    stageButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }

  function rollMetric() {
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 700);
      metric.textContent = '+' + Math.round(25 * (1 - Math.pow(1 - k, 3))) + '%';
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function pass(time: number) {
    if (passed) return;
    passed = true;
    passedAt = time;
    result.hidden = false;
    bench.dataset.passed = '';
    rollMetric();
  }

  function growAddress(time: number) {
    if (addressDone || !passed || time - passedAt < 0.6) return;
    const k = Math.min(1, (time - passedAt - 0.6) / 1.2);
    addressBar.style.setProperty('--bits', String(32 + Math.round(32 * k)));
    address.textContent = '0x' + 'F'.repeat(8 + Math.round(8 * k));
    if (k >= 1) {
      addressDone = true;
      addressLog.textContent = 'Rebuilt with GCC x86-64 · tests green';
      track.querySelector('[data-inspect-address]')!.setAttribute('data-done', '');
    }
  }

  // ---------- drawing helpers ----------
  function tagLabel(x: number, y: number, text: string, color: string) {
    octx.font = '600 10px ' + fontStack('mono');
    const w = octx.measureText(text).width + 12;
    octx.fillStyle = 'rgba(4,10,12,0.9)';
    octx.fillRect(x, y - 16, w, 16);
    octx.strokeStyle = color;
    octx.lineWidth = 1;
    octx.strokeRect(x + 0.5, y - 15.5, w - 1, 15);
    octx.fillStyle = color;
    octx.fillText(text, x + 6, y - 4.5);
  }

  function drawBox(x: number, y: number, s: number, color: string, label: string | null, pulse: number) {
    octx.strokeStyle = color;
    octx.lineWidth = 1.5 + pulse * 1.5;
    const h = s / 2;
    const c = s * 0.28;
    octx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      octx.moveTo(x + sx * h, y + sy * h - sy * c);
      octx.lineTo(x + sx * h, y + sy * h);
      octx.lineTo(x + sx * h - sx * c, y + sy * h);
    }
    octx.stroke();
    if (label) tagLabel(x - h, y - h - 3, label, color);
  }

  // ---------- frame ----------
  function frame(now: number) {
    raf = 0;
    if (!visible || staticMode || document.hidden || !scene) return;
    raf = requestAnimationFrame(frame);
    const time = now / 1000;
    const dt = Math.min(0.05, last ? time - last : 0.016);
    last = time;
    if (dt > 0.026) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames > 45 && !lowTier) { lowTier = true; slowFrames = 0; layout(); }

    const silicon = siliconFrames.get(experience);
    const heat = silicon?.heat ?? 0;
    const phase = silicon?.phase ?? 'idle';
    const label = { idle: 'Clock · base', boost: 'Clock · boost', throttle: 'Thermal throttle', stable: 'Clock · stable' }[phase];
    if (clockLabel.textContent !== label) clockLabel.textContent = label;
    stage.toggleAttribute('data-hot', heat > 0.05);

    const p = progress();
    octx.clearRect(0, 0, size.w, size.h);

    if (p < DIVE_END) {
      stage.dataset.part = 'dive';
      const d = p / DIVE_END;
      const step = scene.setDive(d, time);
      const text = diveStops[step].readout;
      if (readout.textContent !== text) readout.textContent = text;
      railButtons.forEach((button, i) => {
        if (i === step) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
      });
      scene.renderDive();
      // Floorplan tags while the die is lifted.
      if (d > 0.5 && d < 0.96) {
        const alpha = Math.min(1, (d - 0.5) * 6) * Math.min(1, (0.96 - d) * 10);
        octx.globalAlpha = alpha;
        scene.labels.forEach((item, i) => {
          const world = scene!.labelWorld(i);
          const at = scene!.project(world, { x: 0, y: 0, w: size.w, h: size.h }, 'main');
          if (!at.visible) return;
          octx.strokeStyle = '#6ff4ff';
          octx.beginPath(); octx.moveTo(at.x, at.y); octx.lineTo(at.x + 18, at.y - 22); octx.stroke();
          tagLabel(at.x + 18, at.y - 22, item.name, '#9ff6ff');
        });
        octx.globalAlpha = 1;
      }
      return;
    }

    // ---------- bench ----------
    const b = (p - DIVE_END) / (1 - DIVE_END);
    const blend = Math.min(1, b / BLEND);
    const benchReady = blend === 1;
    stage.dataset.part = benchReady ? 'bench' : 'landing';
    const stageIndex = Math.min(3, Math.floor(Math.max(0, b - BLEND * 0.5) / ((1 - BLEND * 0.5) / 4)));
    setStage(stageIndex, time);
    scene.setBench(time, heat);

    const slot = rectOf(macroEl);
    const full = { x: 0, y: 0, w: size.w, h: size.h };
    const e = blend * blend * (3 - 2 * blend);
    const macro: Rect = {
      x: Math.round(full.x + (slot.x - full.x) * e), y: Math.round(full.y + (slot.y - full.y) * e),
      w: Math.round(full.w + (slot.w - full.w) * e), h: Math.round(full.h + (slot.h - full.h) * e),
    };
    const monitors = benchReady ? screens.map(rectOf) : [];

    // Scan lines run during the defect stage; overclock speeds them up.
    const speed = (1 + heat * 1.8) / SCAN_SECONDS;
    if (currentStage === 3) scanClock = scanClock.map((value, i) => value + dt * speed * (1 + i * 0.07));
    const scans = scanClock.map((value, i) => (currentStage === 3 ? ((value + i * 0.13) % 1.25) : 0));

    const lensVector = lens && !compact
      ? { x: lens.x / macro.w, y: 1 - lens.y / macro.h, radius: 0.11 }
      : null;
    const live = lowTier ? [true, true, !primed, !primed] : [true, true, true, true];
    scene.renderBench(macro, slot, monitors, { stage: currentStage, scans, glow: heat, time, lens: lensVector, live });
    primed = benchReady;

    // Lens over a defect highlights it everywhere.
    if (lens && blend >= 1) {
      defects.forEach((_, j) => {
        const at = scene!.project(scene!.defectWorld(j), macro, 'main');
        const near = Math.hypot(at.x - (macro.x + lens!.x), at.y - (macro.y + lens!.y)) < macro.w * 0.11;
        if (near) {
          highlight[j] = 1;
          if (currentStage === 3) detected.forEach(cam => { cam[j] = true; });
          drawBox(at.x, at.y, macro.w * 0.07, '#fff27a', defects[j].kind + ' ' + defects[j].confidence.toFixed(2), 1);
        }
      });
    }
    for (let j = 0; j < highlight.length; j++) highlight[j] = Math.max(0, highlight[j] - dt * 1.5);

    if (benchReady) {
      monitors.forEach((rect, i) => {
        if (!rect.w) return;
        let found = 0;
        defects.forEach((defect, j) => {
          const at = scene!.project(scene!.defectWorld(j), rect, i);
          const yFrac = (at.y - rect.y) / rect.h;
          if (currentStage === 3 && scans[i] >= yFrac) detected[i][j] = true;
          if (currentStage === 3 && scans[i] > 1.02) detected[i][j] = true; // off-frame defects count once a pass completes
          if (detected[i][j]) found++;
          const show = (currentStage === 3 && detected[i][j]) || highlight[j] > 0;
          if (show && at.visible) {
            const color = highlight[j] > 0 ? '#fff27a' : '#c8ff5a';
            drawBox(at.x, at.y, rect.w * 0.12, color, rect.w > 150 ? defect.kind + ' ' + defect.confidence.toFixed(2) : null, highlight[j]);
          }
        });
        const confirmed = found === defects.length;
        const text = confirmed ? 'Confirmed' : currentStage === 3 ? 'Scanning' : 'Live';
        if (monitorStates[i].textContent !== text) monitorStates[i].textContent = text;
        monitorStates[i].parentElement!.parentElement!.toggleAttribute('data-confirmed', confirmed);
      });
      if (detected.every(cam => cam.every(Boolean))) pass(time);
    }
    growAddress(time);

    if (now - lastTimecode > 100) {
      lastTimecode = now;
      const code = timecode(now);
      timecodes.forEach((element, i) => { element.textContent = code.slice(0, -2) + String((Number(code.slice(-2)) + i * 3) % 24).padStart(2, '0'); });
    }
  }

  function start() {
    if (!raf && visible && !staticMode && scene) { last = 0; raf = requestAnimationFrame(frame); }
  }

  // ---------- input ----------
  macroEl.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const r = macroEl.getBoundingClientRect();
    lens = { x: event.clientX - r.left, y: event.clientY - r.top };
  }, on);
  macroEl.addEventListener('pointerleave', () => { lens = null; }, on);
  railButtons.forEach(button => button.addEventListener('click', () => jumpTo(Number(button.dataset.jump)), on));
  stageButtons.forEach((button, i) => button.addEventListener('click', () => {
    if (staticMode) return;
    const b = BLEND * 0.5 + (i + 0.5) * ((1 - BLEND * 0.5) / 4);
    jumpTo(DIVE_END + b * (1 - DIVE_END));
  }, on));
  overclock.addEventListener('click', () => section.dispatchEvent(new CustomEvent('siliconoverclock')), on);

  // Swipe between pipeline stages on touch screens.
  let swipe: { x: number; y: number } | null = null;
  bench.addEventListener('touchstart', event => { const t = event.touches[0]; swipe = { x: t.clientX, y: t.clientY }; }, { ...on, passive: true });
  bench.addEventListener('touchend', event => {
    const t = event.changedTouches[0];
    if (!swipe || currentStage < 0) return;
    const dx = t.clientX - swipe.x;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(t.clientY - swipe.y) * 1.5) {
      const next = Math.min(3, Math.max(0, currentStage + (dx < 0 ? 1 : -1)));
      stageButtons[next].click();
    }
    swipe = null;
  }, on);

  // ---------- modes ----------
  function applyMode() {
    staticMode = isStatic();
    track.toggleAttribute('data-static', staticMode);
    stageButtons.forEach(button => { button.disabled = staticMode; });
    if (staticMode) {
      cancelAnimationFrame(raf);
      raf = 0;
      scene?.dispose();
      scene = null;
      octx.clearRect(0, 0, overlay.width, overlay.height);
      result.hidden = false;
      metric.textContent = '+25%';
      addressBar.style.setProperty('--bits', '64');
      address.textContent = '0xFFFFFFFFFFFFFFFF';
      addressLog.textContent = 'Rebuilt with GCC x86-64 · tests green';
      monitorStates.forEach(state => { state.textContent = 'Confirmed'; });
      stageButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === 3)));
      currentStage = -1;
      return;
    }
    if (!passed) {
      result.hidden = true;
      addressBar.style.removeProperty('--bits');
      address.textContent = '0xFFFFFFFF';
      addressLog.textContent = '32-bit build';
    }
    if (!scene) {
      if (loading || !near) return;
      // three.js loads only when the visitor is about 1.5 screens away from the Intel level.
      loading = true;
      void import('./scene').then(({ InspectionScene: Scene }) => {
        loading = false;
        if (staticMode || scope.signal.aborted || scene) return;
        try { scene = new Scene(canvas, compact); }
        catch { sceneUnavailable = true; applyMode(); return; }
        layout();
        start();
      }).catch(() => {
        loading = false;
        if (!scope.signal.aborted) { sceneUnavailable = true; applyMode(); }
      });
      return;
    }
    layout();
    start();
  }

  // Fetch the WebGL scene ahead of arrival, not at page load (keeps first load light on mobile data).
  let near = false;
  const nearObserver = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !near) { near = true; nearObserver.disconnect(); if (!staticMode) applyMode(); }
  }, { rootMargin: '150% 0px' });
  afterIntro(() => nearObserver.observe(track), scope.signal);

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
  }, { threshold: 0.02 });
  observer.observe(stage);
  const resize = new ResizeObserver(layout);
  resize.observe(stage);
  const unsubscribe = store.subscribe((state, previous) => { if (state.recruiter !== previous.recruiter) applyMode(); });
  reduced.addEventListener('change', applyMode, on);
  shortViewport.addEventListener('change', applyMode, on);
  compactQuery.addEventListener('change', layout, on);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); }, on);
  applyMode();
  updateGuide();

  return () => {
    cancelAnimationFrame(guideRaf);
    scope.abort();
    observer.disconnect();
    nearObserver.disconnect();
    resize.disconnect();
    unsubscribe();
    cancelAnimationFrame(raf);
    scene?.dispose();
  };
}
