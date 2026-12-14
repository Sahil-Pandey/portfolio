import type { CSSProperties } from 'react';
import { LevelTitleCard } from './LevelTitleCard';
import { MarketConsole, MarketControls, MarketDisplay } from './MarketControls';

export function CmeChapter() {
  return (
    <section className="chapter cme" id="cme" aria-labelledby="cme-employer" data-scene="">
      <LevelTitleCard id="cme" />
      <div className="chapter-divider mono"><span>02 / Market floor</span><span>{"CME Group "}<b>↘</b></span></div>
      <div className="chapter-grid">
        <div className="chapter-copy reveal">
          <p className="label">Software Engineer II · Jul 2023–Feb 2026</p>
          <h2 id="cme-title">Inside the<br /><em>exchange.</em></h2>
          <p className="lede">
            I built software behind financial markets: regulatory reporting in Java and Spring Boot, Kafka ingestion, and Spark data pipelines. I also worked on cloud costs, database performance, and getting releases out faster.
          </p>
          <ul className="tags">
            <li>Java</li>
            <li>Apache Kafka</li>
            <li>Apache Spark</li>
            <li>AWS</li>
            <li>GCP</li>
          </ul>
        </div>
        <div className="chapter-visual market-floor" data-market="" data-market-trend="steady" data-market-gate="0">
          <div className="figure-stage figure-tycoon" data-market-arena="" data-figure="tycoon" data-rive="/figures/tycoon.riv" data-state="idle">
            <div className="figure-set" aria-hidden="true">
              <div className="figure-scenery" data-plate="" />
              <div className="stage-grid" />
              <div className="stage-horizon" />
            </div>
            <div className="figure-interface" aria-hidden="true"><span>CASE / CME</span><span data-figure-state="">IDLE</span></div>
            <div className="figure-shadow" aria-hidden="true" />
            <div className="figure-puppet" data-puppet="" aria-hidden="true">
              <div className="figure-sprite" />
              <canvas className="rive-surface" hidden />
            </div>
            <canvas className="figure-particles" aria-hidden="true" />
            <MarketDisplay />
            <div className="figure-dialogue" data-dialogue="" aria-live="polite">“Still on the clock.”</div>
            <MarketControls />
            <button className="figure-crossover" type="button" data-crossover="" hidden>Call the Firefighter ↗</button>
          </div>
          <MarketConsole />
          <div className="instrument reveal" data-instrument="" data-step="0">
            <div className="instrument-head"><span><i className="lamp" />Explore the data path</span><span>CME Group</span></div>
            <div className="instrument-main">
              <div className="instrument-readout">
                <p className="instrument-code" data-code="">KAFKA / INGEST</p>
                <strong data-metric="">+40%</strong>
              </div>
              <div className="scope" aria-hidden="true">
                <svg viewBox="0 0 240 100" preserveAspectRatio="none">
                  <polyline points="0,90 22,90 22,83 52,83 52,69 75,69 75,75 98,75 98,58 122,58 122,43 159,43 159,48 175,48 175,27 218,27 218,12 240,12" />
                </svg>
                <div className="scope-mask" style={{ '--meter': "65%" } as CSSProperties} />
              </div>
            </div>
            <div className="instrument-buttons" aria-label="Explore the data path" role="group">
              <button type="button" aria-pressed="true" data-metric="+40%" data-copy="Optimized Kafka-based ingestion for financial data flows." data-code="KAFKA / INGEST" data-meter="65"><span aria-hidden="true">01</span>Ingest</button>
              <button type="button" aria-pressed="false" data-metric="−50%" data-copy="Cut transformation time with Spark and Python data pipelines." data-code="SPARK / TRANSFORM" data-meter="48"><span aria-hidden="true">02</span>Transform</button>
              <button type="button" aria-pressed="false" data-metric="+30%" data-copy="Improved regulatory reporting performance with Java, Spring Boot, and Spark." data-code="JAVA / REPORT" data-meter="78"><span aria-hidden="true">03</span>Report</button>
              <button type="button" aria-pressed="false" data-metric="−60%" data-copy="Shortened deployment time by automating CI/CD." data-code="CI/CD / DEPLOY" data-meter="35"><span aria-hidden="true">04</span>Deploy</button>
            </div>
            <p className="instrument-copy" data-readout="" aria-live="polite">Optimized Kafka-based ingestion for financial data flows.</p>
            <small>Résumé outcomes · not live market data</small>
          </div>
        </div>
      </div>
    </section>
  );
}
