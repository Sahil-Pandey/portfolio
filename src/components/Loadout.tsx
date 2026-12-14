import type { CSSProperties } from 'react';
import { skillCategories, totalSkills } from '../data/skills';
import type { ChapterId } from '../lib/chapters';

const LEVEL_LABEL: Record<ChapterId, string> = { ebay: 'eBay', cme: 'CME', intel: 'Intel', projects: 'VIT' };
const LEVEL_INK: Record<ChapterId, string> = { ebay: '#ff9c70', cme: '#86efbe', intel: '#9dccff', projects: '#dda9ff' };
const GLYPHS: Record<string, string> = {
  languages: '{ }', backend: '⌘', data: '≋', cloud: '☁', databases: '◫', systems: '⚙', ai: '✦', practices: '◎',
};

const longest = Math.max(...skillCategories.flatMap(category => category.skills.map(skill => skill.years)));

export function Loadout() {
  return (
    <section id="loadout" className="loadout" aria-labelledby="loadout-title" data-loadout="">
      <div className="loadout-backdrop" aria-hidden="true" />
      <div className="chapter-divider mono"><span>05 / Loadout</span><span>{"Skills "}<b>◆</b></span></div>
      <div className="loadout-heading reveal">
        <div>
          <p className="label">Inventory · verified against the résumé</p>
          <h2 id="loadout-title">The <em>loadout.</em></h2>
          <p className="loadout-lede">
            Every slot is a skill I have used on the line. The bar is proficiency, the number is years,
            and the badges show the level where it was used. Hover or focus a skill to light up that level on the career map.
          </p>
        </div>
        <dl className="loadout-stats mono">
          <div><dt>Skills</dt><dd>{totalSkills}</dd></div>
          <div><dt>Categories</dt><dd>{skillCategories.length}</dd></div>
          <div><dt>Years on the line</dt><dd>{longest}</dd></div>
        </dl>
      </div>

      <div className="inventory" role="list">
        {skillCategories.map((category, categoryIndex) => (
          <article
            key={category.id}
            className="skill-cluster reveal"
            data-cluster={category.id}
            role="listitem"
            aria-labelledby={'cluster-' + category.id}
            style={{ '--cluster-ink': category.ink, '--cluster-delay': `${categoryIndex * 70}ms` } as CSSProperties}
          >
            <header className="cluster-head">
              <span className="cluster-glyph" aria-hidden="true">{GLYPHS[category.id] ?? '◆'}</span>
              <h3 id={'cluster-' + category.id} className="mono">{category.name}</h3>
              <span className="cluster-count mono">{String(category.skills.length).padStart(2, '0')}</span>
            </header>
            <ul className="cluster-skills">
              {category.skills.map(skill => (
                <li
                  key={skill.name}
                  tabIndex={0}
                  className="skill-node"
                  data-skill=""
                  data-cluster={category.id}
                  data-used={skill.usedAt.join(',')}
                  style={{ '--meter': String(skill.proficiency) } as CSSProperties}
                >
                  <span className="skill-row">
                    <span className="skill-name">{skill.name}</span>
                    <span className="skill-years mono">{skill.years}<small>y</small></span>
                  </span>
                  <span className="skill-meter" aria-label={`Proficiency ${Math.round(skill.proficiency * 10)} of 10`}>
                    {Array.from({ length: 10 }, (_, i) => <i key={i} data-on={i < Math.round(skill.proficiency * 10) || undefined} />)}
                  </span>
                  <span className="skill-card-levels mono">
                    {skill.usedAt.map(id => (
                      <a key={id} href={'#' + id} style={{ '--level-ink': LEVEL_INK[id] } as CSSProperties}>{LEVEL_LABEL[id]} ↗</a>
                    ))}
                  </span>
                  <span className="skill-detail" role="tooltip">{skill.note}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <p className="loadout-footnote mono reveal">
        Stats verified against <a className="text-link" href="/Sahil-Pandey-Resume.pdf" target="_blank" rel="noopener noreferrer">the résumé ↗</a>
      </p>
    </section>
  );
}
