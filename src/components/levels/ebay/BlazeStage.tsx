import { blazeLines, blazeServices } from '@/lib/blaze/services';

/** Full-bleed, pinned incident scene for the eBay level. Behaviour lives in lib/blaze/connect.ts. */
export function BlazeStage() {
  return (
    <div className="bz-track" data-blaze="">
      <div className="bz-caption">
        <p className="label">{'Platform & Reliability Engineer · Feb 2026–present'}</p>
        <h2 id="ebay-title">Keep the <em>lights on.</em></h2>
        <p className="lede">
          When eBay is under pressure, my job is to help keep it available around the clock. I triage alerts, respond to incidents and attacks, and work with engineering teams to restore service across a platform powered by 1,000+ microservices. I also build Go and Python tools to make the next incident easier to diagnose.
        </p>
        <ul className="tags">
          <li>Go</li>
          <li>Python</li>
          <li>Grafana</li>
          <li>Prometheus</li>
        </ul>
      </div>
      <div className="bz-stage" data-blaze-stage="" data-phase="waiting">
        <canvas className="bz-plate" data-blaze-plate="" aria-hidden="true" />
        <canvas className="bz-fire" data-blaze-fire="" aria-hidden="true" />

        <div className="bz-hotspots" role="group" aria-label="Burning services. Tap or press Enter on a rack to spray it.">
          {blazeServices.map((service, index) => (
            <button key={service.id} type="button" className="bz-hotspot" data-hotspot={index} data-state="burning"
              aria-label={'Spray ' + service.id}>
              <span className="bz-tag mono">
                <i aria-hidden="true" />
                <b>{service.id}</b>
                <span data-latency="">{service.baseline * 4 + 900}ms</span>
              </span>
              <span className="bz-health" aria-hidden="true"><i /></span>
            </button>
          ))}
        </div>

        <canvas className="bz-fx" data-blaze-fx="" aria-hidden="true" />

        <div className="bz-hero" data-blaze-hero="" data-pose="idle">
          <img className="bz-body" src="/figures/firefighter/body.webp" alt="" draggable={false} />
          <img className="bz-arm" src="/figures/firefighter/arm.webp" alt="" draggable={false} />
          <p className="bz-bubble" data-blaze-bubble="" aria-live="polite">{blazeLines.ready}</p>
        </div>

        <div className="bz-hud mono" aria-live="polite">
          <div className="bz-hud-row">
            <span>Services restored <b data-blaze-restored="">0/5</b></span>
            <time data-blaze-timer="">00:00</time>
          </div>
          <ol className="bz-log" data-blaze-log="" aria-label="Incident timeline" />
        </div>

        <p className="bz-hint mono" data-blaze-hint="">Tap a burning rack to spray it</p>

        {/* Guided flow: fire → grab the hose → racks go green → continue. Swiping always scrolls. */}
        <div className="bz-cta" data-blaze-cta="">
          <p className="bz-cta-kicker mono"><i aria-hidden="true" /> Sev-1 · services on fire</p>
          <button type="button" className="bz-start" data-blaze-start="">
            <span className="bz-start-icon" aria-hidden="true" />
            Grab the hose
          </button>
        </div>
        <button type="button" className="bz-continue mono" data-blaze-continue="" hidden>
          All services green · Continue <span aria-hidden="true">↓</span>
        </button>
        <p className="bz-scrollcue mono" aria-hidden="true"><span>Scroll</span><i /></p>

        <div className="bz-stamp" data-blaze-stamp="" hidden>
          <strong>Incident resolved</strong>
          <span className="mono">MTTR <b data-blaze-mttr="">00:00</b></span>
        </div>

        <small className="bz-honesty mono">Illustrative incident · no live telemetry</small>
      </div>
    </div>
  );
}
