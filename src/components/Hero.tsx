import type { CSSProperties } from 'react';

function GlyphWord({ word }: { word: string }) {
  return (
    <span aria-hidden="true">
      {[...word].map((glyph, index) => (
        <span key={index} className={glyph === '.' ? 'hero-glyph title-dot' : 'hero-glyph'} style={{ '--glyph': index } as CSSProperties}>{glyph}</span>
      ))}
    </span>
  );
}

export function Hero() {
  return (
    <section className="hero" id="opening" aria-labelledby="opening-title" data-scene="" data-shot="0">
      <div className="reel-stage" data-stage="" aria-hidden="true">
        <div className="reel-layer layer-0" style={{ '--plate': "var(--opening)", '--shot-ink': "#f0c674" } as CSSProperties}>
          <div className="reel-plate" data-opening-plate="" />
        </div>
        <div className="reel-layer layer-1" style={{ '--plate': "var(--ebay)", '--shot-ink': "#ff9c70" } as CSSProperties}>
          <div className="reel-plate" />
        </div>
        <div className="reel-layer layer-2" style={{ '--plate': "var(--cme)", '--shot-ink': "#86efbe" } as CSSProperties}>
          <div className="reel-plate" />
        </div>
        <div className="reel-layer layer-3" style={{ '--plate': "var(--intel)", '--shot-ink': "#9dccff" } as CSSProperties}>
          <div className="reel-plate" />
        </div>
        <div className="reel-layer layer-4" style={{ '--plate': "var(--projects)", '--shot-ink': "#dda9ff" } as CSSProperties}>
          <div className="reel-plate" />
        </div>
        <video className="reel-video" data-background-reel="" autoPlay muted loop playsInline preload="metadata" poster="/reel/poster.avif">
          <source data-src="/reel/showreel.webm" type={'video/webm; codecs="av01.0.05M.08, opus"'} />
          <source data-src="/reel/showreel.mp4" type="video/mp4" />
        </video>
        <div className="reel-shade" />
        <div className="viewfinder"><i /><i /><i /><i /><b /></div>
        <div className="scene-watermark" data-shot-index="">00</div>
      </div>
      <div className="hero-inner">
        <div className="hero-copy">
          <p className="hero-kicker"><i className="lamp" />{" Software engineering / Portfolio"}</p>
          <h1 id="opening-title" aria-label="Sahil Pandey."><GlyphWord word="Sahil" /><GlyphWord word="Pandey." /></h1>
          <p className="hero-line">I build and operate systems that have to stay up.</p>
          <div className="employer-strip" aria-label="Current and previous employers">
            <a href="#ebay"><small>Currently</small><strong>eBay</strong><span>Platform &amp; Reliability</span></a>
            <div>
              <small>Previously</small>
              <span><a href="#cme"><strong>CME Group</strong></a><span aria-hidden="true"> · </span><a href="#intel"><strong>Intel</strong></a></span>
            </div>
          </div>
          <a className="hero-action" href="#ebay" data-open-scene="">{"Explore my work "}<span aria-hidden="true">↘</span></a>
        </div>
        <div className="film-titles" aria-hidden="true"><span className="mono" data-film-name="">Prologue / The signal</span><strong data-film-title="" /></div>
        <div className="shot-caption mono"><span data-shot-name="">Prologue / The signal</span><span>{"Showreel "}<b>◉</b></span></div>
      </div>
      <div className="reel-controls" aria-label="Showreel controls">
        <button className="reel-play" type="button" data-reel-watch="" hidden>
          <span aria-hidden="true">◉</span><span data-watch-label="">Sound on / Watch full reel</span>
        </button>
        <div className="reel-scrub">
          <label className="visually-hidden" htmlFor="playhead">Scrub showreel</label>
          <input id="playhead" type="range" min="0" max="20" step="0.1" defaultValue="0" data-seconds="0" aria-valuetext="Prologue, 0 seconds" />
          <div className="reel-time mono"><span data-time="">00:00</span><span>00:20</span></div>
        </div>
        <div className="shot-buttons" role="group" aria-label="Jump to a shot">
          <button type="button" className="shot-button" aria-label="Prologue / The signal" aria-pressed="true" data-shot-button="0" data-name="Prologue" data-label="The signal" data-headline="" data-target="#opening" style={{ '--thumbnail': "var(--opening)", '--shot-ink': "#f0c674" } as CSSProperties}><span>00</span><strong>Prologue</strong></button>
          <button type="button" className="shot-button" aria-label="eBay / Incident room" aria-pressed="false" data-shot-button="1" data-name="eBay" data-label="Incident room" data-headline="Keep the lights on." data-target="#ebay" style={{ '--thumbnail': "var(--ebay)", '--shot-ink': "#ff9c70" } as CSSProperties}><span>01</span><strong>eBay</strong></button>
          <button type="button" className="shot-button" aria-label="CME Group / Market floor" aria-pressed="false" data-shot-button="2" data-name="CME Group" data-label="Market floor" data-headline="Inside the exchange." data-target="#cme" style={{ '--thumbnail': "var(--cme)", '--shot-ink': "#86efbe" } as CSSProperties}><span>02</span><strong>CME Group</strong></button>
          <button type="button" className="shot-button" aria-label="Intel / Silicon lab" aria-pressed="false" data-shot-button="3" data-name="Intel" data-label="Silicon lab" data-headline="Down to the silicon." data-target="#intel" style={{ '--thumbnail': "var(--intel)", '--shot-ink': "#9dccff" } as CSSProperties}><span>03</span><strong>Intel</strong></button>
          <button type="button" className="shot-button" aria-label="VIT / Project arcade" aria-pressed="false" data-shot-button="4" data-name="VIT" data-label="Project arcade" data-headline="Before production." data-target="#projects" style={{ '--thumbnail': "var(--projects)", '--shot-ink': "#dda9ff" } as CSSProperties}><span>04</span><strong>VIT</strong></button>
        </div>
        <button className="reel-pause" type="button" data-reel-pause="" aria-label="Pause background reel" hidden>Ⅱ</button>
      </div>
    </section>
  );
}
