import { LevelTitleCard } from './LevelTitleCard';
import { ProjectArt } from './ProjectArt';
import { PlayerOne } from './PlayerOne';

const projects = [
  {
    kind: '01 / Machine learning', name: 'Flipkart Grid', meta: 'Project mentee · Aug–Nov 2021', stat: 'Top 30 / 25,000+',
    copy: 'Built and pitched machine-learning models that grouped users by socioeconomic indicators. Reached the top 30 teams out of 25,000+ in a multi-stage competition.',
    tags: ['Segmentation', 'Machine learning', 'Ideation'], glyph: '◆',
  },
  {
    kind: '02 / Web', name: 'Chatty', meta: 'Real-time chat', stat: 'Live sockets',
    copy: 'Built a responsive chat app with profiles, selectable avatars, email sign-in, and real-time messaging backed by MongoDB.',
    tags: ['React', 'Node.js', 'Socket.IO', 'MongoDB'], glyph: '●',
  },
  {
    kind: '03 / Android', name: 'CoviDB', meta: 'Health information and records', stat: 'Pandemic toolkit',
    copy: 'Built an Android app to find and review hospitals and pharmacies, view COVID-19 statistics and helplines, and keep personal health records.',
    tags: ['Java', 'Kotlin', 'Authentication'], glyph: '✚', source: 'https://github.com/Sahil-Pandey/CoviDB-App',
  },
  {
    kind: '04 / Android', name: 'Homie Music', meta: 'Music player', stat: 'Mood playlists',
    copy: 'Built a local music player with mood-based playlists, sorting, search, albums, and playback controls.',
    tags: ['Java', 'Kotlin', 'Android'], glyph: '♪',
  },
];

export function Arcade() {
  return (
    <section id="projects" className="arcade" aria-labelledby="projects-employer" data-scene="">
      <LevelTitleCard id="projects" />
      <div className="chapter-divider mono"><span>04 / Project arcade</span><span>{"VIT Vellore "}<b>↘</b></span></div>
      <div className="arcade-heading reveal">
        <div>
          <p className="label">B.Tech / Computer Science</p>
          <h2 id="projects-title">Before<br /><em>production.</em></h2>
        </div>
        <div className="arcade-play">
          <p id="arcade-play-hint">This cabinet is playable. Dodge bugs and beat the final boss.</p>
          <button type="button" className="p1-start" data-p1-launch="" aria-describedby="arcade-play-hint" aria-controls="player-one">
            <i aria-hidden="true">▶</i><span>Play arcade game</span>
          </button>
        </div>
      </div>
      <PlayerOne />
      <div className="coin-slot-wrap arcade-credits">
        <button type="button" className="coin-slot" data-coin-slot="">
          <span className="coin-slot-slit" aria-hidden="true" />
          <span className="coin-slot-label mono">Insert coin</span>
        </button>
        <span className="coin-count mono" data-coin-count="" aria-live="polite">0 credits</span>
      </div>
      <div className="shelf reveal">
        <div className="shelf-files" role="group" aria-label="Choose a project">
          {projects.map((project, index) => (
            <button key={project.name} type="button" data-file={index} aria-pressed={index === 0} aria-controls={'project-' + index}>
              <i className="shelf-glyph" aria-hidden="true">{project.glyph}</i>
              <small>{project.kind}</small>
              <strong>{project.name}</strong>
              <span aria-hidden="true">↗</span>
            </button>
          ))}
        </div>
        <div className="shelf-preview">
          {projects.map((project, index) => (
            <article key={project.name} className="project-file" id={'project-' + index} hidden={index !== 0}>
              <div className={'file-visual file-' + index} data-tilt="">
                <div className="file-screen">
                  <ProjectArt index={index} />
                  <span className="file-scan" aria-hidden="true" />
                  <span className="file-case mono" aria-hidden="true">Case {String(index + 1).padStart(2, '0')}</span>
                  <span className="file-start mono" aria-hidden="true">Press start</span>
                </div>
                <div className="file-deck" aria-hidden="true"><i /><i /><i /><b /></div>
              </div>
              <div className="file-copy">
                <div className="mono">{project.meta}</div>
                <h3>{project.name}</h3>
                <p className="file-stat mono">{project.stat}</p>
                <p>{project.copy}</p>
                <ul className="tags">
                  {project.tags.map(tag => <li key={tag}>{tag}</li>)}
                </ul>
                {project.source && (
                  <a className="text-link" href={project.source} target="_blank" rel="noopener noreferrer">View source ↗</a>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
