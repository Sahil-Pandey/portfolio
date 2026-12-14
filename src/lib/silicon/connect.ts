import type { GameStore } from '../game-store';
import { siliconFrames, type ClockPhase, type SiliconFrame } from './runtime';

/** Overclock and the Architect figure. The die dive and bench live in lib/inspection. */
const BOOST_MS = 3000;
const COOL_MS = 1250;

export function connectSilicon(root: HTMLElement, store: GameStore) {
  const area = root.querySelector<HTMLElement>('#intel');
  if (!area) return () => {};

  const lab = area;
  const experience = lab.closest<HTMLElement>('.experience')!;
  const arena = lab.querySelector<HTMLElement>('[data-silicon-arena]')!;
  const action = lab.querySelector<HTMLButtonElement>('[data-silicon-overclock]')!;
  const gauge = lab.querySelector<HTMLProgressElement>('[data-silicon-clock]')!;
  const readout = lab.querySelector<HTMLElement>('[data-clock-state]')!;
  const status = lab.querySelector<HTMLElement>('[data-silicon-status]')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const cleanup = new AbortController();
  const events = { signal: cleanup.signal };
  const frame: SiliconFrame = { progress: 0, diving: false, phase: 'idle', heat: 0, clock: .45, pointer: null };
  siliconFrames.set(experience, frame);

  let clockFrame = 0;
  let boostStarted = 0;
  let audio: AudioContext | undefined;
  let fan: OscillatorNode | undefined;
  let gain: GainNode | undefined;

  function syncAudio() {
    if (!audio || !fan || !gain) return;
    const now = audio.currentTime;
    const audible = !document.hidden && !motion.matches && !store.getState().recruiter && store.getState().sound;
    fan.frequency.setTargetAtTime(47 + frame.heat * 109, now, .09);
    gain.gain.setTargetAtTime(audible ? frame.heat * .027 : 0, now, .075);
  }

  function initFan() {
    if (audio || motion.matches || !store.getState().sound || typeof AudioContext === 'undefined') return;
    try {
      audio = new AudioContext();
      fan = audio.createOscillator();
      fan.type = 'triangle';
      gain = audio.createGain();
      gain.gain.value = 0;
      fan.connect(gain).connect(audio.destination);
      fan.start();
      if (audio.state === 'suspended') void audio.resume().catch(() => {});
    } catch {
      // The simulated overclock does not need audio to run.
    }
  }

  function setPhase(phase: ClockPhase) {
    if (frame.phase === phase) return;
    frame.phase = phase;
    lab.dataset.clockPhase = phase;
    const label = { idle: 'Base', boost: 'Boost', throttle: 'Thermal throttle', stable: 'Stable' }[phase];
    readout.textContent = label;
    action.disabled = phase === 'boost' || phase === 'throttle';
    const copy = {
      idle: 'Press O or Overclock to boost the clock. Watch the thermal limiter kick in after three seconds.',
      boost: 'Overclock engaged. Thermal throttle in three seconds.',
      throttle: 'Thermal throttle. The clock is slowing while the die cools.',
      stable: 'Cooling complete. The simulated clock is stable.',
    };
    status.textContent = copy[phase];
    arena.dispatchEvent(new CustomEvent('siliconcue', { detail: phase }));
  }

  function setClock(heat: number, clock: number) {
    frame.heat = heat;
    frame.clock = clock;
    const value = Math.round(clock * 100);
    if (gauge.value !== value) gauge.value = value;
    syncAudio();
  }

  function tickClock(now: number) {
    clockFrame = 0;
    const elapsed = now - boostStarted;
    if (elapsed < BOOST_MS) {
      const ramp = Math.min(1, elapsed / 480);
      setClock(Math.min(1, elapsed / 2180), .45 + ramp * .49);
    } else if (elapsed < BOOST_MS + COOL_MS) {
      setPhase('throttle');
      const cooling = (elapsed - BOOST_MS) / COOL_MS;
      setClock(1 - cooling, .32 + cooling * .13);
    } else {
      setClock(0, .45);
      setPhase('stable');
      return;
    }
    clockFrame = requestAnimationFrame(tickClock);
  }

  function trigger() {
    if (store.getState().recruiter || frame.phase === 'boost' || frame.phase === 'throttle') return;
    // The inspection bench has its own view of the overclock; only jump to the figure card from elsewhere.
    const bench = lab.querySelector<HTMLElement>('[data-inspect-stage]')?.getBoundingClientRect();
    const benchInView = Boolean(bench && bench.top < innerHeight * 0.5 && bench.bottom > innerHeight * 0.5);
    if (!benchInView && (arena.getBoundingClientRect().top < 60 || arena.getBoundingClientRect().bottom > innerHeight)) {
      arena.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    initFan();
    boostStarted = performance.now();
    setPhase('boost');
    store.getState().visit('architect');
    clockFrame = requestAnimationFrame(tickClock);
  }

  action.addEventListener('click', trigger, events);
  lab.addEventListener('siliconoverclock', trigger, events);
  document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'o' || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        store.getState().activeLevel !== 'intel' || store.getState().recruiter) return;
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    trigger();
  }, events);

  arena.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motion.matches || store.getState().recruiter) return;
    const bounds = arena.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    frame.pointer = x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y, surface: 'lab' } : null;
  }, events);
  arena.addEventListener('pointerleave', () => { frame.pointer = null; }, events);

  const unsubscribe = store.subscribe((state, previous) => {
    if (state.recruiter !== previous.recruiter) {
      frame.pointer = null;
      if (state.recruiter) {
        cancelAnimationFrame(clockFrame);
        setClock(0, .45);
        setPhase('idle');
      }
    }
    if (state.recruiter !== previous.recruiter || state.sound !== previous.sound) syncAudio();
  });
  motion.addEventListener('change', () => { frame.pointer = null; syncAudio(); }, events);
  document.addEventListener('visibilitychange', syncAudio, events);

  return () => {
    cleanup.abort();
    unsubscribe();
    cancelAnimationFrame(clockFrame);
    if (audio) void audio.close().catch(() => {});
    siliconFrames.delete(experience);
  };
}
