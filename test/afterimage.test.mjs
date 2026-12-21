import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dailyPicks, palette, sequence, titleLines, wrap } from '../ui/afterimage/editions.js';

const catalog = Array.from({ length: 500 }, (_, i) => ({
  id: String(i),
  title: i % 3 === 0 ? 'Another extraordinarily long film title ' + i : 'Film ' + i,
  year: String(1900 + i % 120),
  poster: i % 9 ? 'poster' : ''
}));
const renderOrder = (films) => sequence(films, ['4','11','27']);

test('three daily draws survive additions, replace missing films, then give way to A–Z', () => {
  const films = catalog.slice(0, 12);
  const ids = dailyPicks(films, [], () => .5);
  assert.equal(new Set(ids).size, 3);
  assert.deepEqual(dailyPicks(catalog, ids), ids);
  assert.deepEqual(dailyPicks(films.filter(f => f.id !== ids[0]), ids).slice(0, 2), ids.slice(1));
  assert.equal(dailyPicks(films.slice(0, 2)).length, 2);
  const reel = sequence(films, ids);
  assert.deepEqual(reel.slice(0, 3).map(e => e.film.id), ids);
  const titles = reel.slice(3).map(e => e.title);
  assert.deepEqual(titles, [...titles].sort(new Intl.Collator('en', { numeric: true }).compare));
});

test('Caribbean keeps every film and ignores scan order and watched changes', () => {
  const before = renderOrder(catalog);
  const after = renderOrder(catalog.map((film) => ({ ...film, watched: true })).reverse());
  const signatures = (entries) => entries.map(({ film, seed, composition, finish }) => [film.id, seed, composition, finish]);
  assert.deepEqual(signatures(after), signatures(before));
  assert.equal(before[0].film.id, '4');
  assert.deepEqual(new Set(before.map((e) => e.film.id)), new Set(catalog.map((f) => f.id)));
  assert.equal(before.length, catalog.length);
});

test('the reel spaces out related compositions and exhausts pairings before repeating', () => {
  const entries = renderOrder(catalog);
  const finishes = new Map();
  entries.forEach(({ composition, finish }, index) => {
    assert.ok(composition && finish);
    assert.ok(!entries.slice(Math.max(0, index - 12), index).some((e) => e.composition === composition));
    const used = finishes.get(composition) || new Set();
    if (used.size === 12) used.clear();
    assert.ok(!used.has(finish));
    used.add(finish);
    finishes.set(composition, used);
  });
  assert.equal(finishes.size, 18);
});

test('empty, single-film and duplicate-title libraries have safe positions', () => {
  assert.deepEqual(renderOrder([]), []);
  assert.equal(renderOrder([{ id: 'solo' }])[0].title, '—');
  assert.equal(wrap(-1, 1), 0);
  assert.equal(wrap(-1, 8), 7);
  assert.equal(wrap(8, 8), 0);
  const pair = renderOrder([{ id: 'a', title: 'Echo' }, { id: 'b', title: 'Echo' }]);
  assert.notEqual(pair[0].composition, pair[1].composition);
});

test('multiline type keeps punctuation, scripts, accents and every word', () => {
  for (const title of ['映画', 'Été à Paris', 'An Exceedingly Long Film, Part II', 'शाम की धूप']) {
    const lines = titleLines(title, 3);
    assert.equal(lines.join(' '), title);
    assert.ok(lines.length <= 3 && lines.every(Boolean));
  }
});

test('spot inks respond to chromatic pixels and have a stable monochrome fallback', () => {
  const blue = palette([5, 20, 238, 255], 12);
  const red = palette([255, 5, 0, 255], 12);
  assert.notEqual(blue.primary, red.primary);
  assert.equal(palette([127, 127, 127, 255], 12).primary, palette([], 12).primary);
  assert.equal(blue.contrast(blue.black), blue.paper);
  assert.equal(red.contrast(red.paper), red.black);
});

test('portrait slots alternate type and cut paper and exhaust each set before reuse', () => {
  const slots = renderOrder(catalog).map(entry => entry.layout);
  for (let i = 1; i < slots.length; i++) {
    assert.notEqual(slots[i] < 4, slots[i - 1] < 4);
    assert.ok(!slots.slice(Math.max(0, i - 7), i).includes(slots[i]));
  }
  assert.deepEqual([...new Set(slots)].sort(), [0,1,2,3,4,5,6,7]);
});
