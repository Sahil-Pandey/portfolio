import { IgnitionEngine } from './ignition/engine';
import { IntroSfx } from './ignition/sfx';
import { getAudioContext } from './audioContext';
import { fontStack } from './fonts';
import { track } from './track';

export function dataSaverEnabled(connection = navigator.connection) {
  return Boolean(connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType));
}

/**
 * Runs the "Ignition" intro on every load (skipped for Recruiter Mode, reduced motion,
 * data saver and deep links). Contract kept from the old boot screen: while it runs,
 * <html data-booting> is set and the content is inert; on release `bootready` fires.
 *
 * Sound: the intro has its own synthesized sound design. If the browser blocks audio
 * until a gesture, a "tap for sound" hint shows and the first click/key turns sound on
 * WITHOUT skipping. The title then waits on Enter, which starts the score on its first hit.
 * `ignitionenter` ({ sound, gesture }) is dispatched on the root from inside that gesture.
 */
export function startBoot(root, store, signal) {
  const html = document.documentElement;
  const panel = root.querySelector('[data-ignition]');
  const content = root.querySelector('.experience');
  window.__otlIntro = true;

  const skipIntro = !panel || store.getState().recruiter || dataSaverEnabled()
    || matchMedia('(prefers-reduced-motion: reduce)').matches
    || (location.hash && location.hash !== '#opening');
  if (skipIntro) {
    if (panel) panel.hidden = true;
    html.removeAttribute('data-booting');
    html.setAttribute('data-intro-skip', '');
    return;
  }

  const controller = new AbortController();
  const events = { signal: controller.signal };
  const canvas = panel.querySelector('canvas');
  const shutter = panel.querySelector('.ig-shutter');
  const rim = panel.querySelector('.ig-aperture');
  const enter = panel.querySelector('[data-ig-enter]');
  const alternate = panel.querySelector('[data-ig-mute]');
  const skip = panel.querySelector('[data-ig-skip]');
  const soundPref = store.getState().sound;
  let engine;
  let ctx = null;
  let sfx = null;
  let releaseTimer;
  let hideTimer;
  let revealAnimations = [];
  let entered = false;
  let released = false;
  let unlockTried = false;

  try { history.scrollRestoration = 'manual'; } catch { /* older browsers */ }
  scrollTo(0, 0);
  html.setAttribute('data-booting', '');
  content.inert = true;
  panel.hidden = false;
  panel.setAttribute('data-live', '');
  panel.removeAttribute('data-titled');
  panel.dataset.phase = 'build';
  if (!soundPref) {
    enter.querySelector('small').textContent = 'Sound off';
    alternate.textContent = 'Enter with sound';
  }
  skip.focus({ preventScroll: true });

  /* ---------- audio ---------- */
  function startSfx() {
    if (!sfx || sfx.isStarted || entered || !engine || ctx.state !== 'running') return;
    sfx.start(engine.time);
    panel.removeAttribute('data-audio-locked');
  }
  if (soundPref) {
    ctx = getAudioContext();
    if (ctx) {
      try { sfx = new IntroSfx(ctx); } catch { sfx = null; }
      ctx.addEventListener('statechange', startSfx, events);
      if (ctx.state !== 'running') panel.setAttribute('data-audio-locked', '');
    }
  }
  const locked = () => Boolean(sfx && ctx && ctx.state !== 'running' && !unlockTried);
  function unlock() {
    unlockTried = true;
    panel.removeAttribute('data-audio-locked');
    ctx.resume().then(startSfx, () => undefined);
  }

  /* ---------- flow ---------- */
  function stopSfx() {
    sfx?.dispose();
    sfx = null;
  }

  function release() {
    if (released) return;
    released = true;
    html.removeAttribute('data-booting');
    root.dispatchEvent(new Event('bootready'));
  }

  function finish() {
    clearTimeout(releaseTimer);
    clearTimeout(hideTimer);
    controller.abort();
    stopSfx();
    engine?.dispose();
    engine = undefined;
    panel.hidden = true;
    revealAnimations.forEach(animation => animation.cancel());
    panel.removeAttribute('data-live');
    content.inert = false;
    release();
    if (document.activeElement === document.body || panel.contains(document.activeElement)) {
      root.querySelector('#main')?.focus({ preventScroll: true });
    }
  }

  function go(sound, gesture) {
    if (entered) return;
    entered = true;
    stopSfx();
    root.dispatchEvent(new CustomEvent('ignitionenter', { detail: { sound, gesture } }));
    track('intro_enter', { sound_on: sound, skipped_early: panel.dataset.phase !== 'ready' });
    if (!engine || !shutter.animate) { finish(); return; }
    panel.dataset.phase = 'exit';
    openAperture();
  }

  function openAperture() {
    const { width, height } = shutter.getBoundingClientRect();
    const radius = Math.hypot(width, height) * .57;
    const circle = Array.from({ length: 41 }, (_, i) => {
      const angle = i * Math.PI / 20;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    });
    // The inner path cuts a real window through the title card, not a copy of the hero.
    const cutout = scale => {
      const points = circle.map(([x, y]) => `${width / 2 + x * scale}px ${height / 2 + y * scale}px`);
      return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${points.join(', ')})`;
    };
    const aperture = [
      { offset: 0, scale: 0, opacity: 0 },
      { offset: .21, scale: .034, opacity: .9 },
      { offset: .43, scale: .17, opacity: .8 },
      { offset: 1, scale: 1, opacity: 0 },
    ];
    const duration = 1120;
    const options = { duration, easing: 'cubic-bezier(.5,.04,.32,1)', fill: 'forwards' };
    rim.style.width = `${radius * 2}px`;
    revealAnimations = [
      shutter.animate(aperture.map(({ offset, scale }) => ({ offset, clipPath: cutout(scale) })), options),
      rim.animate(aperture.map(({ offset, scale, opacity }) => ({ offset, scale: String(scale), opacity })), options),
    ];
    releaseTimer = setTimeout(release, 180);
    hideTimer = setTimeout(finish, duration + 30);
  }

  function cue(name) {
    if (name === 'overload') sfx?.overload();
    if (name === 'title') {
      panel.dataset.phase = 'title';
      panel.setAttribute('data-titled', '');
      sfx?.slam(1);
      setTimeout(() => sfx?.slam(0.7), 100);
    }
    if (name === 'ready') {
      panel.dataset.phase = 'ready';
      sfx?.ready();
      if (document.activeElement === skip || document.activeElement === document.body) enter.focus({ preventScroll: true });
    }
  }

  function onEvent(event) {
    if (!sfx) return;
    if (event.type === 'spawn') sfx.note(event.pan, event.hero);
    else if (event.type === 'land') sfx.land(event.pan);
    else if (event.type === 'arrive') sfx.arrive();
  }

  enter.addEventListener('click', event => { event.stopPropagation(); go(soundPref, true); }, events);
  enter.addEventListener('pointerenter', () => sfx?.hover(), events);
  alternate.addEventListener('click', event => { event.stopPropagation(); go(!soundPref, true); }, events);
  skip.addEventListener('click', event => { event.stopPropagation(); go(soundPref, true); }, events);
  panel.addEventListener('click', () => {
    // First click while the browser is holding audio back: turn sound on, keep the show going.
    if (locked() && panel.dataset.phase !== 'ready') { unlock(); return; }
    go(soundPref, true);
  }, events);
  window.addEventListener('keydown', event => {
    if (entered || event.metaKey || event.ctrlKey || event.altKey || event.key === 'Tab' || event.key === 'Shift') return;
    if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof HTMLButtonElement && panel.contains(event.target)) return;
    event.preventDefault();
    if (event.key === 'Escape') { go(soundPref, false); return; }
    if (locked() && panel.dataset.phase !== 'ready') { unlock(); return; }
    go(event.key.toLowerCase() === 'm' ? false : soundPref, true);
  }, events);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  motion.addEventListener('change', () => { if (motion.matches) finish(); }, events);

  signal.addEventListener('abort', finish, { once: true });

  const fonts = document.fonts?.load
    ? Promise.race([
      Promise.all([document.fonts.load('400 40px ' + fontStack('serif')), document.fonts.load('500 10px ' + fontStack('mono'))]),
      new Promise(resolve => setTimeout(resolve, 280)),
    ]).catch(() => undefined)
    : Promise.resolve();
  fonts.then(() => {
    if (controller.signal.aborted || entered) return;
    try {
      engine = new IgnitionEngine(canvas, cue, onEvent);
      engine.start();
      startSfx();
    } catch {
      finish();
    }
  });
}
