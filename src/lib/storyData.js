// Derived, chart-ready series for the scrollytelling. All numbers are computed
// from the generated JSON (see scripts/build-data.mjs), never typed in by hand.
import timelineP from '#lib/data/timeline.packed.json';
import packed from '#lib/data/composition.packed.json';
import snapshot from '#lib/data/snapshot2024.json';
import benefitsP from '#lib/data/benefits.packed.json';
import { GROUP_ORDER, GROUP_LABEL } from '#lib/aggregate.js';
import { toHundred } from '#lib/units.js';

export { toHundred };

// the yearly rows and the benefits rows, shipped packed (the keys once, then every value in order)
// and unpacked here into the same objects as timeline.json and benefits.json
const unpack = ({ keys, v }) => Array.from({ length: v.length / keys.length }, (_, r) => Object.fromEntries(keys.map((k, c) => [k, v[r * keys.length + c]])));
const timeline = unpack(timelineP);
const benefits = unpack(benefitsP);

// the dashboard's rows (year × group), shipped packed by scripts/build-data.mjs and unpacked here
// into the same objects, in the same order, as composition.json
const composition = packed.years.flatMap((year, yi) =>
	packed.groups.map(([dimension, group], gi) => {
		const k = 2 * (yi * packed.groups.length + gi);
		return { year, dimension, group, hourly: packed.v[k], atOrBelow: packed.v[k + 1] };
	})
);
export { timeline, composition, snapshot, benefits };

const T = new Map(timeline.map((d) => [d.year, d]));

export const allRate = timeline
	.filter((d) => d.year >= 2003)
	.map((d) => ({ year: d.year, rate: (100 * d.atOrBelow) / d.hourly }));

const SHORT = {
	'Less than HS': 'No diploma',
	'HS graduate': 'HS diploma',
	'Some college': 'Some college',
	"Bachelor's+": 'Bachelor’s+',
	Hispanic: 'Hispanic'
};

export function rateSeries(dimension) {
	return GROUP_ORDER[dimension].map((g) => ({
		key: g,
		label: SHORT[g] ?? GROUP_LABEL[g],
		values: composition
			.filter((d) => d.dimension === dimension && d.group === g)
			.map((d) => ({ year: d.year, rate: (100 * d.atOrBelow) / d.hourly }))
	}));
}

/** 2024 Table 1 rows -> rows (exhaustive pairs only: 16-24 / 25+, women / men, part / full). */
export function snapshotRows() {
	const tot = snapshot.find((d) => d.dimension === 'total');
	const pick = [
		['age', '16 to 24', 'Ages 16–24', 'Age'],
		['age', '25 and over', 'Ages 25 and over', 'Age'],
		['sex', 'Women', 'Women', 'Sex'],
		['sex', 'Men', 'Men', 'Sex'],
		['work', 'Part-time (<35 hrs/wk)', 'Part-time (under 35 hrs/week)', 'Work schedule'],
		['work', 'Full-time (35+ hrs/wk)', 'Full-time (35+ hrs/week)', 'Work schedule']
	];
	return pick.map(([dim, g, label, section]) => {
		const d = snapshot.find((r) => r.dimension === dim && r.group === g);
		return {
			key: g,
			label,
			section,
			hourlyShare: (100 * d.hourly) / tot.hourly,
			mwShare: (100 * d.atOrBelow) / tot.atOrBelow,
			rate: d.pctAtOrBelow,
			count: d.atOrBelow
		};
	});
}

/**
 * The same 2024 pairs as two 100% stacked bars per section:
 *   bar 1 = all hourly workers, bar 2 = workers at or below the federal minimum.
 * The first group of each pair is the one "in focus" (blue); its complement is gray.
 * BLS cannot identify full- or part-time status for a few multiple jobholders, so that
 * pair adds to slightly less than 100%; the remainder is drawn as its own sliver
 * rather than stretched away.
 */
export function stackedPairs() {
	const rows = snapshotRows();
	const sections = [];
	for (let i = 0; i < rows.length; i += 2) {
		const a = rows[i];
		const b = rows[i + 1];
		const restAll = Math.max(0, 100 - a.hourlyShare - b.hourlyShare);
		const restMw = Math.max(0, 100 - a.mwShare - b.mwShare);
		const showRest = Math.max(restAll, restMw) >= 0.3;
		const groups = [
			{ key: a.key, label: a.label, focus: true },
			{ key: b.key, label: b.label, focus: false }
		];
		const all = [{ key: a.key, value: a.hourlyShare }, { key: b.key, value: b.hourlyShare }];
		const mw = [{ key: a.key, value: a.mwShare }, { key: b.key, value: b.mwShare }];
		if (showRest) {
			groups.push({ key: 'rest', label: 'Not identified', focus: false });
			all.push({ key: 'rest', value: restAll });
			mw.push({ key: 'rest', value: restMw });
		}
		sections.push({
			section: a.section,
			focusKey: a.key,
			groups,
			bars: [
				{ key: 'all', label: 'All hourly workers', segments: all },
				{ key: 'mw', label: 'At or below the federal minimum', segments: mw }
			],
			rates: { [a.key]: a.rate, [b.key]: b.rate }
		});
	}
	return sections;
}

/** Industry rows for one year (or pooled over a Set of years), sorted by share of min-wage workers. */
export function industryRows(years) {
	const ys = years instanceof Set ? years : new Set([years]);
	const tot = { h: 0, a: 0 };
	for (const y of ys) {
		const t = T.get(y);
		if (t) {
			tot.h += t.hourly;
			tot.a += t.atOrBelow;
		}
	}
	const by = new Map();
	for (const d of composition) {
		if (d.dimension !== 'industry' || !ys.has(d.year)) continue;
		const g = by.get(d.group) ?? { h: 0, a: 0, n: 0 };
		g.h += d.hourly;
		g.a += d.atOrBelow;
		g.n++;
		by.set(d.group, g);
	}
	return [...by]
		.map(([k, g]) => ({
			key: k,
			label: k,
			hourlyShare: (100 * g.h) / tot.h,
			mwShare: (100 * g.a) / tot.a,
			rate: (100 * g.a) / g.h,
			count: g.a / g.n
		}))
		.sort((a, b) => b.mwShare - a.mwShare);
}

const INDUSTRY_SHORT = {
	'Leisure and hospitality': 'Leisure & hospitality',
	'Education and health services': 'Education & health',
	'Wholesale and retail trade': 'Retail & wholesale'
};

/**
 * Industries as two 100% stacked bars (all hourly workers vs. at or below), with the
 * top `keep` industries by share of minimum-wage workers shown and the rest folded
 * into "Other industries".
 */
export function industryStack(year = 2024, keep = 3) {
	const rows = industryRows(year);
	const top = rows.slice(0, keep);
	const rest = rows.slice(keep);
	const other = {
		key: 'other',
		label: `Other industries (${rest.length})`,
		hourlyShare: rest.reduce((s, r) => s + r.hourlyShare, 0),
		mwShare: rest.reduce((s, r) => s + r.mwShare, 0),
		members: rest.map((r) => r.label)
	};
	const groups = [...top.map((r, i) => ({ key: r.key, label: INDUSTRY_SHORT[r.key] ?? r.label, focus: i === 0, rank: i })), { ...other, focus: false, rank: keep }];
	return {
		section: 'Industry',
		focusKey: top[0].key,
		groups,
		bars: [
			{ key: 'all', label: 'All hourly workers', segments: [...top, other].map((r) => ({ key: r.key, value: r.hourlyShare })) },
			{ key: 'mw', label: 'At or below the federal minimum', segments: [...top, other].map((r) => ({ key: r.key, value: r.mwShare })) }
		],
		rates: Object.fromEntries(top.map((r) => [r.key, r.rate])),
		other
	};
}

export const t2024 = T.get(2024);
export const t1979 = T.get(1979);
export const atMin2024 = snapshot.find((d) => d.dimension === 'total');

/**
 * The groupings of Parts 2–4 as 100 people. For each mode: the groups (focus first),
 * the exact shares and the units out of 100 for those counted (`mw`) and, except for
 * pay, for all hourly workers (`all`). Pay has no all-hourly comparison in the table.
 */
export function peopleModes() {
	const t = atMin2024;
	const known = t.atMin + t.belowMin; // 842: BLS rounds each part to the nearest thousand
	const pay = [
		{ key: 'below', label: 'Paid less than $7.25', focus: true, mw: (100 * t.belowMin) / known },
		{ key: 'at', label: 'Paid exactly $7.25', focus: false, mw: (100 * t.atMin) / known }
	];
	const fromSection = (sec) =>
		sec.groups.map((g) => ({
			key: g.key,
			label: g.label,
			focus: g.focus,
			members: g.members,
			all: sec.bars[0].segments.find((s) => s.key === g.key).value,
			mw: sec.bars[1].segments.find((s) => s.key === g.key).value
		}));
	const [age, sex, hours] = stackedPairs().map(fromSection);
	const industry = fromSection(industryStack(2024, 3));
	const finish = (groups, hasAll = true) => {
		const mwUnits = toHundred(groups.map((g) => g.mw));
		const allUnits = hasAll ? toHundred(groups.map((g) => g.all)) : null;
		return groups.map((g, i) => ({ ...g, mwN: mwUnits[i], allN: allUnits ? allUnits[i] : null }));
	};
	return {
		pay: finish(pay, false),
		age: finish(age),
		sex: finish(sex),
		hours: finish(hours),
		industry: finish(industry)
	};
}
