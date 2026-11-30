// Plain helpers (no data imports) shared by the charts and scripts/test-aggregate.mjs.

/**
 * Whole units out of 100 that add to exactly 100 (largest remainder), for the
 * "if they were 100 people" charts. `values` are percentages of one population.
 * Each unit is rounded independently of every other grouping: a unit is a share of
 * a one-way table, never a person who carries attributes from one grouping to the next.
 */
export function toHundred(values) {
	const sum = values.reduce((a, v) => a + v, 0) || 1;
	const scaled = values.map((v) => (100 * v) / sum);
	const units = scaled.map(Math.floor);
	let left = 100 - units.reduce((a, v) => a + v, 0);
	const order = scaled.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
	for (let k = 0; k < left; k++) units[order[k][1]]++;
	return units;
}
