// Reproducible ordering, independent of the order of a scan or watched status.
export function fingerprint(text) {
  let n = 2166136261;
  for (const c of text) n = Math.imul(n ^ c.codePointAt(0), 16777619);
  return (n ^ n >>> 16) >>> 0;
}

export function randomSource(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export const wrap = (index, count) => ((index % count) + count) % count;

// Use the outline of the words to find natural breaks for the type plates.
export function titleLines(title, count) {
  const words = title.trim().split(/\s+/);
  if (count < 2 || words.length < 2) return [title];
  const lines = [];
  while (count > 1 && words.length > 1) {
    const length = words.join(' ').length / Math.min(count, words.length);
    let line = words.shift();
    while (words.length >= count && line.length + (words[0].length + 1) / 2 < length) {
      line += ' ' + words.shift();
    }
    lines.push(line);
    count--;
  }
  return [...lines, words.join(' ')];
}

// Keep today's draw even if the drive is rescanned or new films arrive.
export function dailyPicks(films, saved = [], random = Math.random) {
  const pool = new Set(films.map(f => f.id));
  const picks = [];
  for (const id of saved) {
    if (pool.delete(id)) picks.push(id);
    if (picks.length === 3) return picks;
  }
  const rest = [...pool];
  while (rest.length && picks.length < 3) {
    picks.push(rest.splice(Math.floor(random() * rest.length), 1)[0]);
  }
  return picks;
}

const alphabetical = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function sequence(films, picks = []) {
  const position = new Map(picks.map((id, i) => [id, i]));
  const rank = f => position.get(f.id) ?? picks.length;
  const editions = [...films].sort((a, b) => rank(a) - rank(b)
    || alphabetical.compare(a.title || '', b.title || '')
    || (a.year || 0) - (b.year || 0) || a.id.localeCompare(b.id)
  ).map(film => {
    const title = film.title?.trim() || '—';
    return { film, seed: fingerprint(title + film.year), title,
      words: title.split(/\s+/).length, length: [...title].length };
  });
  const recent = [];
  const printed = new Map();
  const originals = ['fold','type','tear','split','slit','sliver','waveform','street','mosaic',
    'prism','sequence','spine','eclipse','negative','gravity','echo','bloom','tide'];
  let deck = [], cycle = 0;
  function refill() {
    deck = [...originals.map(composition => ({ composition, layout: -1 })),
      ...Array.from({ length: 8 }, (_, layout) => ({ layout }))];
    const random = randomSource((editions[0]?.seed || 0) + cycle++);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
  }
  let previousFinish;
  for (const entry of editions) {
    if (!deck.length) refill();
    // Space out repeats of the same portrait family where possible.
    const previous = recent.at(-1);
    const index = deck.findIndex(slot => slot.composition ? !recent.includes(slot.composition) : 'portrait-' + (slot.layout < 4 ? 'type' : 'cut') !== previous);
    const slot = deck.splice(Math.max(0, index), 1)[0];
    entry.layout = slot.layout;
    const { words, length, seed } = entry;
    const choices = ['fold', 'type', 'tear', 'split', 'slit', 'sliver', 'waveform', 'street', 'mosaic',
      'prism', 'sequence', 'spine', 'eclipse', 'negative'];
    if (length < 25) choices.push('gravity', 'echo', 'bloom', 'tide');
    if (words > 1) choices.push('tear', 'split', 'negative');
    if (length > 22) choices.push('type', 'mosaic', 'sequence');
    const available = choices.filter((name) => !recent.includes(name));
    entry.composition = slot.composition || available[(seed >>> 6) % available.length];
    // Draw without replacement within each composition. Reuse the vocabulary
    // of a larger collection only after exhausting the possible pairings.
    const finishes = ['original', 'film', 'offset', 'proof', 'bend', 'foldout', 'twilight',
      'diptych', 'solar', 'rake', 'spectrum', 'register'];
    const used = printed.get(entry.composition) || new Set();
    if (used.size === finishes.length) used.clear();
    const unused = finishes.filter((name) => !used.has(name));
    const pool = unused.filter((name) => name !== previousFinish);
    entry.finish = !used.size ? 'original' : pool.length ? pool[(seed >>> 18) % pool.length] : unused[0];
    used.add(entry.finish);
    printed.set(entry.composition, used);
    previousFinish = entry.finish;
    recent.push(slot.layout < 0 ? entry.composition : 'portrait-' + (slot.layout < 4 ? 'type' : 'cut'));
    if (recent.length > 12) recent.shift();
  }
  return editions;
}

// Spot inks in hue order. The poster chooses a pair. The direction of the
// print determines whether the stock, the type or the photograph gets each ink.
const inks = [
  [2, '#fb3523', '#ffe282', '#ffc8df'],
  [20, '#fd5720', '#bcdeff', '#ffe93c'],
  [42, '#ff9f0b', '#251cbe', '#fff0be'],
  [58, '#ffdf16', '#2342d2', '#ff4424'],
  [82, '#c4f32f', '#293eda', '#ff8ab7'],
  [130, '#00a557', '#ffeb94', '#f4bdea'],
  [166, '#46dcb0', '#c53216', '#fffb9b'],
  [188, '#95e0ed', '#ec2317', '#003ba2'],
  [212, '#1462dc', '#ffcdb5', '#e8fa3d'],
  [237, '#2925be', '#ffe74c', '#ffae99'],
  [269, '#743ce0', '#f1fe64', '#ffbdde'],
  [291, '#d8b3fb', '#fa2e0a', '#302ca4'],
  [324, '#ff8ac1', '#1735b0', '#d6ff47'],
  [347, '#e31547', '#c1f2f3', '#ffda22']
];

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function light(color, threshold = .32) {
  const [r, g, b] = rgb(color).map((n) => (n / 255) ** 2.2);
  return .2126 * r + .7152 * g + .0722 * b > threshold;
}

export function palette(pixels, seed) {
  const buckets = new Float32Array(36);
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const max = Math.max(r, g, b), delta = max - Math.min(r, g, b);
    if (delta < 23) continue;
    const sector = max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
    buckets[wrap(Math.round(sector * 6), 36)] += delta * delta;
  }
  const weight = Math.max(...buckets);
  const dominant = weight ? buckets.indexOf(weight) * 10 : seed % 360;
  const distance = ([angle]) => Math.abs(wrap(angle - dominant + 180, 360) - 180);
  const [, primary, second, third] = inks.reduce((a, b) => distance(a) < distance(b) ? a : b);
  const black = '#151314', paper = '#fff0d4';
  const contrast = (color) => light(color) ? black : paper;
  return { black, paper, primary, second, third, contrast };
}
