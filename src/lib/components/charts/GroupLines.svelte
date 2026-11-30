<!--
  Within-group rate over time (2003–2024): % of each group's hourly-paid workers who
  were at or below the federal minimum. Emphasis design: the focus group is blue (with
  a soft area and a page-coloured casing, so it reads on top where lines cross), the
  others gray, "All hourly workers" a dashed ink line. Every line ends in a dot and a
  direct label (no legend); labels that would touch are stacked, centred on their
  lines' ends, with a leader to each end. The 2007–09 federal raises are a band with
  its own label on top, so the shared rise in every line is explained on the chart.
  The numbers the text quotes are callouts: a serif number and its group.

  Transitions (after Heer & Robertson 2007: stage complex changes, keep shared marks
  constant, never turn one group's mark into another group's mark):
  - First appearance: the lines draw on from left to right, the way time runs. The
    dashed "All hourly workers" line comes first (revealed by a sweeping clip, so it
    stays dashed), then the other groups, the focus group last. Each end label fades
    in when its line is done; the focus area and the callouts follow.
  - New groups (education <-> race in the story), in three stages:
      1. 0–300 ms: the outgoing groups' lines, labels and callouts fade out;
      2. 250–950 ms: the y-axis rescales (gridlines and tick labels slide) and the
         "All hourly workers" line, the same data in both charts, follows the scale;
      3. 850–1900 ms: the incoming groups draw on, the focus group last.
    The scale itself is tweened, so every frame is a valid chart.
  - A rider (v4.7, decoration): while the focus line draws, a little worker in a blue cart rides
    its tip, hands up, like a roller coaster up the 2009–10 hill; they are gone once it reaches
    2024. The cart reads the line's own draw-on (its stroke-dashoffset), so it never runs ahead.
  - prefers-reduced-motion: no animation.
  Narrow charts (< 460 px): only the focus group and "All workers" are labelled at the line
  ends (two lines each), a key above the plot names the gray lines, so the plot keeps the
  width. Height (280–560 from the story) sets the y-tick density; labels and callouts stack.
-->
<script>
	import * as d3 from 'd3';
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicInOut, cubicOut } from 'svelte/easing';
	import { fade } from 'svelte/transition';
	import { tip, showTip, hideTip } from '#lib/tooltip.svelte.js';
	import { fmtPct } from '#lib/format.js';

	let {
		series,
		all,
		focus = null,
		height = 300,
		title = '',
		band = { from: 2007, to: 2009.6, label: '2007–09 raises' },
		introDelay = 250, // ms before the first draw-on, so a chart that is entering is in place first
		drawOn = true, // false: appear already drawn (read once; the story passes false when the reader comes back up)
		focusYear = null, // a year pointed at in the story text: crosshair + the focus group's value
		marks = null // [{ key, year, dy?, side? }] points the text quotes; defaults per focus group below
	} = $props();
	// The numbers the story text quotes, marked on the lines (edu: no diploma in 2010; race: Black and White in 2010).
	// side 'left': the callout sits left of its point when there is room (else below it).
	const DEFAULT_MARKS = {
		'Less than HS': [{ key: 'Less than HS', year: 2010 }],
		Black: [
			{ key: 'Black', year: 2010 },
			{ key: 'White', year: 2010, side: 'left' }
		]
	};
	let markList = $derived(marks ?? DEFAULT_MARKS[focus] ?? []);
	// series: [{key, label, values:[{year, rate}]}]; all: [{year, rate}]

	const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	// appear finished: a negative animation delay puts every draw-on at its end from the first frame
	const instant = initialInstant();
	const DONE = -10000;
	// stage timings, ms
	const OUT = 300; // 1: outgoing groups fade
	const RESCALE_AT = 250; // 2: the axis rescales
	const RESCALE = 700;
	const DRAW_AT = 850; // 3: incoming groups draw on
	const STAGGER = 90;
	const DRAW = 650; // a gray line
	const DRAW_F = 900; // the focus line: last and a little slower
	let width = $state(600);
	// the legend row is gone (folded into direct labels): its height goes to the plot
	let H = $derived(height + 22);
	const m = { top: 48, bottom: 36 };
	let narrow = $derived(width < 460);
	// narrow: two labels of two lines each need ~85 px instead of 150 (the plot gets the rest)
	let ml = $derived(narrow ? 34 : 40);
	let mr = $derived(narrow ? 86 : 150);
	let gap = $derived(narrow ? 28 : 15); // end labels: px between label centres
	let iw = $derived(Math.max(10, width - ml - mr));
	let ih = $derived(H - m.top - m.bottom);
	let x = $derived(d3.scaleLinear().domain([2003, 2024]).range([0, iw]));
	// four year labels need ~140 px without touching
	let xTicks = $derived(iw < 140 ? [2003, 2010, 2024] : [2003, 2010, 2017, 2024]);

	// The set of groups shown (education or race). Marks are keyed by it, so a new set
	// gets new marks instead of reusing another group's line.
	let dim = $derived(series.map((s) => s.key).join('|'));
	let targetTop = $derived(
		d3
			.scaleLinear()
			.domain([0, d3.max(series, (s) => d3.max(s.values, (v) => v.rate))])
			.nice()
			.domain()[1]
	);
	// a tall chart (the story passes up to ~560 px) gets more gridlines
	let ticksNow = $derived(d3.scaleLinear().domain([0, targetTop]).ticks(ih > 400 ? 7 : 4));

	// The top of the y-axis is tweened, so the rescale is a real scale at every frame.
	const yTop = new Tween(initialTop(), { easing: cubicInOut });
	let y = $derived(d3.scaleLinear().domain([0, yTop.current]).range([ih, 0]));
	let line = $derived(d3.line().x((d) => x(d.year)).y((d) => y(d.rate)).curve(d3.curveMonotoneX));
	let area = $derived(d3.area().x((d) => x(d.year)).y0(ih).y1((d) => y(d.rate)).curve(d3.curveMonotoneX));
	let others = $derived(series.filter((s) => s.key !== focus));
	let focused = $derived(series.filter((s) => s.key === focus));
	const ALL = '__all';
	const valOf = (key, yr) => (key === ALL ? all : series.find((s) => s.key === key)?.values)?.find((d) => d.year === yr)?.rate;
	let allName = $derived(narrow ? 'All workers' : 'All hourly workers');

	function initialTop() {
		return targetTop;
	}
	function initialTicks() {
		return ticksNow;
	}
	function initialDim() {
		return dim;
	}
	function firstBase() {
		return instant ? DONE : introDelay + 120;
	}
	function initialInstant() {
		return reduce || !drawOn;
	}

	// ---------- staging when the set of groups changes
	let enterBase = $state(firstBase()); // delay before the newest lines start to draw
	let exitTicks = $state([]); // ticks fading out while the axis rescales
	let stayTicks = $state(new Set(initialTicks())); // ticks that were already on screen
	let lastDim = initialDim();
	let lastTicks = initialTicks();
	let tickTimer;
	$effect.pre(() => {
		const d = dim;
		const top = targetTop;
		untrack(() => {
			if (d === lastDim) {
				if (top !== yTop.target) yTop.set(top, { duration: 0 });
				return;
			}
			lastDim = d;
			const next = ticksNow;
			exitTicks = lastTicks.filter((t) => !next.includes(t));
			stayTicks = new Set(lastTicks);
			lastTicks = next;
			enterBase = reduce ? 0 : DRAW_AT;
			yTop.set(top, reduce ? { duration: 0 } : { delay: RESCALE_AT, duration: RESCALE });
			clearTimeout(tickTimer);
			tickTimer = setTimeout(
				() => {
					exitTicks = [];
					stayTicks = new Set(lastTicks);
				},
				reduce ? 0 : RESCALE_AT + RESCALE + 100
			);
		});
	});
	$effect(() => () => clearTimeout(tickTimer));
	let shownTicks = $derived([...new Set([...ticksNow, ...exitTicks])].sort((a, b) => a - b));
	let exiting = $derived(new Set(exitTicks.filter((t) => !ticksNow.includes(t))));

	// ---------- draw-on, once the chart is first on screen
	let fig = $state();
	let seen = $state(instant);
	$effect(() => {
		if (seen || !fig) return;
		const io = new IntersectionObserver(
			(entries) => {
				if (entries.some((e) => e.isIntersecting)) {
					seen = true;
					io.disconnect();
				}
			},
			{ threshold: 0.25 }
		);
		io.observe(fig);
		return () => io.disconnect();
	});
	// the dashed "All" line is revealed by a clip that sweeps left to right
	const sweep = new Tween(instant ? 1 : 0, { easing: cubicOut });
	$effect(() => {
		if (!seen) return;
		untrack(() => sweep.set(1, instant ? { duration: 0 } : { delay: introDelay, duration: 700 }));
	});
	const lineDelay = (s) => (s.key === focus ? enterBase + others.length * STAGGER + 60 : enterBase + others.indexOf(s) * STAGGER);
	// when a line (or the "All" sweep) is done: its end dot, label and callouts appear then
	const doneAt = (key) => (key === ALL ? (instant ? DONE : introDelay + 640) : lineDelay(series.find((s) => s.key === key)) + (key === focus ? DRAW_F : DRAW));

	// ---------- the rider: a worker in a cart on the tip of the focus line while it draws (the first
	// draw, and each new set of groups). It follows the CSS draw-on: drawn = 1 − stroke-dashoffset.
	let rider = $state(null); // { x, y, a } while riding
	let focusEl = $state();
	let rideRaf = 0;
	function ride() {
		cancelAnimationFrame(rideRaf);
		rider = null;
		if (reduce) return;
		const until = performance.now() + 5000;
		let started = false;
		const tick = (now) => {
			const el = focusEl;
			if (!el?.isConnected || now > until) return (rider = null);
			const f = 1 - (parseFloat(getComputedStyle(el).strokeDashoffset) || 0);
			if (f > 0.004 && f < 0.996) {
				started = true;
				const L = el.getTotalLength();
				const p = el.getPointAtLength(f * L);
				const q = el.getPointAtLength(Math.max(0, f * L - 8));
				rider = { x: p.x, y: p.y, a: (Math.atan2(p.y - q.y, p.x - q.x) * 180) / Math.PI };
			} else if (started) return (rider = null); // at 2024: off they hop
			rideRaf = requestAnimationFrame(tick);
		};
		rideRaf = requestAnimationFrame(tick);
	}
	$effect(() => {
		if (seen && !instant) untrack(ride);
	});
	let rideDim = untrack(() => dim);
	$effect(() => {
		const d = dim;
		untrack(() => {
			if (d !== rideDim && seen) ride();
			rideDim = d;
		});
	});
	$effect(() => () => cancelAnimationFrame(rideRaf));

	// ---------- end labels: labels that would touch form a stack centred on their lines'
	// ends (least squares), kept between the top of the plot and the x-axis. Rendered in a
	// fixed order, so no label node is ever moved (that would restart its fade).
	// Narrow: only the focus group and "All" get a label (lab); the gray lines keep their dots.
	let ends = $derived.by(() => {
		const items = [...series.map((s) => ({ key: s.key, v: s.values.at(-1).rate })), { key: ALL, v: all.at(-1).rate }]
			.map((it) => ({ ...it, y0: y(it.v) }))
			.sort((a, b) => a.y0 - b.y0);
		const place = (c) => (c.top = Math.max(4, Math.min(ih - (c.list.length - 1) * gap, d3.mean(c.list, (d, i) => d.y0 - i * gap))));
		const stacks = [];
		const out = new Map();
		for (const it of items) {
			out.set(it.key, { y0: it.y0, ly: it.y0 });
			if (narrow && it.key !== focus && it.key !== ALL) continue;
			let c = { list: [it] };
			place(c);
			while (stacks.length && stacks.at(-1).top + stacks.at(-1).list.length * gap > c.top) {
				c = { list: [...stacks.pop().list, ...c.list] };
				place(c);
			}
			stacks.push(c);
		}
		for (const c of stacks) c.list.forEach((d, i) => out.set(d.key, { y0: d.y0, ly: c.top + i * gap, lab: 1 }));
		return out;
	});
	// a short S-curve from a line's end to its label
	const leader = (e) => `M${iw + 5},${e.y0}C${iw + 9},${e.y0} ${iw + 8},${e.ly} ${iw + 12},${e.ly}`;

	let hover = $state(null);
	// the crosshair follows the tooltip: on touch it closes by itself (3 s) or on scroll
	let hv = $derived(tip.open ? hover : null);
	let valueText = $derived.by(() => {
		const yr = hover ?? 2024;
		return `${yr}: ` + series.map((s) => `${s.label} ${fmtPct(s.values.find((d) => d.year === yr)?.rate)}`).join(', ') + `; all hourly workers ${fmtPct(all.find((d) => d.year === yr)?.rate)}`;
	});
	// pointer move, and a tap (click) on touch screens
	function onmove(ev) {
		const r = ev.currentTarget.getBoundingClientRect();
		const yr = Math.round(x.invert(ev.clientX - r.left - ml));
		if (yr < 2003 || yr > 2024) return;
		show(yr, ev);
	}
	function show(yr, ev) {
		hover = yr;
		const rows = series
			.map((s) => ({ s, v: s.values.find((d) => d.year === yr)?.rate }))
			.sort((a, b) => b.v - a.v)
			.map(({ s, v }) => ({ label: s.label, value: fmtPct(v), color: s.key === focus ? 'var(--fed)' : 'var(--ref)' }));
		rows.push({ label: 'All hourly workers', value: fmtPct(all.find((d) => d.year === yr)?.rate), color: 'var(--ink)' });
		showTip(ev, `${yr}: % of each group at/below the federal minimum`, rows);
	}
	// arrow keys: one year; Home / End: 2003 / 2024 (as on the timeline)
	function onkey(ev) {
		const d = { ArrowLeft: -1, ArrowRight: 1, Home: -99, End: 99 }[ev.key];
		if (!d) return;
		ev.preventDefault();
		show(Math.min(2024, Math.max(2003, (hover ?? 2024) + d)), ev);
	}
	function leave() {
		hover = null;
		hideTip();
	}
	const uid = $props.id();
</script>

<figure bind:clientWidth={width} bind:this={fig} class:seen>
	<!-- narrow: the gray lines have no end labels; this key names them -->
	{#if narrow}<p class="nk" aria-hidden="true">Gray lines: the other groups (tap the chart to read them)</p>{/if}
	<!-- a year slider: its name says what it reads, so it is not confused with the timeline's -->
	<svg
		{width}
		height={H}
		role="slider"
		tabindex="0"
		aria-label="Year to read on the group lines: {title}. Arrow keys change the year."
		aria-valuemin="2003"
		aria-valuemax="2024"
		aria-valuenow={hover ?? 2024}
		aria-valuetext={valueText}
		onpointermove={onmove}
		onclick={onmove}
		onpointerleave={leave}
		onkeydown={onkey}
		onblur={leave}
	>
		<defs>
			<!-- the y-axis may slide ticks past the top while it rescales: clip them there
			     (only there: the bottom edge leaves room for the whole "0%" label) -->
			<clipPath id="{uid}-y"><rect x={-ml} y="-8" width={iw + ml + 2} height={ih + 18} /></clipPath>
			<clipPath id="{uid}-sweep"><rect x="-4" y="-12" width={Math.max(0, (iw + 8) * sweep.current)} height={ih + 24} /></clipPath>
			<linearGradient id="{uid}-g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--fed)" stop-opacity="0.2" /><stop offset="1" stop-color="var(--fed)" stop-opacity="0" /></linearGradient>
		</defs>
		<g transform="translate({ml},{m.top})">
			<text class="axis-title" x={2 - ml} y={13 - m.top}>{narrow ? '% of each group at/below federal minimum' : '% of each group’s hourly workers at or below the federal minimum'}</text>
			<text class="axis-title" x={iw} y={ih + 32} text-anchor="end">Year</text>
			{#if band}
				{@const bx = x(band.from)}
				{@const bw = Math.max(0, x(band.to) - bx)}
				<!-- the raises: a band that rises above the plot, its label on top -->
				<rect x={bx} width={bw} y="-6" height={ih + 6} fill="var(--ink)" fill-opacity="0.055" />
				<line x1={bx} x2={bx + bw} y1="-6" y2="-6" stroke="var(--ref-2)" stroke-width="1.5" />
				<text class="band-t" x={bx + bw / 2} y="-11" text-anchor="middle">{band.label}</text>
			{/if}
			<g clip-path="url(#{uid}-y)">
				{#each shownTicks as t (t)}
					<g class="ytick" class:exit={exiting.has(t)} class:enter={!stayTicks.has(t) && !exiting.has(t)}>
						<line x1="0" x2={iw} y1={y(t)} y2={y(t)} />
						<text x="-8" y={y(t)} dy="0.32em" text-anchor="end">{t}%</text>
					</g>
				{/each}
			</g>
			<g class="axis">
				<line x1="0" x2={iw} y1={ih} y2={ih} />
				{#each xTicks as t}<text x={x(t)} y={ih + 18} text-anchor={t === 2024 ? 'end' : t === 2003 ? 'start' : 'middle'}>{t}</text>{/each}
			</g>
			{#each focused as s (dim + ':' + s.key)}
				<path class="end area" d={area(s.values)} fill="url(#{uid}-g)" style:--d="{doneAt(s.key) - 250}ms" out:fade={{ duration: reduce ? 0 : OUT }} />
			{/each}
			{#each others as s (dim + ':' + s.key)}
				<path class="gl" data-mark pathLength="1" d={line(s.values)} fill="none" stroke="var(--ref)" stroke-width="1.75" style:--d="{lineDelay(s)}ms" out:fade={{ duration: reduce ? 0 : OUT }} />
			{/each}
			<path class="all-line" data-mark d={line(all)} clip-path="url(#{uid}-sweep)" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 3" />
			{#each focused as s (dim + ':' + s.key)}
				<g out:fade={{ duration: reduce ? 0 : OUT }}>
					<path class="gl focus casing" pathLength="1" d={line(s.values)} fill="none" stroke="var(--page)" stroke-width="6" style:--d="{lineDelay(s)}ms" />
					<path class="gl focus" data-mark data-focus pathLength="1" d={line(s.values)} fill="none" stroke="var(--fed)" stroke-width="3" style:--d="{lineDelay(s)}ms" bind:this={focusEl} />
				</g>
			{/each}
			{#if rider}
				<!-- the rider: a cart on the line, the worker in it with both hands up -->
				<g class="rider" transform="translate({rider.x},{rider.y}) rotate({rider.a}) scale(1.4)" aria-hidden="true">
					<path class="arms" d="M-2.2,-8.4L-4.6,-13.6M2.2,-8.4L4.4,-13.8" />
					<path class="body" d="M-2.6,-4.6Q-2.8,-10 0,-10Q2.8,-10 2.6,-4.6Z" />
					<circle class="body" cx="0" cy="-12.6" r="2.5" />
					<path class="cap" d="M-2.4,-13.2Q-2.4,-15.6 0,-15.6Q2.4,-15.6 2.4,-13.2ZM2.3,-13.4H4.3" />
					<path class="cart" d="M-7,-6.2H7L6,-1.4H-6Z" />
					<circle class="wheel" cx="-3.8" cy="-0.6" r="1.5" />
					<circle class="wheel" cx="3.8" cy="-0.6" r="1.5" />
				</g>
			{/if}
			<!-- end dots, leaders and labels -->
			{#each [...series, { key: ALL }] as s (s.key === ALL ? ALL : dim + ':' + s.key)}
				{@const e = ends.get(s.key)}
				{@const f = s.key === focus}
				{@const v = s.key === ALL ? all.at(-1).rate : s.values.at(-1).rate}
				<g class="end" class:f class:all={s.key === ALL} style:--d="{doneAt(s.key) - 120}ms" out:fade={{ duration: reduce ? 0 : OUT }}>
					{#if e.lab && Math.abs(e.ly - e.y0) > 1.5}<path class="leader" d={leader(e)} />{/if}
					<circle data-mark data-focus={f || null} cx={iw} cy={e.y0} r={f ? 4 : 2.75} fill={f ? 'var(--fed)' : s.key === ALL ? 'var(--ink)' : 'var(--ref-2)'} stroke={f ? 'var(--page)' : 'none'} stroke-width="2" />
					<!-- narrow: name and value on two lines, centred on the label's place -->
					{#if e.lab}<text class="lbl" x={iw + 15} y="0" dy={narrow ? '-0.25em' : '0.32em'} style:transform="translateY({e.ly}px)"
							>{s.key === ALL ? allName : s.label} <tspan class="vl" x={narrow ? iw + 15 : null} dy={narrow ? '1.15em' : null}>{fmtPct(v)}</tspan></text
						>{/if}
				</g>
			{/each}
			<!-- callouts: the numbers the text quotes -->
			{#each markList as mk (dim + ':' + mk.key + ':' + mk.year)}
				{@const v = valOf(mk.key, mk.year)}
				{#if v != null}
					{@const f = mk.key === focus}
					{@const name = mk.key === ALL ? allName : series.find((q) => q.key === mk.key)?.label}
					{@const left = mk.side && x(mk.year) > 150}
					{@const dy = left ? 5 : (mk.dy ?? (mk.side ? 24 : -11))}
					<g class="end mark" class:f style:--d="{doneAt(mk.key)}ms" style:transform="translate({x(mk.year)}px, {y(v)}px)" out:fade={{ duration: reduce ? 0 : OUT }}>
						<circle data-mark data-focus={f || null} r={f ? 5 : 4} fill={f ? 'var(--fed)' : 'var(--ref-2)'} stroke="var(--page)" stroke-width="2" />
						<text x={left ? -11 : 10} y={y(v) + dy < 16 ? 5 : dy} text-anchor={left ? 'end' : null}
							><tspan class="mk-n">{fmtPct(v, 1)}</tspan> {name}, {mk.year}</text
						>
					</g>
				{/if}
			{/each}
			{#if hv ?? focusYear}
				{@const yr = hv ?? focusYear}
				{@const fv = focused[0]?.values.find((d) => d.year === yr)?.rate}
				<line class="cross" x1={x(yr)} x2={x(yr)} y1="0" y2={ih} stroke="var(--ink-2)" stroke-opacity="0.6" />
				{#if hv == null && fv != null}
					<circle class="focus-dot" cx={x(yr)} cy={y(fv)} r="5" fill="var(--fed)" stroke="var(--page)" stroke-width="2" />
					<!-- the years the text points at (2010, 2024) are labelled by a callout or an end label: a halo marks the point -->
					<circle class="focus-halo" cx={x(yr)} cy={y(fv)} r="12" fill="none" stroke="var(--fed)" stroke-width="2" />
				{/if}
			{/if}
		</g>
	</svg>
</figure>

<style>
	figure {
		margin: 0;
	}
	svg {
		display: block;
		overflow: visible;
	}
	/* a mouse press focuses the chart (it is a year slider), and the browser draws its own ring on a
	   focused svg whatever focused it: the ring is for keyboards only */
	svg:focus:not(:focus-visible) {
		outline: none;
	}
	/* narrow: the key for the gray lines, which have no end labels there */
	.nk {
		margin: 0 0 2px;
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	/* the raises: a soft band, a cap and a small-caps label on top */
	.band-t {
		font-size: 10.5px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		fill: var(--muted);
	}
	/* y-axis: gridlines and tick labels; they slide with the tweened scale */
	.ytick line {
		stroke: var(--grid);
	}
	.ytick text {
		fill: var(--muted);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}
	/* old ticks fade while they slide away, new ones fade in while they slide into
	   place, so the rescale itself is visible (stage 2) */
	.ytick {
		transition: opacity 300ms ease;
	}
	.ytick.exit {
		opacity: 0;
		transition: opacity 450ms ease 250ms;
	}
	.ytick.enter {
		animation: fadein 450ms ease 300ms both;
	}
	/* the focus group: a soft area under it, and a casing in the page colour so it
	   reads on top where it crosses other lines */
	/* draw-on: hidden until the chart has been seen, then drawn left to right */
	.gl {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
	}
	.seen .gl {
		animation: drawon 650ms cubic-bezier(0.45, 0, 0.25, 1) var(--d, 0ms) both;
	}
	.seen .gl.focus {
		animation-duration: 900ms;
	}
	/* the rider on the focus line's tip */
	.rider {
		pointer-events: none;
	}
	.rider :is(path, circle) {
		stroke: var(--ink);
		stroke-width: 1.2;
		vector-effect: non-scaling-stroke;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.rider .arms {
		fill: none;
	}
	.rider .body,
	.rider .wheel {
		fill: var(--page);
	}
	.rider .cart,
	.rider .cap {
		fill: var(--fed);
	}
	@media (forced-colors: active) {
		.rider {
			display: none;
		}
	}
	/* end dots, leaders, labels: appear when their line is done */
	.end {
		opacity: 0;
	}
	.seen .end {
		animation: fadein 400ms ease var(--d, 0ms) both;
	}
	.leader {
		fill: none;
		stroke: var(--ref);
		transition: d 300ms ease;
	}
	.all .leader {
		stroke: var(--ink-2);
		stroke-dasharray: 2 2;
	}
	.lbl {
		font-size: 12px;
		fill: var(--ink-2);
		transition: transform 300ms ease;
	}
	.vl {
		font-variant-numeric: tabular-nums;
		fill: var(--ink);
	}
	.all .lbl {
		font-style: italic;
	}
	.f .lbl {
		font-size: 12.5px;
		font-weight: 700;
		fill: var(--fed-deep);
	}
	/* callouts: a serif number, then the group and year */
	.mark text {
		paint-order: stroke;
		stroke: var(--page);
		stroke-width: 4px;
		stroke-linejoin: round;
		font-size: 11.5px;
		font-weight: 600;
		fill: var(--ink-2);
	}
	.mk-n {
		font-family: var(--serif);
		font-size: 17px;
		font-weight: 600;
		fill: var(--ink-2);
		font-variant-numeric: tabular-nums;
	}
	.f .mk-n {
		fill: var(--fed-deep);
	}
	/* pointed at from the text */
	.focus-halo {
		opacity: 0.6;
		transform-box: fill-box;
		transform-origin: center;
		animation: pop 650ms ease-out both;
	}
	@keyframes drawon {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes fadein {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.35);
		}
	}
	@media (forced-colors: active) {
		.area,
		.casing {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.gl {
			stroke-dasharray: none;
			stroke-dashoffset: 0;
		}
		.seen .gl,
		.seen .end,
		.focus-halo,
		.ytick.enter {
			animation: none;
		}
		.end {
			opacity: 1;
		}
		.lbl,
		.leader,
		.ytick {
			transition: none;
		}
	}
</style>
