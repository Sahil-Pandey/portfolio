import { dataSaverEnabled } from './boot.mjs';

export function connectReel(root, hero, signal) {
  const video = hero.querySelector('[data-background-reel]');
  const buttons = [...hero.querySelectorAll('[data-shot-button]')];
  const slider = hero.querySelector('#playhead');
  const watch = hero.querySelector('[data-reel-watch]');
  const pause = hero.querySelector('[data-reel-pause]');
  const time = hero.querySelector('[data-time]');
  const caption = hero.querySelector('[data-shot-name]');
  const indexDisplay = hero.querySelector('[data-shot-index]');
  const filmName = hero.querySelector('[data-film-name]');
  const filmTitle = hero.querySelector('[data-film-title]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const experience = hero.closest('.experience');
  const duration = Number(slider.max);
  const shotLength = duration / buttons.length;
  const events = { signal };
  let shot = -1;
  let visible = false;
  let loaded = false;
  let failed = false;
  let manuallyPaused = false;
  let watching = false;
  let pendingSeek;

  function render(timeInSeconds) {
    const position = Math.max(0, Math.min(duration, timeInSeconds));
    const current = Math.min(buttons.length - 1, Math.floor(position / shotLength));
    const { name, label, headline } = buttons[current].dataset;
    const seconds = Math.floor(position);
    slider.value = String(position);
    if (slider.dataset.seconds !== String(seconds) || shot !== current) {
      slider.dataset.seconds = String(seconds);
      slider.setAttribute('aria-valuetext', name + ', ' + seconds + ' seconds');
      time.textContent = '00:' + String(seconds).padStart(2, '0');
    }
    if (shot !== current) {
      shot = current;
      hero.dataset.shot = String(shot);
      caption.textContent = filmName.textContent = name + ' / ' + label;
      indexDisplay.textContent = String(shot).padStart(2, '0');
      filmTitle.textContent = headline;
      buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === shot)));
      hero.dispatchEvent(new CustomEvent('shotchange', { detail: shot }));
    }
  }

  function allowed() {
    return !failed && !motion.matches && !experience.hasAttribute('data-recruiter-mode') && !dataSaverEnabled(connection);
  }

  function load() {
    if (loaded) return;
    loaded = true;
    video.muted = true;
    // Explicitly gate autoplay until the boot screen has released the page.
    video.autoplay = false;
    video.preload = 'auto';
    for (const source of video.querySelectorAll('source')) source.src = source.dataset.src;
    video.load();
  }

  function refreshControls() {
    const enabled = allowed();
    watch.hidden = !enabled;
    pause.hidden = !enabled;
    const paused = manuallyPaused || video.paused;
    pause.textContent = paused ? '▶' : 'Ⅱ';
    pause.setAttribute('aria-label', paused ? 'Play showreel' : 'Pause showreel');
    watch.querySelector('[data-watch-label]').textContent = watching ? 'Exit full reel' : 'Sound on / Watch full reel';
    hero.toggleAttribute('data-video-ready', enabled && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA);
  }

  function sync() {
    // On 3G the background loop stays on its still frames (saves ~1 MB); "Watch full reel" still streams it.
    const slow = connection?.effectiveType === '3g';
    const canShow = allowed() && (visible || watching) && (watching || !slow);
    const booting = document.documentElement.hasAttribute('data-booting');
    if (canShow && (!document.hidden || booting)) load();
    if (canShow && !document.hidden) {
      if (!manuallyPaused && !booting) {
        video.play().catch(() => refreshControls());
      } else video.pause();
    } else {
      video.pause();
      if (!allowed() && watching) exitFullReel();
    }
    refreshControls();
  }

  function select(position) {
    manuallyPaused = true;
    video.pause();
    render(position);
    const playablePosition = Math.min(position, duration - 0.04);
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) video.currentTime = playablePosition;
    else pendingSeek = playablePosition;
    refreshControls();
  }

  function exitFullReel() {
    watching = false;
    video.muted = true;
    video.loop = true;
    hero.removeAttribute('data-full-reel');
    if (document.fullscreenElement === hero) void document.exitFullscreen().catch(() => {});
    refreshControls();
  }

  watch.addEventListener('click', () => {
    if (watching) {
      exitFullReel();
      sync();
      return;
    }
    watching = true;
    load();
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) video.currentTime = 0;
    else pendingSeek = 0;
    manuallyPaused = false;
    video.muted = false;
    video.loop = false;
    hero.setAttribute('data-full-reel', '');
    if (hero.requestFullscreen) void hero.requestFullscreen().catch(() => {});
    sync();
  }, events);

  pause.addEventListener('click', () => {
    manuallyPaused = !video.paused;
    if (!manuallyPaused && video.ended) video.currentTime = 0;
    sync();
  }, events);
  slider.addEventListener('input', () => select(Number(slider.value)), events);
  buttons.forEach((button, index) => button.addEventListener('click', () => select(index * shotLength), events));

  video.addEventListener('loadedmetadata', () => {
    if (pendingSeek !== undefined) video.currentTime = pendingSeek;
    pendingSeek = undefined;
  }, events);
  video.addEventListener('timeupdate', () => render(video.currentTime), events);
  video.addEventListener('loadeddata', sync, events);
  for (const name of ['play', 'pause', 'ended']) video.addEventListener(name, refreshControls, events);
  video.querySelector('source:last-child').addEventListener('error', () => {
    failed = true;
    sync();
  }, events);

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.24;
    sync();
  }, { threshold: [0, .24] });
  observer.observe(hero);
  motion.addEventListener('change', sync, events);
  connection?.addEventListener('change', sync, events);
  root.addEventListener('bootready', sync, events);
  experience.addEventListener('presentationchange', sync, events);
  document.addEventListener('visibilitychange', sync, events);
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && watching) exitFullReel();
  }, events);
  document.addEventListener('keydown', event => {
    if (watching && event.key === 'Escape') exitFullReel();
  }, events);

  render(0);
  refreshControls();
  return () => {
    observer.disconnect();
    exitFullReel();
    video.pause();
  };
}
