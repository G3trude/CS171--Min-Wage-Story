<!--
  One "if they were 100 people" grid: 100 figures in a 10 × 10 grid (a small gap after
  every five columns and rows, so the reader can count in fives), coloured by group in
  reading order (the group in focus first, in blue; a remainder such as "Not identified"
  is outlined). Each figure is 1 in 100 of the population named in the header, so the
  reader counts people instead of comparing lengths (icon arrays: Galesic, Garcia-Retamero
  & Gigerenzer 2009; pictographs that encode the data: Haroz, Kosara & Franconeri 2015).
  Each figure is ONE path (#lib/figure.js); PeopleStory paints it from --c.

  A new grouping (the same population sorted by another table): every figure turns over
  in its seat, in reading order, and shows its new colour at mid-turn. All of them turn,
  not only those whose colour changes: the grid is dealt again from its own one-way table,
  so a figure is never a person who carries an age into the next grouping
  (storyData.toHundred). Nothing moves between seats. The big number and its phrase step
  out together and come back together, so a number never stands next to another label.

  `ghost` (counted grid only): the comparison, drawn as a dashed line where the blue would
  end if those counted matched all hourly workers, with "+53 figures beyond it" under the
  grid. It fades out while the figures turn and comes back at the new place. (Removed in
  v4.6 as a third telling; back in v4.11 at the team's request: it makes the difference
  between the two grids explicit.)

  Build-in (first time on screen): empty seats fade in, then turn over to show their
  colours while the big number counts up (the only time it counts). The comparison grid
  (not `subject`) rains in instead: each seat drops into place with a small bounce, in
  reading order. Off under reduced motion and when `build` is false (read once, at mount).
  A re-sort turns every figure over with a small hop (v4.7), like a crowd counting off.
  Poured (v4.10): when the waitress pours the counts into this grid (Story.svelte sets
  svg[data-flow], where her stream lands), the empty seats wait in grey and fill as the
  water reaches them, nearest first (#lib/flow.js), each with a small bob instead of a turn.

  Timers and event handlers read plain copies, never $derived values: those may belong to
  a frame that is already leaving (Svelte's "derived_inert" warning).

  Test hook: data-settled on the figure is "false" while a build or a re-sort runs.
-->
<script>
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicOut, linear } from 'svelte/easing';
	import { showTip, hideTip } from '#lib/tooltip.svelte.js';
	import { fmtPct } from '#lib/format.js';
	import { FIGURE } from '#lib/figure.js';
	import { flowRanks, FLOW_STEP, SEAT_C } from '#lib/flow.js';

	let {
		groups, // [{ key, label, focus, outline, n, exact, color }]: n adds to 100, focus first
		header = '',
		perFigure = '',
		of = 'of this group', // tooltip: "43.1% of those counted"
		phrase = '', // next to the big number: "43 of 100 are ages 16 to 24"
		ghost = null, // figures of 100 in the comparison population (the dashed line), or null
		ghostOf = '', // "all hourly workers"
		more = '', // "more than twice their share" (from the exact shares), or ''
		lag = 0, // a re-sort starts this much later (the comparison follows the subject)
		build = true,
		buildDelay = 250,
		subject = false // the grid the story is about (stronger header)
	} = $props();

	const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const N = 100;
	const COLS = 10;
	const G = 3; // gap between blocks of five
	const px = (c) => c * 10 + (c >= 5 ? G : 0);
	const py = (r) => r * 11.5 + (r >= 5 ? G : 0);
	const W = px(9) + 10;
	const H = py(9) + 11.5;
	const FLIP = 280; // one figure turning over
	const STEP = 6; // reading-order stagger

	// the dashed line runs through the free space between figures (head top 0.65, body 1.7–8.3 × to 10.6)
	const yb = (j) => (j <= 0 ? -0.8 : j >= 10 ? H + 0.4 : (py(j - 1) + 10.6 + py(j) + 0.65) / 2);
	const xb = (c) => (px(c - 1) + 8.3 + px(c) + 1.7) / 2;
	function ghostPath(k) {
		const r = Math.floor(k / COLS);
		const c = k % COLS;
		return c ? `M-2 ${yb(r + 1)}H${xb(c)}V${yb(r)}H${W + 2}` : `M-2 ${yb(r)}H${W + 2}`;
	}

	// group of every seat, in reading order
	let seats = $derived.by(() => {
		const out = [];
		for (const g of groups) for (let k = 0; k < g.n; k++) out.push(g);
		while (out.length < N) out.push(groups.at(-1)); // never short (n adds to 100)
		return out.slice(0, N);
	});
	let focus = $derived(groups.find((g) => g.focus) ?? groups[0]);
	const gapOf = (gh, f, m) => (gh > 0 && gh < N ? { at: gh, diff: f - gh, more: m } : null);

	let svgEl = $state();
	let delays = $state(new Array(N).fill(0)); // when each seat shows its new colour (ms)
	let colored = $state(true);
	let settled = $state(true);
	let phase = $state('static'); // 'static' | 'armed' | 'go'
	let shown = $state(untrack(() => gapOf(ghost, focus.n, more))); // the comparison as drawn
	let ghostOn = $state(true);
	let said = $state(untrack(() => phrase)); // the phrase as shown: it changes with its number
	let dip = $state(false); // number + phrase are out while they change
	const count = new Tween(0, { duration: 0 });
	// plain copies for timers and the tooltip (updated by the effect below)
	let target = 0;
	let live = untrack(() => groups);

	let timers = [];
	const later = (ms, fn) => timers.push(setTimeout(fn, ms));
	const clearLater = () => (timers.forEach(clearTimeout), (timers = []));
	let settleTimer;
	function busy(ms) {
		settled = false;
		clearTimeout(settleTimer);
		settleTimer = setTimeout(() => (settled = true), ms);
	}
	// every seat turns over in reading order; its colour switches at mid-turn (CSS --d).
	// The keyframes carry the seat's translate: a CSS transform replaces the attribute. A re-sort
	// also hops each figure up as it turns (the CSS `translate`, which adds to the transform);
	// the build does not (the rain-in owns `translate` then). Poured (`rank`, the flow order):
	// each seat fills when the water reaches it, with a small bob instead of a turn.
	function wave(start, hop = false, rank = null) {
		const at = (i) => start + (rank ? rank[i] * FLOW_STEP : i * STEP);
		delays = Array.from({ length: N }, (_, i) => at(i) + FLIP / 2);
		svgEl?.querySelectorAll('.fig').forEach((el, i) => {
			const t = `translate(${px(i % COLS)}px,${py(Math.floor(i / COLS))}px)`;
			const k = rank ? { transform: [t + 'scale(1)', t + 'scale(1.3)', t + 'scale(1)'] } : { transform: [t + 'scaleX(1)', t + 'scaleX(.06)', t + 'scaleX(1)'] };
			if (hop) k.translate = ['0 0', '0 -5px', '0 0'];
			el.animate?.(k, { duration: FLIP, delay: at(i), easing: 'ease-in-out' });
		});
		return (rank ? start + (N - 1) * FLOW_STEP : start + N * STEP) + FLIP;
	}
	// the flow order when the waitress pours into this grid (svg[data-flow]: where her stream lands)
	function poured() {
		const o = svgEl?.dataset.flow?.split(' ').map(Number);
		if (o?.length !== 2 || !o.every(Number.isFinite)) return null;
		return flowRanks(o, Array.from({ length: N }, (_, i) => [px(i % COLS) + SEAT_C[0], py(Math.floor(i / COLS)) + SEAT_C[1]]));
	}

	// ---------- re-sort
	let lastKeys = null;
	$effect.pre(() => {
		const keys = seats.map((g) => g.key).join();
		const next = gapOf(ghost, focus.n, more);
		const n = focus.n;
		const p = phrase;
		live = groups;
		untrack(() => {
			target = n;
			if (lastKeys === null || keys === lastKeys || reduce || phase === 'armed') {
				lastKeys = keys;
				count.set(n, { duration: 0 });
				said = p;
				shown = next;
				return;
			}
			lastKeys = keys;
			clearLater(); // a re-sort that overtakes the last one: its line comes back only once
			ghostOn = false;
			dip = true;
			later(lag + 140, () => {
				count.set(n, { duration: 0 });
				said = p;
				dip = false;
			});
			const end = wave(lag, true);
			later(end + 40, () => {
				shown = next;
				ghostOn = true;
			});
			busy(end + 400);
		});
	});

	// ---------- build-in
	$effect(() => {
		if (!svgEl || typeof IntersectionObserver === 'undefined' || reduce) return;
		const [play, wait] = untrack(() => [build, buildDelay]);
		if (!play) return;
		phase = 'armed';
		colored = false;
		ghostOn = false;
		untrack(() => count.set(0, { duration: 0 }));
		const io = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) return;
				io.disconnect();
				settled = false;
				later(wait, () => {
					phase = 'go';
					const rank = poured();
					const end = wave(220, false, rank);
					colored = true;
					// counts as the lockup fades in; poured, as the seats fill
					if (rank) count.set(target, { delay: 220 + FLIP / 2, duration: (N - 1) * FLOW_STEP, easing: linear });
					else count.set(target, { duration: end, easing: cubicOut });
					later(end + 40, () => (ghostOn = true)); // the dashed line follows
					busy(end + 400);
				});
			},
			{ threshold: 0.2 }
		);
		io.observe(svgEl);
		return () => {
			io.disconnect();
			clearLater();
		};
	});
	$effect(() => () => (clearTimeout(settleTimer), clearLater()));

	function tip(e) {
		const k = e.target.closest?.('[data-k]')?.dataset.k;
		const g = live.find((q) => String(q.key) === k);
		if (!g) return hideTip();
		showTip(e, g.label, [
			{ label: of, value: fmtPct(g.exact), color: g.outline ? null : g.color },
			{ label: 'figures in this grid', value: `${g.n} of 100` }
		]);
	}
	let label = $derived(`${header}, as 100 figures: ${groups.map((g) => `${g.n} ${g.label.toLowerCase()}`).join(', ')}.`);
</script>

<div class="pg" class:subject class:rain={!subject} class:armed={phase === 'armed'} class:go={phase === 'go'} class:off={!ghostOn} class:dip data-settled={phase === 'armed' ? null : String(settled)}>
	{#if header}<p class="hd">{header}</p>{/if}
	{#if phrase}
		<p class="num-line"><b class="big tnum">{Math.round(count.current)}</b><span>of 100 {said}</span></p>
	{/if}
	<svg class="grid" bind:this={svgEl} viewBox="-2 -1 {W + 4} {H + 2}" role="img" aria-label={label} onpointermove={tip} onpointerleave={hideTip}>
		{#each seats as g, i (i)}
			<path
				class="fig"
				d={FIGURE}
				transform="translate({px(i % COLS)} {py(Math.floor(i / COLS))})"
				data-mark
				data-fig
				data-k={g.key}
				data-focus={g.focus && colored ? '' : null}
				data-outline={g.outline && colored ? '' : null}
				style:--c={colored ? g.color : 'var(--grid)'}
				style:--i={i}
				style:--d="{delays[i]}ms"
			/>
		{/each}
		{#if shown}<path class="ghost" d={ghostPath(shown.at)} />{/if}
	</svg>
	{#if perFigure}<p class="per">{perFigure}</p>{/if}
	{#if shown}
		<p class="gap"><i aria-hidden="true"></i>Where {shown.at} would end, as among {ghostOf}<br /><b class="tnum">{shown.diff > 0 ? '+' : ''}{shown.diff}</b> figures beyond it{shown.more ? `: ${shown.more}` : ''}</p>
	{/if}
</div>

<style>
	.pg {
		min-width: 0;
	}
	.grid {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}
	/* in the sticky panel the grid also fits the screen height (Story.svelte's .graphic) */
	:global(.graphic) .grid {
		width: min(100%, max(190px, (100vh - 520px) * 0.89));
	}
	.fig {
		transform-box: fill-box;
		transform-origin: center;
		transition:
			fill 1ms linear var(--d),
			stroke 1ms linear var(--d);
	}
	.fig:hover {
		opacity: 0.7;
	}
	.ghost {
		fill: none;
		stroke: var(--ink);
		stroke-width: 1.5px;
		stroke-dasharray: 3 2.5;
		vector-effect: non-scaling-stroke;
	}
	/* the comparison steps aside while the figures turn, then comes back at its new place;
	   the number and its phrase leave and return together */
	.ghost,
	.gap {
		transition: opacity 320ms ease;
	}
	.num-line {
		transition: opacity 200ms ease;
	}
	.off .ghost,
	.off .gap,
	.dip .num-line {
		opacity: 0;
		transition-duration: 120ms;
	}
	/* build-in: empty seats fade in, in reading order, then turn over. Figures fade by fill and
	   stroke opacity, never `opacity` (that paints each of the 100 on a layer of its own) */
	.armed .fig,
	.armed .num-line {
		opacity: 0;
	}
	.go .fig {
		animation: pg-in 220ms ease-out backwards;
		animation-delay: calc(var(--i) * 4ms);
	}
	/* poured (Story.svelte's waitress sets data-flow): the empty grid waits in grey for the water */
	.armed .grid:global([data-flow]) .fig {
		opacity: 1;
	}
	.go .grid:global([data-flow]) .fig {
		animation: none;
	}
	@keyframes pg-in {
		from {
			fill-opacity: 0;
			stroke-opacity: 0;
		}
	}
	/* the comparison grid rains in: each seat drops three rows into place, with a small bounce */
	.rain.go .fig {
		animation: pg-rain 560ms cubic-bezier(0.3, 1.4, 0.55, 1) backwards;
		animation-delay: calc(var(--i) * 5ms);
	}
	@keyframes pg-rain {
		from {
			fill-opacity: 0;
			stroke-opacity: 0;
			translate: 0 -34px;
		}
		35% {
			fill-opacity: 1;
			stroke-opacity: 1;
		}
	}
	.per,
	.gap {
		margin: 6px 0 0;
		font-size: 0.75rem;
		color: var(--ink-2);
		line-height: 1.4;
	}
	.gap i {
		display: inline-block;
		width: 16px;
		margin-right: 6px;
		vertical-align: 3px;
		border-top: 1.5px dashed var(--ink);
	}
	.gap b {
		font-family: var(--serif);
		font-size: 1.25rem;
		font-weight: 600;
		color: var(--fed-deep);
		margin-right: 2px;
	}
	/* short laptop screens (the sticky panel): smaller figures, so every grouping fits
	   (PeopleStory hides the caption there); narrower screens wrap more text, so less room */
	@media (max-height: 760px) {
		:global(.graphic) .grid {
			width: min(100%, max(140px, min((100vh - 450px) * 0.89, 14vw)));
		}
	}
	/* the stacked panel (side panels, tablets): the panel's height (--panel, Story.svelte) sets the size */
	:global(.stacked .graphic) .grid {
		width: min(100%, max(130px, (var(--panel) - 340px - max(0px, 760px - 100vw) * 0.6) * 0.89));
	}
	/* under reduced motion nothing builds or turns: no animation or transition starts */
</style>
