// Numbers shown by the Part 2–5 charts (CHARTS): the "20% → 43%" labels on the
// stacked bars and the points marked on the line charts. Same data files as the
// site; every value is recomputed here and compared with what the page prints.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fmtPct } from '../src/lib/format.js';

const j = (f) => JSON.parse(readFileSync(new URL(`../src/lib/data/${f}`, import.meta.url)));
const timeline = j('timeline.json');
const composition = j('composition.json');
const snapshot = j('snapshot2024.json');
const T = new Map(timeline.map((d) => [d.year, d]));
let n = 0;
const ok = (name, fn) => {
	fn();
	n++;
	console.log('✓', name);
};

ok('stacked-bar labels: the blue group\'s share of all hourly workers → of those counted', () => {
	const tot = snapshot.find((d) => d.dimension === 'total');
	const pair = (g) => {
		const d = snapshot.find((r) => r.group === g);
		return `${fmtPct((100 * d.hourly) / tot.hourly)} → ${fmtPct((100 * d.atOrBelow) / tot.atOrBelow)}`;
	};
	assert.equal(pair('16 to 24'), '20% → 43%');
	assert.equal(pair('Women'), '50% → 62%');
	assert.equal(pair('Part-time (<35 hrs/wk)'), '25% → 56%');
	const t = T.get(2024);
	const lh = composition.find((d) => d.year === 2024 && d.dimension === 'industry' && d.group === 'Leisure and hospitality');
	assert.equal(`${fmtPct((100 * lh.hourly) / t.hourly)} → ${fmtPct((100 * lh.atOrBelow) / t.atOrBelow)}`, '12% → 65%');
});

ok('split bar: 82,000 at exactly $7.25 (outside label), tips piece = $5.12 of $7.25', () => {
	const tot = snapshot.find((d) => d.dimension === 'total');
	assert.equal(tot.atMin * 1000, 82000);
	assert.equal((7.25 - 2.13).toFixed(2), '5.12');
});

ok('line-chart marks: no diploma 13.2% in 2010; Black 6.9% and White 5.9% in 2010', () => {
	const r = (g) => {
		const d = composition.find((c) => c.year === 2010 && c.group === g);
		return fmtPct((100 * d.atOrBelow) / d.hourly, 1);
	};
	assert.equal(r('Less than HS'), '13.2%');
	assert.equal(r('Black'), '6.9%');
	assert.equal(r('White'), '5.9%');
});

console.log(`\n${n} chart test groups passed.`);
