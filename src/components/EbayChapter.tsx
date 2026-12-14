import type { CSSProperties } from 'react';
import { LevelTitleCard } from './LevelTitleCard';
import { BlazeStage } from '@/components/levels/ebay/BlazeStage';

export function EbayChapter() {
  return (
    <section className="chapter ebay" id="ebay" aria-labelledby="ebay-employer" data-scene="">
      <LevelTitleCard id="ebay" />
      <div className="chapter-divider mono"><span>01 / Incident room</span><span>{"eBay "}<b>↘</b></span></div>
      <BlazeStage />
      <div className="bz-after">
        <div className="instrument reveal" data-instrument="" data-step="0">
          <div className="instrument-head"><span><i className="lamp" />Incident simulator</span><span>eBay</span></div>
          <div className="instrument-main">
            <div className="instrument-readout">
              <p className="instrument-code" data-code="">08:42 / ALERT</p>
              <strong data-metric="">Latency alert</strong>
            </div>
            <div className="scope" aria-hidden="true">
              <svg viewBox="0 0 240 100" preserveAspectRatio="none">
                <polyline points="0,82 20,81 32,76 45,81 57,66 71,71 83,12 93,86 111,20 122,76 143,51 152,73 179,78 193,74 211,81 240,78" />
              </svg>
              <div className="scope-mask" style={{ '--meter': "88%" } as CSSProperties} />
            </div>
          </div>
          <div className="instrument-buttons" aria-label="Incident simulator" role="group">
            <button type="button" aria-pressed="true" data-metric="Latency alert" data-copy="Triage rising latency and separate a real availability change from alert noise." data-code="08:42 / ALERT" data-meter="88"><span aria-hidden="true">01</span>Detect</button>
            <button type="button" aria-pressed="false" data-metric="Scope the impact" data-copy="Correlate signals, identify the affected services, and get the right owners on the response." data-code="08:46 / INVESTIGATING" data-meter="60"><span aria-hidden="true">02</span>Triage</button>
            <button type="button" aria-pressed="false" data-metric="Verify recovery" data-copy="Check customer-facing health and capture what changed for the next on-call shift." data-code="09:03 / STABLE" data-meter="24"><span aria-hidden="true">03</span>Recover</button>
          </div>
          <p className="instrument-copy" data-readout="" aria-live="polite">Triage rising latency and separate a real availability change from alert noise.</p>
          <small>Illustrative incident · no live telemetry</small>
        </div>
      </div>
    </section>
  );
}
