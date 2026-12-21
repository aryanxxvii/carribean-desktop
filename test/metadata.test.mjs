import test from 'node:test';
import assert from 'node:assert/strict';
import { createOmdb } from '../core/metadata.mjs';

function mockOmdb(t, respond) {
  const years = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const params = Object.fromEntries(url.searchParams);
    if (params.y !== undefined) years.push(params.y);
    const result = respond(params);
    return Response.json(result ? { Response: 'True', ...result } : { Response: 'False' });
  });
  return { api: createOmdb('test'), years };
}

const film = (Year) => ({ Title: 'Example', Year, imdbID: 'tt1234567' });

test('exact search match takes priority before trying nearby years', async (t) => {
  const { api, years } = mockOmdb(t, ({ s, i }) =>
    s ? { Search: [film('2020')] } : i ? film('2020') : null);
  assert.equal((await api.identify('Example', '2020')).year, '2020');
  assert.deepEqual(years, ['2020', '2020']);
});

for (const year of ['2018', '2019', '2021', '2022']) {
  test('accepts a matching title in ' + year + ' for a 2020 file', async (t) => {
    const { api } = mockOmdb(t, ({ y }) => y === year ? film(y) : null);
    assert.equal((await api.identify('Example', '2020')).year, year);
  });
}

test('rejects competing neighboring releases', async (t) => {
  const { api } = mockOmdb(t, ({ y }) => y !== '2020' ? film(y) : null);
  assert.equal(await api.identify('Example', '2020'), null);
});

test('prefers a one-year match over a two-year match', async (t) => {
  const { api } = mockOmdb(t, ({ y }) => ['2018', '2021'].includes(y) ? film(y) : null);
  assert.equal((await api.identify('Example', '2020')).year, '2021');
});

test('rejects unrelated titles and results three years away', async (t) => {
  const { api, years } = mockOmdb(t, ({ t, y }) =>
    t ? { ...film(y), Title: 'Different' } : { Search: [film('2023')] });
  assert.equal(await api.identify('Example', '2020'), null);
  assert.deepEqual([...new Set(years)], ['2020', '2019', '2021', '2018', '2022']);
});

test('a missing year only triggers unfiltered lookups', async (t) => {
  const { api, years } = mockOmdb(t, () => null);
  assert.equal(await api.identify('Example'), null);
  assert.deepEqual(years, ['', '']);
});
