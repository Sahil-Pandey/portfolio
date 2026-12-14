import type { GameStore } from '../game-store';
import { ensureArcadeFrame } from './runtime';

/**
 * Wires the project arcade + skill loadout to the 3D world and the career map.
 * - Coin slot clicks bump `coins`/`coinAt`; the cabinets burst tokens.
 * - Shelf file buttons steer which cabinet runs attract mode.
 * - Hovering/focusing a skill node highlights the career-map levels it shipped at
 *   and floats the matching cluster in the 3D skill constellation.
 */
export function connectArcade(root: HTMLElement, store: GameStore) {
  const section = root.querySelector<HTMLElement>('.arcade');
  const loadout = root.querySelector<HTMLElement>('[data-loadout]');
  if (!section && !loadout) return () => {};
  const experience = (section ?? loadout)!.closest<HTMLElement>('.experience');
  if (!experience) return () => {};
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const abort = new AbortController();
  const signal = abort.signal;
  const frame = ensureArcadeFrame(experience);
  const allowed = () => !store.getState().recruiter;

  let arcadeVisible = false;
  let loadoutVisible = false;

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === section) arcadeVisible = entry.isIntersecting;
      else loadoutVisible = entry.isIntersecting;
    }
    frame.active = arcadeVisible || loadoutVisible;
  }, { threshold: 0.08 });
  if (section) observer.observe(section);
  if (loadout) observer.observe(loadout);

  // --- Coin slot -----------------------------------------------------------
  const slot = section?.querySelector<HTMLButtonElement>('[data-coin-slot]');
  const count = section?.querySelector<HTMLElement>('[data-coin-count]');

  const renderCount = () => {
    if (count) count.textContent = `${frame.coins} credit${frame.coins === 1 ? '' : 's'}`;
  };

  const insertCoin = () => {
    if (!allowed() || document.hidden) return;
    frame.coins += 1;
    frame.coinAt = performance.now();
    renderCount();
    if (!motion.matches && slot) {
      slot.animate?.(
        [
          { transform: 'translateY(0) scale(1)' },
          { transform: 'translateY(2px) scale(0.97)' },
          { transform: 'translateY(0) scale(1)' },
        ],
        { duration: 180, easing: 'ease-out' },
      );
    }
    slot?.dispatchEvent(new CustomEvent('arcadecue', {
      detail: { coins: frame.coins },
      bubbles: true,
    }));
  };

  if (slot) slot.addEventListener('click', insertCoin, { signal });

  // --- Shelf selection → cabinet ------------------------------------------
  section?.querySelectorAll<HTMLButtonElement>('[data-file]').forEach(button => {
    button.addEventListener('click', () => {
      const index = Number(button.dataset.file);
      if (Number.isFinite(index)) frame.selected = index;
    }, { signal });
  });

  // --- Skill nodes → career map + constellation ----------------------------
  const mapLinks = [...root.querySelectorAll<HTMLAnchorElement>('.career-map a')];
  const mapNav = root.querySelector<HTMLElement>('.career-map');

  const spotlight = (used: string[], cluster: string | null) => {
    frame.cluster = cluster;
    mapNav?.toggleAttribute('data-scouting', used.length > 0);
    mapLinks.forEach(link => {
      const id = link.getAttribute('href')?.slice(1) ?? '';
      link.toggleAttribute('data-linked', used.includes(id));
    });
  };

  const clearSpotlight = () => spotlight([], null);

  loadout?.querySelectorAll<HTMLElement>('[data-skill]').forEach(node => {
    const used = (node.dataset.used ?? '').split(',').filter(Boolean);
    const cluster = node.dataset.cluster ?? null;
    const on = () => { if (allowed()) spotlight(used, cluster); };
    node.addEventListener('pointerenter', on, { signal });
    node.addEventListener('focus', on, { signal });
    node.addEventListener('pointerleave', clearSpotlight, { signal });
    node.addEventListener('blur', clearSpotlight, { signal });
  });

  loadout?.querySelectorAll<HTMLElement>('[data-cluster]').forEach(cluster => {
    const id = cluster.dataset.cluster ?? null;
    // Cluster hover only floats the constellation; leave map links to skill nodes.
    const onCluster = () => { if (allowed()) frame.cluster = id; };
    cluster.addEventListener('pointerenter', onCluster, { signal });
    cluster.addEventListener('pointerleave', clearSpotlight, { signal });
  });

  renderCount();
  return () => {
    abort.abort();
    observer.disconnect();
    clearSpotlight();
  };
}
