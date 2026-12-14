import type { CSSProperties } from 'react';

const levels = [
  ['eBay', '#ff7a3c'],
  ['CME Group', '#7ff0bd'],
  ['Intel', '#8cc8ff'],
  ['VIT', '#b77dff'],
] as const;

/** Opening intro. Server-rendered visible so nothing flashes before it starts; boot.mjs drives it. */
export function Ignition() {
  return (
    <div className="ignition" data-ignition="" data-phase="build" role="dialog" aria-modal="true" aria-label="Intro: Sahil Pandey, On the Line">
      <canvas className="ig-canvas" aria-hidden="true" />
      <div className="ig-title" aria-hidden="true">
        <p className="ig-kicker">Player one <i /> ready</p>
        <p className="ig-name">
          <span data-text="Sahil">Sahil</span>
          <span data-text="Pandey">Pandey</span>
        </p>
        <p className="ig-role"><em>On the line</em><span>Software engineer</span></p>
        <ul className="ig-levels">
          {levels.map(([name, color], index) => (
            <li key={name} style={{ '--c': color, '--i': index } as CSSProperties}><b />{name}</li>
          ))}
        </ul>
      </div>
      <div className="ig-cta">
        <button type="button" className="ig-enter" data-ig-enter="">
          <span>Enter</span><small>sound on ♪</small>
        </button>
        <button type="button" className="ig-mute" data-ig-mute="">Enter without sound</button>
      </div>
      <p className="ig-sound" aria-hidden="true"><i /><i /><i /><i /> Tap anywhere for sound</p>
      <button type="button" className="ig-skip" data-ig-skip="">Skip intro <span aria-hidden="true">↵</span></button>
      <i className="ig-slash" aria-hidden="true" />
    </div>
  );
}
