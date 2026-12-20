import assert from 'node:assert/strict';
import { test } from 'node:test';
import { audioBadge, formatMarks } from '../ui/media-formats.js';

test('film details show Dolby Digital artwork and a text label for AAC', () => {
  const dolby = audioBadge('Dolby Digital · 5.1');
  assert.equal(dolby.label, 'Dolby Digital');
  assert.equal(formatMarks[dolby.mark], 'dolby-digital.png');

  const aac = audioBadge('AAC');
  assert.equal(aac.label, 'AAC');
  assert.equal(formatMarks[aac.mark], undefined);
});
