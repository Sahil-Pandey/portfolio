/**
 * Shared pointer feel for controls (see app/buttons.css):
 * - every plate, segment and card gets a cursor-following light (--mx/--my),
 * - plates are pulled a few pixels toward the cursor (magnetic),
 * - project screens tilt toward the cursor,
 * - presses send out a shockwave from the click point.
 */
const PLATES = '.hero-action, .text-link, .level-next, .ib-overclock, .footer-links > a, .footer-links > button, .market-keys button, .header-modes button, .coin-slot';
const SEGMENTS = '.instrument button, .ib-pipeline button, .ib-rail button, .chapter-nav a, .shelf-files button';
const CARDS = '.skill-cluster';
const LIT = PLATES + ', ' + SEGMENTS + ', ' + CARDS;

export function connectButtons(root) {
  const scope = new AbortController();
  const { signal } = scope;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer: fine)');
  let current = null;
  let tilt = null;

  function release(element) {
    element.style.removeProperty('--pull-x');
    element.style.removeProperty('--pull-y');
  }

  root.addEventListener('pointermove', event => {
    const target = event.target instanceof Element ? event.target : null;
    const lit = target?.closest(LIT) ?? null;
    if (current && current !== lit) release(current);
    current = lit;
    if (lit) {
      const box = lit.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      lit.style.setProperty('--mx', x.toFixed(0) + 'px');
      lit.style.setProperty('--my', y.toFixed(0) + 'px');
      if (!reduced.matches && fine.matches && lit.matches(PLATES)) {
        const pull = (value, size) => Math.max(-6, Math.min(6, (value - size / 2) * 0.16));
        lit.style.setProperty('--pull-x', pull(x, box.width).toFixed(1) + 'px');
        lit.style.setProperty('--pull-y', pull(y, box.height).toFixed(1) + 'px');
      }
    }

    const screen = target?.closest('[data-tilt]') ?? null;
    if (tilt && tilt !== screen) { tilt.style.setProperty('--rx', '0deg'); tilt.style.setProperty('--ry', '0deg'); }
    tilt = screen;
    if (screen && !reduced.matches && fine.matches) {
      const box = screen.getBoundingClientRect();
      const nx = (event.clientX - box.left) / box.width - 0.5;
      const ny = (event.clientY - box.top) / box.height - 0.5;
      screen.style.setProperty('--rx', (nx * 8).toFixed(2) + 'deg');
      screen.style.setProperty('--ry', (-ny * 6).toFixed(2) + 'deg');
    }
  }, { signal, passive: true });

  root.addEventListener('pointerleave', () => {
    if (current) release(current);
    if (tilt) { tilt.style.setProperty('--rx', '0deg'); tilt.style.setProperty('--ry', '0deg'); }
    current = tilt = null;
  }, { signal });

  root.addEventListener('pointerdown', event => {
    if (reduced.matches) return;
    const target = event.target instanceof Element ? event.target.closest(PLATES + ', ' + SEGMENTS) : null;
    if (!target || target.matches('.coin-slot')) return;
    const box = target.getBoundingClientRect();
    const ring = document.createElement('span');
    ring.className = 'btn-ripple';
    ring.setAttribute('aria-hidden', 'true');
    ring.style.left = event.clientX - box.left + 'px';
    ring.style.top = event.clientY - box.top + 'px';
    target.append(ring);
    ring.addEventListener('animationend', () => ring.remove(), { once: true });
  }, { signal, passive: true });

  return () => scope.abort();
}
