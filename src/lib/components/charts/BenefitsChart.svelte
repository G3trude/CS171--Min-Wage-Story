<!--
  Employer-provided benefits, private industry, March 2025 (BLS NCS).
  Groups are OCCUPATION-AVERAGE wage categories and work schedules for ALL
  private-industry workers - not minimum-wage workers specifically.
  One row of 10 figures per group and benefit (the people motif of Parts 2-4): each figure
  is 1 in 10 workers in that group, rounded; the exact percentages stand next to the row.
  Solid = enrolled, outlined (with a light tint) = offered but not enrolled, faint outline =
  not offered: the same words fit both themes. Blue = the lower-paid or part-time group,
  gray = the group it is compared with. Paid sick leave has no participation measure, so it
  shows "offered" only. Each figure is one path (#lib/figure.js).

  Layout: explicit column templates (no subgrid, so older browsers line up too). The figures
  take the free width: their size follows the screen height in the sticky panel (the chart
  must fit beside the text) and the width on phones; the spacing fills the row. Below 960 px
  (inline charts) the "enrolled / offered" header sticks under the chapter bar.

  Build-in: the first time the chart is on screen the rows appear one by one as empty seats
  and fill in from the left; the values fade in after. Off under prefers-reduced-motion.
-->
<script>
	import { untrack } from 'svelte';
	import { showTip, hideTip } from '#lib/tooltip.svelte.js';
	import { FIGURE } from '#lib/figure.js';

	// build / buildDelay: as in TippedWage and PeopleGrid (read once at mount)
	// tight: the lowest- and highest-paid tenths only, the rows the story's text quotes (the
	// story uses it in every layout; the part-time and full-time rows are in the BLS tables)
	let { data, compact = false, tight = false, build = true, buildDelay = 250 } = $props();

	const BENEFITS = [
		{ key: 'medical', label: 'Health insurance (medical care)' },
		{ key: 'sickleave', label: 'Paid sick leave' },
		{ key: 'retirement', label: 'Retirement plan' }
	];
	const GROUPS = [
		{ key: 'Lowest 10% wage category', label: 'Lowest-paid 10%', focus: true },
		{ key: 'Lowest 25% wage category', label: 'Lowest-paid 25%', focus: true },
		{ key: 'Highest 25% wage category', label: 'Highest-paid 25%' },
		{ key: 'Highest 10% wage category', label: 'Highest-paid 10%' },
		{ key: 'Part time', label: 'Part-time', focus: true, gapBefore: true },
		{ key: 'Full time', label: 'Full-time' }
	];
	let groups = $derived(tight ? GROUPS.filter((g) => g.key.includes('10%')) : compact ? GROUPS.filter((g) => !g.key.includes('25%')) : GROUPS);
	const get = (b, g) => data.find((d) => d.benefit === b && d.group === g);
	const ALL = 'All private-industry workers';
	const TEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
	// figure i of a row: 'en' enrolled, 'of' offered but not enrolled, 'no' not offered
	const seat = (d, i) => (i < Math.round((d.participation ?? 0) / 10) ? 'en' : i < Math.round(d.access / 10) ? 'of' : 'no');
	// the key names the look in words that hold in both themes
	const KEY = [
		['en', 'Enrolled (solid)'],
		['of', 'Offered, not enrolled (outlined)'],
		['no', 'Not offered (faint outline)']
	];

	// Figure size F (px per 10-unit cell). In the sticky panel F follows the screen height
	// (19 px on short laptops, 24 at 800 px, up to 32 on tall screens); inline (< 960 px) it
	// follows the width. The ten figures spread over the column, up to 1.4 cells apart.
	let fw = $state(240); // width of the figure column, px (measured)
	let vw = $state(1280);
	let vh = $state(800);
	let F = $derived(Math.max(1, Math.min(fw / 10.2, vw < 960 ? (tight ? 22 : 26) : Math.max(19, Math.min(32, 24 + (vh - 800) * 0.06)))));
	let U = $derived((fw * 10) / F); // the column, in figure units
	let P = $derived(Math.max(10, Math.min(14, (U - 10) / 9))); // pitch, figure units

	function tip(ev, b, g, d) {
		const rows = [{ label: 'offered by the employer (access)', value: d.access + '%', color: g.focus ? 'var(--fed-soft)' : 'var(--ref-3)' }];
		if (d.participation != null) {
			rows.push({ label: 'enrolled (participation)', value: d.participation + '%', color: g.focus ? 'var(--fed)' : 'var(--ref-2)' });
			rows.push({ label: 'of those offered who enrolled (take-up)', value: d.takeup + '%' });
		} else rows.push({ label: 'BLS does not report how many use paid sick leave', value: '—' });
		showTip(ev, `${g.label}: ${b.label}`, rows);
	}

	// ---------- build-in: the chart assembles itself the first time it is on screen.
	// 'static' = final chart (server render, reduced motion); 'armed' = empty and waiting
	// to be seen; 'go' = playing. Animations use fill-mode `backwards`, so when they end
	// the chart is exactly the static one.
	let root = $state();
	let phase = $state('static');
	let colored = $state(true);
	$effect(() => {
		if (!root || typeof IntersectionObserver === 'undefined') return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const [play, wait] = untrack(() => [build, buildDelay]);
		if (!play) return;
		phase = 'armed';
		colored = false;
		let timer;
		const io = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) return;
				io.disconnect();
				timer = setTimeout(() => ((phase = 'go'), (colored = true)), wait);
			},
			{ threshold: 0.25 }
		);
		io.observe(root);
		return () => {
			io.disconnect();
			clearTimeout(timer);
		};
	});
</script>

<svelte:window bind:innerWidth={vw} bind:innerHeight={vh} />

<!-- no landmarks or headings inside the chart: the step's h3 is the heading -->
<div class="bc" class:compact class:armed={phase === 'armed'} class:go={phase === 'go'} bind:this={root} style:--fh="{F * 1.125}px">
	<p class="key" aria-hidden="true">
		{#each KEY as [s, t]}
			<span><svg width="18" height="20" viewBox="0 0 10 11.25"><path class="fig f {s}" d={FIGURE} data-mark data-fig data-focus data-outline={s === 'of' ? '' : null} /></svg>{t}</span>
		{/each}
	</p>
	<div class="row ch" aria-hidden="true"><span bind:clientWidth={fw}>Each figure = 10% of the group</span><span>enrolled</span><span>offered</span></div>
	{#each BENEFITS as b, pi}
		{@const all = get(b.key, ALL)}
		{@const part = all.participation != null}
		<div class="panel">
			<div class="row">
				<p class="bt">
					{b.label}
					{#if !part}<span class="all">use is not reported</span>{/if}
					<span class="all aw" aria-hidden="true">all workers</span>
				</p>
				<span class="allv" role="img" aria-label="{b.label}, all private-industry workers: {all.access}% offered{part ? `, ${all.participation}% enrolled` : ''}">
					<span class="v">{part ? all.participation + '%' : ''}</span>
					<span class="v">{all.access}%</span>
				</span>
			</div>
			{#each groups as g, ri}
				{@const d = get(b.key, g.key)}
				{@const t = (pi * groups.length + ri) * 45}
				<div
					class="row r"
					class:gap={g.gapBefore}
					role="img"
					aria-label="{b.label}, {g.label}: {d.access}% offered{part ? `, ${d.participation}% enrolled` : ''}"
					onpointermove={(e) => tip(e, b, g, d)}
					onpointerleave={hideTip}
				>
					<span class="gl" class:focus={g.focus}>{g.label}</span>
					<svg viewBox="0 0 {U} 11.25" aria-hidden="true">
						{#each TEN as i}
							{@const s = colored ? seat(d, i) : 'no'}
							<path
								class="fig {s}"
								class:f={g.focus}
								d={FIGURE}
								transform="translate({i * P} 0)"
								data-mark
								data-fig
								data-focus={g.focus ? '' : null}
								data-outline={s === 'of' ? '' : null}
								style:--p="{t + i * 14}ms"
								style:--d="{t + 220 + i * 20}ms"
							/>
						{/each}
					</svg>
					<span class="v" class:focus={g.focus} style:--d="{t + 420}ms">{part ? d.participation + '%' : ''}</span>
					<span class="v" class:focus={g.focus} style:--d="{t + 420}ms">{d.access}%</span>
				</div>
			{/each}
		</div>
	{/each}
</div>

<style>
	.bc {
		--cols: minmax(0, 8.25rem) minmax(0, 1fr) 3.75rem 3.75rem;
		font-size: 0.8125rem;
	}
	.key {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 14px;
		margin: 0 0 8px;
		color: var(--ink-2);
	}
	.key span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	/* every row uses the same explicit columns: label | figures | enrolled | offered
	   (phones: figures | enrolled | offered). Negative lines place cells in both. */
	.row {
		display: grid;
		grid-template-columns: var(--cols);
		column-gap: 12px;
		align-items: center;
	}
	.ch {
		font-size: 0.75rem;
		color: var(--ink-2);
		margin-bottom: -4px;
	}
	.ch span:first-child {
		grid-column: -4;
	}
	.ch span + span,
	.v {
		justify-self: end;
	}
	.panel {
		border-top: 1px solid var(--grid);
		margin-top: 10px;
		padding-top: 5px;
	}
	.bt {
		grid-column: 1 / -3;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 8px;
		margin: 0 0 2px;
		font-size: 0.9375rem;
		font-weight: 600;
		line-height: 1.15;
	}
	.all {
		font-size: 0.75rem;
		font-weight: 400;
		color: var(--ink-2);
	}
	.aw {
		margin-left: auto;
	}
	/* all workers: the two value columns again (same widths and gap as the row) */
	.allv {
		grid-column: -3 / -1;
		display: grid;
		grid-template-columns: 1fr 1fr;
		column-gap: inherit;
		align-self: baseline;
	}
	.allv .v {
		font-weight: 400;
		color: var(--ink-2);
	}
	.r {
		padding: 1px 0;
		border-radius: 4px;
	}
	.r:hover {
		background: var(--surface-2);
	}
	.r.gap {
		margin-top: 6px;
	}
	.r svg {
		display: block;
		width: 100%;
		height: var(--fh);
		overflow: visible;
	}
	.gl {
		color: var(--ink-2);
	}
	.gl.focus {
		color: var(--ink);
		font-weight: 600;
	}
	.v {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
		color: var(--ink);
	}
	.v.focus {
		color: var(--fed-deep);
	}
	/* the figure: gray for the comparison group, blue (.f) for the group in focus.
	   Only custom properties change per state, so app.css's forced-colours rules win. */
	.fig {
		--c: var(--ref-2);
		fill: var(--c);
		fill-opacity: var(--o, 0);
		stroke: var(--s, var(--ref));
		stroke-width: var(--w, 0.45);
	}
	.f {
		--c: var(--fed);
	}
	.of {
		--o: 0.3;
		--s: var(--c);
		--w: 0.75;
	}
	.en {
		--o: 1;
		--s: var(--c);
	}
	/* short laptop screens: tighter panels so the whole chart fits beside the text */
	@media (max-height: 760px) {
		.panel {
			margin-top: 6px;
		}
	}
	/* inline charts (phones, side panels): the column header stays under the chapter bar */
	@media (max-width: 959px) {
		.ch {
			position: sticky;
			top: var(--nav-h, 0px);
			z-index: 1;
			background: var(--page);
			padding-top: 4px;
		}
	}
	/* phones: the group name goes above its row so the figures stay large */
	@media (max-width: 520px) {
		.bc {
			--cols: minmax(0, 1fr) 3rem 3rem;
		}
		.gl {
			grid-column: 1 / -1;
			font-size: 0.75rem;
		}
		.r + .r {
			margin-top: 3px;
		}
	}
	/* build-in: empty seats rise into place, then fill from the left */
	.armed .fig,
	.armed .v {
		opacity: 0;
	}
	.go .fig {
		animation: bf-pop 300ms cubic-bezier(0.2, 0.8, 0.3, 1.25) var(--p) backwards;
		/* the fill, outline and width of each seat; not opacity (the pop animates it) */
		transition:
			240ms var(--d),
			opacity 0s;
	}
	.go .v {
		animation: bf-fade 240ms ease-out var(--d) backwards;
	}
	@keyframes bf-pop {
		from {
			opacity: 0;
			translate: 0 2px;
		}
	}
	@keyframes bf-fade {
		from {
			opacity: 0;
		}
	}
	/* Windows high contrast: app.css paints solid (enrolled) and outlined (data-outline,
	   offered) figures; "not offered" is a gray outline */
	@media (forced-colors: active) {
		.fig.no {
			stroke: GrayText;
		}
	}
</style>
