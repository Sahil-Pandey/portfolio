'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';

const WorldCanvas = dynamic(() => import('./WorldCanvas'), { ssr: false });

type IdleWindow = Window & { requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };

/**
 * The WebGL world is the heaviest part of the site (three.js + postprocessing), so it is
 * only fetched and started once the intro has finished and the browser is idle — the intro
 * keeps the GPU and network to itself, and first paint on mobile data stays light.
 */
export function WorldLayer() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const experience = hostRef.current?.closest('.experience');
    if (!experience) return;
    const root = experience.closest('#portfolio') ?? document;
    const win = window as IdleWindow;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let ready = false;
    let idle: number | undefined;
    let timer: number | undefined;

    const update = () => setEnabled(ready && !motion.matches && !experience.hasAttribute('data-recruiter-mode'));
    const arm = () => {
      if (ready || idle !== undefined || timer !== undefined) return;
      const go = () => { ready = true; update(); };
      if (win.requestIdleCallback) idle = win.requestIdleCallback(go, { timeout: 1500 });
      else timer = window.setTimeout(go, 250);
    };
    if (!document.documentElement.hasAttribute('data-booting')) arm();
    root.addEventListener('bootready', arm);
    motion.addEventListener('change', update);
    experience.addEventListener('presentationchange', update);
    return () => {
      if (idle !== undefined) win.cancelIdleCallback?.(idle);
      window.clearTimeout(timer);
      root.removeEventListener('bootready', arm);
      motion.removeEventListener('change', update);
      experience.removeEventListener('presentationchange', update);
    };
  }, []);

  return <div className="world-layer" aria-hidden="true" ref={hostRef}>{enabled && <WorldCanvas />}</div>;
}
