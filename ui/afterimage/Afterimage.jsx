import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { filmBackdrop, moviePoster } from '../components';
import { dailyPicks, sequence, wrap } from './editions';
import { artwork, loadFonts } from './press';
import { compose } from './compositions';
import { portraitPlate } from './portraits';
import { mountPrint } from './motion';
import './afterimage.css';

function Eye() {
  return <svg viewBox="0 0 82 54" aria-hidden="true" className="print-eye" fill="currentColor">
    <path d="M1 29Q38-11 81 29Q41 68 1 29ZM9 29Q41 58 73 29Q41 1 9 29Z" fillRule="evenodd" />
    <g stroke="currentColor" strokeWidth="3.7">
      <path d="M41 12V1M25 14 21 4M57 14 62 4M12 21 6 14M70 21 77 14"/>
    </g>
    <g className="print-pupil">
      <path fillRule="evenodd" d="M41 13a16 16 0 1 0 .01 0M41 18l2 9 8 2-8 2-2 9-2-9-8-2 8-2Z" />
    </g>
  </svg>;
}

function Arrow({ back }) {
  return <svg viewBox="0 0 96 36" aria-hidden="true" fill="currentColor" style={{ transform: back ? 'scaleX(-1)' : undefined }}>
    <path d="M0 15h73L58 1h12q12 11 26 17-14 6-26 17H58l15-14H0Z" />
  </svg>;
}

function dayKey() {
  return new Date().toDateString();
}

function readDraw(day) {
  try {
    const draw = JSON.parse(localStorage.getItem('caribbean.daily'));
    if (draw?.day === day && Array.isArray(draw.ids)) return draw.ids;
  } catch {}
  return [];
}

function useDailyReel(films) {
  const [day, setDay] = useState(dayKey);
  const previous = useRef();
  useEffect(() => {
    const refresh = () => setDay(dayKey());
    const timer = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const draw = useMemo(() => {
    const saved = previous.current?.day === day ? previous.current.ids : readDraw(day);
    return { day, ids: dailyPicks(films, saved) };
  }, [films, day]);
  useEffect(() => {
    previous.current = draw;
    try { localStorage.setItem('caribbean.daily', JSON.stringify(draw)); } catch {}
  }, [draw]);
  return useMemo(() => sequence(films, draw.ids), [films, draw]);
}
const getArt = (film) => [moviePoster(film), filmBackdrop(film)].map(artwork);

function usePrint(entry, direction, frame, host) {
  const display = useRef(null);
  const lastFilm = useRef(null);
  const [printed, setPrinted] = useState(null);
  useLayoutEffect(() => {
    const device = mountPrint(host.current);
    display.current = device;
    return () => device.destroy();
  }, []);
  useEffect(() => {
    let active = true, resizeTimer, deadline;
    const stage = frame.current, art = host.current;
    let images, portrait, lastSize = '', first = true;
    const create = () => {
      if (!active || !images || !art.clientWidth || !art.clientHeight) return;
      const density = Math.min(window.devicePixelRatio || 1, 2, 2240 / Math.max(art.clientWidth, art.clientHeight));
      const w = Math.round(art.clientWidth * density), h = Math.round(art.clientHeight * density);
      if (lastSize === w + 'x' + h) return;
      lastSize = w + 'x' + h;
      const usePortrait = portrait && w / h >= 1.32 && w / h <= 2.25;
      const plate = usePortrait ? portrait : compose(entry, ...images, w, h);
      art.dataset.layout = usePortrait ? String(entry.layout) : entry.composition;
      display.current.show(plate.canvas, first && lastFilm.current !== entry.film.id ? direction : 0, entry.composition);
      lastFilm.current = entry.film.id;
      stage.style.setProperty('--ink', plate.ink);
      first = false;
      setPrinted(entry.film.id);
    };
    const observer = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(create, 100);
    });
    observer.observe(art);
    const fonts = loadFonts();
    const available = [null, null];
    const assets = getArt(entry.film).map((promise, i) => promise.then((image) => { available[i] = image; }));
    // Slow or blocked artwork must never prevent the film from being browsed.
    deadline = setTimeout(() => { images = available; create(); }, 1100);
    void Promise.all([fonts, ...assets]).then(async () => {
      if (!active) return;
      try {
        if (entry.layout >= 0) portrait = await portraitPlate(entry, available[1] || available[0]);
      } catch (error) {
        console.warn('Using standard reel artwork', error);
      }
      if (!active) return;
      clearTimeout(deadline);
      images = available;
      lastSize = '';
      create();
    });
    return () => {
      active = false;
      clearTimeout(resizeTimer);
      clearTimeout(deadline);
      observer.disconnect();
    };
  }, [entry, direction, frame, host]);
  return { printed, display };
}

// Space the names on a cylinder. Use real buttons and native scroll positions
// so a long reel only needs to project the handful of rows near its equator.
function TitleReel({ entries, index, go }) {
  const reel = useRef(null);
  useLayoutEffect(() => {
    const el = reel.current;
    const rows = el.children;
    const active = rows[index];
    const project = () => {
      const height = el.clientHeight, step = parseFloat(getComputedStyle(active).height);
      const center = (el.scrollTop + height / 2 - rows[0].offsetTop - step / 2) / step;
      const reach = Math.ceil(height / step);
      for (let i = Math.max(0, Math.floor(center - reach)); i <= Math.min(rows.length - 1, center + reach); i++) {
        const angle = Math.max(-1.57, Math.min(1.57, (i - center) * step / (height * .40)));
        const z = Math.cos(angle);
        const y = Math.sin(angle) * height * .40 - (i - center) * step;
        const row = rows[i];
        row.style.transform = 'translateY(' + y + 'px) scale(' + (.74 + z * .26) + ',' + z + ')';
        row.style.opacity = z ** .78;
        row.style.pointerEvents = z < .17 ? 'none' : '';
        row.classList.toggle('equator', i === Math.round(center));
      }
    };
    active.focus({ preventScroll: true });
    const center = (button) => { el.scrollTop = button.offsetTop - (el.clientHeight - button.offsetHeight) / 2; };
    const onFocus = (event) => { if (event.target.matches(':focus-visible')) center(event.target); };
    center(active);
    project();
    const resize = new ResizeObserver(project);
    resize.observe(el);
    el.addEventListener('scroll', project, { passive: true });
    el.addEventListener('focusin', onFocus);
    return () => {
      resize.disconnect();
      el.removeEventListener('scroll', project);
      el.removeEventListener('focusin', onFocus);
    };
  }, [entries, index]);
  return <nav className="title-reel" ref={reel} aria-label="All films" onKeyDown={(event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const next = event.key === 'ArrowDown' ? event.target.nextElementSibling : event.target.previousElementSibling;
    event.preventDefault();
    next?.focus({ preventScroll: true });
  }}>
    {entries.map((entry, i) => {
      return <button key={entry.film.id} type="button" aria-label={entry.title}
        aria-current={i === index || undefined} onClick={() => go(i - index)}>
        <small>{String(i + 1).padStart(3, '0')}</small>
        <svg viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden="true">
          <text textLength="990" lengthAdjust="spacingAndGlyphs" x="5" y="67">{entry.title}</text>
        </svg>
        <small>{entry.film.year}</small>
      </button>;
    })}
  </nav>;
}

export function Afterimage({ films, onExit, onDetails, paused }) {
  const entries = useDailyReel(films);
  const count = entries.length;
  const [selection, select] = useState({ direction: 0 });
  const [overview, setOverview] = useState(false);
  const frame = useRef(null), host = useRef(null), counter = useRef(null);
  const wheel = useRef({ time: 0, delta: 0, moved: 0 });
  const drag = useRef(null);
  const idle = useRef(null);
  function reveal() {
    const node = frame.current;
    node.removeAttribute('data-idle');
    clearTimeout(idle.current);
    idle.current = setTimeout(() => node.setAttribute('data-idle', ''), 2300);
  }
  useEffect(() => {
    reveal();
    return () => clearTimeout(idle.current);
  }, [overview, paused]);
  const index = Math.max(0, entries.findIndex(({ film }) => film.id === selection.id));
  const entry = entries[index];
  const { display, printed } = usePrint(entry, selection.direction, frame, host);
  const format = (n) => String(n).padStart(String(count).length, '0');
  const details = () => { if (printed === entry.film.id) onDetails(entry.film); };
  function go(step) {
    reveal();
    if (overview) {
      setOverview(false);
      counter.current?.focus({ preventScroll: true });
    }
    if (!step || count === 1) return;
    const id = entries[wrap(index + step, count)].film.id;
    select({ id, direction: Math.sign(step) });
  }
  useLayoutEffect(() => { frame.current.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (count < 2 || overview) return;
    const timer = setTimeout(() => {
      for (const offset of [-1, 1]) getArt(entries[wrap(index + offset, count)].film);
    }, 210);
    return () => clearTimeout(timer);
  }, [index, entries, count, overview]);
  useEffect(() => {
    if (paused) return;
    function key(event) {
      if (event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
      if (event.key === 'Escape') { overview ? go(0) : onExit(); return; }
      if (overview) return;
      if (event.key === 'Enter' && event.target === frame.current) { details(); return; }
      if (event.key === ' ' && event.target.tagName === 'BUTTON') return;
      const steps = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1, ' ': 1, Home: -index, End: count - 1 - index };
      if (!Object.hasOwn(steps, event.key)) return;
      event.preventDefault();
      go(steps[event.key]);
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  function roll(event) {
    if (overview || event.ctrlKey || paused) return;
    const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
    reveal();
    const state = wheel.current, now = performance.now();
    if (now - state.time > 170 || Math.sign(delta) !== Math.sign(state.delta)) state.delta = 0;
    state.time = now;
    state.delta += delta * (event.deltaMode ? 32 : 1);
    if (Math.abs(state.delta) < 45 || now - state.moved < 300) return;
    go(Math.sign(state.delta));
    state.delta = 0;
    state.moved = now;
  }
  function release(event) {
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x, dy = event.clientY - drag.current.y;
    drag.current = null;
    const distance = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (Math.abs(distance) > 44) go(-Math.sign(distance));
    else if (Math.abs(distance) < 12) details();
  }
  return <section ref={frame} tabIndex={-1} className={'afterimage' + (overview ? ' overview' : '')}
    aria-label="Caribbean" data-finish={entry.finish} onWheel={roll} onPointerMove={reveal}>
    <h1 className="sr-only" aria-live="polite">{entry.title}</h1>
    <button ref={host} type="button" className="print-art" aria-label={'Details for ' + entry.title} inert={overview}
      aria-busy={printed !== entry.film.id}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => { if (e.isPrimary && e.button === 0) release(e); }} onPointerCancel={() => { drag.current = null; }}
      onClick={(e) => { if (!e.detail) details(); }} />
    <button className="print-exit" type="button" onClick={onExit} title="Back to library (Esc)"><Arrow back />Library</button>
    {count > 1 && <button className="print-shuffle" type="button" aria-label="Random film" title="Random film"
      onClick={() => go(1 + Math.floor(Math.random() * (count - 1)))}><Eye /></button>}
    <button ref={counter} type="button" className="print-index" onClick={() => setOverview(!overview)}
      aria-expanded={overview} title={overview ? 'Back to film' : 'All films'} aria-label={overview ? 'Back to film' : 'All films'}>
      {overview ? '×' : <><b>{format(index + 1)}</b><i />{format(count)}</>}
    </button>
    {overview ? <TitleReel entries={entries} index={index} go={go} /> : count > 1 && <>
      <button type="button" className="print-prev" aria-label="Previous film" onClick={() => go(-1)}><Arrow back /></button>
      <button type="button" className="print-next" aria-label="Next film" onClick={() => go(1)}><Arrow /></button>
    </>}
  </section>;
}
