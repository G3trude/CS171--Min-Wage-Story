// `npm test`: checks the aggregation math and every number quoted in the story text
// against the generated data. Run `npm run data` first.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { summarize, totalsFor, groupSeries, yearSet } from '../src/lib/aggregate.js';
import { HOUSEHOLDS, jobsNeeded, hoursPerEarner, coveragePct, oneJobEnough, yearlyPay, jobBlocks, WAGE_MIN, WAGE_MAX, WAGE_STEP, FEDERAL_MIN } from '../src/lib/living.js';
import { MA_CASE, TIPPED } from '../src/lib/data/reference.js';
import { STEPS } from '../src/lib/storySteps.js';
import { roundGuess, fmtGuess, fmtDrew } from '../src/lib/guessFormat.js';
import { oneIn } from '../src/lib/format.js';
import { toHundred } from '../src/lib/units.js';

const j = (f) => JSON.parse(readFileSync(new URL(`../src/lib/data/${f}`, import.meta.url)));
const timeline = j('timeline.json');
const composition = j('composition.json');
const snapshot = j('snapshot2024.json');
const benefits = j('benefits.json');
const T = new Map(timeline.map((d) => [d.year, d]));
const near = (a, b, tol = 0.051, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
let n = 0;
const ok = (name, fn) => {
	fn();
	n++;
	console.log('✓', name);
};

ok('the app ships the composition rows packed: they unpack to composition.json exactly', () => {
	const p = j('composition.packed.json');
	const un = p.years.flatMap((year, yi) => p.groups.map(([dimension, group], gi) => ({ year, dimension, group, hourly: p.v[2 * (yi * p.groups.length + gi)], atOrBelow: p.v[2 * (yi * p.groups.length + gi) + 1] })));
	assert.deepEqual(un, composition);
});

ok('the app ships the timeline and benefits rows packed: they unpack to timeline.json and benefits.json exactly', () => {
	const unpack = ({ keys, v }) => Array.from({ length: v.length / keys.length }, (_, r) => Object.fromEntries(keys.map((k, c) => [k, v[r * keys.length + c]])));
	assert.deepEqual(unpack(j('timeline.packed.json')), timeline);
	assert.deepEqual(unpack(j('benefits.packed.json')), j('benefits.json'));
});

ok('pooling: single year equals published table', () => {
	const ys = new Set([2024]);
	const tot = totalsFor(timeline, ys);
	const s = summarize(composition.filter((d) => ys.has(d.year)), 'industry', tot);
	const lh = s.find((d) => d.group === 'Leisure and hospitality');
	near(lh.share, 65.4, 0.05, 'L&H share 2024');
	near(lh.rate, 5.6, 0.05, 'L&H rate 2024');
	near(lh.hourlyShare, 12.1, 0.05, 'L&H hourly share 2024');
});

ok('pooling: multi-year = sum counts then divide (not mean of rates)', () => {
	const ys = yearSet([2010, 2011], timeline.map((d) => d.year));
	const tot = totalsFor(timeline, ys);
	assert.equal(tot.atOrBelow, 4361 + 3829);
	assert.equal(tot.n, 2);
	const s = summarize(composition.filter((d) => ys.has(d.year)), 'education', tot);
	const lhs = s.find((d) => d.group === 'Less than HS');
	near(lhs.rate, (100 * (1285 + 1061)) / (9768 + 9562), 1e-9, 'pooled rate');
	near(lhs.share, (100 * (1285 + 1061)) / (4361 + 3829), 1e-9, 'pooled share');
	near(lhs.avgAtOrBelow, (1285 + 1061) / 2, 1e-9, 'avg count');
});

ok('education shares sum to ~100% for every year', () => {
	for (let y = 2003; y <= 2024; y++) {
		const ys = new Set([y]);
		const s = summarize(composition.filter((d) => d.year === y), 'education', totalsFor(timeline, ys));
		near(s.reduce((a, d) => a + d.share, 0), 100, 2, `edu sum ${y}`);
	}
});

ok('groupSeries returns 22 yearly points', () => {
	const g = groupSeries(composition, timeline, 'race', 'Black');
	assert.equal(g.length, 22);
	near(g.find((d) => d.year === 2010).rate, 6.9, 0.05, 'Black 2010');
});

ok('story step numbers', () => {
	near(T.get(1979).pct, 13.4, 0, '1979');
	assert.equal(Math.round(T.get(1979).atOrBelow / 100) / 10, 6.9); // 6.9 million
	assert.equal(T.get(1979).federalMin, 2.9);
	assert.equal(T.get(2024).atOrBelow, 843);
	// 1 in N = Math.round(100 / published %), the same way for both years, so a reader who
	// does the maths gets the same N: 13.4% → about 1 in 7, 1.0% → about 1 in 100 (not 95)
	assert.deepEqual([Math.round(100 / 13.4), Math.round(100 / 1.0)], [7, 100]);
	assert.equal(Math.round(100 / T.get(2024).pct), 100); // about 1 in 100
	assert.equal(Math.round(100 / T.get(1979).pct), 7); // about 1 in 7 (also the hero crowd: groups of 7, one blue)
	assert.deepEqual([T.get(1990).pct, T.get(1991).pct, T.get(2008).pct, T.get(2010).pct], [5.1, 8.4, 3.0, 6.0]);
	assert.equal(T.get(2023).maMin, 15);
	const tot = snapshot.find((d) => d.dimension === 'total');
	assert.deepEqual([tot.atMin, tot.belowMin], [82, 760]);
	const sh = (g) => {
		const d = snapshot.find((r) => r.group === g);
		return [(100 * d.hourly) / tot.hourly, (100 * d.atOrBelow) / tot.atOrBelow];
	};
	near(sh('16 to 24')[0], 19.9, 0.05, 'young hourly');
	near(sh('16 to 24')[1], 43.1, 0.05, 'young mw');
	near(sh('Women')[0], 50.0, 0.05, 'women hourly');
	near(sh('Women')[1], 61.7, 0.05, 'women mw');
	near(sh('Part-time (<35 hrs/wk)')[0], 24.7, 0.05, 'pt hourly');
	near(sh('Part-time (<35 hrs/wk)')[1], 55.9, 0.05, 'pt mw');
	// education: no diploma highest in 21 of 22 years; 13.2% in 2010; 1.5 vs 1.0 in 2024
	let top = 0;
	for (let y = 2003; y <= 2024; y++) {
		const e = composition.filter((d) => d.year === y && d.dimension === 'education').sort((a, b) => b.atOrBelow / b.hourly - a.atOrBelow / a.hourly);
		if (e[0].group === 'Less than HS') top++;
	}
	assert.equal(top, 21);
	const r = (y, g) => {
		const d = composition.find((c) => c.year === y && c.group === g);
		return (100 * d.atOrBelow) / d.hourly;
	};
	near(r(2010, 'Less than HS'), 13.2, 0.05, 'no diploma 2010');
	near(r(2024, 'Less than HS'), 1.5, 0.05, 'no diploma 2024');
	near(r(2010, 'White'), 5.9, 0.05, 'White 2010');
	// race shares 2024
	near((100 * 659) / 843, 78.2, 0.05, 'White share');
	near((100 * 60147) / 80348, 74.9, 0.05, 'White hourly share');
	// Black highest rate in most years 2008-2022
	let black = 0;
	for (let y = 2008; y <= 2022; y++) {
		const e = composition.filter((d) => d.year === y && d.dimension === 'race').sort((a, b) => b.atOrBelow / b.hourly - a.atOrBelow / a.hourly);
		if (e[0].group === 'Black') black++;
	}
	assert.ok(black >= 13, `Black highest in ${black} of 15 years`);
	// benefits
	const b = (k, g, m) => benefits.find((d) => d.benefit === k && d.group === g)[m];
	assert.deepEqual([b('medical', 'Lowest 10% wage category', 'access'), b('medical', 'Lowest 10% wage category', 'participation')], [31, 9]);
	assert.deepEqual([b('medical', 'Highest 10% wage category', 'access'), b('medical', 'Highest 10% wage category', 'participation')], [96, 68]);
	assert.deepEqual([b('sickleave', 'Lowest 10% wage category', 'access'), b('sickleave', 'Highest 10% wage category', 'access')], [41, 96]);
	assert.deepEqual([b('medical', 'Part time', 'access'), b('medical', 'Full time', 'access')], [25, 87]);
	// MA case
	assert.equal(15 * 2080, 31200);
	assert.equal(Math.round((100 * 15) / 30.58), 49);
});

ok('Milestone 10 numbers: the 2007–09 raises and the cost of a basic life', () => {
	// three federal raises, $5.15 -> $7.25 (rate in effect on July 1 of each year)
	assert.deepEqual([2007, 2008, 2009, 2010].map((y) => T.get(y).federalMin), [5.15, 5.85, 6.55, 7.25]);
	assert.deepEqual([T.get(2007).pct, T.get(2010).pct], [2.3, 6.0]);
	assert.equal((T.get(2007).atOrBelow / 1000).toFixed(1), '1.7'); // 1.7 million
	assert.equal((T.get(2010).atOrBelow / 1000).toFixed(1), '4.4'); // 4.4 million
	// full-time $15 jobs needed by household type
	assert.deepEqual(HOUSEHOLDS.map((h) => jobsNeeded(h).toFixed(1)), ['2.0', '3.9', '2.6', '5.3']);
	assert.equal(Math.round(hoursPerEarner(HOUSEHOLDS[0])), 82); // hours a week for one adult
	assert.equal(coveragePct(HOUSEHOLDS[0]), 49);
	// housing alone vs. a full-time $15 paycheck
	assert.equal(Math.round((100 * MA_CASE.expenses[0].amount) / (MA_CASE.minimumWage * MA_CASE.hoursPerYear)), 75);
	assert.equal(MA_CASE.afterTaxNeed + MA_CASE.taxes, MA_CASE.preTaxNeed);
	near(MA_CASE.expenses.reduce((a, e) => a + e.amount, 0), MA_CASE.afterTaxNeed, 5, 'expense items add up to the after-tax need (MIT rounds each item)');
});

ok('Milestone 11 numbers: guess chart, stacked bars, takeaways, dashboard marker', () => {
	// draw-your-guess chart and its intro: 6.9 million (1979) -> 843,000 (2024), a 46-year series (the opening's 1979–2024)
	assert.equal((T.get(1979).atOrBelow / 1000).toFixed(1), '6.9');
	assert.equal(T.get(2024).atOrBelow * 1000, 843000);
	assert.equal(timeline.length, 46);
	assert.deepEqual([timeline[0].year, timeline.at(-1).year], [1979, 2024]); // the opening's eyebrow
	assert.ok(Math.max(...timeline.map((d) => d.atOrBelow)) / 1000 < 12, 'guess chart y-axis (0–12M) fits every year');
	// 100% stacked pairs: each 2024 pair adds up to the total, so each bar adds to 100%
	const tot = snapshot.find((d) => d.dimension === 'total');
	for (const [a, b] of [
		['16 to 24', '25 and over'],
		['Women', 'Men'],
		['Part-time (<35 hrs/wk)', 'Full-time (35+ hrs/wk)']
	]) {
		const A = snapshot.find((r) => r.group === a);
		const B = snapshot.find((r) => r.group === b);
		// age and sex add to the total within rounding; work schedule leaves up to 0.6%
		// "not identified" (multiple jobholders), which the chart draws as its own sliver
		const tol = a.startsWith('Part-time') ? 0.65 : 0.15;
		near((100 * (A.hourly + B.hourly)) / tot.hourly, 100, tol, `${a} + ${b} hourly`);
		near((100 * (A.atOrBelow + B.atOrBelow)) / tot.atOrBelow, 100, tol, `${a} + ${b} at/below`);
		assert.ok(A.hourly + B.hourly <= tot.hourly && A.atOrBelow + B.atOrBelow <= tot.atOrBelow, `${a} + ${b} never exceed the total`);
	}
	// industry stacked bar: 12 groups, top 3 by share of minimum-wage workers + 9 folded into "Other"
	const ind = composition.filter((d) => d.dimension === 'industry' && d.year === 2024).sort((a, b) => b.atOrBelow - a.atOrBelow);
	assert.equal(ind.length, 12);
	assert.deepEqual(ind.slice(0, 3).map((d) => d.group), ['Leisure and hospitality', 'Education and health services', 'Wholesale and retail trade']);
	near((100 * ind.reduce((a, d) => a + d.atOrBelow, 0)) / T.get(2024).atOrBelow, 100, 0.5, 'industry at/below sums to total');
	near((100 * ind.reduce((a, d) => a + d.hourly, 0)) / T.get(2024).hourly, 100, 0.5, 'industry hourly sums to total');
	// takeaway visuals
	assert.equal(Math.round((100 * tot.belowMin) / tot.atOrBelow), 90); // 9 of 10 squares
	near((100 * ind[0].atOrBelow) / T.get(2024).atOrBelow, 65.4, 0.05, 'L&H share'); // "2 in 3"
	// dashboard: breakdowns start in 2003, so 1979–2002 are shaded
	assert.equal(Math.min(...composition.map((d) => d.year)), 2003);
	assert.equal(Math.max(...composition.map((d) => d.year)), 2024);
});

ok('Part 6 "try a wage" slider: every number the section can show', () => {
	const [single, parent, couple, family] = HOUSEHOLDS;
	// the slider runs from the federal minimum past every household's need, in $0.25 steps
	assert.deepEqual([WAGE_MIN, WAGE_MAX, WAGE_STEP], [7.25, 60, 0.25]);
	assert.ok(HOUSEHOLDS.every((h) => h.wage > WAGE_MIN && h.wage <= WAGE_MAX), 'every living wage is on the slider');
	// defaults (wage = $15) are unchanged: % covered, blocks drawn, hours a week
	assert.deepEqual(HOUSEHOLDS.map((h) => coveragePct(h)), [49, 26, 38, 38]);
	assert.deepEqual(HOUSEHOLDS.map((h) => jobBlocks(h).length), [2, 4, 3, 6]);
	assert.deepEqual(HOUSEHOLDS.map((h) => Math.round(hoursPerEarner(h))), [82, 155, 105, 106]);
	assert.equal(yearlyPay(), 31200);
	// $20 for one adult: 65% covered, 1.5 jobs, 61 hours a week, $41,600 a year, housing 56% of it
	assert.equal(coveragePct(single, 20), 65);
	assert.equal(jobsNeeded(single, 20).toFixed(1), '1.5');
	assert.equal(Math.round(hoursPerEarner(single, 20)), 61);
	assert.equal(yearlyPay(20), 41600);
	assert.equal(Math.round((100 * MA_CASE.expenses[0].amount) / yearlyPay(20)), 56);
	// at MIT's living wage one job is enough (40 hours); a year of it matches the need within MIT's rounding
	assert.equal(coveragePct(single, MA_CASE.livingWage), 100);
	// the climb that opens Part 6 (WageClimb): $7.25 covers 24%, $15 49%, $30.50 99% (never 100% while short),
	// and $15.58 an hour is still missing at $15
	assert.deepEqual([FEDERAL_MIN, MA_CASE.minimumWage, MA_CASE.livingWage].map((w) => coveragePct(single, w)), [24, 49, 100]);
	assert.equal(coveragePct(single, 30.5), 99);
	assert.equal(Math.round((MA_CASE.livingWage - MA_CASE.minimumWage) * 100) / 100, 15.58);
	assert.ok(oneJobEnough(single, MA_CASE.livingWage) && !oneJobEnough(single, 30.5));
	// the week beside the climb: hours of work a week a basic life takes at the wage at the readout
	// (169 at $7.25, more than the 168 a week has; 82 at $15; 40 at a living wage)
	assert.deepEqual([FEDERAL_MIN, MA_CASE.minimumWage, MA_CASE.livingWage].map((w) => Math.round(hoursPerEarner(single, w))), [169, 82, 40]);
	assert.equal(7 * 24, 168);
	assert.ok(hoursPerEarner(single, FEDERAL_MIN) > 168 && hoursPerEarner(single, 7.5) < 168, 'the week runs out just above $7.25');
	assert.equal(Math.round(hoursPerEarner(single, MA_CASE.livingWage)), 40);
	assert.equal(Math.round(yearlyPay(MA_CASE.livingWage)), 63606);
	near(yearlyPay(MA_CASE.livingWage), MA_CASE.preTaxNeed, 5, 'a year at the living wage vs. the pre-tax need');
	// two earners at $45 each: "all of it, with 14% to spare", one job each, 35 hours a week each, $93,600 a year each
	assert.equal(coveragePct(family, 45), 114);
	assert.ok(oneJobEnough(family, 45));
	assert.equal(Math.round(hoursPerEarner(family, 45)), 35);
	assert.equal(yearlyPay(45), 93600);
	assert.deepEqual(jobBlocks(family, 45).map((b) => b.held), [true, true]);
	// the need bar is per earner: $39.61 for the two-earner household
	assert.equal(family.wage, 39.61);
	assert.ok(parent.wage > couple.wage && couple.wage < family.wage);
});

ok('Part 1 in five steps (count, share, jumps, 2007 zoom, states)', () => {
	// step 1: the count, as in the guess chart
	assert.equal((T.get(1979).atOrBelow / 1000).toFixed(1), '6.9'); // 6.9 million
	assert.equal(T.get(2024).atOrBelow * 1000, 843000);
	assert.equal(Math.round(100 * (1 - T.get(2024).atOrBelow / T.get(1979).atOrBelow)), 88); // fell by about 88%
	assert.ok(Math.max(...timeline.map((d) => d.atOrBelow)) / 1000 <= 8, 'count axis 0–8 million fits every year');
	// step 2: the hourly workforce grew, so the story follows the rate
	assert.equal(Math.round(T.get(1979).hourly / 1000), 52); // about 52 million
	assert.equal(Math.round(T.get(2024).hourly / 1000), 80); // 80 million
	assert.deepEqual([T.get(1979).pct, T.get(2024).pct], [13.4, 1.0]);
	assert.deepEqual([1979, 2024].map((yr) => Math.round(100 / T.get(yr).pct)), [7, 100]); // about 1 in 7, about 1 in 100
	// step 3: the 1990–91 jump
	assert.deepEqual([T.get(1990).pct, T.get(1991).pct], [5.1, 8.4]);
	assert.ok(T.get(1991).federalMin > T.get(1990).federalMin, 'a raise between 1990 and 1991');
	// step 4: zoom to 2005–2012
	for (let yr = 2005; yr <= 2012; yr++) assert.ok(T.has(yr), `zoomed view has ${yr}`);
	assert.deepEqual([2007, 2008, 2009, 2010].map((yr) => T.get(yr).federalMin), [5.15, 5.85, 6.55, 7.25]); // $5.15 → $5.85 → $6.55 → $7.25
	assert.deepEqual([2007, 2008, 2009, 2010].map((yr) => T.get(yr).pct), [2.3, 3.0, 4.9, 6.0]);
	assert.equal((T.get(2007).atOrBelow / 1000).toFixed(1), '1.7');
	assert.equal((T.get(2010).atOrBelow / 1000).toFixed(1), '4.4');
	// step 5: $7.25 since July 2009 (the July-1 rate first reads 7.25 in 2010) and Massachusetts at $15 in 2023
	assert.ok([2010, 2015, 2020, 2024].every((yr) => T.get(yr).federalMin === 7.25));
	assert.equal(T.get(2023).maMin, 15);
	assert.ok(T.get(2022).maMin < 15);
});

ok('Third pass: story text (claims, terms, fields, length)', () => {
	// "The largest rise since 1979 came with three raises in a row": over ALL year pairs the
	// largest rise in the share is 2006 → 2010 (+3.8 points), a window that holds the July
	// 2007/08/09 raises; the raises' own years 2007 → 2010 (+3.7) beat the 1991 jump (+3.3).
	let best = { d: -Infinity };
	for (let i = 0; i < timeline.length; i++)
		for (let k = i + 1; k < timeline.length; k++) {
			const d = timeline[k].pct - timeline[i].pct;
			if (d > best.d) best = { d, from: timeline[i].year, to: timeline[k].year };
		}
	near(best.d, 3.8, 1e-9, 'largest rise over all year pairs');
	assert.ok(best.from >= 2005 && best.from <= 2007 && best.to === 2010, `largest rise spans the 2007–09 raises: ${best.from}–${best.to}`);
	const raisesRise = T.get(2010).pct - T.get(2007).pct;
	near(raisesRise, 3.7, 1e-9, '2007 → 2010');
	assert.ok(raisesRise > T.get(1991).pct - T.get(1990).pct, 'the raises rise beats the 1991 jump');
	// race: Black workers had the highest rate in 14 of the 22 years shown ("usually")
	let black = 0;
	for (let y = 2003; y <= 2024; y++) {
		const e = composition.filter((d) => d.year === y && d.dimension === 'race').sort((a, b) => b.atOrBelow / b.hourly - a.atOrBelow / a.hourly);
		if (e[0].group === 'Black') black++;
	}
	assert.equal(black, 14);
	// tipped cash wage quoted in Part 2
	assert.equal(TIPPED.federal.cashWage, 2.13);
	assert.equal(TIPPED.federal.minimum, 7.25);

	// fields the other components read
	const by = Object.fromEntries(STEPS.map((s) => [s.chart, s]));
	assert.ok(by['tl-count'].bridgeNoGuess && by['tl-count'].tl.showGuess === true && by['tl-count'].tl.scrub === true, 'tl-count: bridgeNoGuess, showGuess, scrub');
	assert.equal(by['tl-ma'].tl.gap, true);
	assert.ok(by['tl-jumps'].tl.annotations.some((a) => a.year === 1990), 'tl-jumps has the 1990 annotation');
	for (const s of STEPS.filter((q) => q.tl)) for (const a of s.tl.annotations) assert.ok(a.short, `${s.chart} ${a.year}: short label`);
	for (const s of STEPS) assert.ok(s.bridge && s.title && s.body && s.part && s.partTitle && s.chartTitle && s.source, `${s.chart}: required fields`);
	assert.deepEqual(STEPS.filter((s) => s.caveat).map((s) => s.chart), ['tl-zoom', 'split', 'who-hours', 'edu', 'race']);
	// benefits: the switch to a different population (all private-industry jobs) is said in the bridge, before the numbers
	assert.ok(/all private-industry jobs/.test(STEPS.find((s) => s.chart === 'benefits').bridge), 'benefits: population named up front');
	assert.deepEqual(STEPS.filter((s) => s.why).map((s) => s.chart), ['tl-jumps', 'tl-ma', 'industry', 'benefits']);
	// the body shorthand ({text}, {YYYY|text}) is fully expanded into <span class="num"> HTML
	for (const s of STEPS) assert.ok(!/[{}|]/.test(s.body) && /<span class="num"/.test(s.body), `${s.chart}: body shorthand expanded`);
	// year links point at years the charts show; edu and race link 2010 and 2024
	for (const s of STEPS) for (const m of s.body.matchAll(/data-year="(\d{4})"/g)) assert.ok(T.has(+m[1]), `${s.chart}: data-year ${m[1]}`);
	for (const c of ['edu', 'race']) for (const y of ['2010', '2024']) assert.ok(by[c].body.includes(`data-year="${y}"`), `${c}: data-year ${y}`);
	assert.ok(by['tl-count'].body.includes('data-year="1979"'), 'tl-count keeps a year link (tests hover it)');
	// no step links out of the story (an "Explore in the dashboard" button skipped the rest of it):
	// the dashboard comes after the story, with its own questions
	assert.equal(STEPS.filter((s) => 'explore' in s).length, 0, 'no step links out to the dashboard');

	// one idea per step: at most 85 words of reading text (bridge, title, body, why, caveat)
	const words = (s) => [s.bridge, s.title, s.body.replace(/<[^>]+>/g, ' '), s.why, s.caveat].filter(Boolean).join(' ').split(/\s+/).filter(Boolean).length;
	for (const s of STEPS) assert.ok(words(s) <= 85, `${s.chart}: ${words(s)} words`);
	// consistent terms, and the text never tells the reader to scroll
	const text = (s) => [s.bridge, s.bridgeNoGuess, s.title, s.body, s.why, s.caveat, s.chartTitle, s.alt, ...(s.tl?.annotations ?? []).map((a) => a.text)].filter(Boolean).join(' ');
	for (const s of STEPS) {
		assert.ok(!/scroll/i.test(text(s)), `${s.chart}: no scroll instruction`);
		assert.ok(!/federal line|minimum-wage work\b|paid the minimum\b/i.test(text(s)), `${s.chart}: consistent terms`);
		// one name per idea: the group is "those counted"; base pay is "paid", not "earned"
		assert.ok(!/min-wage workers|minimum-wage workforce|at\/below \$7\.25|\bearn(s|ed)? (less than|exactly) \$/i.test(text(s)), `${s.chart}: "those counted", "paid … in base pay"`);
		// the 100-people grids differ in scale: compare shares, never "twice as many"
		assert.ok(!/\b(twice|times) as many\b/i.test(text(s)), `${s.chart}: "their share", not "as many"`);
		// only claims the project's data can check (industry detail, other states, tips)
		assert.ok(!/food service|tips are common|often legal|states have|highest state minimum/i.test(text(s)), `${s.chart}: a claim the data cannot check`);
	}
	// Part 1's % of hourly workers is the rate; "share" is kept for % of those counted
	for (const s of STEPS.filter((q) => q.part === 1)) assert.ok(!/\bshares?\b/i.test(text(s)), `${s.chart}: Part 1 says "rate", not "share"`);
	assert.ok(/As a rate/.test(by['tl-share'].title) && /hourly workforce grew/.test(by['tl-share'].bridge), 'tl-share: the workforce grew, so the story switches to the rate');
	for (const c of ['who', 'who-hours', 'industry']) assert.ok(/than (twice|five times) their share among all hourly workers/.test(by[c].body), `${c}: compares shares`);
	// every "1 in N" is Math.round(100 / published %) of 1979 or 2024; benefits' figure unit is 1 in 10
	const oneInN = new Set([1979, 2024].map((y) => Math.round(100 / T.get(y).pct)));
	assert.deepEqual([...oneInN], [7, 100]);
	for (const s of STEPS) for (const m of text(s).matchAll(/\b1 in (\d+)/g)) assert.ok(oneInN.has(+m[1]) || (s.chart === 'benefits' && m[1] === '10'), `${s.chart}: 1 in ${m[1]}`);
	assert.ok(by['tl-share'].tl.annotations.some((a) => a.text === '2024: 1.0%, about 1 in 100'), 'tl-share: 2024 annotation');
	// alt: screen-reader text for each step's chart, one or two sentences, at most 40 words.
	// Every number in it is one the step's own text states (asserted above) or one computed here.
	const altWords = (s) => s.alt.split(/\s+/).filter(Boolean).length;
	const nums = (t) => (t.match(/\d[\d,.]*\d|\d/g) ?? []).filter((x) => !/^(19|20)\d\d$/.test(x)); // years aside
	const altExtra = {
		'tl-jumps': [T.get(1979).federalMin.toFixed(2), T.get(2024).federalMin.toFixed(2)], // "from $2.90 to $7.25"
		split: [String(toHundred([snapshot.find((d) => d.dimension === 'total').belowMin, snapshot.find((d) => d.dimension === 'total').atMin])[1]), TIPPED.federal.tipCredit.toFixed(2)] // 10 figures; $5.12 in tips
	};
	assert.deepEqual(altExtra['tl-jumps'], ['2.90', '7.25']);
	assert.deepEqual(altExtra.split, ['10', '5.12']);
	assert.equal((TIPPED.federal.cashWage + TIPPED.federal.tipCredit).toFixed(2), TIPPED.federal.minimum.toFixed(2)); // $2.13 + $5.12 = $7.25
	for (const s of STEPS) {
		assert.ok(typeof s.alt === 'string' && s.alt.trim() && altWords(s) <= 40, `${s.chart}: alt is 1–40 words (${s.alt && altWords(s)})`);
		assert.ok((s.alt.match(/(?<!\bvs)[.!?](\s|$)/g) ?? []).length <= 2, `${s.chart}: alt is one or two sentences`);
		const own = new Set([...nums(text({ ...s, alt: '' }).replace(/<[^>]+>/g, ' ')), ...(altExtra[s.chart] ?? [])]);
		for (const x of nums(s.alt)) assert.ok(own.has(x), `${s.chart}: alt number ${x} is not asserted`);
	}
	console.log('  words per step:', STEPS.map((s) => `${s.chart} ${words(s)}`).join(', '), '| total', STEPS.reduce((a, s) => a + words(s), 0));
	console.log('  alt words:', STEPS.map((s) => `${s.chart} ${altWords(s)}`).join(', '));
});

ok('Parts 2–4 as 100 people: every figure count in the text and the charts', () => {
	const tot = snapshot.find((d) => d.dimension === 'total');
	const row = (dim, g) => snapshot.find((d) => d.dimension === dim && d.group === g);
	const shares = (dim, a, b, of) => {
		const x = [row(dim, a)[of], row(dim, b)[of]].map((v) => (100 * v) / tot[of]);
		return [...x, Math.max(0, 100 - x[0] - x[1])];
	};
	// toHundred: whole figures that add to exactly 100
	for (const v of [[19.87, 80.13, 0], [55.87, 43.53, 0.59], [12.14, 18.47, 15.33, 54.05]]) assert.equal(toHundred(v).reduce((a, b) => a + b, 0), 100);
	// Part 2: "90 of the 100 are paid less than $7.25 in base pay" (82,000 vs 760,000; BLS rounding leaves 842,000)
	assert.deepEqual(toHundred([tot.belowMin, tot.atMin]), [90, 10]);
	assert.deepEqual([tot.atMin, tot.belowMin, tot.atOrBelow], [82, 760, 843]);
	// Part 3: age 20 vs 43 (43.1%), sex 50 vs 62 (61.7%), part-time 25 vs 56 (55.9%), 1 hours not identified
	const age = [shares('age', '16 to 24', '25 and over', 'hourly'), shares('age', '16 to 24', '25 and over', 'atOrBelow')];
	const sex = [shares('sex', 'Women', 'Men', 'hourly'), shares('sex', 'Women', 'Men', 'atOrBelow')];
	const hrs = [shares('work', 'Part-time (<35 hrs/wk)', 'Full-time (35+ hrs/wk)', 'hourly'), shares('work', 'Part-time (<35 hrs/wk)', 'Full-time (35+ hrs/wk)', 'atOrBelow')];
	assert.deepEqual([toHundred(age[0])[0], toHundred(age[1])[0]], [20, 43]);
	near(age[1][0], 43.1, 0.05, 'ages 16–24 share of those counted');
	assert.ok(age[1][0] / age[0][0] > 2, 'young: more than twice their share among all hourly workers');
	assert.deepEqual([toHundred(sex[0])[0], toHundred(sex[1])[0]], [50, 62]);
	near(sex[1][0], 61.7, 0.05, 'women share of those counted');
	assert.deepEqual([toHundred(hrs[0])[0], toHundred(hrs[1])[0], toHundred(hrs[1])[2]], [25, 56, 1]);
	near(hrs[1][0], 55.9, 0.05, 'part-time share of those counted');
	assert.ok(hrs[1][0] / hrs[0][0] > 2, 'part-time: more than twice their share among all hourly workers');
	// Part 4: 12 vs 65 in leisure and hospitality (top 3 + the other 9 folded together)
	const T24 = T.get(2024);
	const ind = composition.filter((d) => d.dimension === 'industry' && d.year === 2024).sort((a, b) => b.atOrBelow - a.atOrBelow);
	const fold = (of, tot) => { const x = ind.map((d) => (100 * d[of]) / tot); return [...x.slice(0, 3), x.slice(3).reduce((a, b) => a + b, 0)]; };
	assert.equal(toHundred(fold('hourly', T24.hourly))[0], 12);
	assert.equal(toHundred(fold('atOrBelow', T24.atOrBelow))[0], 65);
	// scale of one figure: 843,000 / 100 ≈ 8,400; 80.3 million / 100 ≈ 800,000
	assert.equal(Math.round((T24.atOrBelow * 1000) / 100 / 100) * 100, 8400);
	assert.equal(Math.round((T24.hourly * 1000) / 100 / 100000) * 100000, 800000);
	// the Part 3 caveat names the right counts
	const hoursStep = STEPS.find((s) => s.chart === 'who-hours');
	assert.ok(/43 young/.test(hoursStep.caveat) && /62 women/.test(hoursStep.caveat), 'caveat counts');
	// every people step names its grouping
	assert.deepEqual(STEPS.filter((s) => s.people).map((s) => `${s.chart}:${s.people}`), ['split:pay', 'who:age', 'who-sex:sex', 'who-hours:hours', 'industry:industry']);
});

ok('Narrative pass: the claims the transitions make, and the arc they keep', () => {
	const by = Object.fromEntries(STEPS.map((s) => [s.chart, s]));
	const rate = (y, g) => {
		const d = composition.find((c) => c.year === y && c.group === g);
		return (100 * d.atOrBelow) / d.hourly;
	};
	// tl-share bridge: the count did not fall because the hourly workforce shrank
	assert.ok(T.get(2024).hourly > T.get(1979).hourly, 'the hourly workforce grew');
	// tl-jumps title "Every big jump came with a raise": each yearly rise of 0.5 points or more
	// came in a year whose July-1 federal minimum was higher than the year before. Not every
	// raise brought a jump (1981, 1990, 1998), so the title must not say "whenever".
	const jumps = timeline.slice(1).filter((d, i) => d.pct - timeline[i].pct >= 0.5);
	assert.deepEqual(jumps.map((d) => d.year), [1980, 1991, 1997, 2008, 2009, 2010]);
	for (const d of jumps) assert.ok(d.federalMin > T.get(d.year - 1).federalMin, `${d.year}: a jump without a raise`);
	assert.ok([1981, 1990, 1998].every((y) => T.get(y).federalMin > T.get(y - 1).federalMin && T.get(y).pct <= T.get(y - 1).pct), 'raises without a jump');
	assert.ok(!/whenever/i.test(by['tl-jumps'].title), 'tl-jumps: no "whenever"');
	// tl-zoom bridge "The biggest rise of all began in 2007": 2007–10 is the largest rise over
	// several years (checked in the third pass); the largest ONE-year jump is 1991, so 2007 is
	// called a rise, never "the biggest jump"
	const yearly = timeline.slice(1).map((d, i) => ({ year: d.year, d: d.pct - timeline[i].pct })).sort((a, b) => b.d - a.d);
	assert.equal(yearly[0].year, 1991, 'largest one-year jump');
	assert.ok(/From 2007 to 2010, .*largest rise since 1979/.test(by['tl-zoom'].title) && !/biggest jump/i.test(by['tl-zoom'].bridge + by['tl-zoom'].title), 'tl-zoom: a rise over 2007–10, not a jump');
	// tl-zoom: "The count more than doubled: from 1.7 million people to 4.4 million"
	assert.ok(T.get(2010).atOrBelow / T.get(2007).atOrBelow > 2 && /more than doubled/.test(by['tl-zoom'].body), 'tl-zoom: the count more than doubled');
	// benefits: "In the top tenth, both were 96%" (paid sick leave and health insurance offered)
	assert.ok(/both were <span class="num">96%<\/span>/.test(by.benefits.body), 'benefits: both 96% at the top');
	// tl-ma: "From 6.0% in 2010, the rate fell every year, to 1.0% in 2024. One reason it fell:
	// the federal minimum stayed at $7.25 while Massachusetts raised its minimum to $15 in 2023."
	assert.deepEqual([T.get(2010).pct, T.get(2024).pct], [6.0, 1.0]);
	for (let y = 2011; y <= 2024; y++) assert.ok(T.get(y).pct < T.get(y - 1).pct, `rate fell in ${y}`);
	for (let y = 2010; y <= 2024; y++) assert.equal(T.get(y).federalMin, 7.25, `$7.25 in ${y}`);
	assert.ok(T.get(2010).maMin < 15 && T.get(2023).maMin === 15 && T.get(2024).maMin === 15, 'Massachusetts raised its minimum to $15 in 2023');
	assert.ok(/Massachusetts has\.$/.test(by['tl-ma'].title) && /One reason it fell/.test(by['tl-ma'].body), 'tl-ma: only Massachusetts, and why the rate fell');
	assert.ok(!/inflation|CPI|purchasing/i.test(by['tl-ma'].body), 'tl-ma: no inflation claim (CPI is not in the data)');
	// edu: "By 2024 the gap had narrowed: 1.5% vs. 1.0%" and "Every line rises in 2009–10, when
	// the raises and the recession hit" (tl-zoom: the two cannot be separated, so name both)
	assert.ok(rate(2010, 'Less than HS') - T.get(2010).pct > rate(2024, 'Less than HS') - T.get(2024).pct, 'education gap narrowed');
	const edu = [...new Set(composition.filter((d) => d.dimension === 'education').map((d) => d.group))];
	for (const g of edu) assert.ok(rate(2008, g) < rate(2009, g) && rate(2009, g) < rate(2010, g), `${g} rises 2008 → 2009 → 2010`);
	assert.ok(T.get(2008).pct < T.get(2009).pct && T.get(2009).pct < T.get(2010).pct, 'all hourly workers (dashed) rise too');
	assert.ok(T.get(2009).federalMin > T.get(2008).federalMin && T.get(2010).federalMin > T.get(2009).federalMin, 'raises in July 2008 and July 2009');
	// (v4.6: the edu step no longer explains the 2009–10 rise; if it names the raises again, it names the recession too)
	assert.ok((!/raises/.test(by.edu.body) || /recession/.test(by.edu.body)) && /recession/.test(by['tl-zoom'].caveat), 'edu: raises and recession, not the raises alone');
	// edu: "In 2010 it was 13.2%, more than twice the rate of all hourly workers (dashed)"
	assert.ok(rate(2010, 'Less than HS') > 2 * T.get(2010).pct && /more than twice the rate of all hourly workers/.test(by.edu.body), 'edu: more than twice the rate in 2010');
	// split: base pay, and "It can be legal" (not "often"): the data does not say how often
	assert.ok(/are paid less than \$7\.25 in base pay/.test(by.split.title) && /It can be legal: tipped workers/.test(by.split.body), 'split: base pay, can be legal');
	// race: "Most of those counted are White, as are most hourly workers" (78.2% of those counted, 74.9% of
	// hourly workers: close to their share of all hourly workers) and "By 2024 the rates were close" (0.7% to 1.1%)
	const race = (g, k) => composition.find((d) => d.year === 2024 && d.group === g)[k];
	assert.ok(race('White', 'hourly') / T.get(2024).hourly > 0.5, 'most hourly workers are White');
	assert.ok(Math.abs((100 * race('White', 'atOrBelow')) / T.get(2024).atOrBelow - (100 * race('White', 'hourly')) / T.get(2024).hourly) < 5, 'White: their share of those counted is close to their share of hourly workers');
	assert.ok(/Most of those counted are White, as are most hourly workers/.test(by.race.title) && /rates were close/.test(by.race.body), 'race: the share with its reason, then the rate');
	const race24 = composition.filter((d) => d.year === 2024 && d.dimension === 'race').map((d) => Math.round((1000 * d.atOrBelow) / d.hourly) / 10);
	assert.deepEqual([Math.min(...race24), Math.max(...race24)], [0.7, 1.1]);
	// industry: "more than five times their share among all hourly workers" (12.1% → 65.4%;
	// 12 → 65 figures) and "two in three"
	const lh = composition.find((d) => d.year === 2024 && d.group === 'Leisure and hospitality');
	const [lhHourly, lhCounted] = [(100 * lh.hourly) / T.get(2024).hourly, (100 * lh.atOrBelow) / T.get(2024).atOrBelow];
	assert.ok(lhCounted / lhHourly > 5 && 65 / 12 > 5, 'more than five times their share');
	near(lhCounted, 200 / 3, 2, 'about two in three');
	// benefits title: the lowest-paid tenth has the lowest access of every wage category, for every benefit
	for (const k of ['medical', 'sickleave', 'retirement']) {
		const rows = benefits.filter((d) => d.benefit === k && /wage category/.test(d.group));
		assert.equal(rows.sort((a, b) => a.access - b.access)[0].group, 'Lowest 10% wage category', `${k}: lowest 10% least likely`);
	}
	// the arc: Part 1 sets up "good news" and its last step pays it off; the chapter hooks of
	// Parts 2–5 each ask the question the part answers
	assert.ok(/good news/.test(by['tl-count'].body) && /good news/.test(by['tl-ma'].why), 'good news: set up and paid off');
	// v4.0 story scenes: "a room of 100 hourly workers: today, about one of them" (1.0% of 100);
	// "a 16-year-old starting a $7.25 job in 2009 … by 2024 they were 31, and the federal minimum
	// was still $7.25"; "for the other 59%" (the lowest-paid tenth without paid sick leave, 100 − 41)
	assert.equal(Math.round(T.get(2024).pct), 1);
	assert.ok(/about one of them/.test(by['tl-share'].body));
	assert.equal(16 + (2024 - 2009), 31);
	assert.ok(/16-year-old/.test(by['tl-ma'].body) && /they were 31/.test(by['tl-ma'].body));
	const sick = benefits.find((d) => d.benefit === 'sickleave' && d.group === 'Lowest 10% wage category').access;
	assert.equal(100 - sick, 59);
	assert.ok(by.benefits.why.includes(`the other ${100 - sick}%`), 'benefits: the other 59%');
	// the closing words call back the same scene: "starting a $7.25 job in 2009? By 2024 they were 31"
	const tk = readFileSync(new URL('../src/lib/components/Takeaways.svelte', import.meta.url), 'utf8');
	assert.ok(/16-year-old starting a \$7\.25 job in 2009\? By 2024 they were 31, and the federal minimum still had not moved\./.test(tk), 'takeaways: the 16-year-old callback');
	assert.ok(by['tl-ma'].body.includes('16-year-old starting a $7.25 job in'), 'the callback repeats the tl-ma scene');
	for (const s of STEPS.filter((q) => q.partStart && q.part > 1)) assert.ok(/\?/.test(s.bridge), `Part ${s.part} hook asks a question`);
});

ok('Guess result row: the printed numbers add up', () => {
	const real = T.get(2024).atOrBelow / 1000; // 0.843 million
	const people = (txt) => (/million/.test(txt) ? parseFloat(txt) * 1e6 : Number(txt.replace(/,/g, '')));
	for (const you of [0, 0.0041, 0.0049, 0.3, 0.8433, 0.9, 0.9496, 0.96, 1.04, 3.0123, 7.96]) {
		const off = Math.round(Math.abs(roundGuess(you) - real) * 1000) / 1000;
		const [a, b, c] = [fmtGuess(you), people(fmtGuess(you)), people(fmtGuess(off))];
		// below a million every number is exact to 1,000, so drawn ± difference = 843,000
		if (b < 950000 && c < 950000) assert.equal(Math.abs(b - 843000), c, `${you}: ${a} vs 843,000 vs ${fmtGuess(off)}`);
		// from a million up the difference is rounded to 0.1 million, like the guess
		else assert.ok(Math.abs(Math.abs(b - 843000) - c) <= 50000, `${you}: ${a} vs 843,000 vs ${fmtGuess(off)}`);
	}
	assert.equal(fmtGuess(0), '0');
	assert.equal(fmtGuess(0.0041), '4,000');
	assert.equal(fmtGuess(3.0123), '3.0 million');
	assert.equal(fmtGuess(0.9496), '950,000');
});

ok('Sources: one line per part (Story.svelte shows a source once per part)', () => {
	for (const p of new Set(STEPS.map((s) => s.part))) {
		const src = new Set(STEPS.filter((s) => s.part === p).map((s) => s.source));
		assert.equal(src.size, 1, `Part ${p}: ${src.size} different source lines`);
	}
	// Part 1 draws the BLS rate and count, the federal minimum and Massachusetts: its line names all three
	assert.ok(['BLS', 'Department of Labor', 'STTMINWGMA'].every((k) => STEPS[0].source.includes(k)), 'Part 1 source line');
});

ok('No claim that the line jumped at every raise (guess result and story text)', () => {
	// Not every raise brought a jump (1981, 1990 and 1998 did not; checked in the narrative pass),
	// so "every time" / "whenever" / "each time" may not stand near "minimum" or "raise"
	const everyRaise = (t) =>
		[...t.matchAll(/every time|whenever|each time/gi)].map((m) => t.slice(Math.max(0, m.index - 120), m.index + m[0].length + 120)).filter((w) => /minimum|raise/i.test(w));
	assert.ok([1981, 1990, 1998].every((y) => T.get(y).federalMin > T.get(y - 1).federalMin && T.get(y).pct <= T.get(y - 1).pct), 'raises without a jump');
	const guess = readFileSync(new URL('../src/lib/components/charts/GuessChart.svelte', import.meta.url), 'utf8');
	const hit = everyRaise(guess);
	assert.equal(hit.length, 0, `GuessChart.svelte claims a jump at every raise: "${hit[0]?.replace(/\s+/g, ' ').trim()}". Say "Its big jumps all came with raises in the federal minimum."`);
	for (const s of STEPS) {
		const h = everyRaise(JSON.stringify(s));
		assert.equal(h.length, 0, `${s.chart}: claims a jump at every raise: "${h[0]}"`);
	}
});

ok('v3.5 requests: guess wording, "more than double", one-in-N everywhere', () => {
	assert.equal(fmtDrew(0), 'almost none');
	assert.equal(fmtDrew(0.0041), '4,000');
	assert.equal(fmtDrew(3.0123), '3.0 million');
	// "$15, more than double the federal minimum" (takeaways, verdict)
	assert.ok(MA_CASE.minimumWage / T.get(2024).federalMin > 2);
	assert.equal(T.get(2024).maMin, 15);
	// the dashboard's "about 1 in N" uses the printed rate, like the story: 1.0% → 1 in 100, 13.4% → 1 in 7
	assert.equal(oneIn(T.get(2024).pct), 'about 1 in 100');
	assert.equal(oneIn((100 * T.get(2024).atOrBelow) / T.get(2024).hourly), 'about 1 in 100');
	assert.equal(oneIn(T.get(1979).pct), 'about 1 in 7');
});

ok('v4.14: pay the bills (Part 6) quotes only what the data gives', () => {
	// pay the bills: one paycheck, a full-time year at the Massachusetts minimum, against MIT's items for one adult
	const pay = yearlyPay();
	const amt = (name) => MA_CASE.expenses.find((d) => d.item === name).amount;
	const total = MA_CASE.expenses.reduce((s, d) => s + d.amount, 0);
	assert.equal(pay, 31200, 'a full-time year at $15');
	assert.equal(MA_CASE.expenses.length, 7, 'seven bills');
	assert.ok(total > pay, 'the paycheck never covers every bill');
	assert.ok(amt('Housing') + amt('Transportation') > pay, 'housing and transportation alone cost more than the paycheck');
	assert.equal(amt('Housing') + amt('Transportation'), 31483);
	// the example the tests and the notes walk through: housing, then food, then internet & mobile
	const left = pay - amt('Housing') - amt('Food') - amt('Internet & mobile');
	const unpaid = total - (pay - left);
	assert.equal(left, 947);
	assert.equal(unpaid, 20446);
	assert.equal(Math.round(unpaid / 12), 1704);
	assert.ok(MA_CASE.expenses.filter((d) => !['Housing', 'Food', 'Internet & mobile'].includes(d.item)).every((d) => d.amount > left), 'nothing else fits');
	const bills = readFileSync(new URL('../src/lib/components/PayBills.svelte', import.meta.url), 'utf8');
	assert.ok(!/\$\d/.test(bills.replace(/<!--[\s\S]*?-->/, '').replace(/<style>[\s\S]*$/, '')), 'PayBills.svelte types no dollar amount: every one is computed');
});

console.log(`\n${n} test groups passed.`);
