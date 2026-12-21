import { palette, randomSource, rgb } from './editions.js';

export function surface(w, h, read = false) {
  const node = document.createElement('canvas');
  node.width = Math.max(1, Math.round(w));
  node.height = Math.max(1, Math.round(h));
  return node.getContext('2d', { willReadFrequently: read });
}

export const fonts = {
  tall: '400 160px Anton, Impact, sans-serif',
  serif: 'italic 900 160px "Bodoni Moda", Georgia, serif',
  wide: '900 160px Unbounded, Geist, sans-serif',
  sans: '900 160px Geist, sans-serif',
  mono: 'bold 160px "Courier New", monospace'
};

let loadingFonts;
export function loadFonts() {
  return loadingFonts ||= Promise.allSettled(Object.values(fonts).map((name) => document.fonts.load(name)));
}

const cache = new Map();
export function artwork(src) {
  if (!src) return Promise.resolve(null);
  if (cache.has(src)) return cache.get(src);
  if (cache.size >= 14) cache.delete(cache.keys().next().value);
  const image = new Image();
  if (/^https:/i.test(src)) image.crossOrigin = 'anonymous';
  image.src = src;
  const task = image.decode().then(() => {
    // Test readback before an image can taint a whole finished plate.
    const sample = surface(64, 48, true);
    sample.drawImage(image, 0, 0, 64, 48);
    const pixels = sample.getImageData(0, 0, 64, 48).data;
    return { image, pixels, focus: focalPoint(pixels) };
  }).catch(() => {
    cache.delete(src);
    return null;
  });
  cache.set(src, task);
  return task;
}

// A loose center of contrast keeps crops near detail even on off-center shots.
function focalPoint(pixels) {
  let sum = 0, sx = 0, sy = 0;
  for (let y = 5; y < 39; y++) {
    for (let x = 4; x < 60; x++) {
      const i = (y * 64 + x) * 4 + 1;
      const edge = Math.abs(pixels[i] - pixels[i - 4]) + Math.abs(pixels[i] - pixels[i - 256]);
      const mass = edge * edge * (1 - .6 * Math.abs(x / 32 - 1));
      sum += mass;
      sx += mass * x;
      sy += mass * y;
    }
  }
  return sum ? [sx / sum / 64, sy / sum / 48] : [.5, .44];
}

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

export function cover(c, art, x, y, w, h, zoom = 1) {
  const { image, focus } = art;
  const scale = Math.max(w / image.width, h / image.height) * zoom;
  const sw = w / scale, sh = h / scale;
  const sx = clamp(image.width * focus[0] - sw * .5, 0, image.width - sw);
  const sy = clamp(image.height * focus[1] - sh * .5, 0, image.height - sh);
  c.drawImage(image, sx, sy, sw, sh, x, y, w, h);
}

// Re-expose to the local 4th and 96th percentiles, then screen the two inks
// at an angle. The third channel lets some of the original emulsion through.
export function screen(art, w, h, low, high, pitch, color = 0, zoom = 1, lines = false) {
  const scale = Math.min(1, 1400 / Math.max(w, h));
  const c = surface(w * scale, h * scale, true);
  const { width, height } = c.canvas;
  cover(c, art, 0, 0, width, height, zoom);
  const data = c.getImageData(0, 0, width, height);
  const p = data.data;
  const counts = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) {
    p[i + 3] = (p[i] * 54 + p[i + 1] * 183 + p[i + 2] * 19) >> 8;
    counts[p[i + 3]]++;
  }
  let a = 0, b = 255;
  for (let left = width * height * .04; left > counts[a]; a++) left -= counts[a];
  for (let left = width * height * .04; left > counts[b]; b--) left -= counts[b];
  const dark = rgb(low), bright = rgb(high);
  const step = 2 * Math.PI / Math.max(3, pitch * scale);
  const rand = randomSource(235);
  const sine = Float32Array.from({ length: 256 }, (_, i) => Math.sin(i * Math.PI / 128));
  const k = step * 128 / Math.PI;
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const value = clamp((p[i + 3] - a) / Math.max(28, b - a));
      const u = sine[(k * (.94 * x + .342 * y)) & 255];
      const v = sine[(k * (.94 * y - .342 * x)) & 255];
      const dot = lines ? v * .39 : (u + v) * .216;
      const tone = clamp(.5 + 6 * (value - .5 + dot + (rand() - .5) * .19)) * .84 + value * .16;
      for (let j = 0; j < 3; j++) {
        const ink = dark[j] + (bright[j] - dark[j]) * tone;
        p[i + j] = ink * (1 - color) + p[i + j] * color;
      }
      p[i + 3] = 255;
    }
  }
  c.putImageData(data, 0, 0);
  return c.canvas;
}

export function block(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

export function ellipse(c, x, y, rx, ry, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
}

export function rotate(c, x, y, angle, draw) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  draw();
  c.restore();
}

export function spark(c, color, x, y, size, points = 4, depth = .22, angle = 0) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = Math.PI * i / points + angle;
    const r = size * (i % 2 ? depth : 1);
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

// Fit to actual ink bounds, including accents, overhangs and fallback scripts.
export function type(c, text, font, color, x, y, w, h, stroke = 0) {
  if (!text || !w || !h) return;
  c.save();
  c.font = fonts[font];
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const m = c.measureText(text);
  const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width || 1;
  const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 1;
  c.translate(x, y);
  c.scale(w / width, h / height);
  if (stroke) {
    c.lineWidth = stroke;
    c.strokeStyle = color;
    c.strokeText(text, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
  } else {
    c.fillStyle = color;
    c.fillText(text, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
  }
  c.restore();
}

// Remap each column between two independently moving edges of the type.
export function bend(c, text, font, color, x, w, edges, stroke = 0) {
  const width = Math.ceil(w);
  const ends = Array.from({ length: width }, (_, i) => edges(i / width));
  const height = Math.ceil(Math.max(...ends.map(([a, b]) => b - a)));
  const plate = surface(width, height);
  type(plate, text, font, color, 0, 0, width, height, stroke);
  for (let i = 0; i < width; i++) {
    const [a, b] = ends[i];
    c.drawImage(plate.canvas, i, 0, 1, height, Math.round(x) + i, a, 1, b - a);
  }
}

function engraving(title, seed, colors) {
  const c = surface(840, 840);
  const { black, second, paper } = colors;
  block(c, paper, 0, 0, 840, 840);
  for (let i = 0; i < 96; i++) {
    ellipse(c, 420, 420, 700 - 6.5 * i, 450 - 4.5 * i, Math.sin(i * .03) * (seed % 9));
    c.strokeStyle = i % 4 ? black : second;
    c.lineWidth = 3;
    c.stroke();
  }
  type(c, Array.from(title)[0], 'serif', black, 180, 154, 480, 540);
  return { image: c.canvas, focus: [.5, .5] };
}

export function materials(entry, poster, still) {
  const colors = palette(poster?.pixels || still?.pixels || [], entry.seed);
  const art = still || poster || engraving(entry.title, entry.seed, colors);
  return { ...colors, art, portrait: art, rand: randomSource(entry.seed) };
}
