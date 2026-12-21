const W = 1600,
  H = 900,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function ctx(w = W, h = H) {
  let c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d', { willReadFrequently: true });
}
function box(c, color, x = 0, y = 0, w = W, h = H) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function polygon(c, points, color) {
  c.beginPath();
  points.forEach(([x, y]) => c.lineTo(x, y));
  c.closePath();
  if (color) {
    c.fillStyle = color;
    c.fill();
  }
}
function rng(s) {
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function type(c, t, x, y, w, h, weight, tracking, color, font = 'Geist') {
  c.save();
  c.font = weight + ' 240px ' + font;
  c.letterSpacing = tracking + 'px';
  c.fillStyle = color;
  if (!t) {
    c.restore();
    return;
  }
  const m = c.measureText(t),
    l = m.actualBoundingBoxLeft,
    a = m.actualBoundingBoxAscent;
  c.translate(x, y);
  c.scale(w / (m.actualBoundingBoxRight + l), h / (a + m.actualBoundingBoxDescent));
  c.fillText(t, l, a);
  c.restore();
}
function paper(c, R, amount, dry = 0) {
  let im = c.getImageData(0, 0, W, H),
    a = im.data;
  const pattern = Float32Array.from({ length: (W * H) / 16 }, () => R() - 0.5);
  for (let y = 0, i = 0; y < H; y++) {
    let drift = 0;
    for (let x = 0; x < W; x++, i += 4) {
      drift = drift * 0.89 + (R() - 0.5);
      const v =
        amount *
        (R() +
          R() -
          0.99 +
          pattern[(y >> 2) * 400 + (x >> 2)] * 0.24 +
          dry * (drift * 0.23 + (R() > 0.994 ? 3 : 0)));
      for (let k = i; k < i + 3; k++) a[k] += v;
    }
  }
  c.putImageData(im, 0, 0);
}
function splitTitle(title) {
  let ws = title.split(' '),
    n = ws.length;
  if (n < 2) return ws;
  let best = 1,
    d = 1e6;
  for (let j = 1; j < n; j++) {
    let diff = Math.abs(ws.slice(0, j).join(' ').length - ws.slice(j).join(' ').length);
    if (diff < d) {
      d = diff;
      best = j;
    }
  }
  return [ws.slice(0, best).join(' '), ws.slice(best).join(' ')];
}

const ink = '#100e10',
  white = '#fffaf0';

// Fit the whole ensemble between the headline and credits. Keep the original
// solo crop when secondary detections are too weak to justify zooming out.
export function groupFrame(faces, creditWidth) {
  const group = faces.filter((face) => face.score >= 0.76 && face.x >= 0 && face.x < 320 && face.y >= 0);
  if (group.length < 2) return null;
  const left = Math.max(0, Math.min(...group.map((f) => f.x - f.w * 0.86)));
  const right = Math.min(320, Math.max(...group.map((f) => f.x + f.w * 0.86)));
  const top = Math.max(0, Math.min(...group.map((f) => f.y - f.h * 0.97)));
  const bottom = Math.min(180, Math.max(...group.map((f) => f.y + f.h * 1.45)));
  const edge = Math.min(1260, 1519 - creditWidth - 45);
  const center = Math.min(800, (340 + edge) / 2);
  const scale = Math.min(560 / (bottom - top), (2 * (edge - center)) / (right - left), 12);
  const anchor = faces[0];
  return {
    cx: center + (anchor.x - (left + right) / 2) * scale,
    cy: H - (bottom - anchor.y) * scale,
    size: anchor.h * scale,
    left: 340,
    right: edge,
    top: 336,
    pitch: 5,
    group,
    cut: (x) => x >= 329,
  };
}

function portrait(
  c,
  f,
  R,
  { cx, cy, size, pitch, colors, left = 0, right = W, top = 0, end = H, cut = () => true, group },
) {
  const face = f.faces[0],
    scale = size / face.h;
  const ox = cx - face.x * scale,
    oy = cy - face.y * scale;
  const words = [f.title, f.director, f.year, f.cast]
    .join(' ')
    .toUpperCase()
    .split(/[ ,:]+/)
    .filter(Boolean);
  const values = [];
  for (let j = 0; j < f.lum.length; j++) if (f.maskData[j] > 120) values.push(f.lum[j]);
  values.sort((a, b) => a - b);
  const min = values[Math.floor(values.length * 0.045)],
    max = values[Math.floor(values.length * 0.98)];
  const regions = group?.map((face) => {
    const tones = [];
    for (
      let y = Math.max(0, Math.floor(face.y - face.h * 0.45));
      y < Math.min(180, face.y + face.h * 0.45);
      y++
    )
      for (
        let x = Math.max(0, Math.floor(face.x - face.w * 0.42));
        x < Math.min(320, face.x + face.w * 0.42);
        x++
      )
        tones.push(f.lum[y * 320 + x]);
    tones.sort((a, b) => a - b);
    return {
      ...face,
      low: tones[Math.floor(tones.length * 0.04)],
      high: tones[Math.floor(tones.length * 0.96)],
    };
  });
  c.save();
  c.font = 'bold ' + pitch * 0.9 + 'px Consolas';
  c.textBaseline = 'top';
  for (let y = top; y < end; y += pitch) {
    let x = left - R() * pitch * 3;
    while (x < right) {
      const word = words[Math.floor(R() * words.length)];
      const width = clamp(word.length * 0.43 + 0.5, 1.3, 4.4) * pitch;
      const sx = Math.floor((x + width * 0.5 - ox) / scale),
        sy = Math.floor((y + pitch / 2 - oy) / scale),
        j = sy * 320 + sx;
      // The foreground mask can omit a dimly lit face. Recover its interior
      // and blend local exposure into the original lighting at the edges.
      let strength = 0,
        region;
      if (regions)
        for (const r of regions) {
          const distance = Math.hypot((sx - r.x) / r.w, (sy - r.y + 0.08 * r.h) / r.h);
          const weight = clamp((0.77 - distance) * 3.5);
          if (weight > strength) {
            strength = weight;
            region = r;
          }
        }
      const visible =
        strength > 0.55 ||
        (f.maskData[j] > 56 + R() * 68 &&
          (!regions ||
            regions.some(
              (r) => sy < r.y
                ? Math.hypot((sx - r.x) / r.w, (sy - r.y) / r.h) < 0.84
                : Math.abs(sx - r.x) < r.w + (sy - r.y) * 1.7,
            )));
      if (sx >= 0 && sx < 320 && sy >= 0 && sy < 180 && visible && cut(x, y)) {
        const lum = (f.lum[j] * 2 + (f.lum[j - 1] ?? 0) + (f.lum[j + 1] ?? 0)) * 0.25;
        let tone = clamp((lum - min) / (max - min + 1));
        if (region)
          tone +=
            0.78 * strength * (clamp((lum - region.low) / Math.max(24, region.high - region.low)) - tone);
        const v = tone ** 0.84 + (R() - 0.5) * 0.12;
        let k = v < 0.15 ? 0 : v < 0.3 ? 1 : v < 0.4 ? 2 : v < 0.52 ? 3 : v < 0.68 ? 4 : v < 0.84 ? 5 : 6;
        if (R() < 0.021) k = 3;
        box(c, colors[k], x, y, width + 0.35, pitch + 0.3);
        c.fillStyle = k < 2 ? colors[7] : colors[8];
        c.fillText(word, x + 1.5, y + 0.2, width - 3);
      }
      x += width;
    }
  }
  c.restore();
}
function castType(c, f, R, v) {
  const year = String(f.year),
    title = f.title,
    dir = f.director;
  if (v === 0) {
    box(c, '#aa9794');
    const rows = splitTitle(title),
      rx = 1550;
    let y = 54;
    for (let row of rows) {
      const descending = /[gjpqy]/.test(row);
      const width = Math.min(784, row.length * 150),
        height = Math.min(213, width / (row.length * 0.66)) * (descending ? 1.21 : 1);
      type(c, row, rx - width, y, width, height, 800, -16, ink);
      y += height + 12;
    }
    y += 24;
    let dw = Math.min(716, dir.length * 34);
    type(c, dir, rx - dw, y, dw, 59, 670, -12, '#bc1d0b');
    type(c, year, rx - 192, y + 90, 192, 31, 450, 77, ink, 'Consolas');
    const face = f.faces[0],
      size = clamp(463 / face.h, 5.65, 13) * face.h;
    portrait(c, f, R, {
      cx: 396,
      cy: Math.min(461, (face.y * size) / face.h),
      size,
      pitch: 10,
      right: 1010,
      cut: (x, y) => x < Math.min(997, 690 + Math.max(0, y - 460) * 0.82) + R() * 22,
      colors: [
        '#0a090d',
        '#191418',
        '#ac2010',
        '#f24715',
        '#ff9250',
        '#ffe0ba',
        '#ffeacc',
        '#806967',
        '#191013',
      ],
    });
  } else if (v === 1) {
    const blue = '#182bc6';
    box(c, blue);
    portrait(c, f, R, {
      cx: 795,
      cy: 361,
      size: 713,
      pitch: 9,
      end: 649,
      cut: (x, y) => x < 1442 && (x > 232 || y > 115),
      colors: [
        '#1325bf',
        '#1325bf',
        '#455ae3',
        '#829ffe',
        '#bccfff',
        '#e7f2ff',
        '#fffef1',
        '#445ad7',
        '#1325bb',
      ],
    });
    box(c, blue, 0, 650, W, 250);
    type(c, title.toUpperCase(), 40, 677, 1515, 186, 400, -5, white, 'Anton');
    type(c, year, 41, 39, 164, 46, 500, -10, white);
    c.save();
    c.translate(1556, 37);
    c.rotate(Math.PI / 2);
    type(c, dir.toUpperCase(), 0, 0, Math.min(575, dir.length * 19), 28, 620, 13, white);
    c.restore();
  } else if (v === 2) {
    box(c, '#ffca05');
    type(c, title.toUpperCase(), 32, 30, 1536, 263, 900, -12, ink);
    const dark = [
      '#181209',
      '#1b130a',
      '#251800',
      '#554524',
      '#f5ca46',
      '#fff0b6',
      '#fff4d2',
      '#956d21',
      '#241600',
    ];
    const group = groupFrame(f.faces, Math.min(397, dir.length * 16));
    portrait(
      c,
      f,
      R,
      group
        ? { ...group, colors: dark }
        : {
            cx: 799,
            cy: 636,
            size: 270,
            pitch: 7,
            left: 422,
            right: 1170,
            top: 336,
            end: 906,
            colors: dark,
            cut: (x, y) => Math.abs(x - 800) < 160 + Math.max(0, y - 653) * 0.81,
          },
    );
    type(c, year, 57, 752, 236, 85, 830, -10, ink);
    type(
      c,
      dir.toUpperCase(),
      1519 - Math.min(397, dir.length * 16),
      803,
      Math.min(397, dir.length * 16),
      32,
      740,
      2,
      ink,
    );
  } else {
    box(c, '#141114');
    const fire = [
      '#36101b',
      '#651421',
      '#c40f1d',
      '#fd2413',
      '#ff4624',
      '#ff6f3d',
      '#ffad6a',
      '#ce3631',
      '#311021',
    ];
    const pale = [
      '#161417',
      '#292426',
      '#484240',
      '#736461',
      '#c3b3a6',
      '#eee0ce',
      '#fff1d7',
      '#a79186',
      '#1c1a1c',
    ];
    for (let k = 0; k < 3; k++)
      portrait(c, f, R, {
        cx: 566 + k * 345,
        cy: 552 - 35 * k,
        size: 484,
        pitch: 9,
        top: 106,
        colors: k === 2 ? pale : fire,
        cut: (x, y) => x > 325 + k * 338 + Math.sin(y / 118) * 55 && x < 1060 + k * 344,
      });
    c.save();
    c.translate(33, 864);
    c.rotate(-Math.PI / 2);
    type(c, title.toUpperCase(), 0, 0, 828, 235, 400, -5, '#ff442e', 'Anton');
    c.restore();
    type(c, dir.toUpperCase(), 321, 39, Math.min(900, dir.length * 21), 33, 550, 9, white);
    type(c, year, 1400, 35, 160, 40, 520, 10, white);
  }
  paper(c, R, 12);
}
// Smooth the enlarged photograph on a padded layer before clipping the hard edges.
function slice(c, f, face, points, cx, cy, width, angle, shadow, light, blur) {
  const buf = ctx(320, 180),
    a = buf.createImageData(320, 180),
    values = [];
  for (let y = 0; y < 180; y++)
    for (let x = 0; x < 320; x++)
      if (Math.abs(x - face.x) < face.w * 0.51 && Math.abs(y - face.y) < face.h * 0.45)
        values.push(f.lum[320 * y + x]);
  values.sort((a, b) => a - b);
  const low = values[Math.floor(values.length * 0.075)],
    hi = values[Math.floor(values.length * 0.965)];
  for (let i = 0; i < 57600; i++) {
    let v = clamp((f.lum[i] - low) / (hi - low + 1)) ** 0.64;
    for (let j = 0; j < 3; j++) a.data[i * 4 + j] = shadow[j] + v * (light[j] - shadow[j]);
    a.data[i * 4 + 3] = 255;
  }
  buf.putImageData(a, 0, 0);
  const layer = ctx(1000, 650),
    scale = width / face.w;
  box(layer, 'rgb(' + shadow.join(',') + ')', 0, 0, 1000, 650);
  layer.translate((cx + 200) / 2, (cy + 200) / 2);
  layer.rotate(angle);
  layer.scale(scale / 2, scale / 2);
  layer.imageSmoothingQuality = 'high';
  layer.drawImage(buf.canvas, -face.x, -face.y);
  c.save();
  polygon(c, points);
  c.clip();
  c.filter = 'blur(' + blur + 'px)';
  c.drawImage(layer.canvas, -200, -200, 2000, 1300);
  c.restore();
}
function threads(c, R, shape, color, stroke, origin) {
  c.save();
  polygon(c, shape, color);
  c.clip();
  c.lineWidth = 1.45;
  c.strokeStyle = stroke;
  for (let j = 0; j < 7; j++) {
    let x = origin + j * 142 + R() * 133;
    c.beginPath();
    c.moveTo(x - 200, -10);
    c.bezierCurveTo(
      x + 120 + R() * 500,
      329 + R() * 362,
      x - 200 - R() * 360,
      192 + R() * 310,
      x + R() * 300,
      970,
    );
    c.stroke();
  }
  c.restore();
}
function splice(c, f, R, v) {
  const [a, b] = f.faces.slice(0, 2).sort((a, b) => a.x - b.x),
    t = f.title,
    d = f.director,
    y = String(f.year);
  const [stock, brown, rose, orange, shift, tilt] = [
    ['#fffdf7', [35, 11, 13], [255, 192, 163], [255, 164, 92], 0, 0],
    ['#e5edf0', [21, 17, 49], [167, 180, 255], [255, 149, 133], 54, -41],
    ['#f8edd3', [30, 20, 16], [255, 185, 76], [147, 210, 179], -49, 36],
    ['#f7e3e1', [46, 10, 38], [238, 129, 151], [205, 175, 255], 25, 52],
  ][v];
  box(c, stock);
  const tw = Math.min(1250, 147 * t.length);
  type(
    c,
    t,
    37,
    25,
    tw,
    Math.min(210, (tw / t.length) * 1.48) * (/[ygpqj]/.test(t) ? 1.1 : 1),
    390,
    -19,
    ink,
  );
  type(c, y, 1340, 39, 223, 78, 370, -14, ink);
  threads(
    c,
    R,
    [
      [-55, 327],
      [253 + shift, 224],
      [681, 258],
      [820 + shift, 505 + tilt],
      [643 - shift, 873],
      [-30, 693],
    ],
    ink,
    '#fffcedcf',
    0,
  );
  threads(
    c,
    R,
    [
      [830 + shift, 426 + tilt],
      [1214 - shift, 206],
      [1640, 275],
      [1660, 891],
      [925, 933],
      [749, 775],
    ],
    ink,
    '#fffcedcf',
    810,
  );
  slice(
    c,
    f,
    a,
    [
      [-14, 444],
      [520 + shift, 338 + tilt],
      [707, 366],
      [820 + shift, 505 + tilt],
      [643 - shift, 873],
      [-30, 693],
    ],
    400,
    566,
    565,
    -0.12,
    brown,
    rose,
    35,
  );
  slice(
    c,
    f,
    b,
    [
      [856 + shift, 499 + tilt],
      [1340 - shift, 323 - tilt],
      [1650, 478],
      [1610, 949],
      [919, 949],
      [783 - shift, 783],
    ],
    1164,
    600,
    565,
    0.09,
    brown,
    orange,
    35,
  );
  type(c, d, 36, 811, Math.min(398, 24 * d.length), 45, 460, -11, ink);
}
const cache = new WeakMap();
async function analyze(art) {
  const c = ctx(320, 180);
  const image = art.image,
    scale = Math.max(320 / image.width, 180 / image.height);
  c.drawImage(
    image,
    (320 - image.width * scale) / 2,
    (180 - image.height * scale) / 2,
    image.width * scale,
    image.height * scale,
  );
  const pixels = c.getImageData(0, 0, 320, 180).data;
  const result = await window.carribean.portraits(pixels);
  const lum = Uint8Array.from(
    { length: 320 * 180 },
    (_, i) => pixels[i * 4] * 0.32 + pixels[i * 4 + 1] * 0.55 + pixels[i * 4 + 2] * 0.13,
  );
  return { ...result, lum };
}
export async function portraitPlate(entry, art) {
  if (!art || !window.carribean?.portraits) return null;
  if (!cache.has(art)) cache.set(art, analyze(art));
  const data = await cache.get(art);
  const v = entry.layout;
  if (!data?.faces || data.faces.length < (v >= 4 ? 2 : 1)) return null;
  const film = entry.film;
  const f = {
    ...data,
    title: entry.title,
    director: String(film.director || '').slice(0, 36),
    year: film.year || '',
    cast: film.cast || '',
  };
  if (
    v < 4 &&
    !(v === 2 && groupFrame(f.faces, 0)) &&
    data.maskData[Math.floor(f.faces[0].y) * 320 + Math.floor(f.faces[0].x)] < 80
  )
    return null;
  const c = ctx();
  if (v < 4) castType(c, f, rng(entry.seed), v);
  else splice(c, f, rng(entry.seed), v - 4);
  return { canvas: c.canvas, ink: [1, 3].includes(v) ? white : ink };
}
