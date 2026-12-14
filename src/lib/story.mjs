import { connectFigures } from './figures.mjs';
import { connectReel } from './reel.mjs';
import { startBoot } from './boot.mjs';
import { connectSoundtrack } from './soundtrack.mjs';
import { connectBlaze } from './blaze/connect';
import { connectTitleFire } from './blaze/titleFire';
import { connectInspection } from './inspection/connect';
import { connectMarket } from './market/connect';
import { connectSilicon } from './silicon/connect';
import { connectArcade } from './arcade/connect';
import { connectButtons } from './buttons.mjs';
import { connectPlayerOne } from './playerone/connect';

export function connectStory(root, store) {
  const scope = new AbortController();
  const { signal } = scope;
  const cards = [...root.querySelectorAll('[data-scene]')];
  const header = root.querySelector('.site-header');
  const navigation = [...root.querySelectorAll('.chapter-nav a, .career-map a')];
  const disconnectFigures = connectFigures(root, store);
  startBoot(root, store, signal);
  const disconnectReel = connectReel(root, cards[0], signal);
  const disconnectSoundtrack = connectSoundtrack(root, store);
  const markers = [...header.querySelectorAll('[data-xp-marker]')];
  let active;
  let pending = 0;
  let warp;
  const experience = root.querySelector('.experience');

  for (const link of root.querySelectorAll('.career-map a')) {
    link.addEventListener('click', () => {
      clearTimeout(warp);
      experience.setAttribute('data-warping', '');
      warp = setTimeout(() => experience.removeAttribute('data-warping'), 530);
    }, { signal });
  }

  function update() {
    pending = 0;
    const threshold = window.innerHeight * 0.5;
    const matching = cards.findLast(card => card.getBoundingClientRect().top <= threshold)?.id;
    if (matching !== active) {
      active = matching;
      store.getState().setActiveLevel(active ?? null);
      for (const link of navigation) {
        if (link.hash === '#' + active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }
    const distance = document.documentElement.scrollHeight - window.innerHeight;
    const progress = distance > 0 ? Math.max(0, Math.min(1, window.scrollY / distance)) : 0;
    header.style.setProperty('--progress', String(progress));
    for (const marker of markers) {
      const section = cards.find(section => section.id === marker.dataset.xpMarker);
      const offset = section.getBoundingClientRect().top + window.scrollY - threshold;
      marker.style.left = 100 * Math.max(0, Math.min(1, offset / Math.max(1, distance))) + '%';
      marker.toggleAttribute('data-current', active === section.id);
    }
  }

  function schedule() {
    if (!pending) pending = requestAnimationFrame(update);
  }

  for (const console of root.querySelectorAll('[data-instrument]')) {
    const buttons = [...console.querySelectorAll('button')];
    const description = console.querySelector('[data-readout]');
    const code = console.querySelector('[data-code]');
    const metric = console.querySelector('strong[data-metric]');
    const mask = console.querySelector('.scope-mask');

    function select(button, index) {
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      description.textContent = button.dataset.copy;
      metric.textContent = button.dataset.metric;
      code.textContent = button.dataset.code;
      mask.style.setProperty('--meter', button.dataset.meter + '%');
      console.dataset.step = String(index);
      console.dispatchEvent(new Event('instrumentchange', { bubbles: true }));
    }
    buttons.forEach((button, index) => button.addEventListener('click', () => select(button, index), { signal }));
    console.addEventListener('instrumentstep', event => {
      const index = event.detail;
      if (buttons[index]) select(buttons[index], index);
    }, { signal });
    buttons[0]?.click();
  }
  const disconnectFirefight = connectBlaze(root, store);
  const disconnectTitleFire = connectTitleFire(root);
  const disconnectInspection = connectInspection(root, store);
  const disconnectMarket = connectMarket(root, store);
  const disconnectSilicon = connectSilicon(root, store);
  const disconnectArcade = connectArcade(root, store);
  const disconnectButtons = connectButtons(root);
  const disconnectPlayerOne = connectPlayerOne(root, store);

  const files = [...root.querySelectorAll('[data-file]')];
  const panels = [...root.querySelectorAll('.project-file')];
  files.forEach((button, index) => button.addEventListener('click', () => {
    files.forEach((file, fileIndex) => file.setAttribute('aria-pressed', String(fileIndex === index)));
    panels.forEach((panel, panelIndex) => { panel.hidden = panelIndex !== index; });
    panels[index].dispatchEvent(new Event('filechange', { bubbles: true }));
  }, { signal }));

  window.addEventListener('scroll', schedule, { signal, passive: true });
  window.addEventListener('resize', schedule, { signal });
  update();
  return () => {
    scope.abort();
    disconnectReel();
    disconnectSoundtrack();
    disconnectFigures();
    disconnectFirefight();
    disconnectTitleFire();
    disconnectInspection();
    disconnectMarket();
    disconnectSilicon();
    disconnectArcade();
    disconnectButtons();
    disconnectPlayerOne();
    clearTimeout(warp);
    cancelAnimationFrame(pending);
  };
}
