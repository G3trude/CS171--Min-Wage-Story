// `npm test`: the <noscript> text of the single file (single/index.html) is what a reader
// with JavaScript off gets instead of the story. Every number in it is checked here against
// the data, computed the same way as the story (one-way tables, units out of 100).
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { MA_CASE } from '../src/lib/data/reference.js';
import { toHundred } from '../src/lib/units.js';

const j = (f) => JSON.parse(readFileSync(new URL(`../src/lib/data/${f}`, import.meta.url)));
const timeline = j('timeline.json');
const snapshot = j('snapshot2024.json');
const composition = j('composition.json');
const T = new Map(timeline.map((d) => [d.year, d]));

const html = readFileSync(new URL('../single/index.html', import.meta.url), 'utf8');
const m = html.match(/<noscript>([\s\S]*?)<\/noscript>/);
assert.ok(m, 'single/index.html has a <noscript> block');
const text = m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const has = (s, why) => assert.ok(text.includes(s), `noscript text should say "${s}" (${why}); it says: ${text}`);

// thesis and the way back to the interactive page
has('Earning a wage, not making a living', 'the thesis, as in the opening');
assert.match(text, /turn on javascript/i, 'noscript text asks the reader to turn on JavaScript');

// 6.9 million in 1979 and 843,000 in 2024, paid at or below the FEDERAL minimum
has(`${(Math.round(T.get(1979).atOrBelow / 100) / 10).toFixed(1)} million`, '1979 count');
has((T.get(2024).atOrBelow * 1000).toLocaleString('en-US'), '2024 count');
assert.match(text, /at or below the federal minimum/, 'says "at or below the federal minimum"');

// of every 100 counted in 2024: below $7.25 in base pay (Table 1, the same split as Part 2)
const tot = snapshot.find((d) => d.dimension === 'total');
const [below] = toHundred([tot.belowMin, tot.atMin]);
has(`${below} were paid less than $7.25 in base pay`, 'Part 2, base pay without tips');

// of every 100 counted in 2024: leisure and hospitality (industry one-way table, 2024)
const ind = composition.filter((d) => d.dimension === 'industry' && d.year === 2024);
const lh = ind.find((d) => d.group === 'Leisure and hospitality');
const [lhN] = toHundred([lh.atOrBelow, T.get(2024).atOrBelow - lh.atOrBelow]);
assert.equal(Math.round((100 * lh.atOrBelow) / T.get(2024).atOrBelow), lhN);
has(`${lhN} worked in leisure and hospitality`, 'Part 4');

// $15 covers 49% of the MIT basic budget for one adult in Massachusetts (rounded down or to
// the nearest: the same number either way, so the text never claims more than the data)
const cover = (100 * MA_CASE.minimumWage) / MA_CASE.livingWage;
assert.equal(Math.floor(cover), Math.round(cover));
has(`$${MA_CASE.minimumWage} an hour covers ${Math.floor(cover)}% of a basic budget for one adult`, 'Part 6');
has('Massachusetts', 'Part 6 is about Massachusetts');

console.log('✓ noscript text: thesis, 6.9 million → 843,000, 90 of 100 below $7.25 in base pay, 65 of 100 in leisure and hospitality, $15 covers 49%');
