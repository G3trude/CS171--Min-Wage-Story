// The pour into Part 2 (timeline → Part 2, wide layouts, v4.10): the counts come out of the
// waitress's coffee pot as a stream of water that lands on the counted grid and flows over it,
// filling the seats from where it lands. Seats are reached in order of their distance from that
// point, a little uneven so the front ripples, one every FLOW_STEP ms: a steady pour, so the front
// slows as it spreads, like water. PeopleGrid fills its seats in this order (the point is
// svg.grid[data-flow], in the grid's own units, set by Story.svelte); Story's canvas draws the
// water with the same order, so every drop reaches its seat as the seat fills.
export const FLOW_STEP = 8;
// a seat's centre, from its figure's top left corner (grid units)
export const SEAT_C = [5, 5.75];

// rank[i]: when seat i is reached (0 = first), for seat centres in the same units as the origin
export function flowRanks([ox, oy], centres) {
	const d = centres.map(([x, y], i) => Math.hypot(x - ox, y - oy) + ((i * 37) % 11) * 0.45 - 2.25);
	const order = d.map((_, i) => i).sort((a, b) => d[a] - d[b] || a - b);
	const rank = new Array(centres.length);
	order.forEach((seat, r) => (rank[seat] = r));
	return rank;
}
