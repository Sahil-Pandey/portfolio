type IdleWindow = Window & { requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number };

/**
 * Runs `callback` once the opening intro has released the page (or right away if there is
 * no intro), at the browser's next idle moment. Heavy, below-the-fold work (WebGL scenes)
 * waits for this so the intro keeps the network and GPU to itself.
 */
export function afterIntro(callback: () => void, signal?: AbortSignal) {
  const run = () => {
    if (signal?.aborted) return;
    const win = window as IdleWindow;
    if (win.requestIdleCallback) win.requestIdleCallback(() => { if (!signal?.aborted) callback(); }, { timeout: 1200 });
    else window.setTimeout(() => { if (!signal?.aborted) callback(); }, 200);
  };
  if (!document.documentElement.hasAttribute('data-booting')) { run(); return; }
  const root = document.getElementById('portfolio') ?? document;
  root.addEventListener('bootready', run, { once: true, signal });
}
