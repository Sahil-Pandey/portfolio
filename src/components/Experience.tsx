'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { createGameStore } from '../lib/game-store';
import { connectStory } from '../lib/story.mjs';

export function Experience({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!root.current) return;
    const element = root.current;
    const disconnect = connectStory(element, createGameStore());
    let mounted = true;
    let disconnectCinema: (() => void) | undefined;

    const animationPreference = matchMedia('(prefers-reduced-motion: reduce)');
    const enableCinema = () => {
      if (animationPreference.matches || disconnectCinema) return;
      void import('../lib/cinema.mjs').then(({ connectCinema }) => {
        if (mounted && !disconnectCinema && !animationPreference.matches) {
          disconnectCinema = connectCinema(element);
        }
      }).catch(() => {
        // The core portfolio works without the optional cinematic effects.
      });
    };

    enableCinema();
    animationPreference.addEventListener('change', enableCinema);
    return () => {
      mounted = false;
      animationPreference.removeEventListener('change', enableCinema);
      disconnectCinema?.();
      disconnect();
    };
  }, []);

  return <div id="portfolio" ref={root}>{children}</div>;
}
