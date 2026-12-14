import type { FireRenderer } from './fireRenderer';
import { addFloorFuel } from './fuel';
import { afterIntro } from '../afterIntro';

/**
 * The eBay title card: comic fire rises inside the letterforms (masked by the word)
 * and licks up from the bottom of the card. The DOM heading keeps only its stroke.
 */
export function connectTitleFire(root: HTMLElement) {
  const intro = root.querySelector<HTMLElement>('#ebay [data-level-intro]');
  const artboard = intro?.querySelector<HTMLElement>('.level-card-artboard');
  const heading = intro?.querySelector<HTMLElement>('.level-name');
  if (!intro || !artboard || !heading) return () => {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const scope = new AbortController();
  let introDone = false; // WebGL fire waits until the opening intro is over
  const canvas = document.createElement('canvas');
  canvas.className = 'level-fire';
  canvas.setAttribute('aria-hidden', 'true');
  artboard.append(canvas);
  const mask = document.createElement('canvas');

  let fire: FireRenderer | null = null;
  let loading = false;
  let raf = 0;
  let visible = false;
  let width = 1;
  let height = 1;

  function off() {
    return reduced.matches || intro!.closest('[data-recruiter-mode]') !== null;
  }

  function drawMask() {
    if (!fire) return;
    const board = artboard!.getBoundingClientRect();
    const rect = heading!.getBoundingClientRect();
    if (!rect.width || !board.width) return;
    const style = getComputedStyle(heading!);
    const scale = 2;
    mask.width = Math.round(rect.width * scale);
    mask.height = Math.round(rect.height * scale);
    const ctx = mask.getContext('2d')!;
    ctx.clearRect(0, 0, mask.width, mask.height);
    ctx.scale(scale, scale);
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = style.letterSpacing;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const metrics = ctx.measureText(heading!.textContent ?? '');
    const ascent = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent;
    const descent = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent;
    const lineHeight = parseFloat(style.lineHeight) || rect.height;
    const baseline = (lineHeight - (ascent + descent)) / 2 + ascent;
    // CSS letter-spacing also trails the last glyph; nudge back by half of it.
    const spacing = parseFloat(style.letterSpacing) || 0;
    ctx.fillStyle = '#fff';
    ctx.fillText(heading!.textContent ?? '', rect.width / 2 + spacing / 2, baseline);
    fire.setMask(mask, {
      x: (rect.left - board.left) / board.width,
      y: 1 - (rect.bottom - board.top) / board.height,
      w: rect.width / board.width,
      h: rect.height / board.height,
    });
  }

  function layout() {
    const rect = artboard!.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    fire?.setSize(width, height, Math.min(devicePixelRatio || 1, 1));
    drawMask();
  }

  function frame(now: number) {
    raf = 0;
    if (!visible || !fire || document.hidden) return;
    raf = requestAnimationFrame(frame);
    const time = now / 1000;
    const progress = Number(intro!.style.getPropertyValue('--level-progress') || 0);
    const fuel = fire.fuel;
    fuel.fill(0);
    addFloorFuel(fuel, 0.45 + 0.5 * progress, time, 0.17);
    fire.uniforms.uMaskFill.value = 0.12 + progress * 0.95;
    fire.render(time);
  }

  function apply() {
    if (off()) {
      cancelAnimationFrame(raf);
      raf = 0;
      fire?.dispose();
      fire = null;
      intro!.removeAttribute('data-fire-live');
      return;
    }
    if (!fire) {
      if (loading || !introDone) return;
      loading = true;
      void import('./fireRenderer').then(({ FireRenderer: Renderer }) => {
        loading = false;
        if (off() || scope.signal.aborted || fire) return;
        try { fire = new Renderer(canvas, { lowPower: matchMedia('(max-width: 767px)').matches }); }
        catch { fire = null; return; }
        fire.uniforms.uSmoke.value = 0.6;
        intro!.setAttribute('data-fire-live', '');
        layout();
        if (visible && !raf) raf = requestAnimationFrame(frame);
      }).catch(() => { loading = false; });
      return;
    }
    layout();
    if (visible && !raf) raf = requestAnimationFrame(frame);
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && fire && !raf) raf = requestAnimationFrame(frame);
  });
  observer.observe(artboard);
  const resize = new ResizeObserver(layout);
  resize.observe(artboard);
  void document.fonts?.ready.then(() => { if (!scope.signal.aborted) drawMask(); });
  reduced.addEventListener('change', apply, { signal: scope.signal });
  root.querySelector('.experience')?.addEventListener('presentationchange', apply, { signal: scope.signal });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && fire && !raf) raf = requestAnimationFrame(frame); }, { signal: scope.signal });
  afterIntro(() => { introDone = true; apply(); }, scope.signal);
  apply();

  return () => {
    scope.abort();
    observer.disconnect();
    resize.disconnect();
    cancelAnimationFrame(raf);
    fire?.dispose();
    canvas.remove();
    intro.removeAttribute('data-fire-live');
  };
}
