// Aggregation helpers. Extended from Prototype 1's aggregate.js (same formulas).
// composition rows: { year, dimension, group, hourly, atOrBelow }, thousands of workers.
//
// MULTI-YEAR RULE (pooling): when several years are selected we add up the counts
// first and divide once, rather than averaging yearly percentages.
//   rate  (within-group) = sum(group at/below)  / sum(group hourly-paid)
//   share (of min-wage workforce) = sum(group at/below) / sum(ALL at/below)
//   count shown to readers = average per year = sum(group at/below) / number of years
// Pooling weights each year by its number of workers, so big early years
// (e.g. 2010: 4.4M at/below) count more than small recent ones (2024: 0.8M).

import { fmtPct, oneIn } from './format.js';


export const GROUP_ORDER = {
	race: ['White', 'Black', 'Asian', 'Hispanic'],
	education: ['Less than HS', 'HS graduate', 'Some college', "Bachelor's+"]
};

export const GROUP_LABEL = {
	White: 'White',
	Black: 'Black',
	Asian: 'Asian',
	Hispanic: 'Hispanic (any race)',
	'Less than HS': 'No high school diploma',
	'HS graduate': 'High school diploma',
	'Some college': 'Some college',
	"Bachelor's+": 'Bachelor’s degree or more'
};

/** Sum timeline rows ({year, hourly, atOrBelow}) restricted to `years` (a Set). */
export function totalsFor(timeline, years) {
	let atOrBelow = 0;
	let hourly = 0;
	let n = 0;
	for (const d of timeline) {
		if (years.has(d.year)) {
			atOrBelow += d.atOrBelow;
			hourly += d.hourly;
			n++;
		}
	}
	return { atOrBelow, hourly, n, rate: hourly ? (100 * atOrBelow) / hourly : NaN };
}

/**
 * Pool one dimension over every row in `rows` (already filtered to the selected years).
 * `totals` = totalsFor(timeline, sameYears) so shares use the same denominator years.
 */
export function summarize(rows, dimension, totals) {
	const byGroup = new Map();
	for (const r of rows) {
		if (r.dimension !== dimension) continue;
		const g = byGroup.get(r.group) ?? { group: r.group, atOrBelow: 0, hourly: 0, years: 0 };
		g.atOrBelow += r.atOrBelow;
		g.hourly += r.hourly;
		g.years += 1;
		byGroup.set(r.group, g);
	}
	return [...byGroup.values()].map((g) => ({
		...g,
		avgAtOrBelow: g.atOrBelow / g.years,
		share: totals.atOrBelow ? (100 * g.atOrBelow) / totals.atOrBelow : NaN,
		hourlyShare: totals.hourly ? (100 * g.hourly) / totals.hourly : NaN,
		rate: g.hourly ? (100 * g.atOrBelow) / g.hourly : NaN
	}));
}

/** One group's yearly within-group rate and share (for traces on the timeline). */
export function groupSeries(rows, timeline, dimension, group) {
	const totalByYear = new Map(timeline.map((d) => [d.year, d.atOrBelow]));
	return rows
		.filter((r) => r.dimension === dimension && r.group === group)
		.map((r) => ({
			year: r.year,
			share: (100 * r.atOrBelow) / totalByYear.get(r.year),
			rate: r.hourly ? (100 * r.atOrBelow) / r.hourly : NaN,
			atOrBelow: r.atOrBelow,
			hourly: r.hourly
		}))
		.sort((a, b) => a.year - b.year);
}

/** Years [a, b] inclusive as a Set, clipped to the data's years. */
export function yearSet(range, allYears) {
	if (!range) return new Set(allYears);
	return new Set(allYears.filter((y) => y >= range[0] && y <= range[1]));
}

/** How the dashboard's answer sentence names a group (hourly-paid workers in that group). */
export const GROUP_PHRASE = {
	White: 'White hourly workers',
	Black: 'Black hourly workers',
	Asian: 'Asian hourly workers',
	Hispanic: 'Hispanic hourly workers (any race)',
	'Less than HS': 'hourly workers without a high school diploma',
	'HS graduate': 'hourly workers with a high school diploma',
	'Some college': 'hourly workers with some college',
	"Bachelor's+": 'hourly workers with a bachelor’s degree or more',
	'Public sector': 'public-sector hourly workers'
};
export const groupPhrase = (g) => GROUP_PHRASE[g] ?? `hourly workers in ${g.toLowerCase()}`;

const span = (ys) => (ys.length > 1 ? `${ys[0]}–${ys.at(-1)}` : `${ys[0]}`);
const pp = (d) => `${Math.abs(d).toFixed(1)} percentage points ${d > 0 ? 'higher' : 'lower'}`;

/**
 * The dashboard's answer sentence: what the current view shows, in words.
 * Pure, so scripts/test-dashboard.mjs can assert every number it states.
 * - group: the pinned group (or hovered); otherwise the top bar for the measure.
 * - rate mode: the group's pooled rate vs all hourly workers; share mode: its share of
 *   everyone at or below, vs its share of all hourly workers (and its own rate).
 * - a pinned group over several years also gets its first-to-last yearly rate (the trace).
 */
export function describeView({ timeline, composition, range, tab, measure, group = null, pinned = false }) {
	const allYears = timeline.map((d) => d.year);
	const years = yearSet(range, allYears);
	const tot = totalsFor(timeline, years);
	const ys = [...years].sort((a, b) => a - b);
	const allComp = [...new Set(composition.map((d) => d.year))].sort((a, b) => a - b);
	const comp = allComp.filter((y) => years.has(y));
	if (!comp.length) {
		return `In ${span(ys)}, ${fmtPct(tot.rate)} of hourly workers were paid at or below the federal minimum (${oneIn(tot.rate)}). BLS breakdowns by race, education and industry start in ${allComp[0]}.`;
	}
	const compSet = new Set(comp);
	const compTot = totalsFor(timeline, compSet);
	const rows = summarize(composition.filter((d) => compSet.has(d.year)), tab, compTot);
	let r = group ? rows.find((x) => x.group === group) : null;
	const isGroup = !!r;
	if (!r) r = [...rows].sort((a, b) => b[measure] - a[measure])[0];
	const who = groupPhrase(r.group);
	let s;
	if (measure === 'rate') {
		s = `In ${span(comp)}, ${fmtPct(r.rate, 1)} of ${who} were paid at or below the federal minimum, against ${fmtPct(compTot.rate, 1)} of all hourly workers.`;
	} else {
		const ratio = r.share / r.hourlyShare;
		const rel =
			ratio >= 1.1
				? `${ratio.toFixed(1)}× their ${fmtPct(r.hourlyShare)} share of all hourly workers`
				: ratio <= 0.9
					? `less than their ${fmtPct(r.hourlyShare)} share of all hourly workers`
					: `close to their ${fmtPct(r.hourlyShare)} share of all hourly workers`;
		s = `In ${span(comp)}, ${who} made up ${fmtPct(r.share)} of everyone paid at or below the federal minimum, ${rel}.`;
	}
	const ownRate = measure === 'share' ? ` Their own rate was ${fmtPct(r.rate, 1)}.` : '';
	const trend = pinned && isGroup && comp.length > 1;
	if (trend) {
		const ser = groupSeries(composition, timeline, tab, r.group).filter((d) => compSet.has(d.year));
		const a = ser[0];
		const b = ser.at(-1);
		const ta = timeline.find((d) => d.year === a.year);
		const tb = timeline.find((d) => d.year === b.year);
		const allA = (100 * ta.atOrBelow) / ta.hourly;
		const allB = (100 * tb.atOrBelow) / tb.hourly;
		s += `${ownRate} Year by year, their rate ${b.rate < a.rate ? 'fell' : 'rose'} from ${fmtPct(a.rate, 1)} in ${a.year} to ${fmtPct(b.rate, 1)} in ${b.year} (all hourly workers: ${fmtPct(allA, 1)} → ${fmtPct(allB, 1)}).`;
	} else if (comp.length < allComp.length) {
		const base = summarize(composition, tab, totalsFor(timeline, new Set(allComp))).find((x) => x.group === r.group);
		const d = r[measure] - base[measure];
		if (Math.abs(d) >= 0.5) s += ` That ${measure === 'rate' ? 'rate' : 'share'} is ${pp(d)} than across ${span(allComp)}.`;
		s += ownRate;
	} else s += ownRate;
	return s;
}

/** Questions to explore in the dashboard: each sets the whole view. Asserted in scripts/test-dashboard.mjs. */
export const QUESTIONS = [
	{ id: 'raises', text: 'During the 2007–10 raises, which education group was most often paid at or below the minimum?', state: { range: [2007, 2010], tab: 'education', measure: 'rate', group: 'Less than HS' } },
	{ id: 'black', text: 'Follow Black workers’ rate from 2010 to 2024', state: { range: [2010, 2024], tab: 'race', measure: 'rate', group: 'Black' } },
	{ id: 'rateshare', text: 'Rate or share? Race in 2024', state: { range: [2024, 2024], tab: 'race', measure: 'share', group: 'White' } },
	{ id: 'today', text: 'Where do they work today?', state: { range: [2020, 2024], tab: 'industry', measure: 'share', group: 'Leisure and hospitality' } }
];
