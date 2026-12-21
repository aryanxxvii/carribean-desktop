import { block, cover, rotate, screen, surface, type } from './press.js';

// A second pass changes the physical format of a print independently of how
// the photograph and letters were exposed. Work from the original, once.
export function finish(p, ink) {
  const { c: source, finish, w, h, film, unit, primary, second, black, paper, contrast, narrow, rand } = p;
  const plate = source.canvas;
  if (!finish || finish === 'original') return { canvas: plate, ink };
  const c = surface(w, h);
  const result = (color = ink) => ({ canvas: c.canvas, ink: color });
  const direction = rand() > .5 ? 1 : -1;
  if (finish === 'proof') {
    // A contact print with one intact master and three different enlargements.
    const gap = unit * .009, x = .038 * w, y = .113 * h;
    const width = w - 2*x, height = h - 2*y;
    const side = width * (narrow ? .27 : .245), main = width - side - gap;
    const left = direction > 0 ? x : x + side + gap;
    const right = direction > 0 ? x + main + gap : x;
    const section = (height - 2*gap) / 3;
    block(c, paper, 0, 0, w, h);
    c.drawImage(plate, left, y, main, height);
    const detail = screen(p.art, side, section, black, primary, unit / 175, .12, 1.7, true);
    c.drawImage(detail, right, y, side, section);
    const middle = y + section + gap;
    cover(c, p.art, right, middle, side, section, 1.12);
    const bottom = middle + section + gap;
    c.drawImage(screen(p.art, side, section, second, paper, unit / 125, 0, 2.4), right, bottom, side, section);
    type(c, film.year, 'tall', black, right + side*.05, bottom + section*.53, side*.9, section*.4, 5);
    type(c, film.year, 'tall', paper, right + side*.05, bottom + section*.53, side*.9, section*.4);
    for (const top of [y, y + height]) {
      for (const edge of [x, x + width]) {
        block(c, black, edge - gap, top, gap * 2, 1);
        block(c, black, edge, top - gap, 1, gap * 2);
      }
    }
    const caption = (film.director || film.title).toUpperCase();
    const tw = Math.min(.55*w, caption.length * unit * .018);
    type(c, caption, 'mono', black, (w-tw)/2, .931*h, tw, unit*.021);
    return result(black);
  }
  if (finish === 'film') {
    const size = narrow ? .75 : .68;
    const height = h * size, width = w * size, border = unit * .047;
    block(c, black, 0, 0, w, h);
    rotate(c, w / 2, h / 2, direction * .047, () => {
      for (let i = -1; i <= 1; i++) {
        const dx = i * (width + .019 * w) - width / 2;
        c.filter = i ? 'invert(1) grayscale(1)' : 'none';
        c.drawImage(plate, dx, -height / 2, width, height);
      }
      c.filter = 'none';
      for (let i = -18; i <= 18; i++) {
        for (const side of [-1, 1]) {
          block(c, i % 5 ? paper : primary, i * w / 32, side * (height / 2 + border) - border / 3, w * .016, border * .66);
        }
      }
    });
    return result(paper);
  }
  if (finish === 'foldout') {
    block(c, second, 0, 0, w, h);
    const tw = narrow ? .86 * w : .72 * w, th = h * (narrow ? .54 : .76);
    const x = w * .064, y = (h - th) / 2;
    const pen = contrast(second);
    rotate(c, x + tw / 2, y + th / 2, direction * .052, () => {
      block(c, black, -tw / 2 + unit * .014, -th / 2 + unit * .02, tw, th);
      c.drawImage(plate, -tw / 2, -th / 2, tw, th);
    });
    const credit = (film.director || film.title).toUpperCase();
    if (narrow) type(c, credit, 'tall', pen, x, .814 * h, tw, .064 * h);
    else rotate(c, .826 * w, .888 * h, -Math.PI / 2, () => type(c, credit, 'tall', pen, 0, 0, th, .117 * w));
    return result(pen);
  }
  if (finish === 'rake' || finish === 'bend') {
    const slope = direction * (.042 + rand() * .063);
    for (let x = 0; x < w; x++) {
      const t = x / w;
      const dy = finish === 'rake' ? 1.52 * (t - .5) : Math.sin(2 * Math.PI * t);
      const offset = h * slope * dy;
      const inset = Math.abs(offset) * .55;
      c.drawImage(plate, x, 0, 1, 1, x, 0, 1, Math.max(0, offset + inset + 1));
      c.drawImage(plate, x, h - 1, 1, 1, x, h + offset - inset - 1, 1, Math.max(0, inset - offset + 1));
      c.drawImage(plate, x, 0, 1, h, x, offset + inset, 1, h - 2 * inset);
    }
    return result();
  }
  c.drawImage(plate, 0, 0);
  if (finish === 'diptych') {
    c.save();
    c.beginPath();
    c.moveTo(w * .64, 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(w * .36, h);
    c.clip();
    c.filter = 'invert(1) hue-rotate(54deg)';
    c.drawImage(plate, 0, 0);
    c.restore();
    return result();
  }
  if (finish === 'register') {
    c.globalCompositeOperation = 'difference';
    c.globalAlpha = .75;
    const cut = w * (.15 + .6 * rand());
    for (let i = 0; i < 15; i++) {
      const width = w * (.003 + rand() * .023);
      const x = cut + (rand() - .5) * w * .32;
      c.drawImage(plate, x, 0, width, h, x, h * (rand() - .5) * .18, width, h);
    }
    return result();
  }
  if (finish === 'offset') {
    c.globalCompositeOperation = 'difference';
    block(c, second, 0, 0, w, h);
    c.globalAlpha = .43;
    c.globalCompositeOperation = 'multiply';
    c.drawImage(plate, direction * .009 * w, -.007 * h);
    return result();
  }
  const gradient = c.createLinearGradient(0, 0, direction * .33 * w, h);
  if (finish === 'twilight') {
    gradient.addColorStop(0, '#002269');
    gradient.addColorStop(.6, '#5c1969');
    gradient.addColorStop(1, '#ff3200');
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = .65;
  } else {
    gradient.addColorStop(0, second);
    gradient.addColorStop(.53, finish === 'solar' ? primary : '#fff9d2');
    gradient.addColorStop(1, finish === 'solar' ? '#fd6d0d' : '#75fbce');
    c.globalCompositeOperation = finish === 'solar' ? 'hard-light' : 'color';
    c.globalAlpha = finish === 'solar' ? .62 : .9;
  }
  block(c, gradient, 0, 0, w, h);
  return result();
}
