import { titleLines } from './editions.js';
import { exposures } from './exposures.js';
import { finish } from './finishing.js';
import { bend, block, cover, ellipse, materials, rotate, screen, spark, surface, type } from './press.js';

const { PI, sin, cos, min, max, abs } = Math;
const tau = 2 * PI;
const upper = (s) => s?.toUpperCase();

function credits(p, x, y, width, color, center = false, withYear = false) {
  const { c, film, unit } = p;
  const lines = [upper(film.director?.split(',')[0]), [withYear && film.year, film.runtime && film.runtime + ' MIN'].filter(Boolean).join('   /   ')].filter(Boolean);
  lines.forEach((line, i) => {
    const h = unit * (i ? .014 : .019);
    const w = min(width, h * line.length * (i ? .85 : .92));
    type(c, line, i ? 'mono' : 'wide', color, x - (center ? w / 2 : 0), y + i * unit * .032, w, h);
  });
}

function ring(c, x, y, rx, ry, angle, color, thickness, count = 2) {
  rotate(c, x, y, angle, () => {
    c.strokeStyle = color;
    c.lineCap = 'round';
    for (let j = 0; j < count; j++) {
      c.beginPath();
      for (let i = 0; i < 120; i++) {
        const a = i / 17 + j * 2.1;
        c.lineWidth = thickness * (1 - j * .23);
        c.lineTo(rx * cos(a) * (1 + .035 * sin(a * 5 + j)), ry * sin(a) * (1 + .09 * sin(a * 4 + j)) + cos(a) * j * ry * .19);
      }
      c.stroke();
    }
  });
}

// The bottom contour of the name makes room for the planet. Part of each
// orbit passes behind the photograph and the other half is printed on top.
function gravity(p) {
  const { c, w, h, unit, narrow, title, film, art, black, paper, primary, second, third, contrast, rand } = p;
  const base = p.finish === 'original' || rand() > .48 ? primary : second, ink = contrast(base);
  const satellite = contrast(second) !== contrast(base) ? second : third;
  const x = w * .5, y = h * (narrow ? .555 : .60);
  const r = min(h * .302, w * .377);
  const tilt = (p.finish !== 'original' && rand() > .5 ? 1 : -1) * (narrow ? .32 : .105 + rand() * .1);
  const slope = (rand() - .5) * .06;
  const curve = (t) => {
    const d = (t - .5) * 2;
    return [h * (.112 + slope * d + .032 * cos(tau * t + .35)),
      h * (narrow ? .34 : .315) + h * (narrow ? .108 : .29) * (1 - Math.sqrt(1 - d * d * .998)) + d * slope * h];
  };
  block(c, base, 0, 0, w, h);
  bend(c, upper(title), title.length > 11 ? 'tall' : 'sans', ink, w * .018, w * .964, curve);
  const span = w * (narrow ? .69 : .435);
  const spread = h * (narrow ? .069 : .118);
  const paths = 5 + Math.floor(rand() * 8);
  function orbit(front) {
    c.strokeStyle = ink;
    for (let j = 0; j < paths; j++) {
      const k = j / paths;
      c.lineWidth = unit * (j === 0 || j === paths - 1 ? .0026 : .0011);
      c.beginPath();
      c.ellipse(x, y, span * (1 - .21 * k ** 2), spread * (1 + .45 * k), tilt + k * .043, front ? 0 : PI, front ? PI : tau);
      c.stroke();
    }
  }
  orbit(false);
  ellipse(c, x, y, r, r);
  c.fillStyle = satellite;
  c.fill();
  c.save();
  c.clip();
  const exposure = screen(art, r * 2, r * 2, black, paper, unit / 185, .13, 1.08);
  c.drawImage(exposure, x - r, y - r, r * 2, r * 2);
  c.restore();
  orbit(true);
  const side = tilt > 0 ? .18 : narrow ? .84 : .81;
  const size = min(unit * .112, w * .128);
  const stampY = h * (narrow ? .427 : .536);
  spark(c, satellite, w * side, stampY, size, 17, .78, .12);
  rotate(c, w * side, stampY, -.22, () => {
    type(c, film.year || '✳', 'tall', contrast(satellite), -size * .59, -size * .24, size * 1.18, size * .49);
  });
  for (const [u, v, s] of [[.205, .533, .047], [.24, .51, .019], [.177, .575, .013], [.903, .68, .026], [.884, .72, .011]]) {
    const left = narrow && u < .5 ? u * .46 : u;
    spark(c, ink, w * (tilt > 0 ? 1 - left : left), h * (narrow ? v - .1 : v), s * unit, 4, .19);
  }
  credits(p, w * (narrow ? .052 : .075), h * (narrow ? .8 : .805), w * (narrow ? .68 : .26), ink);
  return ink;
}

// A cut-and-paste broadsheet. A misregistered edge reveals a second exposure.
function split(p) {
  const { c, w, h, unit, narrow, title, film, art, portrait, black, paper, primary, second, rand } = p;
  const edge = w * (narrow ? .52 : .48 + rand() * .115);
  const y = h * (narrow ? .25 : .105), ph = h * (narrow ? .6 : .77);
  const start = narrow ? w * .27 : edge - w * .055;
  const pw = w - start + w * .1;
  const photo = screen(art, pw, ph, black, primary, unit / 205, .12, 1 + rand() * .24);
  const strip = screen(portrait, pw, ph, second, paper, unit / 132, .28);
  block(c, paper, 0, 0, w, h);
  const bands = Math.floor(18 + rand() * 22);
  for (let i = 0; i < bands; i++) {
    const t = i / bands, dy = ph / bands;
    const offset = rand() ** 4 * .105 * w;
    const tear = start + .045 * w * sin(t * 9) + offset;
    const source = rand() > .91 ? strip : photo;
    c.drawImage(source, 0, source.height * t, source.width, source.height / bands, tear, y + ph * t, pw, dy + 1);
  }
  const lines = titleLines(upper(title), title.length > 19 ? 3 : 2);
  const ty = h * .164, th = h * (narrow ? .44 : .535) / lines.length;
  lines.forEach((text, i) => {
    const tw = edge * (i % 2 ? 1.1 : .98);
    const top = ty + i * th;
    const path = (t) => {
      const d = th * (.112 * sin(t * 5 + i * 1.2) - .12 * t);
      return [top + d, top + th * .91 + d];
    };
    bend(c, text, 'tall', paper, .036 * w, tw, path, 7);
    bend(c, text, 'tall', black, .036 * w, tw, path);
  });
  const size = min(.24 * w, .31 * h);
  rotate(c, .77 * w, y + ph * .78, -.26, () => {
    type(c, film.year, 'serif', paper, -size / 2, -.18 * size, size, size * .36);
    ring(c, 0, 0, size * .65, size * .31, -.1, paper, size * .012);
  });
  credits(p, w * .043, h * (narrow ? .883 : .774), w * (narrow ? .58 : .32), black);
  return black;
}

// A row of alternating, hinged photographic slats with type on the folds.
function fold(p) {
  const { c, w, h, unit, narrow, title, film, art, portrait, primary, second, black, paper, rand } = p;
  block(c, black, 0, 0, w, h);
  const n = 7 + Math.floor(rand() * 9);
  const start = w * .055, size = w * .89, dh = h * .49;
  const still = screen(art, size, dh, black, primary, unit / 196, .28);
  const negative = screen(portrait, size, dh, paper, second, unit / 138, .15, 1.13, true);
  const ridge = (t) => .06 * cos(t * tau) - .12 * (t - .5);
  for (let i = 0; i < n * 2; i++) {
    const t = i / (n * 2), even = i % 2 === 0;
    const u = Math.floor(i / 2) / n, fraction = .65 + .16 * sin(u * tau);
    const dw = size / n * (even ? fraction : 1 - fraction);
    const x = start + size * (u + (even ? 0 : fraction / n));
    const img = even ? still : negative;
    c.save();
    c.translate(x, h * (.25 + ridge(t) + (even ? .034 : 0)));
    c.transform(1, h * (ridge(t + .5 / n) - ridge(t) + (even ? -.034 : .034)) / dw, 0, 1, 0, 0);
    c.drawImage(img, img.width * u, 0, img.width / n, img.height, 0, 0, dw + 1, dh);
    c.restore();
  }
  const lines = titleLines(upper(title), 2);
  const font = rand() > .55 ? 'wide' : 'tall';
  for (const [i, text] of lines.entries()) {
    const top = lines.length === 1 ? .53 : i === 0 ? .136 : .602;
    const height = lines.length === 1 ? .255 : .195;
    bend(c, text, font, i === 0 && lines.length > 1 ? primary : paper, w * .025, w * .95, (t) => {
      const y = top + ridge(t) * .64;
      return [y * h, (y + height) * h];
    });
  }
  type(c, film.year, 'wide', primary, .756 * w, h * .875, .109 * w, .028 * h);
  credits(p, w * .50, h * .866, w * .41, paper, true);
  return paper;
}

// Two rough edges are cut from the same line. Traces of the paper show
// between the two separate photographic plates.
function tear(p) {
  const { c, w, h, unit, title, film, art, portrait, primary, black, paper, contrast, rand } = p;
  const bg = primary, ink = contrast(bg), slant = (rand() > .5 ? 1 : -1) * (.18 + .12 * rand());
  block(c, bg, 0, 0, w, h);
  const seam = (t) => h * (.5 - slant * (t - .5) + .03 * sin(t * 14));
  const count = Math.ceil(w / 2);
  const torn = Array.from({ length: count + 1 }, (_, i) => seam(i / count) + (rand() - .5) * unit * .018);
  for (let i = 0; i < 2; i++) {
    c.save();
    c.beginPath();
    c.moveTo(0, h * (i ? .794 : .166));
    for (let j = 0; j <= count; j++) c.lineTo(j / count * w, torn[j] + (i ? 1 : -1) * unit * (.004 + rand() * .006));
    c.lineTo(w, h * (i ? .845 : .139));
    c.clip();
    if (!i) cover(c, art, 0, h * .115, w, h * .58, 1.12);
    else c.drawImage(screen(portrait, w, h * .57, black, paper, unit / 160, .1, 1.12), 0, h * .31, w, h * .57);
    c.restore();
  }
  const lines = titleLines(upper(title), 2);
  lines.forEach((line, i) => {
    const start = lines.length === 1 ? .34 : i === 0 ? .164 : .566;
    const height = lines.length === 1 ? .29 : .192;
    const edge = (t) => {
      const y = start - slant * (t - .5) * .53;
      return [y * h, (y + height) * h];
    };
    bend(c, line, 'sans', black, w * .033, w * .934, edge, 4);
    bend(c, line, 'sans', paper, w * .033, w * .934, edge);
  });
  const sticker = unit * .094;
  rotate(c, .22 * w, seam(.22), -.16, () => {
    block(c, bg, -sticker, -.39 * sticker, sticker * 2, .78 * sticker);
    type(c, film.year, 'mono', ink, -.86 * sticker, -.275 * sticker, sticker * 1.72, .55 * sticker);
  });
  credits(p, w * .5, .868 * h, w * .52, ink, true);
  return ink;
}

function tide(p) {
  const { c, w, h, unit, title, art, primary, third, paper, black, rand } = p;
  block(c, black, 0, 0, w, h);
  const y = .105 * h, dh = h * .52;
  const horizon = y + dh;
  const print = screen(art, w, dh, black, primary, unit / 198, .35, 1.08, true);
  c.drawImage(print, 0, y, w, dh);
  const freq = 5 + 3 * rand();
  const shape = (t) => [h * (.315 + .12 * sin(t * freq) + .025 * cos(12 * t)), horizon];
  bend(c, upper(title), 'tall', paper, .02 * w, .96 * w, shape);
  const reflection = surface(w, h * .28);
  reflection.drawImage(c.canvas, 0, horizon - h * .28, w, h * .28, 0, 0, w, h * .28);
  for (let i = 0; i < reflection.canvas.height; i++) {
    const t = i / reflection.canvas.height;
    const dx = w * t * (.06 * sin(33 * t) + .02 * sin(50 * t) + .035 * (rand() - .5));
    c.globalAlpha = (1 - t) ** .75;
    c.drawImage(reflection.canvas, 0, reflection.canvas.height - i - 1, w, 1, dx, Math.floor(horizon) + i, w, 1);
  }
  c.globalAlpha = 1;
  const size = min(unit * .095, w * .137);
  spark(c, third, w * .801, .249 * h, size, 30, .47);
  ellipse(c, w * .801, .249 * h, size * .33, size * .33);
  c.fillStyle = black;
  c.fill();
  credits(p, w * .5, h * .812, w * .62, paper, true, true);
  return paper;
}

// A photographic aperture cut through concentric, off-axis contour lines.
function echo(p) {
  const { c, w, h, unit, title, art, black, primary, second, paper, rand, narrow } = p;
  block(c, black, 0, 0, w, h);
  const ink = p.contrast(primary) === black ? primary : second;
  const x = w * (.46 + .08 * rand()), y = h * .54;
  const rx = w * (narrow ? .425 : .342), ry = h * (narrow ? .244 : .289);
  const angle = (rand() < .5 ? -1 : 1) * .19;
  for (let i = 38; i >= 0; i--) {
    const f = i / 38;
    ellipse(c, x, y + f * h * .07, rx + w * f * .39, ry + h * f * .141, angle * (1 - f * 2));
    c.lineWidth = unit * (.001 + .003 * (1 - f));
    c.strokeStyle = i % 9 ? ink : paper;
    c.stroke();
  }
  c.save();
  ellipse(c, x, y, rx, ry, angle);
  c.clip();
  const iw = 2 * rx + abs(angle) * ry * 2, ih = 2 * ry + abs(angle) * rx * 2;
  cover(c, art, x - iw / 2, y - ih / 2, iw, ih);
  c.globalAlpha = .31;
  c.drawImage(screen(art, iw, ih, black, ink, unit / 175, .15), x - iw / 2, y - ih / 2, iw, ih);
  c.restore();
  const path = t => [h * (.117 + .018 * sin(t * tau)), h * (.405 - .13 * sin(t * PI) - angle * (t - .5) * .43)];
  bend(c, upper(title), 'tall', black, .035 * w, .93 * w, path, 8);
  bend(c, upper(title), 'tall', paper, .035 * w, .93 * w, path);
  block(c, black, w * .21, h * .894, w * .58, h * .106);
  credits(p, w * .5, h * .92, w * .52, paper, true, true);
  return paper;
}

function slit(p) {
  const { c, w, h, unit, title, film, art, primary, second, black, contrast, rand } = p;
  const bg = rand() > .45 ? second : primary, ink = contrast(bg);
  block(c, bg, 0, 0, w, h);
  const iw = w * (.63 + rand() * .24), ih = h * (.172 + rand() * .093);
  const left = (w - iw) / 2, top = h * .298;
  const print = screen(art, iw, ih, black, bg, unit / 114, .48, 1.18);
  cover(c, art, left, top, iw, ih, 1.18);
  const slice = iw / 22;
  for (let i = 0; i < 22; i++) {
    if (i > 3 && i < 17 && rand() > .08) continue;
    const pull = ih * rand() * .54;
    c.drawImage(print, i * print.width / 22, 0, print.width / 22, print.height, left + i * slice, top - pull, slice, ih + 1.6 * pull);
  }
  type(c, film.year, 'sans', ink, .025 * w, .119 * h, .115 * w, .051 * h);
  const wave = (t) => .062 * sin(t * tau + 1.13);
  bend(c, title, 'serif', ink, .031 * w, .938 * w, (t) =>
    [h * (.503 + wave(t)), h * (.75 + wave(t) + t * .046)]);
  ring(c, .697 * w, h * .641, .203 * w, .107 * h, -.18, bg === second ? primary : second, unit * .005);
  credits(p, w * .045, .832 * h, w * .59, ink);
  return ink;
}

// A type screen compiled entirely from this film's credits. The brighter
// parts of the still knock out progressively more ink from the tiny letters.
function typeScreen(p) {
  const { c, w, h, unit, title, film, art, primary, black, paper, rand } = p;
  const copy = [title, film.year, film.director, film.cast, film.description].filter(Boolean).join('  ✳  ') + '  ';
  block(c, paper, 0, 0, w, h);
  const left = w * .065, top = h * .107, pw = w * .87, ph = h * .744;
  const size = max(8, unit * .015);
  const plate = surface(pw, ph);
  const row = copy.repeat(1 + Math.ceil(pw / (size * copy.length * .5)));
  plate.font = 'bold ' + size + 'px "Courier New", monospace';
  for (let i = 0; i * size < ph; i++) {
    const start = Math.floor(rand() * copy.length);
    plate.fillText(row.slice(start) + row.slice(0, start), 0, (i + .86) * size);
  }
  plate.globalCompositeOperation = 'source-in';
  const photo = screen(art, pw, ph, black, paper, size * .84, .05);
  plate.drawImage(photo, 0, 0, pw, ph);
  c.globalAlpha = .42;
  c.drawImage(photo, left, top, pw, ph);
  c.globalAlpha = 1;
  c.drawImage(plate.canvas, left, top, pw, ph);
  const lines = titleLines(title, title.length > 26 ? 3 : 2), dh = h * .41 / lines.length;
  rotate(c, w * .5, h * .48, rand() * .15 - .18, () => {
    lines.forEach((text, i) => {
      const tw = w * (.54 + .33 * text.length / max(...lines.map((x) => x.length)));
      const x = (i % 2 ? .425 * w - tw : -.433 * w), y = (i - lines.length / 2) * dh;
      block(c, primary, x - unit * .014, y, tw + unit * .028, dh);
      type(c, text, 'sans', p.contrast(primary), x, y + dh * .064, tw, dh * .85);
    });
  });
  return black;
}

function bloom(p) {
  const { c, w, h, unit, title, film, art, portrait, primary, second, black, paper, contrast, rand } = p;
  const bg = second, ink = contrast(bg);
  block(c, bg, 0, 0, w, h);
  const x = .5 * w, y = .483 * h, radius = min(w * .483, h * .384);
  const n = 8 + Math.floor(rand() * 6);
  const long = radius * .86, short = radius * 4.6 / n;
  const leaf = screen(art, long, short, black, primary, unit / 193, .21);
  const inverse = screen(portrait, short, long, primary, paper, unit / 127, .1, 1.12);
  for (let i = 0; i < n * 2; i++) {
    rotate(c, x, y, i * PI / n, () => {
      c.rotate(.17);
      const far = i % 2 ? radius * .78 : radius;
      ellipse(c, far * .58, 0, far * .42, short / 2);
      c.clip();
      if (i % 2) c.drawImage(leaf, .15 * far, -short / 2, .85 * far, short);
      else {
        c.rotate(-PI / 2);
        c.drawImage(inverse, -short / 2, .15 * far, short, .85 * far);
      }
    });
  }
  const lines = titleLines(upper(title), 2);
  const dh = h * .29 / lines.length;
  lines.forEach((line, i) => {
    const path = (t) => {
      const wave = .063 * h * sin(t * tau + .45);
      const a = y + (i - lines.length / 2) * dh + wave;
      return [a, a + dh * .92];
    };
    bend(c, line, 'serif', bg, .041 * w, .918 * w, path, 6);
    bend(c, line, 'serif', ink, .041 * w, .918 * w, path);
  });
  type(c, film.year, 'wide', ink, .044 * w, .146 * h, .128 * w, .04 * h);
  credits(p, w * .048, h * .802, w * .37, ink);
  return ink;
}

const treatments = { gravity, split, fold, tear, tide, echo, slit, type: typeScreen, bloom, ...exposures };

export function compose(entry, poster, still, width, height) {
  const c = surface(width, height);
  const { width: w, height: h } = c.canvas;
  const p = { ...entry, ...materials(entry, poster, still), c, w, h, narrow: w < h, unit: min(h, w * 1.42) };
  const ink = treatments[entry.composition](p);
  return finish(p, ink);
}
