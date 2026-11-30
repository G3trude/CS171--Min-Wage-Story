// Part 6 helpers: what each MIT household type needs per hour across its earners,
// and how many full-time jobs at a given hourly wage that is. Pure functions of
// (household, wage) so `npm test` can assert every number quoted in the section.
// The wage defaults to the Massachusetts minimum ($15), so the original exports
// still return the "$15" figures.
import { MA_CASE as C } from '#lib/data/reference.js';
import { fmtUSD } from '#lib/format.js';

export const HOUSEHOLDS = [
	{ key: 'single', label: '1 adult', sub: 'no children', wage: C.livingWage, earners: 1 },
	{ key: 'parent', label: '1 adult', sub: '1 child', wage: C.otherHouseholds[0].livingWage, earners: 1 },
	{ key: 'couple', label: '2 adults', sub: '1 working, no children', wage: C.otherHouseholds[1].livingWage, earners: 1 },
	{ key: 'family', label: '2 adults', sub: 'both working, 2 children', wage: C.otherHouseholds[2].livingWage, earners: 2 }
];

/** The "try a wage" slider: $7.25 (federal minimum) up to $60, which is above every household's need. */
export const WAGE_MIN = 7.25;
export const WAGE_MAX = 60;
export const WAGE_STEP = 0.25;
export const FEDERAL_MIN = 7.25;
/** Hours in a week (7 × 24): more than this cannot be worked. */
export const WEEK_HOURS = 168;

/** Dollars per hour the household needs, summed over its earners. */
export const needPerHour = (h) => h.wage * h.earners;
/** Full-time (40 h/week) jobs at `wage` needed to reach that. */
export const jobsNeeded = (h, wage = C.minimumWage) => needPerHour(h) / wage;
/** Hours per week each earner would have to work at `wage`. */
export const hoursPerEarner = (h, wage = C.minimumWage) => (needPerHour(h) * 40) / wage / h.earners;
/** THE one boolean: one full-time job per earner at `wage` covers the need. Every "enough"/"all" wording follows it. */
export const oneJobEnough = (h, wage = C.minimumWage) => wage >= h.wage;
/**
 * Share of the household's need covered when every earner holds one full-time job at `wage` (can pass 100).
 * Short of the need it is capped at 99: $30.50 for one adult is 99.7%, never "100%".
 */
export const coveragePct = (h, wage = C.minimumWage) => {
	const p = Math.round((100 * wage * h.earners) / needPerHour(h));
	return oneJobEnough(h, wage) ? p : Math.min(99, p);
};
/** One year of full-time work (2,080 hours) at `wage`, before taxes. */
export const yearlyPay = (wage = C.minimumWage) => wage * C.hoursPerYear;
/**
 * What the section prints for (household, wage), all from `enough`:
 *   cover  % covered (≤ 99 when short, ≥ 100 when enough)
 *   jobs   full-time jobs needed, 2 decimals so jobs × 40 = hours ("2.04" and 82 hours, not "2.0");
 *          when short it never rounds down to the earners' own jobs (1.0026 → "1.01")
 *   hours  hours a week per earner; "just over 40" when short but it would round to 40
 *   week   ", more than the 168 hours in a week" when the hours per earner pass a week's, else ""
 */
export const summary = (h, wage = C.minimumWage) => {
	const enough = oneJobEnough(h, wage);
	const j = jobsNeeded(h, wage);
	const x = hoursPerEarner(h, wage);
	return {
		enough,
		cover: coveragePct(h, wage),
		jobs: (enough ? j : Math.max(j, h.earners + 0.01)).toFixed(2),
		hours: !enough && x < 40.5 ? 'just over 40' : '' + Math.round(x),
		week: x > WEEK_HOURS ? `, more than the ${WEEK_HOURS} hours in a week` : ''
	};
};
/** The line under the slider (debounced, it is also the section's one live region). */
export const readoutText = (h, wage = C.minimumWage) => {
	const s = summary(h, wage);
	const each = h.earners === 2 ? ' each' : '';
	return (
		`${h.earners === 2 ? 'Two jobs at ' : ''}${fmtUSD(wage)} an hour: ` +
		(s.enough ? `covers all${s.cover > 100 ? ` (${s.cover - 100}% to spare)` : ''} · one full-time job${each} is enough` : `covers ${s.cover}% · ${s.jobs} full-time jobs needed`) +
		` · ${s.hours} hours a week${each}${s.week}`
	);
};
/**
 * One block per full-time job; a leftover under 5% of a job is not drawn as an extra block,
 * except when one job each is not enough: then there is always an extra (part-filled) block.
 * The household's own earners hold the first `earners` blocks.
 */
export const jobBlocks = (h, wage = C.minimumWage) => {
	const jobs = jobsNeeded(h, wage);
	let n = Math.max(1, jobs - Math.floor(jobs) < 0.05 ? Math.floor(jobs) : Math.ceil(jobs));
	if (!oneJobEnough(h, wage)) n = Math.max(n, h.earners + 1);
	// within 5% of a whole job, the last block is drawn full (no hairline sliver for "3.96 jobs")
	const whole = Math.ceil(jobs) - jobs < 0.05;
	return Array.from({ length: n }, (_, i) => ({ i, fill: whole && i === n - 1 ? 1 : Math.max(0, Math.min(1, jobs - i)), held: i < h.earners }));
};
/** A year of full-time work for every earner in the household at `wage`, before taxes. */
export const yearEarned = (h, wage = C.minimumWage) => yearlyPay(wage) * h.earners;
/** Only one adult has an item-by-item budget stored (MIT's expense table). */
export const hasBreakdown = (h) => h.key === 'single';
/**
 * What the household needs in a year before taxes. One adult: MIT's published figure
 * ($63,610). Other households: the MIT hourly living wage × 2,080 hours × earners,
 * which is how MIT derives the hourly wage (equal to its annual figure within rounding).
 */
export const yearNeed = (h) => (hasBreakdown(h) ? C.preTaxNeed : Math.round(h.wage * C.hoursPerYear * h.earners));
