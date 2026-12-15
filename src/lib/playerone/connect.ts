import type { GameStore } from '../game-store';
import { FinalSemester, GH, GW, POWERUPS, type GameEvent, type Input } from './game';

/** Cabinet screen inside /media/vit.webp (1360×768), in image pixels. */
const ART = { w: 1360, h: 768 };
const SCREEN = { x: 818, y: 615, w: 245, h: 130 };
const SCALE = 6; // backing pixels per game pixel

function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

export function connectPlayerOne(root: HTMLElement, store: GameStore) {
  const found = root.querySelector<HTMLElement>('[data-p1]');
  if (!found) return () => {};
  const shell: HTMLElement = found;
  const stage = shell.querySelector<HTMLElement>('[data-p1-stage]')!;
  const world = shell.querySelector<HTMLElement>('[data-p1-world]')!;
  const canvas = shell.querySelector<HTMLCanvasElement>('[data-p1-canvas]')!;
  const startButton = shell.querySelector<HTMLButtonElement>('[data-p1-start]')!;
  const launchButton = root.querySelector<HTMLButtonElement>('[data-p1-launch]');
  const exitButton = shell.querySelector<HTMLButtonElement>('[data-p1-exit]')!;
  const banner = shell.querySelector<HTMLElement>('[data-p1-banner]')!;
  const toast = shell.querySelector<HTMLElement>('[data-p1-toast]')!;
  const timeLabel = shell.querySelector<HTMLElement>('[data-p1-time]')!;
  const coinSlot = root.querySelector<HTMLButtonElement>('[data-coin-slot]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const scope = new AbortController();
  const on = { signal: scope.signal };
  const ctx = canvas.getContext('2d')!;
  canvas.width = GW * SCALE;
  canvas.height = GH * SCALE;

  const game = new FinalSemester();
  const input: Input = { up: false, down: false, left: false, right: false, fire: false, target: null };
  let playing = false;
  let visible = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let touch = false;
  let toastTimer = 0;
  let audio: AudioContext | null = null;

  const staticMode = () => reduced.matches || store.getState().recruiter;

  // ---------- chip sounds (only when the visitor has turned sound on) ----------
  function blip(freq: number, duration = 0.08, type: OscillatorType = 'square', gain = 0.03, slide = 0) {
    if (!store.getState().sound || typeof AudioContext === 'undefined') return;
    try {
      audio ??= new AudioContext();
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const amp = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + duration);
      amp.gain.setValueAtTime(gain, now);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(amp).connect(audio.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch { /* sound is optional */ }
  }
  function arpeggio(notes: number[], step = 0.07) {
    notes.forEach((note, i) => setTimeout(() => blip(note, 0.12, 'square', 0.035), i * step * 1000));
  }

  // ---------- layout & camera ----------
  function placeScreen() {
    canvas.style.left = (SCREEN.x / ART.w) * 100 + '%';
    canvas.style.top = (SCREEN.y / ART.h) * 100 + '%';
    canvas.style.width = (SCREEN.w / ART.w) * 100 + '%';
    canvas.style.height = (SCREEN.h / ART.h) * 100 + '%';
  }

  function zoom(into: boolean) {
    if (!into) { world.style.transform = ''; return; }
    // The world keeps the art's 16:9 shape; the stage may be taller (full screen on phones).
    const stageW = stage.clientWidth;
    const stageH = stage.clientHeight;
    const worldW = world.offsetWidth;
    const worldH = world.offsetHeight;
    const sx = worldW * SCREEN.x / ART.w;
    const sy = worldH * SCREEN.y / ART.h;
    const sw = worldW * SCREEN.w / ART.w;
    const sh = worldH * SCREEN.h / ART.h;
    const s = Math.min(stageW * 0.92 / sw, stageH * 0.78 / sh);
    const tx = stageW / 2 - (sx + sw / 2) * s;
    const ty = stageH * 0.54 - (sy + sh / 2) * s;
    world.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
  }

  // ---------- HUD ----------
  function showBanner(text: string, kind = '') {
    banner.textContent = text;
    banner.dataset.kind = kind;
    banner.hidden = !text;
    if (text) { banner.classList.remove('is-in'); void banner.offsetWidth; banner.classList.add('is-in'); }
  }
  function showToast(text: string, color: string) {
    clearTimeout(toastTimer);
    toast.textContent = text;
    toast.style.setProperty('--toast', color);
    toast.hidden = false;
    toast.classList.remove('is-in'); void toast.offsetWidth; toast.classList.add('is-in');
    toastTimer = window.setTimeout(() => { toast.hidden = true; }, 2200);
  }

  function handle(events: GameEvent[]) {
    for (const event of events) {
      if (event.type === 'shoot') blip(880, 0.04, 'square', 0.012, 400);
      if (event.type === 'bosshit') blip(160, 0.05, 'sawtooth', 0.015);
      if (event.type === 'hit') { blip(120, 0.25, 'sawtooth', 0.05, -80); stage.classList.remove('is-hit'); void stage.offsetWidth; stage.classList.add('is-hit'); }
      if (event.type === 'drop') showToast('Power-up dropped · ' + POWERUPS[event.index].name, POWERUPS[event.index].color);
      if (event.type === 'powerup') {
        const p = POWERUPS[event.index];
        showToast(p.name + ' · ' + p.effect, p.color);
        arpeggio([523, 659, 784, 1046]);
      }
      if (event.type === 'warn') blip(1320, 0.3, 'triangle', 0.03, -600);
      if (event.type === 'phase') showBanner(event.phase === 2 ? 'Midterms' : 'Finals week', 'phase');
      if (event.type === 'win') {
        arpeggio([523, 659, 784, 1046, 1318, 1568], 0.09);
        showBanner('Semester cleared', 'win');
        timeLabel.textContent = clock(event.seconds);
        shell.dataset.state = 'won';
        store.getState().visit('player');
      }
      if (event.type === 'lose') {
        blip(220, 0.6, 'triangle', 0.05, -180);
        showBanner('Game over', 'lose');
        shell.dataset.state = 'lost';
        startButton.querySelector('span')!.textContent = 'Continue';
      }
    }
    if (shell.dataset.state === 'won' || shell.dataset.state === 'lost') startButton.hidden = false;
  }

  // ---------- loop ----------
  function frame(now: number) {
    raf = 0;
    if ((!visible && !playing) || document.hidden || staticMode()) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
    last = now;
    acc += dt;
    const step = 1 / 60;
    while (acc >= step) { game.step(step, input); acc -= step; }
    if (playing) handle(game.drain()); else game.drain();
    game.draw();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(game.view, 0, 0, canvas.width, canvas.height);
    if (playing && game.mode === 'play') timeLabel.textContent = clock(game.playTime);
  }
  function start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

  // ---------- play / exit ----------
  function play() {
    if (staticMode()) return;
    const mobile = matchMedia('(max-width: 767px)').matches;
    // Capture the cabinet's in-flow height before the mobile stage becomes fixed.
    if (mobile && !playing) shell.style.minHeight = shell.offsetHeight + 'px';
    coinSlot?.click(); // spends the visitor's coin on the cabinet: same token burst, same credit counter
    playing = true;
    shell.dataset.state = 'playing';
    game.reset('play');
    startButton.hidden = true;
    startButton.querySelector('span')!.textContent = 'Play again';
    showBanner('Ready', 'ready');
    setTimeout(() => { if (shell.dataset.state === 'playing') showBanner(''); }, 1300);
    arpeggio([392, 523, 659]);
    stage.focus({ preventScroll: true });
    // Phones play full screen; lock the page behind the cabinet.
    if (mobile) {
      document.documentElement.style.overflow = 'hidden';
    }
    requestAnimationFrame(() => zoom(true));
    start();
  }

  function exit() {
    playing = false;
    shell.dataset.state = 'idle';
    document.documentElement.style.removeProperty('overflow');
    shell.style.removeProperty('min-height');
    zoom(false);
    showBanner('');
    toast.hidden = true;
    startButton.hidden = false;
    startButton.querySelector('span')!.textContent = 'Play arcade game';
    game.reset('demo');
    Object.assign(input, { up: false, down: false, left: false, right: false, fire: false, target: null });
  }

  startButton.addEventListener('click', play, on);
  launchButton?.addEventListener('click', () => {
    if (staticMode() || playing) return;
    stage.scrollIntoView({ block: 'center', behavior: 'instant' });
    play();
  }, on);
  exitButton.addEventListener('click', exit, on);

  // Keyboard while playing (the page does not scroll under the game).
  const keys: Record<string, keyof Input> = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'fire', KeyJ: 'fire',
  };
  document.addEventListener('keydown', event => {
    if (!playing) return;
    if (event.code === 'Escape') { exit(); return; }
    const key = keys[event.code];
    if (!key) return;
    event.preventDefault();
    (input as unknown as Record<string, boolean>)[key] = true;
    input.target = null;
  }, on);
  document.addEventListener('keyup', event => {
    const key = keys[event.code];
    if (key) (input as unknown as Record<string, boolean>)[key] = false;
  }, on);

  // Pointer: the student follows the cursor/finger; press (or any touch) fires.
  function toGame(event: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    return { x: ((event.clientX - r.left) / r.width) * GW, y: ((event.clientY - r.top) / r.height) * GH };
  }
  stage.addEventListener('pointermove', event => { if (playing) input.target = toGame(event); }, on);
  stage.addEventListener('pointerdown', event => {
    if (!playing || (event.target as HTMLElement).closest('button')) return;
    touch = event.pointerType !== 'mouse';
    input.target = toGame(event);
    input.fire = true;
    stage.setPointerCapture?.(event.pointerId);
  }, on);
  for (const name of ['pointerup', 'pointercancel'] as const) {
    stage.addEventListener(name, () => { if (!touch) input.fire = false; }, on);
  }

  // ---------- modes ----------
  function applyMode() {
    shell.toggleAttribute('data-static', staticMode());
    if (staticMode()) { if (playing) exit(); cancelAnimationFrame(raf); raf = 0; return; }
    start();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && staticMode()) store.getState().visit('player');
    if (!visible && playing) exit();
    if (visible) start();
  }, { threshold: 0.15 });
  observer.observe(stage);
  const resize = new ResizeObserver(() => { if (playing) zoom(true); });
  resize.observe(stage);
  const unsubscribe = store.subscribe((state, previous) => { if (state.recruiter !== previous.recruiter) applyMode(); });
  reduced.addEventListener('change', applyMode, on);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); }, on);

  placeScreen();
  game.reset('demo');
  applyMode();

  return () => {
    scope.abort();
    observer.disconnect();
    resize.disconnect();
    unsubscribe();
    cancelAnimationFrame(raf);
    clearTimeout(toastTimer);
    if (audio) void audio.close().catch(() => {});
  };
}
