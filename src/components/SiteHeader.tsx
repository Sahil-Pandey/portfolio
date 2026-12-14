import { CareerProgress } from './CareerHud';

export function SiteHeader() {
  return (
    <header className="site-header">
      <a className="brand" href="#opening" aria-label="Sahil Pandey, opening"><span className="brand-symbol" aria-hidden="true">◈</span>{" SP"}<span>.</span></a>
      <a className="header-work" href="#ebay">{"Selected work "}<span>↘</span></a>
      <div className="header-modes">
        <button type="button" data-recruiter="" aria-pressed="false">Recruiter mode</button>
        <button type="button" data-sound="" aria-pressed="false">Sound off</button>
      </div>
      <a className="header-contact" href="#contact">{"Contact "}<span>↗</span></a>
      <CareerProgress />
    </header>
  );
}
