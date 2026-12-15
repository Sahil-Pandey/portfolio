import type { CSSProperties } from 'react';
import { chapters, type ChapterId } from '../lib/chapters';

export function LevelTitleCard({ id }: { id: ChapterId }) {
  const index = chapters.findIndex(chapter => chapter.id === id);
  const chapter = chapters[index];
  const style: (CSSProperties & { '--level-art': string }) | undefined = chapter.artwork
    ? { '--level-art': 'url("' + chapter.artwork + '")' }
    : undefined;
  const details = id === 'projects' ? 'Explore the arcade' : 'Skip to case study';

  return (
    <div className={'level-intro level-intro--' + id} data-level-intro="" style={style}>
      <div className="level-card-artboard" aria-hidden="true"><div className="level-card-art" /></div>
      <div className="level-card">
        <div className="level-card-inner">
          <div className="level-card-kicker mono">
            <span>Level {String(index + 1).padStart(2, '0')}</span>
            <span>{chapter.label}</span>
          </div>
          <div className="level-card-copy">
            <h2 className="level-name" id={id + '-employer'}>{chapter.title}</h2>
            <div className="level-detail">
              <p>{chapter.role}</p>
              {chapter.dates && <p className="mono">{chapter.dates}</p>}
            </div>
          </div>
          <a className="level-next mono" href={'#' + id + '-title'}>
            {details} <span aria-hidden="true">↓</span>
          </a>
        </div>
        {id === 'cme' && (
          <div className="level-ticker mono" aria-hidden="true">
            <span>Kafka / Ingest</span><span>Spark / Transform</span><span>Java / Report</span><span>CI/CD / Deploy</span>
          </div>
        )}
      </div>
    </div>
  );
}
