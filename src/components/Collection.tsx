import type { CSSProperties } from 'react';

export function Collection() {
  return (
    <section id="collection" className="figure-collection" aria-labelledby="collection-title">
      <div className="chapter-divider mono"><span>Collection</span><span data-shelf-count="">0 / 4 unlocked</span></div>
      <div className="collection-head">
        <h2 id="collection-title">{"The "}<em>collectibles.</em></h2>
        <p>Resolve the eBay incident, deploy the CME pipeline, overclock the Intel lab, and beat the final semester in the arcade to unlock their figures.</p>
      </div>
      <div className="toy-shelf">
        <a className="toy-pack" data-pack="firefighter" href="#ebay-title" style={{ '--toy': "#ff8854" } as CSSProperties}>
          <span className="toy-hole" aria-hidden="true" />
          <span className="toy-label">ISSUE / 01</span>
          <span className="toy-shell" aria-hidden="true"><i className="toy-art" /><i className="toy-gloss" /></span>
          <strong>The Firefighter</strong>
          <span data-pack-status="">Locked ↗</span>
        </a>
        <a className="toy-pack" data-pack="tycoon" href="#cme-title" style={{ '--toy': "#eece76" } as CSSProperties}>
          <span className="toy-hole" aria-hidden="true" />
          <span className="toy-label">ISSUE / 02</span>
          <span className="toy-shell" aria-hidden="true"><i className="toy-art" /><i className="toy-gloss" /></span>
          <strong>The Tycoon</strong>
          <span data-pack-status="">Locked ↗</span>
        </a>
        <a className="toy-pack" data-pack="architect" href="#intel-title" style={{ '--toy': "#6df5ed" } as CSSProperties}>
          <span className="toy-hole" aria-hidden="true" />
          <span className="toy-label">ISSUE / 03</span>
          <span className="toy-shell" aria-hidden="true"><i className="toy-art" /><i className="toy-gloss" /></span>
          <strong>The Architect</strong>
          <span data-pack-status="">Locked ↗</span>
        </a>
        <a className="toy-pack" data-pack="player" href="#projects-title" style={{ '--toy': "#b07cff" } as CSSProperties}>
          <span className="toy-hole" aria-hidden="true" />
          <span className="toy-label">ISSUE / 04</span>
          <span className="toy-shell" aria-hidden="true"><i className="toy-art" /><i className="toy-gloss" /></span>
          <strong>Player One</strong>
          <span data-pack-status="">Locked ↗</span>
        </a>
      </div>
      <div className="figure-team" data-team="" hidden>
        <div className="team-art" aria-hidden="true"><i className="team-firefighter" /><i className="team-tycoon" /><i className="team-architect" /><i className="team-player" /></div>
        <div className="team-copy">
          <p className="label">4 / 4 · Team-up unlocked</p>
          <h3>Different worlds.<br /><em>Same engineer.</em></h3>
          <a className="text-link" href="#contact">Let’s talk ↗</a>
        </div>
      </div>
    </section>
  );
}
