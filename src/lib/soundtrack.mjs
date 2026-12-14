/*
 * Background score: the original "On the Line" theme, looped gaplessly through Web Audio
 * on the site's shared audio context.
 *
 * Sound is on by default (persisted in the store). It starts the moment the visitor enters
 * from the intro (the theme opens on a big hit, timed with the slash reveal). Browsers only
 * allow audio after a click/tap/key, so if there has been none yet, the first one starts it;
 * <html data-audio="locked|playing|off"> lets the header show that state. It ducks out while
 * the full showreel plays with sound, pauses with the tab, and stays silent in Recruiter Mode.
 */
import { dataSaverEnabled } from './boot.mjs';
import { getAudioContext } from './audioContext';
import { track } from './track';

const SOURCES = [
  ['/audio/on-the-line-theme.webm', 'audio/webm; codecs="opus"'],
  ['/audio/on-the-line-theme.mp3', 'audio/mpeg'],
];
const LEVEL = 0.34;
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];

export function connectSoundtrack(root, store) {
  const session = new AbortController();
  const { signal } = session;
  const html = document.documentElement;
  const video = root.querySelector('[data-background-reel]');
  let ctx = null;
  let gain;
  let source;
  let bytes;
  let decoded;
  let entering = false;
  let suspendTimer;

  const probe = document.createElement('audio');
  const src = (SOURCES.find(([, type]) => probe.canPlayType(type)) ?? SOURCES[1])[0];

  function prefetch() {
    if (bytes || dataSaverEnabled()) return bytes;
    bytes = fetch(src, { signal }).then(response => {
      if (!response.ok) throw new Error('theme ' + response.status);
      return response.arrayBuffer();
    });
    bytes.catch(() => { bytes = undefined; });
    return bytes;
  }

  function decode() {
    if (decoded || !ctx) return decoded;
    const pending = prefetch();
    if (!pending) return undefined;
    decoded = pending.then(data => ctx.decodeAudioData(data.slice(0)));
    decoded.catch(() => { decoded = undefined; });
    return decoded;
  }

  const booting = () => html.hasAttribute('data-booting');
  const reelHasSound = () => Boolean(video && !video.muted && !video.paused && !video.ended);
  const enabled = () => {
    const { sound, recruiter } = store.getState();
    return sound && !recruiter;
  };
  const wanted = () => enabled() && !document.hidden && !reelHasSound() && (entering || !booting());

  function graph() {
    if (!ctx) {
      if (!enabled()) return false;
      ctx = getAudioContext();
      if (!ctx) return false;
      ctx.addEventListener('statechange', apply, { signal });
    }
    if (!gain) {
      gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(ctx.destination);
    }
    return true;
  }

  function ramp(on) {
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(on ? LEVEL : 0, now + (on ? 0.9 : 0.6));
  }

  function mark() {
    const previous = html.dataset.audio;
    const state = !enabled() ? 'off' : source && ctx?.state === 'running' ? 'playing' : 'locked';
    html.dataset.audio = state;
    if (state === 'playing' && previous !== 'playing' && !booting()) toast('on');
    if (state === 'off' && previous === 'playing') toast('off');
  }

  /* ---------- sound toast: says the score is on, and how to switch it off ---------- */
  let toastEl;
  let toastTimer;
  let onceOn = false;
  function toast(kind) {
    if (store.getState().recruiter) return;
    if (kind === 'on') { if (onceOn) return; onceOn = true; }
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'sound-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.innerHTML = '<span class="sound-toast-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><p></p><button type="button"></button>';
      toastEl.querySelector('button').addEventListener('click', () => {
        const kindNow = toastEl.dataset.kind;
        if (kindNow === 'on') store.getState().setSound(false);
        else if (kindNow === 'locked') store.getState().setSound(false);
        else if (kindNow === 'off') store.getState().setSound(true);
        hide();
      }, { signal });
      (root.querySelector('.experience') ?? document.body).append(toastEl);
    }
    const copy = {
      on: [matchMedia('(max-width: 767px)').matches ? 'Soundtrack on · mute anytime, top right' : 'Soundtrack on. Mute anytime with Sound, top right', 'Mute'],
      locked: ['Tap anywhere to play the soundtrack', 'No sound'],
      off: ['Sound off', 'Undo'],
    }[kind];
    toastEl.dataset.kind = kind;
    toastEl.querySelector('p').textContent = copy[0];
    toastEl.querySelector('button').textContent = copy[1];
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hide, kind === 'locked' ? 9000 : kind === 'off' ? 3500 : 6500);
  }
  function hide() {
    clearTimeout(toastTimer);
    toastEl?.classList.remove('is-visible');
  }

  function apply() {
    clearTimeout(suspendTimer);
    if (!graph()) { mark(); return; }
    const on = wanted();
    if (on) {
      if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
      const pending = decode();
      pending?.then(buffer => {
        if (signal.aborted || !wanted()) return;
        if (!source) {
          source = ctx.createBufferSource();
          source.buffer = buffer;
          source.loop = true;
          source.connect(gain);
          gain.gain.cancelScheduledValues(ctx.currentTime);
          gain.gain.setValueAtTime(LEVEL, ctx.currentTime); // land the opening hit at full level
          source.start();
        } else ramp(true);
        mark();
      }, () => undefined);
      if (source) ramp(true);
    } else if (gain) {
      ramp(false);
      // stop the audio clock once faded (never during the intro, which shares the context)
      if (!booting()) suspendTimer = setTimeout(() => { if (!wanted() && !booting()) void ctx.suspend().catch(() => undefined); }, 700);
    }
    mark();
  }

  function gesture(event) {
    // The sound toggle and the intro's alternate button decide for themselves.
    if (event.target instanceof Element && event.target.closest(event.type === 'click' ? '[data-ig-mute]' : '[data-sound], [data-ig-mute]')) return;
    if (event.type === 'keydown' && (event.key === 'Escape' || event.metaKey || event.ctrlKey)) return;
    apply();
  }

  for (const name of GESTURES) window.addEventListener(name, gesture, { capture: true, passive: true, signal });
  root.addEventListener('ignitionenter', ({ detail }) => {
    if (detail.sound !== store.getState().sound) store.getState().setSound(detail.sound);
    entering = true;
    apply();
  }, { signal });
  root.addEventListener('bootready', () => {
    entering = false;
    apply();
    // Entered without a click (Escape, or a deep link): offer the tap that browsers require.
    setTimeout(() => {
      if (signal.aborted || !enabled()) return;
      if (html.dataset.audio === 'playing') toast('on');
      else if (html.dataset.audio === 'locked') toast('locked');
    }, 900);
  }, { signal });

  const unsubscribe = store.subscribe((state, previous) => {
    if (state.sound !== previous.sound) track('sound_toggle', { on: state.sound });
    if (state.sound !== previous.sound || state.recruiter !== previous.recruiter) apply();
  });
  document.addEventListener('visibilitychange', apply, { signal });
  if (video) for (const name of ['play', 'pause', 'ended', 'volumechange']) video.addEventListener(name, apply, { signal });

  // Warm up: fetch + decode during the intro so Enter starts the score instantly.
  const warm = setTimeout(() => {
    if (!enabled()) return;
    prefetch()?.catch(() => undefined);
    if (graph()) decode()?.catch(() => undefined);
    apply();
  }, 300);
  mark();

  return () => {
    session.abort();
    unsubscribe();
    clearTimeout(warm);
    clearTimeout(suspendTimer);
    clearTimeout(toastTimer);
    toastEl?.remove();
    try { source?.stop(); } catch { /* already stopped */ }
    source = undefined;
  };
}
