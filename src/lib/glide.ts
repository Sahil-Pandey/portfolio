type LenisLike = { scrollTo: (target: number, options?: { duration?: number; easing?: (t: number) => number; lock?: boolean }) => void };

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Smoothly scroll the page to `y` (document coordinates), through Lenis when it's running. */
export function glideTo(y: number, duration = 1.1) {
  const top = Math.max(0, y);
  const lenis = (window as unknown as { __otlLenis?: LenisLike }).__otlLenis;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { window.scrollTo({ top, behavior: 'instant' as ScrollBehavior }); return; }
  if (lenis) lenis.scrollTo(top, { duration, easing: easeInOut });
  else window.scrollTo({ top, behavior: 'smooth' });
}

/** Document y just past the end of a pinned track, so the next content sits under the header. */
export function afterTrack(track: HTMLElement, headerHeight: number) {
  return track.getBoundingClientRect().bottom + scrollY - headerHeight - 4;
}
