/** Player One — the VIT persona. The cabinet screen in the art is a live, playable boss fight (lib/playerone). */
export function PlayerOne() {
  return (
    <div className="p1" data-p1="" data-state="idle">
      <div className="p1-stage" data-p1-stage="" tabIndex={-1} aria-label="Player One arcade cabinet">
        <div className="p1-world" data-p1-world="">
          <img className="p1-art" src="/media/vit.webp" alt="Sahil as a VIT student, sitting on a glowing Player One arcade cabinet with a laptop." draggable={false} />
          <canvas className="p1-screen" data-p1-canvas="" aria-hidden="true" />
        </div>
        <div className="p1-crt" aria-hidden="true" />

        <div className="p1-hud p1-hud--top mono">
          <span className="p1-badge">Player one</span>
          <span>VIT Vellore · B.Tech CS</span>
          <span className="p1-time">Time <b data-p1-time="">00:00</b></span>
        </div>

        <div className="p1-intro">
          <p className="mono">Boss fight · Final semester</p>
          <h3>Four projects.<br /><em>One final boss.</em></h3>
          <p className="p1-intro-copy">
            Dodge the bugs, ship code at the boss, and collect each project as a power-up:
            Grid spreads your shots, Chatty fires faster, CoviDB shields you, Homie Music slows time to the beat.
          </p>
        </div>

        <p className="p1-banner" data-p1-banner="" hidden />
        <p className="p1-toast mono" data-p1-toast="" role="status" hidden />

        <div className="p1-controls">
          <button type="button" className="p1-start" data-p1-start="">
            <i aria-hidden="true">▶</i><span>Press start</span><small className="mono">1 credit</small>
          </button>
          <button type="button" className="p1-exit mono" data-p1-exit="">Exit · Esc</button>
          <p className="p1-keys mono" aria-hidden="true">Move: mouse, touch or ←↑↓→ / WASD · Fire: hold click or Space</p>
        </div>
      </div>
      <p className="p1-static mono">Recruiter view: boss fight skipped · Player One unlocked</p>
    </div>
  );
}
