import type { CSSProperties } from 'react';
import { chapters } from '../lib/chapters';

export function CareerMap() {
  return (
    <nav className="career-map" aria-label="Career timeline">
      <span className="career-map-label">Career map</span>
      {chapters.map(({ id, name, period, color }) => (
        <a key={id} href={'#' + id} style={{ '--node-ink': color } as CSSProperties}>
          <span><strong>{name}</strong><small>{period}</small></span>
        </a>
      ))}
    </nav>
  );
}

export function CareerProgress() {
  return (
    <div className="career-progress" aria-hidden="true">
      <div className="scroll-progress" />
      {chapters.map(({ id, name, color }) => (
        <span key={id} data-xp-marker={id} title={name} style={{ '--node-ink': color } as CSSProperties} />
      ))}
    </div>
  );
}
