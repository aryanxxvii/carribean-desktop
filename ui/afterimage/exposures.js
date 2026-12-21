import { titleLines } from './editions.js';
import { bend, block, cover, ellipse, rotate, screen, spark, surface, type } from './press.js';

const { min, max, round, sin, cos, PI } = Math;
const tau = 2 * PI;

function field(p, color) {
  block(p.c, color, 0, 0, p.w, p.h);
  return p.contrast(color);
}

// A very small aperture in an otherwise unbroken field of ink.
function sliver(p) {
  const { c, w, h, art, title, film, unit, primary, second, rand, narrow } = p;
  const ink = field(p, rand() > .38 ? primary : second);
  const upright = rand() > .64;
  const iw = upright ? unit * .152 : w * (narrow ? .76 : .39 + rand() * .18);
  const ih = unit * (upright ? .55 : .098 + rand() * .069);
  const x = (w - iw) * (.22 + .57 * rand()), y = h * (.34 + rand() * .27) - ih * .5;
  cover(c, art, x, y, iw, ih, 1.27);
  const tw = min(upright ? x + iw - .05 * w : iw, unit * (.135 + title.length * .018));
  type(c, title.toUpperCase(), 'wide', ink, x + iw - tw, y + ih + .017 * unit, tw, .024 * unit);
  rotate(c, x - unit * .019, y + ih, -PI / 2, () => {
    type(c, film.year, 'mono', ink, 0, 0, .058 * unit, .014 * unit);
  });
  return ink;
}

// The image remains continuous inside the contours. Trace a second
// exposure from its luminance, bending around a moving cut in the paper.
function waveform(p) {
  const { c, w, h, title, film, art, rand, unit, primary, second, paper, contrast, black } = p;
  const bg = rand() < .55 ? black : paper, ink = field(p, bg);
  const hot = contrast(primary) === bg ? primary : second;
  const iw = w * .92, ih = h * .63, x = w * .04, y = h * .118;
  const shot = screen(art, iw, ih, black, paper, unit / 193, .58);
  const cols = 360, rows = 108;
  const sample = surface(cols, rows, true);
  sample.drawImage(shot, 0, 0, cols, rows);
  const data = sample.getImageData(0, 0, cols, rows).data;
  const phase = rand() * tau;
  const seam = v => .49 + .19 * sin(4 * v + phase) + .054 * cos(9 * v);
  c.save();
  c.beginPath();
  c.moveTo(x, y);
  for (let j = 0; j <= rows; j++) c.lineTo(x + iw * seam(j / rows), y + ih * j / rows);
  c.lineTo(x, y + ih);
  c.clip();
  c.drawImage(shot, x, y, iw, ih);
  c.restore();
  for (let j = 0; j < rows; j++) {
    const v = j / rows, base = y + v * ih;
    c.beginPath();
    let level = 0;
    for (let i = 0; i < cols; i++) {
      const u = i / (cols - 1), k = (j * cols + i) * 4;
      const tone = (data[k] + 2 * data[k + 1] + data[k + 2]) / 1020;
      level += (tone - level) * .38;
      const d = u - seam(v);
      if (d < (j % 7 ? -.025 : -.28)) continue;
      const lift = sin(PI * u) * sin(PI * v) * min(1, max(0, d * 7));
      c.lineTo(x + iw * u, base - ih * lift * (level - .34) * .32);
    }
    c.strokeStyle = j % 7 ? ink : hot;
    c.lineWidth = unit * (j % 7 ? .00125 : .0033);
    c.stroke();
  }
  const path = t => [h * (.623 + .1 * sin(PI * t)), h * (.883 - .025 * t)];
  bend(c, title.toUpperCase(), 'tall', bg, .032 * w, .936 * w, path, 7);
  bend(c, title.toUpperCase(), 'tall', hot, .032 * w, .936 * w, path);
  type(c, film.year, 'serif', ink, .444 * w, .917 * h, .112 * w, unit * .036);
  return ink;
}

// Rough pasted edges, folds and a torn opening onto a second exposure.
function street(p) {
  const { c, w, h, title, film, art, primary, second, black, paper, contrast, rand, unit, narrow } = p;
  const bg = contrast(primary) === black ? primary : second;
  const ink = field(p, bg);
  const pw = w * (narrow ? .81 : .58), ph = h * .746;
  const photo = screen(art, pw, ph, black, paper, unit / 155, .41);
  const ghost = screen(art, pw, ph, second, primary, unit / 99, .09, 1.42, true);
  const tilt = rand() > .5 ? 1 : -1;
  for (const side of [-1, 1, 0]) {
    rotate(c, w * .5 + side * pw * .88, h * (.5 + side * .064), tilt * (side ? .116 : -.058), () => {
      c.translate(-pw / 2, -ph / 2);
      c.save();
      c.shadowColor = '#12091375';
      c.shadowBlur = unit * .025;
      c.shadowOffsetY = unit * .014;
      block(c, paper, 0, 0, pw, ph);
      c.restore();
      const m = unit * .011;
      c.drawImage(side ? ghost : photo, m, m, pw - 2*m, ph - 2*m);
      if (side) {
        for (let i = 0; i < 5; i++) {
          type(c, title.toUpperCase(), 'tall', i % 2 ? paper : black, pw * .04, ph * (.04 + i * .186), pw * .92, ph * .17, i % 2 ? 0 : 3);
        }
      } else {
        const rip = Array.from({length: 156}, (_, i) => ph * (.62 + tilt * .19 * (i / 155 - .5) + .02 * sin(i * .1) + .027 * rand()));
        for (const margin of [m, 0]) {
          c.save();
          c.beginPath();
          rip.forEach((v, i) => c.lineTo(pw * i / 155, v - margin));
          c.lineTo(pw, ph); c.lineTo(0, ph); c.clip();
          if (margin) block(c, paper, 0, 0, pw, ph);
          else c.drawImage(ghost, 0, 0, pw, ph);
          c.restore();
        }
        const lines = titleLines(title.toUpperCase(), title.length > 13 ? 2 : 1);
        const step = .225 * ph / lines.length;
        lines.forEach((line, i) => {
          const ty = ph * .68 + step * i;
          type(c, line, 'tall', black, .028 * pw, ty, .944 * pw, step * .94, 7);
          type(c, line, 'tall', paper, .028 * pw, ty, .944 * pw, step * .94);
        });
        block(c, black, 0, ph * .92, pw, .08 * ph);
        type(c, film.director, 'wide', paper, .03 * pw, .944 * ph, .66 * pw, .032 * ph);
        type(c, film.year, 'mono', paper, .81 * pw, .944 * ph, .16 * pw, .032 * ph);
      }
      for (let j = 1; j < 4; j++) {
        const y = ph * j / 4;
        const crease = c.createLinearGradient(0, y - m, 0, y + m);
        ['#0000','#0003','#fff5','#fff0'].forEach((color,i) => crease.addColorStop([0,.48,.51,1][i], color));
        block(c, crease, 0, y - m, pw, 2 * m);
      }
      for (const corner of [-1, 1]) {
        rotate(c, pw * (.5 + corner * .43), .02 * ph, corner * .59, () => {
          block(c, '#f4dba5bb', -.126 * pw, -.025 * ph, .252 * pw, .05 * ph);
          for (let i = 0; i < 22; i++) block(c, '#fff2', -.126 * pw, (rand() - .5) * .05 * ph, .252 * pw, .6);
        });
      }
    });
  }
  return ink;
}

// Variable-size tiles resolve into a continuous photograph around the focal point.
function mosaic(p) {
  const { c, w, h, title, film, art, rand, unit, primary, second, contrast, paper, black } = p;
  const bg = contrast(primary) === paper ? primary : second;
  const ink = field(p, bg);
  const raw = surface(w, h);
  cover(raw, art, 0, 0, w, h);
  const size = Math.ceil(unit / 15);
  const cols = Math.ceil(w / size), rows = Math.ceil(h / size);
  const tiny = surface(cols * 4, rows * 4, true);
  tiny.drawImage(raw.canvas, 0, 0, cols * 4, rows * 4);
  const pixels = tiny.getImageData(0, 0, cols * 4, rows * 4).data;
  const letters = Array.from(title.toUpperCase().replace(/\s/g, '') || '×');
  c.textAlign = 'center';
  function tile(x, y, s, depth) {
    if (x >= w || y >= h) return;
    const u = (x + s / 2) / w, v = (y + s / 2) / h;
    const r = Math.hypot((u - .5) * 1.22, v - .43);
    if (r > .53 + rand() * .16) return;
    if (depth < 2 && r > .22 && rand() < .55) {
      for (const dx of [0, s/2]) for (const dy of [0, s/2]) tile(x + dx, y + dy, s / 2, depth + 1);
      return;
    }
    const k = (Math.floor(y * 4 / size) * cols * 4 + Math.floor(x * 4 / size)) * 4;
    const tone = (pixels[k] + 2 * pixels[k + 1] + pixels[k + 2]) / 1020;
    if (r < .24 + .26 * rand()) {
      c.drawImage(raw.canvas, x,y,s,s,x,y,s+.6,s+.6);
    } else {
      const shade = 'rgb(' + pixels[k] + ' ' + pixels[k+1] + ' ' + pixels[k+2] + ')';
      block(c, shade, x, y, s+.6, s+.6);
      c.fillStyle = tone > .51 ? black : paper;
      if (rand() < .33) {
        c.font = '400 ' + s * .68 + 'px Anton, sans-serif';
        c.fillText(letters[Math.floor(rand() * letters.length)], x + s/2, y + s * .8);
      } else if (depth > 0) {
        c.beginPath(); c.arc(x+s/2, y+s/2, s * (.08 + .26 * tone), 0, tau); c.fill();
      }
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) tile(i * size, j * size, size, 0);
  const lines = titleLines(title.toUpperCase(), title.length > 16 ? 2 : 1);
  lines.forEach((line, i) => {
    const dh = h * .203 / lines.length, y = h * .66 + i * dh;
    type(c, line, 'wide', black, .047*w, y, .906*w, dh*.91, 8);
    type(c, line, 'wide', paper, .047*w, y, .906*w, dh*.91);
  });
  type(c, film.year, 'mono', ink, .458*w, .921*h, .084*w, .018*unit);
  return ink;
}

function prism(p) {
  const { c, w, h, title, art, film, black, primary, second, rand, unit } = p;
  const bg = rand() < .5 ? primary : second;
  const ink = field(p, bg);
  const top = h * .134, height = h * .567;
  // The center is a continuous still. Only the outer facets refract it.
  const under = screen(art, w, height, black, bg, unit * .005, .16, 1.18, true);
  c.drawImage(under, 0, top, w, height);
  const lean = (rand() < .5 ? 1 : -1) * .13;
  const raw = surface(w, height);
  cover(raw, art, 0, 0, w, height);
  for (const [a,b,offset] of [[.025,.125,.105],[.15,.85,0],[.875,.975,-.105]]) {
    c.save();
    c.beginPath();
    c.moveTo(w * (a + lean), top);
    c.lineTo(w * (b + lean), top);
    c.lineTo(w * (b - lean), top + height);
    c.lineTo(w * (a - lean), top + height);
    c.clip();
    c.drawImage(raw.canvas, w * offset, top, w, height);
    c.restore();
  }
  const lines = titleLines(title.toUpperCase(), title.length > 21 ? 2 : 1);
  const step = .254 / lines.length;
  lines.forEach((line,i) => {
    const topEdge = t => .596 + .077 * sin(PI * t) + lean * (t - .5) * .46;
    const edge = t => {
      const y = topEdge(t);
      return [h * (y + (.87 - y) * i / lines.length),
        h * (y + (.87 - y) * (i + 1) / lines.length - step * .045)];
    };
    bend(c, line, 'wide', bg, w * .03, w * .94, edge, 8);
    bend(c, line, 'wide', ink, w * .03, w * .94, edge);
  });
  type(c, film.year, 'serif', ink, .447 * w, .914 * h, .106 * w, .032 * unit);
  return ink;
}

function sequence(p) {
  const { c, w, h, title, art, film, rand, unit, primary, narrow } = p;
  const bg = rand() > .5 ? '#110c14' : '#f2ead7', ink = field(p, bg);
  const n = narrow ? 4 : 5 + Math.floor(rand() * 3);
  const ww = w * .885 / n, hh = min(unit * .26, ww * 1.69);
  const raw = surface(ww * n, hh * 1.56);
  cover(raw, art, 0, 0, ww * n, hh * 1.56);
  const phase = rand() * 4;
  for (let i = 0; i < n; i++) {
    const x = w * .0575 + i * ww, y = h * .45 - hh / 2 + sin(i * 1.2 + phase) * .135 * h;
    c.drawImage(raw.canvas, i * ww, hh * (rand() * .51), ww * .94, hh, x, y, ww * .94, hh);
    type(c, String(i + 1).padStart(2, '0'), 'mono', ink, x, y + hh + .009 * unit, .024 * unit, .013 * unit);
  }
  const tw = min(w * .78, unit * (.16 + title.length * .048));
  type(c, title, 'serif', ink, .0575 * w, h * .77, tw, .088 * unit);
  type(c, film.year, 'mono', ink, w * .854, h * .788, w * .075, .023 * unit);
  spark(c, primary, w * .8, h * .218, unit * .039, 8, .19);
  return ink;
}

function spine(p) {
  const { c, w, h, title, art, primary, paper, black, second, rand, film, unit, narrow } = p;
  const bg = rand() > .45 ? primary : paper;
  const ink = field(p, bg);
  const x = w * (narrow ? .3 : .36 + .16 * rand());
  const pw = w * (narrow ? .49 : .265), ph = h * .784;
  cover(c, art, x, .105 * h, pw, ph);
  const fragment = screen(art, pw, ph, black, second, unit * .0058, 0, 1.34, true);
  c.drawImage(fragment, x + pw + .008 * w, h * .105, pw * .228, ph);
  rotate(c, x - w * .019, h * .889, -PI / 2, () => {
    type(c, title.toUpperCase(), 'tall', ink, 0, -x * .52, ph, x * .52);
    type(c, film.director, 'serif', ink, 0, -x * .75, ph * .49, x * .18);
  });
  type(c, film.year, 'mono', ink, .035 * w, .122 * h, x * .29, .025 * unit);
  return ink;
}

// Set a strip of type in polar coordinates, like the rim of a lens.
function eclipse(p) {
  const { c, w, h, title, film, art, primary, black, paper, unit, rand } = p;
  cover(c, art, 0, 0, w, h, 1.35);
  block(c, '#0008', 0, 0, w, h);
  const x = w * .5, y = h * .5;
  const r = min(w * .455, h * .415), depth = r * (.19 + .18 * rand());
  const plate = surface(r * tau, depth);
  const repeat = Math.max(1, Math.ceil(36 / (title.length + 4)));
  const phrase = Array(repeat).fill(title.toUpperCase()).join('  ✳  ');
  type(plate, phrase, 'tall', paper, 0, 0, plate.canvas.width * .986, depth);
  const angle = rand() * tau;
  ellipse(c, x, y, r - depth * .88, r - depth * .88);
  c.save();
  c.clip();
  const eye = screen(art, r * 2, r * 2, black, primary, unit / 220, .51);
  c.drawImage(eye, x - r, y - r, r * 2, r * 2);
  c.restore();
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const step = tau / plate.canvas.width;
  for (let i = 0; i < plate.canvas.width; i++) {
    c.drawImage(plate.canvas, i, 0, 1, depth, 0, -r, 1.76, depth);
    c.rotate(step);
  }
  c.restore();
  type(c, film.year, 'wide', paper, .464 * w, .936 * h, .072 * w, .022 * unit);
  return paper;
}

// Push the name through a luminance mask. Details of the original shot
// appear to cross in front of some letters and disappear behind others.
function negative(p) {
  const { c, w, h, title, art, black, paper, primary, second, contrast, rand, unit, film } = p;
  const bg = rand() > .5 ? primary : second, ink = contrast(bg);
  const photo = screen(art, w, h, black, paper, unit / 218, .23, 1 + rand() * .45);
  c.drawImage(photo, 0, 0, w, h);
  const plate = surface(w, h, true);
  const lines = titleLines(title.toUpperCase(), title.length > 18 ? 3 : 2);
  const dy = h * .69 / lines.length;
  lines.forEach((text, i) => type(plate, text, 'tall', bg, .024 * w, h * .154 + i * dy, .952 * w, dy * .97));
  const mask = surface(260, 180, true);
  cover(mask, art, 0, 0, 260, 180);
  const data = mask.getImageData(0, 0, 260, 180);
  const pixels = data.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
    pixels[i + 3] = 125 + .58 * (ink === black ? alpha : 255 - alpha);
  }
  mask.putImageData(data, 0, 0);
  plate.globalCompositeOperation = 'destination-in';
  plate.drawImage(mask.canvas, 0, 0, w, h);
  lines.forEach((text, i) => type(c, text, 'tall', ink, .024 * w, h * .154 + i * dy, .952 * w, dy * .97, 2.2));
  c.drawImage(plate.canvas, 0, 0);
  block(c, bg, 0, 0, w, .095 * h);
  block(c, bg, 0, .905 * h, w, .095 * h);
  if (film.director) type(c, film.director.toUpperCase(), 'wide', ink, .33 * w, .942 * h, .34 * w, unit * .02);
  return ink;
}

export const exposures = { sliver, waveform, street, mosaic, prism, sequence, spine, eclipse, negative };
