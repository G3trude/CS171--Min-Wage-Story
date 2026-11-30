// Part 6 (Living.svelte): numbers added in the third pass. `npm test` runs every scripts/test-*.mjs.
import assert from 'node:assert/strict';
import {
	HOUSEHOLDS,
	WAGE_MIN,
	WAGE_MAX,
	WAGE_STEP,
	WEEK_HOURS,
	yearEarned,
	yearNeed,
	hasBreakdown,
	jobBlocks,
	jobsNeeded,
	coveragePct,
	hoursPerEarner,
	oneJobEnough,
	summary,
	readoutText
} from '../src/lib/living.js';
import { MA_CASE } from '../src/lib/data/reference.js';

const [single, parent, couple, family] = HOUSEHOLDS;
let n = 0;
const ok = (name, fn) => {
	fn();
	n++;
	console.log('✓', name);
};

ok('Part 6 year bar follows the household (needed and earned, before taxes)', () => {
	// one adult: MIT's published annual figure, with the item breakdown
	assert.equal(yearNeed(single), 63610);
	assert.ok(hasBreakdown(single) && !hasBreakdown(parent) && !hasBreakdown(couple) && !hasBreakdown(family));
	assert.ok(Math.abs(single.wage * MA_CASE.hoursPerYear - MA_CASE.preTaxNeed) <= 5, 'hourly × 2,080 matches MIT annual within rounding');
	// other households: MIT hourly living wage × 2,080 hours × earners
	assert.equal(yearNeed(parent), 121181); // $58.26 × 2,080
	assert.equal(yearNeed(couple), 81786); // $39.32 × 2,080
	assert.equal(yearNeed(family), 164778); // $39.61 × 2,080 × 2 earners
	// earned: wage × 2,080 × earners
	assert.equal(yearEarned(single, 15), 31200);
	assert.equal(yearEarned(family, 15), 62400);
	assert.equal(yearEarned(single, 20), 41600);
	assert.equal(yearEarned(family, 45), 187200);
	// housing alone vs. a full-time $15 paycheck, before taxes
	assert.equal(Math.round((100 * MA_CASE.expenses[0].amount) / yearEarned(single, 15)), 75);
});

ok('Part 6 readout and job blocks', () => {
	// the readout under the slider at $20, one adult
	assert.equal(coveragePct(single, 20), 65);
	assert.equal(jobsNeeded(single, 20).toFixed(1), '1.5');
	assert.equal(Math.round(hoursPerEarner(single, 20)), 61);
	// two earners at $20: 3.96 jobs (printed "3.96") and the 4th block is drawn full (no sliver)
	const b = jobBlocks(family, 20);
	assert.equal(jobsNeeded(family, 20).toFixed(1), '4.0');
	assert.equal(summary(family, 20).jobs, '3.96');
	assert.equal(b.length, 4);
	assert.equal(b[3].fill, 1);
	assert.equal(b.filter((x) => x.held).length, 2);
	// a real fraction still shows as a partial block: one adult at $20 needs 1.53 jobs
	const s = jobBlocks(single, 20);
	assert.equal(s.length, 2);
	assert.ok(s[1].fill > 0.5 && s[1].fill < 0.6);
	assert.equal(summary(single, 20).jobs, '1.53');
	assert.equal(readoutText(single, 20), '$20.00 an hour: covers 65% · 1.53 full-time jobs needed · 61 hours a week');
});

// v3.5, report item 2: one slider step below a living wage said "all … covered" and "covers 100%" (99.7% rounded up)
ok('Part 6 one step below a living wage is never "all" or "100%"; exactly at it is', () => {
	const below = HOUSEHOLDS.map((h) => {
		let w = WAGE_MIN + Math.floor((h.wage - WAGE_MIN) / WAGE_STEP) * WAGE_STEP;
		if (w >= h.wage) w -= WAGE_STEP;
		return Math.round(w * 100) / 100;
	});
	assert.deepEqual(below, [30.5, 58.25, 39.25, 39.5]);
	HOUSEHOLDS.forEach((h, k) => {
		const w = below[k];
		const s = summary(h, w);
		const r = readoutText(h, w);
		assert.ok(100 * w / h.wage > 99.5, `${h.key} at $${w} really is above 99.5% (would round to 100)`);
		assert.equal(oneJobEnough(h, w), false, `${h.key} at $${w}`);
		assert.equal(s.enough, false);
		assert.equal(coveragePct(h, w), 99, `${h.key} at $${w}: capped at 99%`);
		assert.equal(s.cover, 99);
		assert.ok(r.includes('covers 99%') && !r.includes('100%') && !/\ball\b/.test(r) && !r.includes('enough'), r);
		// jobs never round down to the earners' own jobs; the hours never read as one full-time week
		assert.equal(s.jobs, h.earners === 2 ? '2.01' : '1.01', `${h.key} at $${w}: ${s.jobs} jobs`);
		assert.ok(Number(s.jobs) > h.earners);
		assert.equal(s.hours, 'just over 40');
		assert.ok(hoursPerEarner(h, w) > 40);
		// and the figures show an extra, almost empty job
		const b = jobBlocks(h, w);
		assert.equal(b.length, h.earners + 1, `${h.key} at $${w}: ${b.length} blocks`);
		assert.ok(!b.at(-1).held && b.at(-1).fill < 0.05);
		// exactly at the living wage: all of it, one job each, 40 hours, no extra figure
		const a = summary(h, h.wage);
		const ra = readoutText(h, h.wage);
		assert.ok(oneJobEnough(h, h.wage) && a.enough);
		assert.equal(coveragePct(h, h.wage), 100);
		assert.equal(a.cover, 100);
		assert.equal(a.hours, '40');
		assert.ok(ra.includes('covers all ·') && ra.includes('one full-time job') && !ra.includes('to spare') && !ra.includes('%'), ra);
		assert.deepEqual(
			jobBlocks(h, h.wage).map((x) => x.held),
			Array(h.earners).fill(true)
		);
	});
	assert.equal(readoutText(single, 30.5), '$30.50 an hour: covers 99% · 1.01 full-time jobs needed · just over 40 hours a week');
	assert.equal(readoutText(single, MA_CASE.livingWage), '$30.58 an hour: covers all · one full-time job is enough · 40 hours a week');
	assert.equal(readoutText(family, 39.5), 'Two jobs at $39.50 an hour: covers 99% · 2.01 full-time jobs needed · just over 40 hours a week each');
});

// v3.5, report item 9: "2.0 jobs · 82 hours" (2.0 × 40 = 80), "321 hours a week" (a week has 168)
ok('Part 6 jobs print with 2 decimals so jobs × 40 = hours; weeks longer than 168 hours are said so', () => {
	// at the $15 default
	assert.deepEqual(HOUSEHOLDS.map((h) => summary(h).jobs), ['2.04', '3.88', '2.62', '5.28']);
	assert.deepEqual(HOUSEHOLDS.map((h) => summary(h).hours), ['82', '155', '105', '106']);
	assert.equal(readoutText(single), '$15.00 an hour: covers 49% · 2.04 full-time jobs needed · 82 hours a week');
	assert.equal(WEEK_HOURS, 7 * 24);
	// the federal minimum: 169 hours for one adult, 321 for one adult with a child, 219 each for two earners
	assert.deepEqual(HOUSEHOLDS.map((h) => summary(h, 7.25).hours), ['169', '321', '217', '219']);
	assert.equal(summary(parent, 7.25).jobs, '8.04');
	assert.equal(summary(parent, 7.25).week, ', more than the 168 hours in a week');
	assert.equal(readoutText(parent, 7.25), '$7.25 an hour: covers 12% · 8.04 full-time jobs needed · 321 hours a week, more than the 168 hours in a week');
	assert.equal(readoutText(family, 7.25), 'Two jobs at $7.25 an hour: covers 18% · 10.93 full-time jobs needed · 219 hours a week each, more than the 168 hours in a week');
	assert.equal(summary(single, 7.5).week, ''); // 163 hours: under a week
	// every wage on the slider, every household: one boolean drives the words, and the numbers agree
	for (let w = WAGE_MIN; w <= WAGE_MAX + 1e-9; w += WAGE_STEP)
		for (const h of HOUSEHOLDS) {
			const s = summary(h, w);
			const r = readoutText(h, w);
			const x = hoursPerEarner(h, w);
			assert.equal(s.enough, w >= h.wage);
			if (s.enough) assert.ok(s.cover >= 100 && r.includes('covers all') && x <= 40, `${h.key} $${w}`);
			else {
				assert.ok(s.cover <= 99 && !r.includes('100%') && !r.includes('covers all') && Number(s.jobs) > h.earners, `${h.key} $${w}: ${r}`);
				assert.ok(Math.abs(Number(s.jobs) - jobsNeeded(h, w)) <= 0.0101, `${h.key} $${w}: ${s.jobs}`);
			}
			if (s.hours !== 'just over 40') {
				assert.equal(s.hours, String(Math.round(x)));
				assert.ok(Math.abs((Number(s.jobs) * 40) / h.earners - Number(s.hours)) <= 0.7, `${h.key} $${w}: ${s.jobs} jobs vs ${s.hours} hours`);
			} else assert.ok(!s.enough && x > 40 && x < 40.5);
			assert.equal(s.week !== '', x > WEEK_HOURS, `${h.key} $${w}: ${x} hours`);
			assert.equal(r.includes('more than the 168 hours in a week'), x > WEEK_HOURS);
			assert.ok(!/\d\.\d jobs/.test(r) && !/\d\.\d full-time/.test(r), r); // never one decimal
		}
});

// v3.5, report item 9: MIT's rounded items add to $50,699 against the $50,697 it states (never changed here)
ok('Part 6 MIT budget: items vs. stated total, shown with a note', () => {
	const items = MA_CASE.expenses.reduce((s, p) => s + p.amount, 0);
	assert.equal(items, 50699); // "MIT rounds each item, so the items add to $50,699"
	assert.equal(MA_CASE.afterTaxNeed, 50697);
	assert.equal(MA_CASE.taxes, 12913);
	assert.equal(MA_CASE.afterTaxNeed + MA_CASE.taxes, MA_CASE.preTaxNeed); // $63,610
	assert.ok(Math.abs(items + MA_CASE.taxes - MA_CASE.preTaxNeed) <= 2, 'the drawn block is within $2 of the need');
});

console.log(`\n${n} test groups passed (test-living).`);
