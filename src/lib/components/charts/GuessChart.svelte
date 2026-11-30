<!--
  "Draw your guess": before the first visualization, the reader draws how they think
  the number of hourly workers paid at or below the federal minimum changed from 1979
  to 2024. The 1979 value is given; the reader drags a line to 2024 (and can redraw
  any part of it; a line that stops within two years of 2024 is carried to 2024);
  "Show me the real line" then draws the real series on top and says how close the guess
  was (no more: the story right after it explains the line, so the result does not). Works with a mouse and a finger: touch-action is none only while the
  reader can draw, so after the reveal the chart scrolls like the rest of the page.
  Keyboard users set their 2024 guess with a range input, which draws a smooth line.
  Focus: the reveal (or skip) moves focus to the result, "Draw again" to the slider.
  Nothing here is a live region (the slider has aria-valuetext; the result is focused).
  The reveal has a rider (v4.7, decoration): a little worker in a blue cart rides the tip of the
  real line while it draws, down the 45 years and over the bumps, with sparkles where it lands
  in 2024. It reads the line's own draw-on, so it never runs ahead; none under reduced motion.
  The finished guess goes into the page-only store `#lib/guess.svelte.js` (read by the
  first story chart and the takeaways); nothing is saved or sent anywhere.
  D3 computes the scales and paths; Svelte renders the marks.
-->
<script>
	import * as d3 from 'd3';
	import { tick } from 'svelte';
	import { setGuess, skipGuess, clearGuess } from '#lib/guess.svelte.js';
	import { fmtGuess, fmtDrew, roundGuess } from '#lib/guessFormat.js';

	let { data, height = 400 } = $props();
	// data: timeline rows {year, atOrBelow (thousands), pct}

	const Y_MAX = 12; // millions of workers
	const val = (d) => d.atOrBelow / 1000; // thousands -> millions
	// real values print like a guess: "6.9 million" (1979), "843,000" (2024)
	const fmtExact = (d) => fmtGuess(val(d));

	let width = $state(640);
	const m = { top: 32, right: 118, bottom: 38, left: 44 };
	let narrow = $derived(width < 520);
	let mr = $derived(narrow ? 16 : m.right);
	let innerW = $derived(Math.max(10, width - m.left - mr));
	// shorter on phones, so the buttons under the chart stay on screen
	let h = $derived(width < 520 ? 320 : height);
	let innerH = $derived(h - m.top - m.bottom);
	let x = $derived(d3.scaleLinear().domain([1979, 2024]).range([0, innerW]));
	let y = $derived(d3.scaleLinear().domain([0, Y_MAX]).range([innerH, 0]));

	let first = $derived(data[0]);
	let last = $derived(data.at(-1));
	const N = 2024 - 1979 + 1;

	// guess[i] = the reader's value for year 1979 + i (index 0 is given, never drawn)
	let guess = $state(Array(N).fill(null));
	const at = (i) => (i === 0 ? val(first) : guess[i]);
	let drawing = $state(false);
	let revealed = $state(false); // "Skip" clears the line, so revealed && !complete = skipped
	let svgEl = $state();
	let prev = null;

	let furthest = $derived.by(() => {
		let i = N - 1;
		while (i > 0 && guess[i] == null) i--;
		return i;
	});
	let started = $derived(furthest > 0);
	let complete = $derived(furthest === N - 1);

	let guessPts = $derived(guess.map((_, i) => (at(i) == null ? null : { year: 1979 + i, v: at(i) })).filter(Boolean));
	let guessPath = $derived(d3.line().x((d) => x(d.year)).y((d) => y(d.v)).curve(d3.curveMonotoneX)(guessPts));
	let realLine = $derived(d3.line().x((d) => x(d.year)).y((d) => y(val(d))).curve(d3.curveMonotoneX)(data));
	let realArea = $derived(d3.area().x((d) => x(d.year)).y0(innerH).y1((d) => y(val(d))).curve(d3.curveMonotoneX)(data));
	let lastGuess = $derived(guessPts.at(-1));

	// Comparison once revealed: the reader's 2024 value next to the real one, and the gap.
	let result = $derived.by(() => {
		if (!revealed) return null;
		const real = val(last);
		if (!complete) return { you: null, real, off: null };
		const you = guess[N - 1];
		// the difference between the numbers as printed, so the row adds up
		const shown = roundGuess(you);
		return { you, real, off: Math.round(Math.abs(shown - real) * 1000) / 1000, higher: shown > real };
	});
	// the area between the reader's line and the real one (shaded after the reveal)
	let gapArea = $derived.by(() => {
		if (!revealed || !complete) return null;
		const byYear = new Map(data.map((d) => [d.year, val(d)]));
		return d3
			.area()
			.x((d) => x(d.year))
			.y0((d) => y(byYear.get(d.year)))
			.y1((d) => y(d.v))
			.curve(d3.curveMonotoneX)(guessPts);
	});

	// Keyboard and assistive alternative: set the 2024 value, get a smooth line from 1979.
	let rangeValue = $derived(complete ? Math.round(guess[N - 1] * 10) / 10 : Math.round(val(first) * 10) / 10);
	function fromRange(ev) {
		const target = Math.max(0, Math.min(Y_MAX, +ev.currentTarget.value));
		const a = val(first);
		const next = Array(N).fill(null);
		for (let i = 1; i < N; i++) {
			const t = i / (N - 1);
			next[i] = a + (target - a) * (3 * t * t - 2 * t * t * t); // eased: flat at both ends
		}
		guess = next;
	}

	function pos(ev) {
		const r = svgEl.getBoundingClientRect();
		return [ev.clientX - r.left - m.left, ev.clientY - r.top - m.top];
	}
	function setAt(i, v) {
		if (i > 0 && i < N) guess[i] = v;
	}
	function draw(ev) {
		const [px, py] = pos(ev);
		const target = Math.max(0, Math.min(N - 1, Math.round(x.invert(px)) - 1979));
		const v = Math.max(0, Math.min(Y_MAX, y.invert(py)));
		const far = furthest;
		if (target > far) {
			// extend the line: fill every year from the last drawn point to the pointer
			const from = prev && prev.i === far ? prev.v : at(far);
			for (let i = far + 1; i <= target; i++) setAt(i, from + ((i - far) / (target - far)) * (v - from));
		} else if (prev && prev.i !== target) {
			// redraw an earlier part: fill between the previous pointer position and this one
			const [a, b] = prev.i < target ? [prev, { i: target, v }] : [{ i: target, v }, prev];
			for (let i = a.i; i <= b.i; i++) setAt(i, a.v + ((i - a.i) / (b.i - a.i)) * (b.v - a.v));
		} else setAt(target, v);
		prev = { i: target, v };
	}
	function down(ev) {
		if (revealed) return;
		drawing = true;
		prev = null;
		svgEl.setPointerCapture?.(ev.pointerId);
		draw(ev);
	}
	function move(ev) {
		if (drawing && !revealed) draw(ev);
	}
	function up() {
		// a line that stops within two years of 2024 is finished: carry its last value to 2024
		const f = furthest;
		if (drawing && f >= N - 3) for (let i = f + 1; i < N; i++) guess[i] = guess[f];
		drawing = false;
		prev = null;
	}
	// the control that replaced the one just pressed takes focus (it is not announced otherwise)
	async function focusOn(id, preventScroll) {
		await tick();
		document.getElementById(id)?.focus({ preventScroll });
	}
	function reveal(skip) {
		drawing = false;
		revealed = true;
		if (skip) {
			guess = Array(N).fill(null); // no part-drawn line stays behind
			skipGuess();
		} else setGuess(guessPts.map((p) => ({ year: p.year, v: p.v })));
		focusOn('guess-res', true); // the real line is still drawing above: do not scroll
		ride();
	}
	// ---------- the rider on the real line's tip while it draws (drawn = 1 − stroke-dashoffset)
	let rider = $state(null);
	let landed = $state(0); // a key: sparkles at the 2024 point when the ride ends
	let realEl = $state();
	let rideRaf = 0;
	function ride() {
		cancelAnimationFrame(rideRaf);
		rider = null;
		if (typeof matchMedia === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const until = performance.now() + 4000;
		let started = false;
		const tick = (now) => {
			const el = realEl;
			if (now > until) return (rider = null);
			if (el?.isConnected) {
				const f = 1 - (parseFloat(getComputedStyle(el).strokeDashoffset) || 0);
				if (f > 0.004 && f < 0.996) {
					started = true;
					const L = el.getTotalLength();
					const p = el.getPointAtLength(f * L);
					const q = el.getPointAtLength(Math.max(0, f * L - 8));
					rider = { x: p.x, y: p.y, a: (Math.atan2(p.y - q.y, p.x - q.x) * 180) / Math.PI };
				} else if (started) {
					rider = null;
					landed++;
					return;
				}
			}
			rideRaf = requestAnimationFrame(tick);
		};
		rideRaf = requestAnimationFrame(tick);
	}
	$effect(() => () => cancelAnimationFrame(rideRaf));
	function reset() {
		cancelAnimationFrame(rideRaf);
		rider = null;
		guess = Array(N).fill(null);
		revealed = false;
		drawing = false;
		prev = null;
		clearGuess();
		focusOn('guess-2024');
	}
	const yTicks = [0, 2, 4, 6, 8, 10, 12];
	let xTicks = $derived(innerW < 380 ? [1980, 2000, 2020] : [1980, 1990, 2000, 2010, 2020]);
	// keep the two end labels from overlapping after the reveal
	let guessLabelDy = $derived.by(() => {
		if (!lastGuess) return 0;
		const gap = y(lastGuess.v) - y(val(last));
		return Math.abs(gap) < 16 ? (gap <= 0 ? -16 - gap : 16 - gap) : 0;
	});
</script>

<figure class="guess" bind:clientWidth={width} class:revealed>
	<svg
		bind:this={svgEl}
		{width}
		height={h}
		role="img"
		aria-label="Drawing area. {fmtExact(first)} hourly workers were paid at or below the federal minimum in 1979. Draw your guess of how that number changed through 2024, or use the skip button to show the real line."
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
	>
		<g transform="translate({m.left},{m.top})">
			<text class="axis-title" x="-{m.left - 2}" y="-16">{narrow ? 'Workers at/below the federal minimum (millions)' : 'Hourly workers paid at or below the federal minimum (millions)'}</text>
			<text class="axis-title" x={innerW} y={innerH + 34} text-anchor="end">Year</text>
			<g class="grid">{#each yTicks as t}<line x1="0" x2={innerW} y1={y(t)} y2={y(t)} />{/each}</g>
			<g class="axis">
				{#each yTicks as t}<text x="-8" y={y(t)} dy="0.32em" text-anchor="end">{t === 0 ? '0' : `${t}M`}</text>{/each}
				<line x1="0" x2={innerW} y1={innerH} y2={innerH} />
				{#each xTicks as t}<text x={x(t)} y={innerH + 18} text-anchor="middle">{t}</text>{/each}
			</g>

			{#if !revealed}
				<!-- the part still to be drawn -->
				<rect class="unknown anim" x={x(1979 + furthest)} y="0" width={Math.max(0, innerW - x(1979 + furthest))} height={innerH} />
			{/if}

			{#if gapArea}
				<path class="gap" d={gapArea} fill="var(--ink)" data-mark />
			{/if}
			{#if revealed}
				<path class="real-area" d={realArea} fill="var(--fed)" />
				<path class="real" d={realLine} pathLength="1" fill="none" stroke="var(--fed)" stroke-width="2.75" data-mark data-focus bind:this={realEl} />
				{#if result.off}
					<!-- how far the drawn 2024 end was from the real one -->
					<line class="miss" x1={x(2024)} x2={x(2024)} y1={y(result.you)} y2={y(result.real)} stroke="var(--ink-2)" data-mark />
				{/if}
				<circle class="real-dot" cx={x(2024)} cy={y(val(last))} r="5" fill="var(--fed)" stroke="var(--page)" stroke-width="2" />
				{#if rider}
					<!-- the rider: a cart on the line, the worker in it with both hands up -->
					<g class="rider" transform="translate({rider.x},{rider.y}) rotate({rider.a}) scale(1.5)" aria-hidden="true">
						<path class="arms" d="M-2.2,-8.4L-4.6,-13.6M2.2,-8.4L4.4,-13.8" />
						<path class="body" d="M-2.6,-4.6Q-2.8,-10 0,-10Q2.8,-10 2.6,-4.6Z" />
						<circle class="body" cx="0" cy="-12.6" r="2.5" />
						<path class="cap" d="M-2.4,-13.2Q-2.4,-15.6 0,-15.6Q2.4,-15.6 2.4,-13.2ZM2.3,-13.4H4.3" />
						<path class="cart" d="M-7,-6.2H7L6,-1.4H-6Z" />
						<circle class="wheel" cx="-3.8" cy="-0.6" r="1.5" />
						<circle class="wheel" cx="3.8" cy="-0.6" r="1.5" />
					</g>
				{/if}
				{#if landed}
					<!-- sparkles where the ride lands, 2024 -->
					{#key landed}
						<g class="spark" transform="translate({x(2024)},{y(val(last))})" aria-hidden="true">
							{#each [0, 60, 120, 180, 240, 300] as a (a)}<path style:--a="{a}deg" d="M0,-9V-15" />{/each}
						</g>
					{/key}
				{/if}
				{#if !narrow}<text class="lbl real-lbl" x={x(2024) + 9} y={y(val(last))} dy="0.32em">Real: {fmtExact(last)}</text>{/if}
			{/if}

			{#if guessPts.length > 1}
				<path class="mine" d={guessPath} fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-dasharray={revealed ? '5 4' : null} />
				<circle cx={x(lastGuess.year)} cy={y(lastGuess.v)} r="5" fill="var(--ink)" stroke="var(--page)" stroke-width="2" />
				{#if !revealed}
					<text class="lbl" x={x(lastGuess.year) + (lastGuess.year > 2012 && narrow ? -9 : 9)} y={y(lastGuess.v) - 12} text-anchor={lastGuess.year > 2012 && narrow ? 'end' : 'start'}>{lastGuess.year}: {fmtGuess(lastGuess.v)}</text>
				{:else if !narrow}
					<!-- revealed with a line drawn: it is complete (Skip clears it) -->
					<text class="lbl" x={x(2024) + 9} y={y(lastGuess.v) + guessLabelDy} dy="0.32em">You: {fmtDrew(lastGuess.v)}</text>
				{/if}
			{/if}

			<!-- the known starting point; until the reader starts, a ring pulses on it ("start here") -->
			{#if !started && !revealed}
				<circle class="pulse" cx={x(1979)} cy={y(val(first))} r="5.5" fill="none" stroke="var(--fed)" stroke-width="2" />
				<text class="prompt" x={x(1979) + 14} y={y(val(first)) + 30}>{narrow ? 'Drag from here to 2024 →' : 'Press here and drag across to 2024 →'}</text>
			{/if}
			<circle cx={x(1979)} cy={y(val(first))} r="5.5" fill="var(--ink)" stroke="var(--page)" stroke-width="2" />
			{#if !revealed}<text class="lbl start" x={x(1979) + 10} y={y(val(first)) - 12}>1979: {fmtExact(first)}</text>{/if}
		</g>
	</svg>
	<div class="bar">
		{#if !revealed}
			<div class="kbd">
				<label for="guess-2024">Or set your guess for 2024</label>
				<input
					id="guess-2024"
					type="range"
					min="0"
					max={Y_MAX}
					step="0.1"
					value={rangeValue}
					aria-valuetext="{fmtGuess(rangeValue)} workers in 2024"
					oninput={fromRange}
				/>
				<!-- plain text, not a live output element: the slider's aria-valuetext already says it -->
				{#if complete}<span class="val">{fmtGuess(guess[N - 1])}</span>{/if}
			</div>
			<p class="hint note">
				{#if !started}Draw your guess on the chart. It is not saved or scored.{:else if !complete}Keep going until your line reaches 2024.{:else}Happy with it? You can still redraw any part.{/if}
			</p>
			<div class="btns">
				<button class="btn primary" type="button" disabled={!complete} onclick={() => reveal()}>Show me the real line</button>
				<button class="btn small quiet" type="button" onclick={() => reveal(true)}>Skip and show the data</button>
			</div>
		{:else}
			<!-- takes focus after the reveal, so it is read out (named, not live) -->
			<div class="result" id="guess-res" tabindex="-1" role="group" aria-label="The real line">
				<dl class="result-row">
					{#if result.you != null}
						<div><dt>You drew</dt><dd>{fmtDrew(result.you)}</dd></div>
					{/if}
					<div class="real"><dt>Real, 2024</dt><dd>{fmtExact(last)}</dd></div>
					{#if result.off != null}
						<div><dt>You were{result.off ? (result.higher ? ' high by' : ' low by') : ''}</dt><dd>{result.off ? fmtGuess(result.off) : 'Spot on'}</dd></div>
					{/if}
				</dl>
			</div>
			<div class="btns">
				<a class="btn primary" href="#story">See why it fell ↓</a>
				<button class="btn small" type="button" onclick={reset}>Draw again</button>
			</div>
		{/if}
	</div>
</figure>

<style>
	.guess {
		margin: 0;
		width: 100%;
		border-top: 2px solid var(--ink);
		padding-top: 10px;
	}
	.pulse {
		transform-box: fill-box;
		transform-origin: center;
		animation: pulse 1.8s ease-out infinite;
	}
	@keyframes pulse {
		to {
			opacity: 0;
			transform: scale(2.8);
		}
	}
	.miss {
		stroke-width: 1.5;
		stroke-dasharray: 2 3;
		animation: fadein 400ms ease-out 1550ms both;
	}
	svg {
		display: block;
		overflow: visible;
		touch-action: none;
		cursor: crosshair;
		user-select: none;
		-webkit-user-select: none;
	}
	/* nothing left to draw: let a finger on the chart scroll the page again */
	.revealed svg {
		cursor: default;
		touch-action: auto;
	}
	.unknown {
		fill: var(--fed);
		fill-opacity: 0.05;
	}
	.lbl {
		font-size: 12.5px;
		font-weight: 700;
		fill: var(--ink);
		paint-order: stroke;
		stroke: var(--page);
		stroke-width: 4px;
	}
	.real-lbl {
		fill: var(--fed-deep);
	}
	.prompt {
		font-size: 13.5px;
		font-weight: 600;
		fill: var(--fed-deep);
		paint-order: stroke;
		stroke: var(--page);
		stroke-width: 4px;
	}
	.real-area {
		fill-opacity: 0.12;
		animation: fadein 900ms ease-out 900ms both;
	}
	.real {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: drawline 1500ms cubic-bezier(0.4, 0, 0.2, 1) 150ms forwards;
	}
	.real-dot,
	.real-lbl {
		animation: fadein 400ms ease-out 1500ms both;
	}
	@keyframes drawline {
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes fadein {
		from {
			opacity: 0;
		}
	}
	/* the numbers arrive as the real line lands on 2024 */
	.result {
		animation: rise 500ms var(--ease-out) 1450ms both;
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	/* the rider on the real line, and the sparkles where it lands */
	.rider {
		pointer-events: none;
	}
	.rider :is(path, circle) {
		stroke: var(--ink);
		stroke-width: 1.2;
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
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
	.spark path {
		stroke: var(--coin);
		stroke-width: 2.5;
		stroke-linecap: round;
		rotate: var(--a);
		animation: spark 650ms ease-out both;
	}
	/* each ray is drawn pointing up, turned by --a; growing it from the centre sends it outward */
	@keyframes spark {
		from {
			opacity: 1;
			scale: 0.5;
		}
		to {
			opacity: 0;
			scale: 1.6;
		}
	}
	@media (forced-colors: active) {
		.rider,
		.spark {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.gap,
		.real,
		.real-area,
		.real-dot,
		.real-lbl,
		.miss,
		.result {
			animation: none;
			stroke-dashoffset: 0;
		}
		.pulse {
			display: none;
		}
	}
	.bar {
		display: flex;
		gap: 12px 24px;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		margin-top: 12px;
		min-height: 44px;
	}
	.hint {
		margin: 0;
	}
	.result {
		max-width: 46rem;
	}
	.result-row {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 28px;
		margin: 0 0 6px;
	}
	/* each number's top rule repeats its mark: dashed = your line, blue = real, dotted = the gap */
	.result-row div {
		display: flex;
		flex-direction: column;
		border-top: 2px dashed var(--ink);
		padding-top: 6px;
	}
	.result-row .real {
		border-top: 2px solid var(--fed);
	}
	.result-row div:nth-child(3) {
		border-top: 2px dotted var(--ink-2);
	}
	.result-row dt {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-2);
	}
	.result-row dd {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.6rem;
		font-weight: 600;
		line-height: 1.15;
		font-variant-numeric: tabular-nums;
	}
	.result-row .real dd {
		color: var(--fed-deep);
	}
	.gap {
		fill-opacity: 0.08;
		animation: fadein 600ms ease-out 1500ms both;
	}
	.kbd {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		width: 100%;
		font-size: 0.875rem;
		color: var(--ink-2);
	}
	.kbd input {
		flex: 1 1 160px;
		max-width: 320px;
		accent-color: var(--fed);
		min-height: 32px;
	}
	.val {
		font-weight: 700;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
		min-width: 6.5em;
	}
	@media (max-width: 519px) {
		.kbd label {
			flex-basis: 100%;
		}
		.kbd input {
			flex: 1 1 auto;
		}
	}
	.btns {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		align-items: center;
	}
	/* colours, hover and disabled come from the global .btn.primary (app.css); this adds
	   what the "See why it fell" link needs to look like the button */
	.btn.primary {
		display: inline-flex;
		align-items: center;
		text-decoration: none;
	}
	.btn.small {
		font-size: 0.8125rem;
		padding: 4px 10px;
		min-height: 32px;
		white-space: nowrap;
	}
	.btn.quiet {
		background: none;
		border-color: transparent;
		color: var(--link);
		text-decoration: underline;
	}
</style>
