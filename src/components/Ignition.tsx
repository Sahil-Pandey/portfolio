/** Opening intro. Server-rendered visible so nothing flashes before it starts; boot.mjs drives it. */
export function Ignition() {
  return (
    <div className="ignition" data-ignition="" data-phase="build" role="dialog" aria-modal="true" aria-label="Intro: Sahil Pandey, On the Line">
      <div className="ig-shutter">
        <canvas className="ig-canvas" aria-hidden="true" />
        <div className="ig-orbit" aria-hidden="true" />
        <div className="ig-composition">
          <div className="ig-title" aria-hidden="true">
            <p className="ig-kicker">On the Line</p>
            <p className="ig-name"><span>Sahil</span>{' '}<em>Pandey</em></p>
            <p className="ig-role">Software engineer</p>
          </div>
          <div className="ig-cta">
            <button type="button" className="ig-enter" data-ig-enter="">
              <span>Enter portfolio</span><small>Sound on</small><i aria-hidden="true">↗</i>
            </button>
            <button type="button" className="ig-mute" data-ig-mute="">Enter without sound</button>
          </div>
        </div>
        <p className="ig-sound" aria-hidden="true">Tap anywhere for sound</p>
        <button type="button" className="ig-skip" data-ig-skip="">Skip intro <span aria-hidden="true">↵</span></button>
      </div>
      <div className="ig-aperture" aria-hidden="true" />
    </div>
  );
}
