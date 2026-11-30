<!--
  Parts 2–4 as 100 people. One chart for five steps, so it stays mounted in the sticky
  panel and the reader watches the same 100 seats dealt again:
    pay       the 843,000 counted in 2024 as 100 people: below $7.25 vs. exactly $7.25,
              next to the tipped-wage rule (where the story's coins land)
    age, sex, hours, industry
              the same 100, sorted by another 2024 table, next to 100 hourly workers
              sorted the same way (the comparison that shows over-representation). The
              counted grid draws the comparison in itself: a dashed line where the blue
              would end if those counted matched all hourly workers, and the gap
              ("+53 figures beyond it: more than five times their share", from the exact
              shares: the two grids have different scales, so it compares shares, not counts).
  Each grouping is a separate one-way table: the figures turn over in place (PeopleGrid),
  they never walk from one group into another; the step text carries the separate-tables
  caveat, and Methods the rounding note.
  A remainder group ("Not identified", "Other industries") is drawn outlined: a light
  fill nearly disappeared on the dark page.

  `build` / `buildDelay` / `tipDelay` follow the other story charts (read once, at
  mount, by the parts that build).
-->
<script>
	import { fade } from 'svelte/transition';
	import PeopleGrid from './PeopleGrid.svelte';
	import TippedWage from './TippedWage.svelte';
	import { peopleModes, atMin2024, t2024 } from '#lib/storyData.js';
	import { fmtPct } from '#lib/format.js';
	import { FIGURE } from '#lib/figure.js';

	let { mode = 'pay', build = true, buildDelay = 250, tipDelay = null } = $props();

	const MODES = peopleModes();
	const PHRASE = {
		pay: 'were paid less than $7.25 in base pay',
		age: 'are ages 16 to 24',
		sex: 'are women',
		hours: 'work part-time',
		industry: 'work in leisure & hospitality'
	};
	const SECTION = { pay: 'Base pay', age: 'Age', sex: 'Sex', hours: 'Hours worked', industry: 'Industry' };
	// the group in focus is blue, the others gray (darker first); a remainder is outlined
	const isRest = (g) => g.key === 'rest' || g.key === 'other';
	let rows = $derived(
		MODES[mode].map((g, _, gs) => {
			const others = gs.filter((q) => !q.focus && !isRest(q));
			const color = g.focus ? 'var(--fed)' : isRest(g) || (others.length > 1 && others[0] === g) ? 'var(--ref-2)' : 'var(--ref)';
			return { ...g, color, outline: isRest(g) };
		})
	);
	const unit = (g, n, exact) => ({ key: g.key, label: g.label, focus: g.focus, outline: g.outline, n, exact, color: g.color });
	let counted = $derived(rows.map((g) => unit(g, g.mwN, g.mw)));
	let all = $derived(mode === 'pay' ? null : rows.map((g) => unit(g, g.allN, g.all)));
	// the comparison drawn into the counted grid: where the blue would end, and how much more
	// of a share it is (the grids have different scales, so never "twice as many")
	let lead = $derived(rows.find((g) => g.focus) ?? rows[0]);
	const TIMES = ',,twice,three,four,five,six,seven,eight,nine'.split(',');
	let times = $derived(mode === 'pay' ? 0 : Math.min(10, Math.ceil(lead.mw / lead.all)) - 1); // "more than k times": k < exact ratio
	let more = $derived(times < 2 ? '' : `more than ${TIMES[times]}${times > 2 ? ' times' : ''} their share`);

	// one figure stands for 1% of each population
	const perCounted = Math.round((atMin2024.atOrBelow * 1000) / 100 / 100) * 100; // 843,000 / 100 ≈ 8,400
	const perAll = Math.round((t2024.hourly * 1000) / 100 / 100000) * 100000; // 80.3 million / 100 ≈ 800,000
	const fmt = (n) => n.toLocaleString('en-US');
	const totalCounted = fmt(atMin2024.atOrBelow * 1000); // 843,000
	const totalAll = `${Math.round(t2024.hourly / 1000)} million`; // 80 million

	let width = $state(600);
	let stacked = $derived(mode === 'pay' && width < 520);
</script>

<figure class="ps" bind:clientWidth={width}>
	<div class="legend" aria-hidden="true">
		<span class="sec">{SECTION[mode]}</span>
		{#each rows as g (g.key)}
			{#if g.mwN > 0 || (g.allN ?? 0) > 0}
				<span class="lk"><svg viewBox="0 0 10 11.5" class="sw"><path d={FIGURE} data-mark data-fig data-focus={g.focus ? '' : null} data-outline={g.outline ? '' : null} style:--c={g.color} /></svg>{g.label}</span>
			{/if}
		{/each}
	</div>
	<div class="pair" class:stacked>
		<div class="slot">
			<PeopleGrid
				groups={counted}
				header="Those counted"
				perFigure="Each figure ≈ {fmt(perCounted)} of the {totalCounted}"
				of="of those counted"
				phrase={PHRASE[mode]}
				ghost={mode === 'pay' ? null : lead.allN}
				ghostOf="all hourly workers"
				{more}
				subject
				{build}
				{buildDelay}
			/>
		</div>
		<div class="slot">
			{#if mode === 'pay'}
				<div class="cell" in:fade={{ duration: 260, delay: 180 }} out:fade={{ duration: 160 }}>
					<TippedWage {build} buildDelay={tipDelay ?? buildDelay + 300} />
				</div>
			{:else}
				<div class="cell" in:fade={{ duration: 260, delay: 180 }} out:fade={{ duration: 160 }}>
					<PeopleGrid
						groups={all}
						header="All hourly workers"
						perFigure="Each figure ≈ {fmt(perAll)} of the {totalAll}"
						of="of all hourly workers"
						phrase={PHRASE[mode]}
						lag={120}
						{build}
						buildDelay={buildDelay + 260}
					/>
				</div>
			{/if}
		</div>
	</div>
	<details class="table">
		<summary>Show data table</summary>
		<table class="data">
			<thead>
				<tr><th>{SECTION[mode]} (2024)</th>{#if mode !== 'pay'}<th>% of all hourly workers</th>{/if}<th>% of those counted</th><th>Figures of 100{mode !== 'pay' ? ' (all / counted)' : ''}</th></tr>
			</thead>
			<tbody>
				{#each rows as g (g.key)}
					<tr>
						<td>{g.label}</td>
						{#if mode !== 'pay'}<td>{fmtPct(g.all)}</td>{/if}
						<td>{fmtPct(g.mw)}</td>
						<td>{mode !== 'pay' ? `${g.allN} / ${g.mwN}` : g.mwN}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</details>
</figure>

<style>
	.ps {
		margin: 0;
	}
	/* person figures (#lib/figure.js) in the legend and in PeopleGrid: filled from --c, or
	   outlined (a remainder group), visible in both themes. Low specificity on purpose:
	   app.css paints [data-fig] in forced colours. */
	:global(.ps [data-fig]) {
		fill: var(--c);
		stroke: transparent;
		stroke-width: 1.25px;
		vector-effect: non-scaling-stroke;
	}
	:global(.ps [data-outline]) {
		fill: transparent;
		stroke: var(--c);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 14px;
		margin-bottom: 12px;
		font-size: 0.8125rem;
		color: var(--ink-2);
	}
	.sec {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink);
	}
	.lk {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.sw {
		width: 11px;
		height: 13px;
	}
	/* the column lockup shared by PeopleGrid and TippedWage: header rule, then the big
	   number with its phrase wrapping beside it (≤ 2 lines), so both columns line up */
	.ps :global(.hd) {
		margin: 0 0 8px;
		padding-top: 7px;
		border-top: 1px solid var(--grid);
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-2);
		line-height: 1.3;
	}
	.ps :global(.subject .hd) {
		border-top: 2px solid var(--fed);
		color: var(--ink);
	}
	.ps :global(.num-line) {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 2.6em;
		margin: 0 0 10px;
		font-size: 0.8125rem;
		color: var(--ink-2);
		line-height: 1.3;
	}
	/* the phrase may wrap anywhere at large text sizes (200% text on a phone) */
	.ps :global(.num-line > span) {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.ps :global(.big) {
		font-family: var(--serif);
		font-size: 2.5rem;
		font-weight: 600;
		line-height: 0.9;
		color: var(--fed-deep);
		flex: none;
		min-width: 1.15em; /* two digits: the phrase does not shift between groupings */
	}
	.pair {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 20px clamp(16px, 3.5vw, 36px);
		align-items: start;
	}
	.pair.stacked {
		grid-template-columns: minmax(0, 1fr);
	}
	/* stacked (pay, narrow): the grid keeps a reading size instead of filling the phone */
	.stacked .slot:first-child {
		max-width: 300px;
	}
	/* the outgoing and incoming right-hand panels share one cell: no jump while they swap */
	.slot {
		display: grid;
		min-width: 0;
	}
	.cell {
		grid-area: 1 / 1;
		min-width: 0;
	}
	.table {
		margin-top: 12px;
	}
</style>
