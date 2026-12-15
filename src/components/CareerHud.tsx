import type { CSSProperties } from 'react';
import { chapters } from '../lib/chapters';

export function CareerMap() {
  return (
    <nav className="career-map" aria-label="Career timeline">
      <span className="career-map-label">Career timeline</span>
      <ol className="career-map-track">
        {chapters.map(({ id, title, period, color }) => (
          <li key={id} style={{ '--node-ink': color } as CSSProperties}>
            <a href={'#' + id}>
              <strong>{title}</strong>
              <small>{period}</small>
            </a>
          </li>
        ))}
      </ol>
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
