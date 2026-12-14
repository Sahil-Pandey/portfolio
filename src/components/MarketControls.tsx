import type { CSSProperties } from 'react';
import { candleHeights, isUpCandle } from '../lib/market/chart';

export function MarketDisplay() {
  return (
    <div className="market-screen" data-market-screen="">
      <div className="market-screen-head mono"><span>SIM / CME</span><span data-market-tick="">Steady</span></div>
      <div className="market-chart" aria-hidden="true">
        {candleHeights.map((height, index) => (
          <i key={index} data-down={!isUpCandle(index) || undefined} style={{ '--candle': height + '%' } as CSSProperties} />
        ))}
      </div>
      <strong data-market-spike="" hidden>+40% <small>ingestion</small></strong>
    </div>
  );
}

export function MarketControls() {
  return (
    <>
      <div className="market-note-rain" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <i className="market-banknote" key={i} style={{
            '--bill-x': (i * 29 % 94) + '%',
            '--bill-offset': (i * 7 % 13) * .085 + 's',
            '--bill-spin': (i % 2 ? -1 : 1) * (120 + i * 15) + 'deg',
          } as CSSProperties}>SP</i>
        ))}
      </div>
      <button className="market-bill-handle" type="button" data-market-bill="" aria-describedby="market-help">
        <span className="market-banknote" aria-hidden="true">SP</span>
        <span>Flick a burning bill</span>
      </button>
      <div className="market-flight" data-market-flight="" aria-hidden="true" hidden><i className="market-banknote">SP</i></div>
      <div className="market-coin-flight" data-market-coin-flight="" aria-hidden="true" hidden><i>◈</i><i>SP</i></div>
      <button className="market-tycoon-hotspot" type="button" data-market-tycoon="" aria-label="Flip the Tycoon’s coin"><span aria-hidden="true">◈</span></button>
    </>
  );
}

export function MarketConsole() {
  return (
    <div className="market-actions">
      <div className="market-keys">
        <button type="button" data-market-coin="" aria-describedby="market-help">Flip coin</button>
        <button type="button" data-market-short="" aria-pressed="false">Short market</button>
      </div>
      <p className="market-status" data-market-status="" role="status">Market simulation · no live prices</p>
      <p className="market-help" id="market-help">Drag the SP bill toward the screen, or activate it to flick. Flip a coin, or hold Shift to short the market.</p>
    </div>
  );
}
