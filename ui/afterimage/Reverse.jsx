import { useEffect, useState } from 'react';
import { Check, ExternalLink, PencilLine, Play } from 'lucide-react';
import { filmBackdrop, Modal, movieFacts, moviePoster } from '../components';
import { FilmFile } from '../file-details';
import { fingerprint, light, palette } from './editions';
import { artwork } from './press';
import './reverse.css';

const forms = ['record', 'negative', 'marquee', 'cutout', 'book'];

function Marquee({ title }) {
  return <svg aria-hidden="true" viewBox="0 0 1000 100" preserveAspectRatio="none" className="reverse-lettering">
    <text x="0" y="91" textLength="1000" lengthAdjust="spacingAndGlyphs">{title.toUpperCase()}</text>
  </svg>;
}

export function Reverse({ film, onPlay, onEdit, onWatched, onClose }) {
  const still = filmBackdrop(film), poster = moviePoster(film);
  const seed = fingerprint(film.title + film.year);
  const [colors, setColors] = useState(() => palette([], seed));
  const form = forms[(seed >>> 11) % forms.length];
  const paper = (form === 'marquee' || form === 'cutout') ? colors.primary : form === 'book' ? colors.paper : colors.black;
  const ink = light(paper, .18) ? colors.black : colors.paper;
  const [photo, setPhoto] = useState(still || poster);
  useEffect(() => {
    let active = true;
    void artwork(poster || still).then((image) => {
      if (active && image) setColors(palette(image.pixels, seed));
    });
    return () => { active = false; };
  }, [poster, still, seed]);
  return <Modal title={film.title} className={'reverse reverse-' + form} onClose={onClose}>
    <article style={{ '--stock': paper, '--print': ink, '--spot': colors.primary,
      '--secondary': colors.second, '--weight': film.title.length > 32 ? '.59' : film.title.length > 17 ? '.79' : '1' }}>
      <div className="reverse-image" aria-hidden="true">
        {photo && <img draggable={false} key={photo} src={photo} alt="" onError={() => setPhoto(photo === still && poster !== still ? poster : '')} />}
        <span>{film.year}</span>
      </div>
      <h2>{form === 'marquee' ? <><span className="sr-only">{film.title}</span><Marquee title={film.title} /></> : film.title}</h2>
      <section className="reverse-writing">
        <div className="reverse-facts">{[...movieFacts(film), film.rating > 0 && '★\u00a0' + film.rating.toFixed(1)].filter(Boolean).join('  /  ')}</div>
        {film.description && <p>{film.description}</p>}
        <div className="reverse-byline">
          {film.director && <strong>{film.director}</strong>}
          {film.cast && <span>{film.cast}</span>}
        </div>
        {(onPlay || film.file) && <FilmFile textOnly key={film.id} id={film.id} cached={film.file} />}
        <footer>
          {onPlay && <button type="button" className="reverse-play" onClick={() => onPlay(film)}><Play fill="currentColor" />Play</button>}
          {onWatched && <button type="button" aria-pressed={film.watched} onClick={() => onWatched(film)}>
            {film.watched && <Check />}{film.watched ? 'Watched' : 'Mark watched'}</button>}
          {!onWatched && film.watched && <span>✓ Watched</span>}
          {film.imdb && <a href={'https://www.imdb.com/title/' + film.imdb + '/'} target="_blank" rel="noreferrer">IMDb <ExternalLink /></a>}
          {onEdit && <button type="button" aria-label="Edit metadata" title="Edit metadata" onClick={() => onEdit(film)}><PencilLine /></button>}
        </footer>
      </section>
    </article>
  </Modal>;
}
