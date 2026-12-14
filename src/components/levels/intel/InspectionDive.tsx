import { cameraViews, diveStops, pipelineStages } from '@/lib/inspection/stages';

/** Intel level: a scroll-scrubbed dive from wafer to die, then the inspection bench. Behaviour: lib/inspection/connect.ts. */
export function InspectionDive() {
  return (
    <div className="ib-track" id="intel-dive" data-inspect="">
      <div className="ib-stage" data-inspect-stage="" data-part="dive">
        <canvas className="ib-canvas" data-inspect-canvas="" aria-hidden="true" />

        <div className="ib-dive-hud">
          <div className="ib-dive-head">
            <h3>Dive into the die</h3>
            <span className="mono" data-inspect-readout="">{diveStops[0].readout}</span>
          </div>
          <ol className="ib-rail mono" aria-label="Dive progress">
            {diveStops.map((stop, index) => (
              <li key={stop.name}>
                <button type="button" data-jump={stop.position} aria-current={index === 0 ? 'step' : undefined}>
                  <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{stop.name}
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div className="ib-bench" data-inspect-bench="">
          <div className="ib-bench-head">
            <h3>The inspection bench</h3>
            <span className="mono">Four cameras · one die · automated validation</span>
          </div>

          <div className="ib-architect">
            <img src="/media/sprite-architect.webp" alt="" draggable={false} />
            <button type="button" className="ib-overclock mono" data-inspect-overclock="" aria-keyshortcuts="O">
              <b aria-hidden="true">↯</b> Overclock
            </button>
            <span className="ib-clock mono" data-inspect-clock="">Clock · base</span>
          </div>

          <div className="ib-macro" data-inspect-macro="">
            <span className="ib-tag mono">Macro · image-processing block</span>
            <span className="ib-lens-hint mono">Move the lens over the die</span>
          </div>

          <div className="ib-monitors" aria-label="Four concurrent simulated camera feeds">
            {cameraViews.map((view, index) => (
              <figure key={view.name} className="ib-monitor" data-monitor={index}>
                <figcaption className="mono">
                  <strong>CAM {index}</strong>
                  <span>{view.name}</span>
                  <b data-monitor-state="">Live</b>
                </figcaption>
                <div className="ib-screen" data-screen={index}>
                  <div className={'ib-static silicon-pattern silicon-pattern--' + view.pattern} aria-hidden="true" />
                  <time className="mono" data-timecode="">00:00:00:00</time>
                </div>
              </figure>
            ))}
          </div>

          <div className="ib-pipeline mono" role="group" aria-label="Image-processing pipeline">
            {pipelineStages.map((stage, index) => (
              <button key={stage} type="button" data-stage={index} aria-pressed={index === 0}>
                <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{stage}
              </button>
            ))}
          </div>

          <div className="ib-result" data-inspect-result="" hidden>
            <strong>Validation pass</strong>
            <span className="mono">4/4 streams</span>
            <b data-inspect-metric="">+25%</b>
            <p>Optimized image processing for integrated-circuit solutions.</p>
          </div>

          <div className="ib-address" data-inspect-address="">
            <span className="mono">Host app address space</span>
            <div className="ib-bar" aria-hidden="true"><i data-address-bar="" /></div>
            <code data-address="">0xFFFFFFFF</code>
            <span className="ib-log mono" data-address-log="">32-bit build</span>
          </div>

          <small className="ib-honesty mono">Simulated die and test patterns · no proprietary footage</small>
        </div>
        <canvas className="ib-overlay" data-inspect-overlay="" aria-hidden="true" />

        {/* Where you are in the dive, and a way out at any point. */}
        <div className="ib-guide">
          <div className="ib-progress" aria-hidden="true">
            <i data-inspect-progress="" />
            <ol className="mono">
              <li style={{ left: '0%' }}>Wafer</li>
              <li style={{ left: '17%' }}>Die</li>
              <li style={{ left: '36%' }}>Bench</li>
              <li style={{ left: '84%' }}>Validate</li>
            </ol>
          </div>
          <button type="button" className="ib-skip mono" data-inspect-skip="">
            <span data-inspect-skip-label="">Skip ahead</span> <span aria-hidden="true">↓</span>
          </button>
        </div>
        <p className="ib-cue mono" aria-hidden="true"><span>Scroll to dive in</span><i /></p>
      </div>
    </div>
  );
}
