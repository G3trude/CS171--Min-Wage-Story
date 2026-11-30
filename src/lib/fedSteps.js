// Federal minimum wage changes on the date each took effect (U.S. Department of
// Labor, "History of federal minimum wage rates"). The timeline data samples the
// rate on July 1 of each year, which puts a raise up to a year late on a chart
// (the July 24, 2009 raise shows up in 2010). The story's wage panel, raise markers
// and zoomed labels use these dates instead; tests check both agree.

/** "2009-07-24" -> 2009.56 (fraction of the calendar year) */
export function decimalYear(iso) {
	const [y, m, d] = iso.split('-').map(Number);
	const start = Date.UTC(y, 0, 1);
	const end = Date.UTC(y + 1, 0, 1);
	return y + (Date.UTC(y, m - 1, d) - start) / (end - start);
}

export const FED_STEPS = [
	{ date: '1978-01-01', rate: 2.65 },
	{ date: '1979-01-01', rate: 2.9 },
	{ date: '1980-01-01', rate: 3.1 },
	{ date: '1981-01-01', rate: 3.35 },
	{ date: '1990-04-01', rate: 3.8 },
	{ date: '1991-04-01', rate: 4.25 },
	{ date: '1996-10-01', rate: 4.75 },
	{ date: '1997-09-01', rate: 5.15 },
	{ date: '2007-07-24', rate: 5.85 },
	{ date: '2008-07-24', rate: 6.55 },
	{ date: '2009-07-24', rate: 7.25 }
].map((s) => ({ ...s, year: decimalYear(s.date) }));

/** The federal minimum in effect at a decimal year. */
export function fedRateAt(t) {
	let r = FED_STEPS[0].rate;
	for (const s of FED_STEPS) if (s.year <= t + 1e-9) r = s.rate;
	return r;
}

/** Raises inside [from, to] (decimal years), e.g. for markers. */
export function raisesBetween(from, to) {
	return FED_STEPS.filter((s, i) => i > 0 && s.year > from + 1e-6 && s.year <= to + 1e-6);
}
