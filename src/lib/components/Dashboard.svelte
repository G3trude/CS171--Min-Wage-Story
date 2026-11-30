<!--
  Exploratory dashboard. Shared state lives here, each value has one owner, and
  children get filtered subsets through $derived.

  STATE (single source of truth)
    yearRange  [y0, y1] | null   written by the timeline brush, the year selects, presets and the questions
    measure    'rate' | 'share'  written by the measure toggle
    tab        'race' | 'education' | 'industry'  which breakdown is shown (toggle buttons)
    selected   {dimension, group} | null  written by clicking a bar (pinned)
    hovered    group key | null  written by hovering a bar (preview)
    (the questions write yearRange, tab, measure and selected together, through applyState)

  WHAT RESPONDS TO WHAT
    yearRange -> KPI tiles and the breakdown panel (FILTER: recomputed for those years)
    selected / hovered -> that group's yearly rate traced on the timeline (LINK: nothing recomputed)
    Breakdowns exist only for 2003–2024: the timeline marks where they start and
    shades the years before it, so brushing 1979–2002 is visibly "no data below".
    Industry is never filtered by race/education: BLS publishes no such cross-tab.

  NAMES (report 5.3): "rate" = % of a group's own hourly workers; "share" = % of those
  counted (everyone at or below the federal minimum).
-->
<script>
	import { tick } from 'svelte';
	import TimelineChart from './charts/TimelineChart.svelte';
	import GroupBars from './charts/GroupBars.svelte';
	import { scrollFade } from '#lib/scrollFade.js';
	import { timeline, composition } from '#lib/storyData.js';
	import { summarize, totalsFor, groupSeries, yearSet, describeView, QUESTIONS, GROUP_ORDER, GROUP_LABEL } from '#lib/aggregate.js';
	import { fmtPct, fmtWorkers, fmtUSD, yearsLabel, oneIn } from '#lib/format.js';

	const ALL_YEARS = timeline.map((d) => d.year);
	const COMP_YEARS = [...new Set(composition.map((d) => d.year))];
	const COMP_SET = new Set(COMP_YEARS);
	const BREAKDOWN_START = Math.min(...COMP_YEARS);
	const TABS = [
		{ key: 'race', label: 'Race & ethnicity', note: 'Hispanic workers can be of any race, so groups overlap and shares do not add to 100%.' },
		{ key: 'education', label: 'Education', note: 'Ages 16+.' },
		{ key: 'industry', label: 'Industry', note: 'Not split by race or education: BLS does not publish that cross-tab.' }
	];
	// Questions to explore (QUESTIONS, in aggregate.js): each sets the whole view (years, tab,
	// measure, pinned group). Pressing one re-applies it; it shows pressed while the view matches.
	const MDEF = {
		rate: 'Rate: of each group’s hourly workers, the percent paid at or below the federal minimum.',
		share: 'Share of those counted: of everyone paid at or below the federal minimum, the percent in each group (groups add to about 100%, except race, where Hispanic workers can be of any race).'
	};

	// ---------------- shared state
	let yearRange = $state(null);
	let measure = $state('rate');
	let tab = $state('education');
	let selected = $state(null);
	let hovered = $state(null);

	// ---------------- derived (filtering)
	let years = $derived(yearSet(yearRange, ALL_YEARS));
	let compYears = $derived(new Set(COMP_YEARS.filter((y) => years.has(y))));
	let compRange = $derived(compYears.size ? [Math.min(...compYears), Math.max(...compYears)] : null);
	let totals = $derived(totalsFor(timeline, years));
	let compTotals = $derived(totalsFor(timeline, compYears));
	let fedRange = $derived.by(() => {
		const v = timeline.filter((d) => years.has(d.year)).map((d) => d.federalMin);
		return [Math.min(...v), Math.max(...v)];
	});

	function rowsFor(dim, ys, tot) {
		const s = summarize(
			composition.filter((d) => ys.has(d.year)),
			dim,
			tot
		);
		const order = GROUP_ORDER[dim];
		if (order) s.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
		else s.sort((a, b) => b[measure] - a[measure]);
		return s.map((r) => ({ ...r, key: r.group, label: GROUP_LABEL[r.group] ?? r.group }));
	}
	let rows = $derived(rowsFor(tab, compYears, compTotals));
	let narrowed = $derived(compYears.size > 0 && compYears.size < COMP_SET.size);
	// all-years values, shown as hollow circles when the reader has narrowed the years
	let baseline = $derived.by(() => {
		if (!narrowed) return null;
		const all = rowsFor(tab, COMP_SET, totalsFor(timeline, COMP_SET));
		return new Map(all.map((r) => [r.key, r[measure]]));
	});
	let biggest = $derived(
		baseline
			? rows.map((r) => ({ r, d: r[measure] - baseline.get(r.key) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0]
			: null
	);

	// ---------------- linking: trace of the pinned or hovered group
	// the label at the end of the trace has about 90 px: short names fit whole ("Other services"),
	// long ones get a short form
	const TRACE_SHORT = {
		'Less than HS': 'No diploma',
		'HS graduate': 'HS diploma',
		'Leisure and hospitality': 'Leisure & hosp.',
		'Wholesale and retail trade': 'Wholesale/retail',
		'Education and health services': 'Educ. & health'
	};
	let linked = $derived(selected ?? (hovered ? { dimension: tab, group: hovered, preview: true } : null));
	let trace = $derived(
		linked
			? {
					label: `${GROUP_LABEL[linked.group] ?? linked.group} (rate)`,
					short: TRACE_SHORT[linked.group] ?? (linked.group.length > 14 ? linked.group.split(' ')[0] : linked.group),
					color: 'var(--trace)',
					preview: !!linked.preview,
					values: groupSeries(composition, timeline, linked.dimension, linked.group).map((d) => ({ year: d.year, value: d.rate }))
				}
			: null
	);
	const selKey = (dim) => (selected?.dimension === dim ? selected.group : null);

	// ---------------- year controls
	let from = $derived(yearRange ? yearRange[0] : 1979);
	let to = $derived(yearRange ? yearRange[1] : 2024);
	function setRange(a, b) {
		if (a > b) [a, b] = [b, a];
		yearRange = a === 1979 && b === 2024 ? null : [a, b];
	}
	// A year menu set past the other one swaps them. Write the real year back to the menu
	// that was used: when its value did not change (e.g. 2018–2018, then To = 2010 gives
	// 2010–2018) it would keep showing the year that was picked.
	function pick(e, end) {
		const v = +e.currentTarget.value;
		setRange(end ? from : v, end ? v : to);
		e.currentTarget.value = end ? to : from;
	}
	// Touch: a tap or a mostly vertical swipe over the timeline can end as a "selection"
	// narrower than one year. Keep the years instead (and have the brush drawn again).
	let gest = null;
	function gesture(e) {
		if (e.type === 'pointerdown') {
			const svg = e.pointerType === 'touch' && e.target.closest?.('#dashboard svg[data-plot-width]');
			gest = svg && { x: e.clientX, w: svg.dataset.plotWidth / 45, dx: 0 };
		} else if (gest) gest.dx = e.type === 'pointerup' ? Math.abs(e.clientX - gest.x) : 0;
	}
	function brushed(r) {
		const g = gest;
		gest = null;
		if (!g || g.dx >= g.w) return void (yearRange = r);
		const keep = yearRange;
		yearRange = keep ? [...keep] : [1979, 2024];
		if (!keep) tick().then(() => (yearRange = null));
	}
	const presets = [
		{ label: 'All years', r: null },
		{ label: 'Before the raises (2003–06)', r: [2003, 2006] },
		{ label: 'Raises (2007–10)', r: [2007, 2010] },
		{ label: '$7.25 era (2010–24)', r: [2010, 2024] }
	];
	function resetAll() {
		yearRange = null;
		selected = null;
		hovered = null;
		measure = 'rate';
	}
	// One path for the questions and anything else that sets the whole view.
	function applyState(d) {
		if ('range' in d) {
			const r = d.range;
			if (r === null) yearRange = null;
			else if (Array.isArray(r) && r.length === 2 && r.every((v) => Number.isFinite(v))) {
				const a = Math.max(1979, Math.min(2024, Math.round(r[0])));
				const b = Math.max(1979, Math.min(2024, Math.round(r[1])));
				setRange(a, b);
			}
		}
		if (TABS.some((t) => t.key === d.tab)) tab = d.tab;
		if (d.measure === 'rate' || d.measure === 'share') measure = d.measure;
		hovered = null;
		if ('group' in d) {
			const ok = d.group && composition.some((c) => c.dimension === tab && c.group === d.group);
			selected = ok ? { dimension: tab, group: d.group } : null;
		}
	}
	const sameState = (q) =>
		JSON.stringify(q.state.range) === JSON.stringify(yearRange) &&
		q.state.tab === tab &&
		q.state.measure === measure &&
		selected?.dimension === q.state.tab &&
		selected?.group === q.state.group;
	function ask(q) {
		applyState(q.state);
	}
	const band = { from: 2007, to: 2009.6, label: '2007–09 raises' };
	// The dashboard is a dropdown, closed until the reader asks for it (and not rendered until then)
	let open = $state(false);
	$effect(() => {
		const ac = new AbortController();
		const o = { signal: ac.signal };
		const check = () => {
			if (location.hash === '#dashboard') open = true;
		};
		check();
		addEventListener('hashchange', check, o);
		// a second click on the same link does not fire hashchange, so listen for clicks too
		document.addEventListener('click', (e) => e.target.closest?.('a[href="#dashboard"]') && (open = true), o);
		// the chapter bar asks before it jumps here
		addEventListener('dashboard:open', () => (open = true), o);
		// print: open first, then put back the reader's own state
		let was = null;
		const pr = (e) => {
			if (e.type === 'beforeprint' || e.matches) (was ??= open), (open = true);
			else if (was != null) (open = was), (was = null);
		};
		addEventListener('beforeprint', pr, o);
		addEventListener('afterprint', pr, o);
		matchMedia('print').addEventListener?.('change', pr, o);
		return () => ac.abort();
	});

	// The answer sentence: the dashboard's only live region. It describes the pinned group,
	// else the top bar, in the words of the current measure. It ignores hover on purpose:
	// a hover preview must not move the bars under the pointer or speak on every mouse move.
	let focusGroup = $derived(selected?.dimension === tab ? selected.group : null);
	let answer = $derived(describeView({ timeline, composition, range: yearRange, tab, measure, group: focusGroup, pinned: !!focusGroup }));
	let tabNote = $derived(TABS.find((t) => t.key === tab).note);
	let tabLabel = $derived(TABS.find((t) => t.key === tab).label);
</script>

<svelte:window onpointerdown={gesture} onpointerup={gesture} onpointercancel={gesture} />

<section id="dashboard" class="dash wrap" aria-labelledby="dash-h">
	<p class="chapter closing" use:scrollFade><span class="chap-t">Explore the data</span></p>
	<p class="bridge" use:scrollFade>That is our reading of the data. Now check it yourself.</p>
	<!-- hidden until requested: a click on this row, any "#dashboard" link (skip link, chapter bar,
	     takeaways) opens it; it renders only when open -->
	<details class="dash-box" bind:open>
		<summary>
			<span class="sum-text">
				<h2 id="dash-h">Pick the years, compare the groups</h2>
				<span class="sum-hint">{open ? 'Hide the dashboard' : 'Open the dashboard: brush the timeline, compare groups, or start from a question'}</span>
			</span>
			<span class="chev" aria-hidden="true"></span>
		</summary>
		{#if open}
		<p class="intro note" use:scrollFade>
			Start with a question, or pick your own years: drag across the timeline or use a preset. The bars and the sentence under them
			update; a hollow circle shows each group’s all-years value. <span class="fine">Hover a bar to preview that group on the timeline;
			click it to keep it there.</span><span class="coarse">Tap a bar to trace that group on the timeline.</span>
		</p>
		<div class="questions" role="group" aria-label="Questions to explore">
			<span class="q-label">Questions to explore</span>
			{#each QUESTIONS as q (q.id)}
				<button class="q chip" aria-pressed={sameState(q)} onclick={() => ask(q)}>{q.text}</button>
			{/each}
		</div>

		<!-- ONE control row above everything it scopes -->
		<div class="controls" role="group" aria-label="Dashboard controls">
			<span class="q-label" aria-hidden="true">Years</span>
			<div class="presets">
				{#each presets as p}
					<button class="btn small" aria-pressed={JSON.stringify(p.r) === JSON.stringify(yearRange)} onclick={() => (yearRange = p.r)}>{p.label}</button>
				{/each}
			</div>
			<div class="yr">
				<label>From <select value={from} onchange={(e) => pick(e, 0)}>{#each ALL_YEARS as y}<option value={y}>{y}</option>{/each}</select></label>
				<label>to <select value={to} onchange={(e) => pick(e, 1)}>{#each ALL_YEARS as y}<option value={y}>{y}</option>{/each}</select></label>
			</div>
			<button class="btn small reset" onclick={resetAll} disabled={!yearRange && !selected && measure === 'rate'}>Reset</button>
		</div>

		<div class="dgrid">
			<div class="left">
				<p class="chart-title">Rate: % of hourly workers at or below the federal minimum, 1979–2024</p>
				<TimelineChart
					data={timeline}
					height={340}
					brushable
					range={yearRange}
					onbrush={brushed}
					{trace}
					{band}
					breakdownStart={BREAKDOWN_START}
				/>
				<p class="note tl-note">
					{#if trace}
						<span class="sw" style:background="var(--trace)"></span>
						{trace.short}: {linked.preview ? 'preview, click the bar to keep it' : 'pinned'}.
						{#if selected}<button class="linkbtn" onclick={() => (selected = null)}>Clear</button>{/if}
					{:else}
						Drag on the top chart to choose years (the hatched years have no breakdown data). Keyboard: focus the chart and use ← →.
					{/if}
				</p>
				<div class="kpis">
					<div class="kpi" data-kpi="rate">
						<span class="k">{fmtPct(totals.rate)}</span>
						<span class="l">of hourly workers <span class="nw">({oneIn(totals.rate)})</span></span>
					</div>
					<div class="kpi" data-kpi="workers">
						<span class="k">{fmtWorkers(totals.atOrBelow / totals.n)}</span>
						<span class="l">workers per year, on average</span>
					</div>
					<div class="kpi" data-kpi="fedmin">
						<span class="k">{fedRange[0] === fedRange[1] ? fmtUSD(fedRange[0]) : `${fmtUSD(fedRange[0])}–${fmtUSD(fedRange[1])}`}</span>
						<span class="l">federal minimum</span>
					</div>
				</div>
				<p class="note kpi-cap">{yearsLabel(yearRange) === 'all years' ? '1979–2024' : yearsLabel(yearRange)}{years.size > 1 ? ', pooled' : ''}</p>
			</div>

			<div class="right">
				<div class="tabs" role="group" aria-label="Breakdown">
					{#each TABS as t (t.key)}
						<button
							class="tab"
							aria-pressed={tab === t.key}
							onclick={() => {
								tab = t.key;
								hovered = null;
							}}>{t.label}</button
						>
					{/each}
				</div>
				<div class="seg mtoggle" role="group" aria-label="Bar measure">
					<button class="btn small" aria-pressed={measure === 'rate'} onclick={() => (measure = 'rate')} title="Of each group’s hourly workers, the % at or below the federal minimum">Rate (% of the group)</button>
					<button class="btn small" aria-pressed={measure === 'share'} onclick={() => (measure = 'share')} title="Of everyone at or below the federal minimum, the % in each group">Share of those counted</button>
				</div>
				<p class="note mdef">{MDEF[measure]}</p>
				{#if compYears.size === 0}
					<div class="empty">
						<p>No race, education or industry data for {yearsLabel(yearRange)}: BLS one-way tables were collected for {BREAKDOWN_START}–2024 only.</p>
						<button class="btn small" onclick={() => (yearRange = [BREAKDOWN_START, 2024])}>Show {BREAKDOWN_START}–2024</button>
					</div>
				{:else}
					<p class="note panel-yrs">
						<strong>{yearsLabel(compRange)}</strong>{#if compYears.size !== years.size}<span class="sr-only">,</span> <span class="badge">breakdown years only</span>{/if}
						{#if biggest && Math.abs(biggest.d) >= 0.1}<span class="bigchg">Biggest change vs. all years: <strong>{biggest.r.label}</strong> {biggest.d > 0 ? '+' : '−'}{Math.abs(biggest.d).toFixed(1)} percentage points</span>{/if}
					</p>
					{#if selected && selected.dimension !== 'industry' && tab === 'industry'}
						<p class="badge-row"><span class="badge">Not filtered by {GROUP_LABEL[selected.group] ?? selected.group}</span></p>
					{/if}
					<GroupBars
						label={tabLabel}
						{rows}
						{measure}
						reference={compTotals.rate}
						selected={selKey(tab)}
						onselect={(k) => (selected = k ? { dimension: tab, group: k } : null)}
						onhover={(k) => (hovered = k)}
						{baseline}
						baselineLabel="all years (2003–2024)"
					/>
					<p class="note">{tabNote}{#if baseline}{' '}Hollow circle = the all-years value; ▲▼ = change in points.{/if}</p>
				{/if}
				<p class="answer" aria-live="polite">{answer}</p>
			</div>
		</div>

		<details class="how">
			<summary>How numbers are combined</summary>
			<ul class="note">
				<li><strong>Pooled:</strong> we add up workers across the selected years, then divide once. Worker counts are an average per year.</li>
				<li><strong>“At or below”</strong> uses the federal minimum in effect that year ($2.90 in 1979, $7.25 since 2009). In 2007–09 it changed mid-year.</li>
				<li>Breakdowns by race, education and industry exist for {BREAKDOWN_START}–2024 only, which is why the timeline marks where they start. The 2024 age/sex/schedule table and the 2025 benefits data cover one year only, so they are in the story above, not here.</li>
			</ul>
		</details>
		{/if}
	</details>
</section>

<style>
	.dash {
		padding-top: 56px;
		padding-bottom: 48px;
	}
	h2 {
		font-size: var(--fs-h2);
		margin: 4px 0 10px;
	}
	.intro {
		margin: 0 0 12px;
		max-width: 60rem;
	}
	.coarse {
		display: none;
	}
	@media (hover: none) {
		.fine {
			display: none;
		}
		.coarse {
			display: inline;
		}
	}
	.questions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
		margin: 0 0 14px;
	}
	.q-label {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-2);
		margin-right: 4px;
	}
	/* question chips: the global .chip, a little larger */
	.q {
		font-size: 0.875rem;
		padding: 7px 14px 7px 8px;
		min-height: 36px;
	}
	/* the "?" is a small figure head: blue disc, like the people in the story */
	.q::before {
		content: '?';
		flex: none;
		width: 1.45em;
		height: 1.45em;
		border-radius: 50%;
		background: var(--fed);
		color: var(--on-fed);
		font-family: var(--serif);
		font-weight: 700;
		font-size: 0.75rem;
		line-height: 1.45em;
		text-align: center;
	}
	.mdef {
		margin: -4px 0 10px;
	}
	/* the reading of the current view, set like a story step: serif on a blue rule */
	.answer {
		font-family: var(--serif);
		font-size: clamp(1.1rem, 1.7vw, 1.3rem);
		line-height: 1.42;
		margin: 18px 0 0;
		padding: 2px 0 2px 18px;
		border-left: 2px solid var(--fed);
		color: var(--ink);
		text-wrap: pretty;
	}
	.nw {
		white-space: nowrap;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 18px;
		align-items: center;
		margin-bottom: 14px;
		padding: 10px 0;
		border-top: 1px solid var(--grid);
		border-bottom: 1px solid var(--grid);
	}
	.presets {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.yr {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		font-size: 0.875rem;
		align-items: center;
	}
	select {
		min-height: 32px;
		border-radius: 999px;
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--ink);
		padding: 0 8px 0 12px;
		font-variant-numeric: tabular-nums;
		cursor: pointer;
	}
	.btn.small {
		font-size: 0.8125rem;
		padding: 4px 10px;
		min-height: 32px;
	}
	.reset {
		margin-left: auto;
	}
	.reset:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.dgrid {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
		grid-template-areas: 'left right';
		gap: 28px;
		align-items: start;
	}
	.left {
		grid-area: left;
	}
	.right {
		grid-area: right;
	}
	.left,
	.right {
		min-width: 0;
	}
	.tl-note {
		margin: 6px 0 12px;
		min-height: 1.5em;
	}
	.sw {
		display: inline-block;
		width: 14px;
		height: 3px;
		vertical-align: middle;
		margin-right: 4px;
	}
	.linkbtn {
		background: none;
		border: 0;
		color: var(--link);
		text-decoration: underline;
		cursor: pointer;
		padding: 0 4px;
	}
	/* every column is wide enough for the widest number ("$2.90–$7.25" is 5.8 em of the
	   number font), so numbers never run into each other: three across, else two, else one */
	.kpis {
		--kfs: 2rem;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 5.9 * var(--kfs)), 1fr));
		gap: 12px;
		border-top: 1px solid var(--grid);
		padding-top: 10px;
	}
	.kpi {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.k {
		font-family: var(--serif);
		font-size: var(--kfs);
		font-weight: 600;
		line-height: 1.05;
		letter-spacing: -0.015em;
		color: var(--fed-deep);
		white-space: nowrap;
	}
	.l {
		font-size: 0.8125rem;
		color: var(--ink-2);
	}
	.kpi-cap {
		margin: 6px 0 0;
	}
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
		border-bottom: 2px solid var(--grid);
		margin-bottom: 10px;
	}
	.tab {
		background: none;
		border: 0;
		border-bottom: 3px solid transparent;
		margin-bottom: -2px;
		padding: 8px 12px;
		font-weight: 600;
		color: var(--ink-2);
		cursor: pointer;
		font-size: 0.9375rem;
		transition:
			color var(--dur-fast) ease,
			border-color var(--dur-fast) ease;
	}
	.tab:hover {
		color: var(--ink);
		border-bottom-color: var(--axis);
	}
	.tab[aria-pressed='true'] {
		color: var(--ink);
		border-bottom-color: var(--fed);
	}
	.mtoggle {
		margin-bottom: 10px;
	}
	.panel-yrs {
		margin: 0 0 8px;
	}
	.bigchg {
		display: block;
		margin-top: 2px;
	}
	.badge-row {
		font-size: 0.8125rem;
		color: var(--ink-2);
		margin: 0 0 8px;
	}
	.empty {
		padding: 14px 0;
	}
	.empty p {
		margin: 0 0 8px;
	}
	.how {
		margin-top: 20px;
		border-top: 1px solid var(--grid);
		padding-top: 10px;
	}
	.how summary {
		cursor: pointer;
		font-weight: 600;
		font-size: 0.9375rem;
	}
	.how ul {
		margin: 8px 0 0;
		padding-left: 18px;
	}
	.how li {
		margin-bottom: 4px;
	}
	/* phones and narrow windows: the bars and the answer come first, so the reader
	   sees them change right under the questions and presets */
	@media (max-width: 900px) {
		.dgrid {
			grid-template-columns: 1fr;
			grid-template-areas: 'right' 'left';
		}
	}
	@media (max-width: 700px) {
		.reset {
			margin-left: 0;
		}
	}
	@media (max-width: 520px) {
		.kpis {
			--kfs: 1.5rem;
		}
	}
	/* the dropdown row: an ink rule on top, like the other closing sections */
	.dash-box {
		border-top: 2px solid var(--ink);
		border-bottom: 1px solid var(--grid);
	}
	.dash-box > summary {
		list-style: none;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 16px 4px;
		color: var(--ink-2);
	}
	.dash-box > summary::-webkit-details-marker {
		display: none;
	}
	.dash-box > summary:hover {
		background: var(--surface-2);
	}
	.dash-box .sum-text {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.dash-box .sum-text h2 {
		margin: 0;
	}
	.dash-box .sum-hint {
		font-size: 0.9375rem;
	}
	.dash-box .chev {
		flex: none;
		width: 12px;
		height: 12px;
		border-right: 2px solid var(--ink);
		border-bottom: 2px solid var(--ink);
		transform: rotate(45deg);
		transition: transform 200ms ease;
		margin-right: 8px;
	}
	.dash-box[open] .chev {
		transform: rotate(-135deg);
	}
	.dash-box[open] > summary {
		margin-bottom: 8px;
	}
</style>
