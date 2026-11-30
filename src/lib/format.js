// Number formatting used in labels, tooltips and tables.
// Counts in the data are THOUSANDS of workers.
export const fmtPct = (v, digits) => {
	if (v == null || Number.isNaN(v)) return '—';
	const d = digits ?? (Math.abs(v) >= 10 ? 0 : 1);
	return v.toFixed(d) + '%';
};

/** thousands -> "843,000" / "4.36 million" */
export const fmtWorkers = (k) => {
	if (k == null || Number.isNaN(k)) return '—';
	const n = k * 1000;
	if (n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + ' million';
	return Math.round(n).toLocaleString('en-US');
};

/** thousands -> compact "843K" / "4.4M" for axes */

export const fmtUSD = (v, digits = 2) =>
	'$' + v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** "1 in N" framing for a percentage, rounded to a friendly integer */
// "about 1 in N" from the rate as it is printed (one decimal), so 1.0% reads "about 1 in 100",
// the same method as the story (100 / published rate)
export const oneIn = (pct) => {
	const shown = Math.round(pct * 10) / 10;
	return shown > 0 ? `about 1 in ${Math.round(100 / shown)}` : '—';
};

export const yearsLabel = (r) => (!r ? 'all years' : r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`);
