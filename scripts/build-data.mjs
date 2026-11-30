// Build step: turns the raw CSVs in data/raw/ into the JSON the site imports.
// Run with `npm run data`. Every transformation is listed here and in DATA.md.
// The script exits non-zero if any validation check fails, so bad data never
// reaches the page silently.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { csvParse, autoType } from 'd3';

const RAW = new URL('../data/raw/', import.meta.url);
const OUT = new URL('../src/lib/data/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const read = (f) => csvParse(readFileSync(new URL(f, RAW), 'utf8'), autoType);
const problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); };

// ---------------------------------------------------------------- timeline
// Source: BLS "Characteristics of minimum wage workers" Table 10 (via FRED
// T16OC1/T16OC2/T16OC9), DOL federal minimum (rate on July 1), FRED STTMINWGMA
// (MA rate on Jan 1). Counts are thousands of hourly-paid wage & salary workers 16+.
const timeline = read('timeline.csv').map((d) => ({
	year: d.year,
	hourly: d.hourly,
	atOrBelow: d.atOrBelow,
	pct: d.pct, // as published by BLS (rounded to 0.1)
	federalMin: d.federalMin,
	maMin: d.maMin
}));
for (const d of timeline) {
	const calc = (100 * d.atOrBelow) / d.hourly;
	check(Math.abs(calc - d.pct) <= 0.06, `timeline ${d.year}: computed ${calc.toFixed(2)} vs published ${d.pct}`);
}
check(timeline.length === 46 && timeline[0].year === 1979 && timeline.at(-1).year === 2024, 'timeline must cover 1979-2024');
// Known answers from the BLS reports
const ty = new Map(timeline.map((d) => [d.year, d]));
check(ty.get(1979).atOrBelow === 6912 && ty.get(1979).pct === 13.4, '1979 check');
check(ty.get(2024).atOrBelow === 843 && ty.get(2024).hourly === 80348, '2024 check');

// MA history straight from FRED, used to cross-check maMin and for 2025-2026.
const fred = read('STTMINWGMA.csv').map((d) => ({ year: new Date(d.observation_date).getUTCFullYear(), maMin: d.STTMINWGMA }));
const fredBy = new Map(fred.map((d) => [d.year, d.maMin]));
for (const d of timeline) check(fredBy.get(d.year) === d.maMin, `maMin ${d.year} differs from FRED`);

// ---------------------------------------------------------------- composition
// One-way tables (race, education, industry) 2003-2024. No cross-tabs exist.
const composition = read('composition.csv').map((d) => ({
	year: d.year,
	dimension: d.dimension,
	group: d.group,
	hourly: d.hourly,
	atOrBelow: d.atOrBelow
}));
const years = [...new Set(composition.map((d) => d.year))].sort();
check(years.length === 22 && years[0] === 2003 && years.at(-1) === 2024, 'composition must cover 2003-2024');
for (const y of years) {
	const rows = composition.filter((d) => d.year === y);
	check(rows.filter((d) => d.dimension === 'race').length === 4, `${y} race rows`);
	check(rows.filter((d) => d.dimension === 'education').length === 4, `${y} education rows`);
	check(rows.filter((d) => d.dimension === 'industry').length === 12, `${y} industry rows`);
	const total = ty.get(y).atOrBelow;
	// Education and industry groups are exhaustive (ignoring rounding); race is not.
	for (const dim of ['education', 'industry']) {
		const s = rows.filter((d) => d.dimension === dim).reduce((a, d) => a + d.atOrBelow, 0);
		check(Math.abs(s - total) / total < 0.02, `${y} ${dim} sums to ${s}, total ${total}`);
	}
	const hs = rows.filter((d) => d.dimension === 'education').reduce((a, d) => a + d.hourly, 0);
	check(Math.abs(hs - ty.get(y).hourly) / ty.get(y).hourly < 0.01, `${y} education hourly sums to ${hs}`);
}

// ---------------------------------------------------------------- 2024 snapshot
const table1 = read('bls_2024_table1.csv');
for (const d of table1) {
	const calc = (100 * d.atOrBelow) / d.hourly;
	check(Math.abs(calc - d.pctAtOrBelow) <= 0.06, `table1 ${d.group}: ${calc.toFixed(2)} vs ${d.pctAtOrBelow}`);
	check(Math.abs(d.atMin + d.belowMin - d.atOrBelow) <= 1, `table1 ${d.group}: at+below != atOrBelow (rounding > 1)`);
}
const t1total = table1.find((d) => d.dimension === 'total');
check(t1total.hourly === ty.get(2024).hourly && t1total.atOrBelow === ty.get(2024).atOrBelow, 'Table 1 total must equal timeline 2024');
// Race rows in composition 2024 should equal BLS 2024 Table 1 (checked by hand: White 60,147/659 ...)
const race24 = composition.filter((d) => d.year === 2024 && d.dimension === 'race');
check(race24.find((d) => d.group === 'White').atOrBelow === 659 && race24.find((d) => d.group === 'Hispanic').hourly === 19085, 'race 2024 matches Table 1');

// ---------------------------------------------------------------- benefits
const benefits = read('bls_ebs_march2025_private.csv').map((d) => ({
	benefit: d.benefit,
	group: d.group,
	access: d.access,
	participation: d.participation ?? null,
	takeup: d.takeup ?? null
}));
for (const d of benefits) {
	check(d.access >= 0 && d.access <= 100, `benefit ${d.benefit}/${d.group} access range`);
	if (d.participation != null) check(d.participation <= d.access, `participation > access for ${d.benefit}/${d.group}`);
}

// the app's copy of the composition rows, packed (years × groups × [hourly, atOrBelow]): the same
// numbers in a fifth of the bytes; src/lib/storyData.js unpacks it. Tests read composition.json.
const cYears = [...new Set(composition.map((d) => d.year))];
const cGroups = [...new Map(composition.map((d) => [d.dimension + '|' + d.group, [d.dimension, d.group]])).values()];
const packedV = [];
for (const y of cYears)
	for (const [dim, g] of cGroups) {
		const d = composition.find((c) => c.year === y && c.dimension === dim && c.group === g);
		check(!!d, `composition ${y} ${dim}/${g} present (the packed copy needs every year × group)`);
		packedV.push(d?.hourly ?? 0, d?.atOrBelow ?? 0);
	}
check(packedV.length === 2 * composition.length, 'packed composition has every row once');

if (problems.length) {
	console.error('DATA CHECKS FAILED:\n - ' + problems.join('\n - '));
	process.exit(1);
}

const write = (name, obj) => writeFileSync(new URL(name, OUT), JSON.stringify(obj));
// rows of the same shape, packed for the app (the keys once, then every value in order): the same
// numbers as the .json beside it, which tests and DATA.md read; scripts/test-aggregate.mjs checks it
const pack = (rows) => ({ keys: Object.keys(rows[0]), v: rows.flatMap((d) => Object.values(d)) });
write('timeline.json', timeline);
write('timeline.packed.json', pack(timeline));
write('composition.json', composition);
write('composition.packed.json', { years: cYears, groups: cGroups, v: packedV });
write('snapshot2024.json', table1);
write('benefits.json', benefits);
write('benefits.packed.json', pack(benefits));
write('maHistory.json', fred.filter((d) => d.year >= 1979));
console.log(`OK: ${timeline.length} timeline rows, ${composition.length} composition rows, ${table1.length} snapshot rows, ${benefits.length} benefit rows. All checks passed.`);
