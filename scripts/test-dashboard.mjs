// Dashboard: the questions to explore and the answer sentence. Every number the
// sentence states for the four questions (and the no-breakdown case) is checked
// here against the generated data, with the same pooling rule as the dashboard.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { describeView, QUESTIONS, summarize, totalsFor, yearSet, groupSeries } from '../src/lib/aggregate.js';

const j = (f) => JSON.parse(readFileSync(new URL(`../src/lib/data/${f}`, import.meta.url)));
const timeline = j('timeline.json');
const composition = j('composition.json');
const ALL = timeline.map((d) => d.year);
let n = 0;
const ok = (name, fn) => {
	fn();
	n++;
	console.log('✓', name);
};
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const pooled = (range, dim, group) => {
	const ys = yearSet(range, ALL);
	const comp = new Set([...ys].filter((y) => composition.some((c) => c.year === y)));
	const tot = totalsFor(timeline, comp);
	const r = summarize(composition.filter((d) => comp.has(d.year)), dim, tot).find((x) => x.group === group);
	return { r, tot };
};
const view = (id) => {
	const q = QUESTIONS.find((x) => x.id === id);
	return describeView({ timeline, composition, ...q.state, pinned: true });
};

ok('four questions, each a complete view (years, tab, measure, pinned group)', () => {
	assert.equal(QUESTIONS.length, 4);
	for (const q of QUESTIONS) {
		assert.ok(Array.isArray(q.state.range) && ['race', 'education', 'industry'].includes(q.state.tab) && ['rate', 'share'].includes(q.state.measure));
		assert.ok(composition.some((c) => c.dimension === q.state.tab && c.group === q.state.group), q.id);
	}
});

ok('2007–10 raises: no diploma 7.6% vs 4.0% of all hourly workers; the highest education rate; yearly 3.4% → 13.2% (all 2.3% → 6.0%)', () => {
	const { r, tot } = pooled([2007, 2010], 'education', 'Less than HS');
	near(r.rate, 7.64, 0.01, 'no-diploma pooled rate');
	near(tot.rate, 4.01, 0.01, 'all pooled rate');
	const ys = new Set([2007, 2008, 2009, 2010]);
	const others = summarize(composition.filter((d) => ys.has(d.year)), 'education', tot);
	assert.equal(others.sort((a, b) => b.rate - a.rate)[0].group, 'Less than HS'); // "most often paid at or below"
	const s = view('raises');
	for (const t of ['2007–2010', '7.6%', '4.0%', '3.4% in 2007', '13.2% in 2010', '2.3% → 6.0%']) assert.ok(s.includes(t), `"${t}" in: ${s}`);
	assert.ok(s.includes('rose'));
});

ok('Black workers 2010–24: pooled 3.1% vs 2.8%; yearly 6.9% (2010) → 0.9% (2024), all 6.0% → 1.0%', () => {
	const { r, tot } = pooled([2010, 2024], 'race', 'Black');
	near(r.rate, 3.15, 0.01, 'Black pooled');
	near(tot.rate, 2.81, 0.01, 'all pooled');
	const ser = groupSeries(composition, timeline, 'race', 'Black');
	near(ser.find((d) => d.year === 2010).rate, 6.9, 0.05, 'Black 2010');
	near(ser.find((d) => d.year === 2024).rate, 0.9, 0.05, 'Black 2024');
	const s = view('black');
	for (const t of ['2010–2024', '3.1%', '2.8%', '6.9% in 2010', '0.9% in 2024', '6.0% → 1.0%']) assert.ok(s.includes(t), `"${t}" in: ${s}`);
	assert.ok(s.includes('fell'));
});

ok('Rate or share, race 2024: White workers 78% of those at or below, close to their 75% of hourly workers; their rate 1.1%', () => {
	const { r } = pooled([2024, 2024], 'race', 'White');
	near(r.share, 78.2, 0.05, 'White share');
	near(r.hourlyShare, 74.9, 0.05, 'White hourly share');
	near(r.rate, 1.1, 0.05, 'White rate');
	const s = view('rateshare');
	for (const t of ['In 2024', '78%', 'close to their 75%', '1.1%']) assert.ok(s.includes(t), `"${t}" in: ${s}`);
});

ok('Where they work today, 2020–24: leisure and hospitality 64% of those at or below, 5.4× their 12% of hourly workers; rate 6.9%; yearly 8.4% → 5.6%', () => {
	const { r } = pooled([2020, 2024], 'industry', 'Leisure and hospitality');
	near(r.share, 64.3, 0.05, 'L&H share');
	near(r.share / r.hourlyShare, 5.4, 0.05, 'over-representation');
	near(r.rate, 6.9, 0.05, 'L&H rate');
	const s = view('today');
	for (const t of ['2020–2024', '64%', '5.4×', '12%', '6.9%', '8.4% in 2020', '5.6% in 2024', '1.5% → 1.0%']) assert.ok(s.includes(t), `"${t}" in: ${s}`);
});

ok('years with no breakdowns (1985–1995): 7.0% of hourly workers, about 1 in 14; breakdowns start in 2003', () => {
	const tot = totalsFor(timeline, yearSet([1985, 1995], ALL));
	near(tot.rate, 7.0, 0.05, 'pooled 1985-95');
	const s = describeView({ timeline, composition, range: [1985, 1995], tab: 'education', measure: 'rate' });
	for (const t of ['1985–1995', '7.0%', 'about 1 in 14', '2003']) assert.ok(s.includes(t), `"${t}" in: ${s}`);
});

console.log(`\n${n} dashboard test groups passed.`);
