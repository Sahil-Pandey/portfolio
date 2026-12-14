import './projects.css';
import './playerone.css';
import './buttons.css'; // shared control styles override section styles
import './ignition.css';
import './premium.css'; // last: palette + typographic finish
import { WorldLayer } from '../components/world/WorldLayer';
import { Ignition } from '../components/Ignition';
import { CareerMap } from '../components/CareerHud';
import { Arcade } from '../components/Arcade';
import { CmeChapter } from '../components/CmeChapter';
import { Collection } from '../components/Collection';
import { Contact } from '../components/Contact';
import { EbayChapter } from '../components/EbayChapter';
import { Experience } from '../components/Experience';
import { Hero } from '../components/Hero';
import { IntelChapter } from '../components/IntelChapter';
import { Loadout } from '../components/Loadout';
import { Preface } from '../components/Preface';
import { SiteHeader } from '../components/SiteHeader';

export default function Home() {
  const email = process.env.PORTFOLIO_PUBLIC_EMAIL?.trim();

  return (
    <Experience>
      <Ignition />
      <div className="experience">
        <WorldLayer />
        <a className="skip" href="#main">Skip to content</a>
        <SiteHeader />
        <CareerMap />
        <main id="main" tabIndex={-1}>
          <Hero />
          <div className="journal">
            <Preface />
            <EbayChapter />
            <CmeChapter />
            <IntelChapter />
            <Arcade />
            <Loadout />
          </div>
          <a className="collection-jump" href="#collection" data-collection-jump="" aria-label="Collection, 0 of 4 figures">
            ◈ <span data-collection-count="">0/4</span>
          </a>
          <div className="figure-toast" data-figure-toast="" role="status" aria-live="polite" />
          <Collection />
        </main>
        <Contact email={email} />
      </div>
    </Experience>
  );
}
