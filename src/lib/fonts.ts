/**
 * Font stacks for canvas/WebGL text. Fonts are self-hosted by next/font, which gives them
 * generated family names, so canvas code reads the real stacks from the CSS variables.
 */
const fallback = {
  display: '"Space Grotesk", system-ui, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, monospace',
  serif: '"Instrument Serif", Georgia, serif',
} as const;

export function fontStack(kind: keyof typeof fallback): string {
  if (typeof document === 'undefined') return fallback[kind];
  const value = getComputedStyle(document.documentElement).getPropertyValue('--' + kind).trim();
  return value || fallback[kind];
}
