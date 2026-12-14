import type { CSSProperties } from 'react';
import { LevelTitleCard } from './LevelTitleCard';
import { SiliconClock } from './SiliconDive';
import { InspectionDive } from '@/components/levels/intel/InspectionDive';

export function IntelChapter() {
  return (
    <section className="chapter intel" id="intel" aria-labelledby="intel-employer" data-scene="">
      <LevelTitleCard id="intel" />
      <div className="chapter-divider mono"><span>03 / Silicon lab</span><span>{"Intel "}<b>↘</b></span></div>
      <InspectionDive />
      <div className="chapter-grid">
        <div className="chapter-copy reveal">
          <p className="label">Software Engineer Intern · Dec 2022–Jun 2023</p>
          <h2 id="intel-title">Down to<br /><em>the silicon.</em></h2>
          <p className="lede">
            I optimized image processing for integrated-circuit solutions, added 64-bit support to a Windows host application, and automated detection of four concurrent camera streams. I also fixed GCC x86 compilation issues and debugged multithreaded software.
          </p>
          <ul className="tags">
            <li>Image processing</li>
            <li>Windows x64</li>
            <li>GCC</li>
            <li>Validation automation</li>
          </ul>
        </div>
        <div className="chapter-visual">
          <div className="figure-stage figure-architect" data-silicon-arena="" data-figure="architect" data-rive="/figures/architect.riv" data-state="idle">
            <div className="figure-set" aria-hidden="true">
              <div className="figure-scenery" data-plate="" />
              <div className="stage-grid" />
              <div className="stage-horizon" />
              <svg className="circuit-paths" aria-hidden="true" viewBox="0 0 520 360" preserveAspectRatio="none">
                <path pathLength="1" d="M278 294H178L133 249H68V210H0M278 294H354L400 248H467V122H520M278 294H220V335H122L98 360M278 294H402L467 359H520" />
                <path pathLength="1" d="M278 294V230L332 176V106L387 51H520M278 294H196L149 247V151H40L0 112" />
              </svg>
            </div>
            <div className="figure-interface" aria-hidden="true"><span>CASE / INTEL</span><span data-figure-state="">IDLE</span></div>
            <div className="figure-shadow" aria-hidden="true" />
            <div className="figure-puppet" data-puppet="" aria-hidden="true">
              <div className="figure-sprite" />
              <canvas className="rive-surface" hidden />
            </div>
            <canvas className="figure-particles" aria-hidden="true" />
            <span className="silicon-steam" aria-hidden="true" />
            <div className="figure-dialogue" data-dialogue="" aria-live="polite">“Let’s see what this thing can do.”</div>
            <button className="figure-action" type="button" data-silicon-overclock="" aria-keyshortcuts="O"><span><b aria-hidden="true">↯</b>Overclock</span></button>
          </div>
          <SiliconClock />
          <div className="instrument reveal" data-instrument="" data-step="0">
            <div className="instrument-head"><span><i className="lamp" />Inspect the lab</span><span>Intel</span></div>
            <div className="instrument-main">
              <div className="instrument-readout">
                <p className="instrument-code" data-code="">DIE / IMAGING</p>
                <strong data-metric="">+25%</strong>
              </div>
              <div className="scope" aria-hidden="true">
                <svg viewBox="0 0 240 100" preserveAspectRatio="none">
                  <polyline points="0,86 18,86 18,20 38,20 38,86 60,86 60,20 80,20 80,86 102,86 102,20 122,20 122,86 144,86 144,20 164,20 164,86 184,86 184,20 204,20 204,86 240,86" />
                </svg>
                <div className="scope-mask" style={{ '--meter': "74%" } as CSSProperties} />
              </div>
            </div>
            <div className="instrument-buttons" aria-label="Inspect the lab" role="group">
              <button type="button" aria-pressed="true" data-metric="+25%" data-copy="Optimized image processing for integrated-circuit solutions." data-code="DIE / IMAGING" data-meter="74"><span aria-hidden="true">01</span>Imaging</button>
              <button type="button" aria-pressed="false" data-metric="4 feeds" data-copy="Automated detection of four concurrent camera streams." data-code="CAPTURE / CONCURRENCY" data-meter="92"><span aria-hidden="true">02</span>Streams</button>
              <button type="button" aria-pressed="false" data-metric="−60%" data-copy="Reduced manual validation time with scripting automation." data-code="HOST / VALIDATION" data-meter="40"><span aria-hidden="true">03</span>Validation</button>
            </div>
            <p className="instrument-copy" data-readout="" aria-live="polite">Optimized image processing for integrated-circuit solutions.</p>
            <small>Portfolio reconstruction · no proprietary footage</small>
          </div>
        </div>
      </div>
    </section>
  );
}
