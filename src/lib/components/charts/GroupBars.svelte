<!--
  Horizontal bars for one breakdown (race, education or industry) in the dashboard.
  Each bar is a <button>: hover previews the group on the timeline, click / Enter /
  Space pins it (linking). Selection is shown three ways: the bar in --trace green
  (the colour of its line on the timeline), bold label + check mark, others dimmed. When the reader has narrowed the years, a
  hollow circle marks each group's all-years value and ▲/▼ says how far it moved.
  An axis with ticks and a title sits under the bars. Names (report 5.3): "rate" = % of a
  group's own hourly workers, "share" = % of those counted (everyone at or below).
  When the panel is narrow for its text size (large text on a phone), each label sits
  above its bar (container query), so the bars keep their length.
-->
<script>
	import * as d3 from 'd3';
	import { showTip, hideTip } from '#lib/tooltip.svelte.js';
	import { fmtPct, fmtWorkers } from '#lib/format.js';

	let {
		rows, // [{key, label, rate, share, hourlyShare, avgAtOrBelow}]
		measure, // 'rate' | 'share'
		reference = null, // number: all-workers rate (rate mode only)
		selected = null, // key
		onselect = () => {},
		onhover = () => {},
		label = '',
		baseline = null, // Map key -> all-years value of `measure`
		baselineLabel = 'all years'
	} = $props();

	let vmax = $derived.by(() => {
		const vals = rows.map((r) => r[measure]);
		if (baseline) vals.push(...rows.map((r) => baseline.get(r.key) ?? 0));
		return Math.max(1, d3.max(vals)) * 1.08;
	});
	let pct = (v) => Math.max(0.5, (100 * v) / vmax);
	let ticks = $derived(d3.scaleLinear().domain([0, vmax]).ticks(4).filter((t) => t <= vmax));
	let axisTitle = $derived(measure === 'rate' ? 'Rate: % of the group’s hourly workers at or below the federal minimum' : 'Share of those counted: % of all workers at or below the federal minimum');

	function tip(ev, r) {
		const rowsT = [
			{ label: 'rate: of the group’s hourly workers', value: fmtPct(r.rate), color: measure === 'rate' ? 'var(--fed)' : undefined },
			{ label: 'share of those counted', value: fmtPct(r.share), color: measure === 'share' ? 'var(--fed)' : undefined },
			{ label: 'of all hourly workers', value: fmtPct(r.hourlyShare) },
			{ label: 'counted, average per year', value: fmtWorkers(r.avgAtOrBelow) }
		];
		if (baseline) rowsT.push({ label: `${baselineLabel}`, value: fmtPct(baseline.get(r.key)) });
		rowsT.push({ label: selected === r.key ? 'Click again to clear' : 'Click to keep this group on the timeline', value: '' });
		showTip(ev, r.label, rowsT);
	}
	function delta(r) {
		if (!baseline) return null;
		const d = r[measure] - baseline.get(r.key);
		return Math.abs(d) < 0.05 ? null : d;
	}
	// The value label sits just past the bar, or past the all-years circle when the
	// circle is at or beyond the bar's end, so the circle never covers the number.
	function labelLeft(r) {
		const v = pct(r[measure]);
		const b = baseline ? pct(baseline.get(r.key)) : -Infinity;
		return b > v - 3 ? `calc(${b}% + 11px)` : `calc(${v}% + 6px)`;
	}
</script>

<div class="gb" role="group" aria-label={label}>
	{#if reference != null && measure === 'rate'}
		<div class="refrow" aria-hidden="true">
			<span></span>
			<span class="track"><span class="reflab" style:left="{pct(reference)}%" style:transform="translateX(-{pct(reference)}%)">All hourly workers {fmtPct(reference)}</span></span>
		</div>
	{/if}
	{#each rows as r (r.key)}
		{@const d = delta(r)}
		<button
			class="row"
			class:sel={selected === r.key}
			class:dim={selected && selected !== r.key}
			aria-pressed={selected === r.key}
			aria-label="{r.label}: {measure === 'rate' ? fmtPct(r.rate) + ' of the group’s hourly workers at or below the federal minimum (rate)' : fmtPct(r.share) + ' of those counted (share)'}{baseline ? `, ${baselineLabel} ${fmtPct(baseline.get(r.key))}` : ''}. {selected === r.key ? 'Selected; press to clear.' : 'Press to keep this group on the timeline.'}"
			onclick={() => onselect(selected === r.key ? null : r.key)}
			onpointerenter={() => onhover(r.key)}
			onpointermove={(e) => tip(e, r)}
			onpointerleave={() => {
				hideTip();
				onhover(null);
			}}
			onfocus={(e) => {
				tip(e, r);
				onhover(r.key);
			}}
			onblur={() => {
				hideTip();
				onhover(null);
			}}
		>
			<span class="lab">{#if selected === r.key}<span class="check" aria-hidden="true">✓</span>{/if}{r.label}</span>
			<span class="track">
				<span class="bar anim" data-mark data-focus={selected === r.key ? true : undefined} style:width="{pct(r[measure])}%"></span>
				<span class="val" style:left={labelLeft(r)}>{fmtPct(r[measure])}{#if d != null}<span class="delta" class:up={d > 0} class:down={d < 0} aria-hidden="true">{d > 0 ? '▲' : '▼'}{Math.abs(d).toFixed(1)}</span>{/if}</span>
				{#if baseline}<span class="base anim" style:left="{pct(baseline.get(r.key))}%" title="{baselineLabel}: {fmtPct(baseline.get(r.key))}"></span>{/if}
				{#if reference != null && measure === 'rate'}<span class="reftick" style:left="{pct(reference)}%"></span>{/if}
			</span>
		</button>
	{/each}
	<div class="axisblock" aria-hidden="true">
		<span></span>
		<div class="axis-in">
			<div class="haxis">{#each ticks as t}<span class="tick" class:first={t === 0} style:left="{pct(t)}%">{t}%</span>{/each}</div>
			<p class="haxis-title">{axisTitle}</p>
		</div>
	</div>
</div>

<style>
	.gb {
		--lab: 11rem;
		container-type: inline-size;
	}
	.refrow,
	.row,
	.axisblock {
		display: grid;
		grid-template-columns: var(--lab) 1fr;
		align-items: center;
		gap: 8px;
		width: 100%;
	}
	.refrow {
		height: 18px;
		font-size: 0.75rem;
		padding: 0 5px;
	}
	.axisblock {
		padding: 0 5px;
		margin-top: 4px;
	}
	/* narrow for its text size (e.g. 200% text on a phone): labels above the bars */
	@container (max-width: 15em) {
		.refrow,
		.row,
		.axisblock {
			grid-template-columns: 1fr;
		}
		.refrow > :first-child,
		.axisblock > :first-child {
			display: none;
		}
		/* the "All hourly workers" key starts at the left; the ticks in the bars mark the value */
		.reflab {
			left: 0 !important;
			transform: none !important;
		}
	}
	.axis-in {
		margin-right: 5.5rem;
		min-width: 0;
	}
	/* the title may use the room kept for the values */
	.haxis-title {
		margin-right: -5.5rem;
	}
	.row {
		background: none;
		border: 1px solid transparent;
		border-radius: 6px;
		padding: 4px 4px;
		min-height: 34px;
		cursor: pointer;
		color: var(--ink);
		text-align: left;
		transition: background-color var(--dur-fast) ease;
	}
	.row:hover,
	.row:hover .val {
		background: var(--surface-2);
	}
	/* pinned: a green rule and a green bar, the colour of its trace on the timeline */
	.row.sel {
		border-radius: 0 6px 6px 0;
		box-shadow: inset 3px 0 0 var(--trace);
	}
	.row.sel .bar {
		background: var(--trace);
	}
	/* a pinned group dims the other bars, not their text (which must stay readable) */
	.row.dim .bar {
		opacity: 0.35;
	}
	.row.dim .lab,
	.row.dim .val {
		color: var(--ink-2);
	}
	.lab {
		font-size: 0.8125rem;
		line-height: 1.25;
	}
	.sel .lab {
		font-weight: 700;
	}
	.check {
		margin-right: 4px;
	}
	.track {
		position: relative;
		display: flex;
		align-items: center;
		margin-right: 5.5rem; /* room for the value and its ▲▼ change */
		min-height: 18px;
	}
	.bar {
		flex: none; /* never squeezed by its label: length must match the value */
		display: block;
		height: 16px;
		background: var(--fed);
		border-radius: 0 3px 3px 0;
		transition:
			width var(--t) ease,
			opacity var(--t) ease,
			background-color var(--t) ease;
	}
	.val {
		position: absolute;
		top: 50%;
		transform: translateY(-50%);
		z-index: 1;
		background: var(--page);
		transition: left var(--t) ease;
		padding: 0 3px;
		border-radius: 3px;
		font-size: 0.8125rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.delta {
		font-size: 0.7rem;
		font-weight: 600;
		margin-left: 4px;
		color: var(--ink-2);
	}
	.base {
		position: absolute;
		top: 50%;
		width: 10px;
		height: 10px;
		margin: -5px 0 0 -5px;
		border-radius: 50%;
		border: 2px solid var(--ink);
		background: var(--surface);
		z-index: 2;
	}
	.reftick {
		position: absolute;
		top: -6px;
		bottom: -6px;
		border-left: 2px solid var(--ink-2);
	}
	.reflab {
		position: absolute;
		white-space: nowrap;
		color: var(--ink);
	}
	@media (max-width: 520px) {
		.gb {
			--lab: 8.5rem;
		}
	}
</style>
