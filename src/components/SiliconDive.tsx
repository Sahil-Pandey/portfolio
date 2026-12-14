import type { CSSProperties } from 'react';
import { siliconStops } from '../lib/silicon/runtime';

const feeds = [
  { label: 'Color bars', pattern: 'bars' },
  { label: 'Convergence grid', pattern: 'grid' },
  { label: 'Luma steps', pattern: 'luma' },
  { label: 'Resolution target', pattern: 'target' },
] as const;

export function SiliconDive() {
  return (
    <div className="silicon-dive" id="intel-dive" data-silicon-dive="" data-depth="0">
      <div className="silicon-dive-display" data-silicon-screen="" aria-hidden="true">
        <div className="silicon-static-field" />
      </div>
      <div className="silicon-dive-pin">
        <div className="silicon-dive-hud">
          <div className="silicon-dive-header">
            <h3>Dive into the die</h3>
            <span className="mono" data-depth-readout="">{siliconStops[0].readout}</span>
          </div>
          <div className="silicon-dive-footer">
            <div className="silicon-depth-buttons mono" role="group" aria-label="Microscope depth">
              {siliconStops.map(({ name, position }, index) => (
                <button key={name} type="button" data-silicon-stop={index} data-position={position} aria-pressed={index === 0}>
                  {name}
                </button>
              ))}
            </div>
            <a className="level-next mono" href="#intel-title">Go to the case study <span aria-hidden="true">↓</span></a>
          </div>
        </div>
        <div className="silicon-capture" data-silicon-capture="">
          <div className="silicon-monitor-grid" aria-label="Four concurrent simulated camera feeds">
            {feeds.map(({ label, pattern }, index) => (
              <figure key={pattern} className="silicon-monitor">
                <figcaption className="mono"><strong>CAM {index}</strong><span>{label}</span></figcaption>
                <div className={'silicon-pattern silicon-pattern--' + pattern} aria-hidden="true">
                  <time className="mono" data-silicon-timecode="">00:00:00:00</time>
                </div>
              </figure>
            ))}
          </div>
          <div className="silicon-bits" data-silicon-bits="">
            <strong className="mono">32 <span aria-hidden="true">→</span><span className="visually-hidden">to</span> 64 bit</strong>
            <div className="silicon-register" aria-hidden="true">
              {Array.from({ length: 64 }, (_, index) => (
                <i key={index} style={{ '--bit': index % 32 } as CSSProperties} data-upper={index >= 32 || undefined} />
              ))}
            </div>
            <p>Added 64-bit support to a Windows host application.</p>
          </div>
          <small>Simulated test patterns · no proprietary footage</small>
        </div>
      </div>
    </div>
  );
}

export function SiliconClock() {
  return (
    <div className="silicon-clock">
      <label htmlFor="silicon-clock-value" className="mono">Simulated clock</label>
      <progress id="silicon-clock-value" max={100} value={45} data-silicon-clock="" />
      <span className="mono" data-clock-state="">Base</span>
      <p data-silicon-status="" role="status">Press O or Overclock to boost the clock. Watch the thermal limiter kick in after three seconds.</p>
    </div>
  );
}
