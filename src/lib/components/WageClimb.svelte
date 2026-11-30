<!--
  Part 6 opens with the wage scale as a distance ("scroll as a dimension", the kind of
  scroller in Jim Vallandingham's examples such as One Pixel Moon and One Mile Scroll):
  every dollar an hour is the same length of page, from $0 down to $30.58, what one adult
  needs in Massachusetts (MIT living wage). The reader passes the federal minimum ($7.25)
  and the Massachusetts minimum ($15), then keeps scrolling through the $15.58 still missing.

  A readout pinned to the middle of the screen (CSS sticky) is the "you are here": the fill
  ends at it, and it says the wage there (to the quarter dollar, like the slider below) and
  how much of a basic budget a full-time year at that wage covers (coveragePct: never "100%"
  while short). Native scrolling only: nothing is animated or hijacked, so reduced motion
  changes nothing. The ladder is aria-hidden (its readout changes on every scroll); the
  sr-only paragraph says the same thing once. Hidden in print, where the budget chart below
  carries the numbers.

  Columns: readout | pointer | track | ticks and $ labels | landmarks and the gap label.
-->
<script>
	import { MA_CASE as C } from '#lib/data/reference.js';
	import { HOUSEHOLDS, FEDERAL_MIN, coveragePct, hoursPerEarner } from '#lib/living.js';
	import { fmtUSD } from '#lib/format.js';

	const one = HOUSEHOLDS[0]; // 1 adult, no children: the $30.58 MIT living wage
	const TOP = one.wage;
	const short = Math.round((TOP - C.minimumWage) * 100) / 100; // $15.58 still missing at $15
	const MARKS = [
		{ key: 'fed', v: FEDERAL_MIN, label: 'Federal minimum wage', note: 'Unchanged since 2009' },
		{ key: 'ma', v: C.minimumWage, label: 'Massachusetts minimum wage', note: 'Since 2023' },
		{ key: 'need', v: TOP, label: 'A living wage for one adult in Massachusetts', note: 'What MIT estimates one adult needs' }
	];
	const TICKS = Array.from({ length: Math.floor(TOP) + 1 }, (_, d) => d); // $0 … $30
	// a $ label every $5, except where a landmark's own rule and wage already sit
	const labelled = (d) => d % 5 === 0 && MARKS.every((m) => Math.abs(m.v - d) >= 1);
	const usd = (v) => (Number.isInteger(v) ? '$' + v : fmtUSD(v));
	const pos = (v) => `calc(var(--half) + var(--per) * ${v})`;

	// the reader's guess (optional): what one adult needs an hour. It becomes a landmark of its
	// own on the scale, so the walk down the page shows where the guess falls short or goes past
	let guessV = $state(20);
	let marked = $state(null);
	const off = (g) => Math.round(Math.abs(TOP - g) * 100) / 100;
	// a guess within $1.25 of a landmark joins that landmark (their labels would overlap)
	let near = $derived(marked == null ? null : (MARKS.find((m) => Math.abs(m.v - marked) < 1.25)?.key ?? null));

	// ---------- the worker beside the readout: how tired making a living leaves them. To earn what
	// one adult needs at the wage there takes `need` hours of work a week (hoursPerEarner: 40 ×
	// $30.58 / wage): 169 at $7.25, more than the 168 a week has; 82 at $15; 40 at a living wage.
	// Fatigue follows those hours on a log scale (40 hours → 0, 168 or more → 1), so the worker
	// straightens up, opens their eyes and recharges as the wage climbs. The hours are the data;
	// the drawing is an illustration of them.
	const WEEK = 168;
	let need = $derived(at > 0 ? hoursPerEarner(one, at) : Infinity); // hours a week
	let worked = $derived(Math.round(need));
	let f = $derived(Math.min(1, Math.max(0, Math.log(need / 40) / Math.log(WEEK / 40)))); // 0 rested … 1 exhausted
	let mood = $derived(
		need > WEEK
			? { word: 'Exhausted', say: `making a living would take more hours than a week has (${WEEK})` }
			: worked > 100
				? { word: 'Worn out', say: `${worked} hours of work a week to make a living` }
				: worked > 60
					? { word: 'Tired', say: `${worked} hours of work a week to make a living` }
					: worked > 40
						? { word: 'Almost there', say: `${worked} hours of work a week to make a living` }
						: { word: 'Rested', say: 'an ordinary 40-hour week covers a basic life' }
	);

	// the week is drawn only where it fits beside the ladder: 46rem + 36 px + 15.5rem. The readout is
	// 11rem wide, so its width gives the size of a rem even when the reader enlarges the text
	let climbW = $state(0);
	let pinW = $state(0);
	let weekFits = $derived(climbW > 0 && pinW > 0 && climbW >= (pinW / 11) * 61.5 + 36);
	let nearby = $state(false); // the climb is on or near the screen

	let ladder = $state();
	let pin = $state();
	let v = $state(0); // dollars an hour at the readout, exact (the fill)
	// what the readout prints: to the quarter dollar, exactly $30.58 at the end
	let at = $derived(v >= TOP - 0.005 ? TOP : Math.round(v * 4) / 4);
	let cover = $derived(coveragePct(one, at));
	// a small worker beside the readout walks in place as the wage climbs (one step per quarter
	// dollar) and only stops, arms up, at a living wage; still under reduced motion (decoration)
	const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	let pose = $derived(at >= TOP ? 'done' : still ? 0 : Math.round(at * 4) % 2);

	$effect(() => {
		let raf = 0;
		const read = () => {
			raf = 0;
			if (!ladder || !pin) return;
			const l = ladder.getBoundingClientRect();
			const r = pin.getBoundingClientRect();
			// the readout's centre sits on $0 at the ladder's top (its natural place) and on
			// the top wage at the bottom, where sticky lets it go
			const per = (l.height - r.height) / TOP;
			v = per > 0 ? Math.min(TOP, Math.max(0, (r.top - l.top) / per)) : 0;
		};
		const on = () => {
			if (!raf) raf = requestAnimationFrame(read);
		};
		// listen to scrolling only while the climb is near the screen: elsewhere (the story's
		// transitions above all) it costs nothing
		let live = false;
		const listen = (yes) => {
			if (yes === live) return;
			live = yes;
			nearby = yes;
			const f = yes ? addEventListener : removeEventListener;
			f('scroll', on, { passive: true });
			f('resize', on);
			if (yes) on();
		};
		read();
		let io = null;
		if (typeof IntersectionObserver === 'undefined') listen(true);
		else {
			io = new IntersectionObserver(([e]) => listen(e.isIntersecting), { rootMargin: '100% 0px' });
			io.observe(ladder);
		}
		return () => {
			io?.disconnect();
			cancelAnimationFrame(raf);
			listen(false);
		};
	});
</script>

<div class="climb" bind:clientWidth={climbW}>
	<p class="climb-intro">
		Here every dollar an hour takes the same length of page. Walk the scale with the worker beside the number, from $0, and see where
		$15 lands.
		<a class="skip-climb" href="#living-h">Skip to the numbers <span aria-hidden="true">↓</span></a>
	</p>
	<div class="cg" role="group" aria-labelledby="cg-q">
		<p class="cg-q" id="cg-q"><b>Your turn.</b> How much do you think one adult needs to earn an hour for a basic life in Massachusetts?</p>
		<div class="cg-row">
			<input type="range" min={FEDERAL_MIN} max="40" step="0.25" bind:value={guessV} aria-labelledby="cg-q" aria-valuetext="{fmtUSD(guessV)} an hour" />
			<span class="cg-v" aria-hidden="true">{fmtUSD(guessV)}</span>
			<button class="btn" type="button" onclick={() => (marked = guessV)}>{marked == null ? 'Mark it on the scale' : 'Move my mark'}</button>
		</div>
		{#if marked != null}
			<p class="note cg-said">
				Your guess, {fmtUSD(marked)}, is marked on the scale{marked > TOP ? ', just past its end' : ''}. See where it lands.
			</p>
		{/if}
	</div>
	<p class="sr-only">
		A scale from $0 to {usd(TOP)} an hour, with every dollar the same length of page. The federal minimum, {usd(FEDERAL_MIN)}, covers
		{coveragePct(one, FEDERAL_MIN)}% of a basic budget for one adult in Massachusetts. The Massachusetts minimum, {usd(C.minimumWage)},
		covers {coveragePct(one, C.minimumWage)}%. A living wage for one adult, {usd(TOP)}, is {usd(short)} an hour further on. To earn
		what one adult needs, a worker paid {usd(FEDERAL_MIN)} would have to work {Math.round(hoursPerEarner(one, FEDERAL_MIN))} hours a week, more
		than the {WEEK} hours a week has; at {usd(C.minimumWage)}, {Math.round(hoursPerEarner(one, C.minimumWage))} hours; at a living wage, {Math.round(
			hoursPerEarner(one, TOP)
		)}, an ordinary work week.
	</p>
	<div class="ladder" bind:this={ladder} style:--top={TOP} aria-hidden="true">
		<div class="track"><div class="fill" data-mark style:height="calc(var(--per) * {v})"></div></div>
		{#each TICKS as d (d)}
			<span class="tick" class:major={d % 5 === 0} style:top={pos(d)}>{#if labelled(d)}<span>${d}</span>{/if}</span>
		{/each}
		<div class="gap" style:top={pos(C.minimumWage)} style:height="calc(var(--per) * {short})">
			<span>At $15, still <b>{usd(short)}</b> an hour to go</span>
		</div>
		{#if marked != null && marked < TOP && !near}
			<!-- the reader's guess: a landmark of its own (not data: dashed, in grey) -->
			<div class="mark you" class:passed={at >= marked} style:top={pos(marked)}>
				<b>{usd(marked)}</b>
				<span class="ml">Your guess<small>A full-time year at it covers {coveragePct(one, marked)}% of a basic budget.</small></span>
			</div>
		{/if}
		{#each MARKS as m (m.key)}
			<div class="mark {m.key}" class:passed={at >= m.v} style:top={pos(m.v)} data-v={m.v}>
				<b>{usd(m.v)}</b>
				<span class="ml"
					>{m.label}<small
						>{m.note}. A full-time year covers {coveragePct(one, m.v)}% of a basic budget.{#if m.key === 'need' && marked != null}{' '}You guessed {fmtUSD(
								marked
							)}: {off(marked) === 0 ? 'spot on' : `${fmtUSD(off(marked))} ${marked < TOP ? 'short' : 'too high'}`}.{:else if near === m.key}{' '}Your guess, {fmtUSD(marked)}, is about here.{/if}</small
					></span
				>
			</div>
		{/each}
		<div class="pin" bind:this={pin} bind:clientWidth={pinW} class:done={at >= TOP} data-at={at} data-cover={cover}>
			<span class="now"
				><svg class="walker" viewBox="0 0 20 30" aria-hidden="true" focusable="false"
					><circle cx="10" cy="5" r="3.2" /><path class="tint" d="M7 18.5L7.3 11.2Q7.7 9.2 10 9.2Q12.3 9.2 12.7 11.2L13 18.5Z" />{#if pose === 'done'}<path
							d="M8 11L4.5 4.5M12 11L15.5 4.5M8.5 18.5L8 28.5M11.5 18.5L12 28.5"
						/>{:else if pose === 0}<path d="M7.6 11.5L5 17M12.4 11.5L15 16.5M8.5 18.5L5.5 28.5M11.5 18.5L14 28" />{:else}<path
							d="M7.6 11.5L5.5 16.5M12.4 11.5L14.5 17M8.5 18.5L6.5 28M11.5 18.5L14.5 28.5"
						/>{/if}</svg
				>{usd(at)}</span
			>
			<span class="per">an hour, full-time</span>
			<span class="cov"><b>{cover}%</b> of a basic budget</span>
			<!-- the worker beside the ladder (where it fits): how tired making a living leaves them at this
			     wage. Decoration: the sr-only paragraph gives the same hours -->
			{#if weekFits}
				<div class="tired" class:on={nearby} style:--f={f}>
					<p class="tr-t">At this wage</p>
					<svg viewBox="0 0 120 140" focusable="false">
						<!-- energy, as a battery: full when rested, empty when exhausted -->
						<rect class="bt" x="8" y="8" width="28" height="13" rx="2.5" /><path class="bt" d="M36 12.5v4" />
						<rect class="bt-fill" x="10.5" y="10.5" width={Math.max(0.01, 23 * (1 - f))} height="8" rx="1.2" />
						<path class="floor" d="M24 136H96" />
						<!-- legs: knees give a little when tired -->
						<path d="M53 97Q{53 + 3 * f} 116 52 134M67 97Q{67 - 3 * f} 116 68 134M46.5 134.5H53.5M66.5 134.5H73.5" />
						<!-- body: shoulders drop as the hours pile up -->
						<path class="tint" d="M45 {60 + 8 * f}Q46 {53 + 8 * f} 52 {52 + 8 * f}H68Q74 {53 + 8 * f} 75 {60 + 8 * f}L74 97H46Z" />
						<path class="acc tint-acc" d="M49 80H71L72 99H48Z" />
						<!-- arms: hands on the hips when rested, hanging loose when worn out -->
						<path d="M46.5 {62 + 8 * f}Q{40 - 2 * f} {74 + 10 * f} {47 - 4 * f} {84 + 18 * f}M73.5 {62 + 8 * f}Q{80 + 2 * f} {74 + 10 * f} {73 + 4 * f} {84 + 18 * f}" />
						<!-- head: it droops and tilts as fatigue grows -->
						<g class="head" style:transform="translateY({9 * f}px) rotate({20 * f}deg)">
							<path d="M60 45v7" />
							<circle class="tint" cx="60" cy="34" r="11" />
							<path d="M49.4 31.5Q51 22.5 60 22.5Q69 22.5 70.6 31.5" />
							{#if f < 0.45}
								<circle class="eye" cx="55.5" cy="33" r="1.4" /><circle class="eye" cx="64.5" cy="33" r="1.4" />
							{:else if f < 0.85}
								<path d="M53.5 32.5h4M62.5 32.5h4" /><path class="thin" d="M54 35.6q1.5 1 3 0M63 35.6q1.5 1 3 0" />
							{:else}
								<path d="M53.5 33q2 1.6 4 0M62.5 33q2 1.6 4 0" /><path class="thin" d="M54 36q1.5 1 3 0M63 36q1.5 1 3 0" />
							{/if}
							{#if f < 0.3}
								<path d="M56 39.5q4 3.2 8 0" />
							{:else if f < 0.7}
								<path d="M56.5 40.5h7" />
							{:else}
								<path d="M56 42q4-3 8 0" />
							{/if}
							{#if f >= 0.35}<path class="drop" d="M73.5 27q2.2 3.2 0 4.8q-2.2-1.6 0-4.8Z" />{/if}
							{#if f >= 0.6}<path class="drop d2" d="M46.5 30q2 2.9 0 4.4q-2-1.5 0-4.4Z" />{/if}
						</g>
						{#if f > 0.8}<g class="zz"><text x="80" y="34">z</text><text class="z2" x="87" y="27">z</text><text class="z3" x="94" y="19">Z</text></g>{/if}
						{#if f < 0.08}<path class="spark" d="M88 26l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6Z" />{/if}
					</svg>
					<p class="tr-word"><b>{mood.word}</b></p>
					<p class="tr-say">{mood.say}</p>
				</div>
			{/if}
		</div>
	</div>
</div>

<style>
	.climb {
		--per: clamp(34px, 5.6vh, 56px); /* one dollar an hour */
		--half: 46px; /* half the readout's height: $0 and the top wage sit this far inside the ladder */
		--rail: 11rem; /* the readout column */
		--tx: calc(var(--rail) + 22px); /* track */
		--mx: calc(var(--tx) + 84px); /* landmarks and the gap label */
		margin: clamp(20px, 4vh, 40px) 0 clamp(32px, 6vh, 64px);
	}
	.climb-intro {
		max-width: 36rem;
		margin: 0 0 18px;
		color: var(--ink-2);
	}
	/* for readers in a hurry: the climb is a long scroll on purpose */
	.skip-climb {
		display: inline-block;
		margin-left: 4px;
		padding: 6px 0;
		font-size: 0.875rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.ladder {
		position: relative;
		height: calc(var(--per) * var(--top) + 2 * var(--half));
		max-width: 46rem;
	}
	.track {
		position: absolute;
		left: var(--tx);
		top: var(--half);
		bottom: var(--half);
		width: 10px;
		border-radius: 5px;
		background: var(--grid);
	}
	.fill {
		position: relative;
		width: 100%;
		border-radius: 5px;
		background: var(--fed);
	}
	/* "you are here": a knob where the fill meets the readout's pointer */
	.fill::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 16px;
		height: 16px;
		translate: -50% 50%;
		border-radius: 50%;
		background: var(--fed);
		box-shadow: 0 0 0 3px var(--page-2);
	}
	.tick {
		position: absolute;
		left: calc(var(--tx) + 14px);
		width: 6px;
		height: 1px;
		background: var(--axis);
	}
	.tick.major {
		width: 12px;
	}
	.tick span {
		position: absolute;
		left: 18px;
		top: -0.62em;
		font-size: 0.75rem;
		line-height: 1.2;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	/* $15 to $30.58: the stretch of the track a $15 paycheck does not reach */
	.gap {
		position: absolute;
		left: 0;
		right: 0;
	}
	.gap::before {
		content: '';
		position: absolute;
		left: calc(var(--tx) - 6px);
		top: 0;
		bottom: 0;
		width: 22px;
		border: 1.5px dashed var(--ma);
		border-radius: 11px;
	}
	.gap span {
		position: absolute;
		top: 50%;
		left: var(--mx);
		right: 0;
		transform: translateY(-50%);
		font: 400 1.15rem/1.3 var(--serif);
		color: var(--ink);
	}
	.gap b {
		font-weight: 600;
	}
	/* the three landmarks: a rule across the track, the wage, what it is */
	.mark {
		--c: var(--fed);
		position: absolute;
		left: calc(var(--tx) - 10px);
		right: 0;
		display: flex;
		align-items: baseline;
		gap: 10px;
		padding: 5px 0 0 calc(var(--mx) - var(--tx) + 10px);
		border-top: 2px solid var(--c);
	}
	.mark.ma {
		--c: var(--ma);
	}
	/* the last landmark sits on its rule (above it), so its text stays inside the ladder */
	.mark.need {
		--c: var(--ink);
		border-top: 0;
		border-bottom: 2px solid var(--c);
		padding-top: 0;
		padding-bottom: 6px;
		transform: translateY(-100%);
	}
	.mark b {
		font: 600 1.35rem/1 var(--serif);
		color: var(--ink);
		font-variant-numeric: tabular-nums;
		flex: none;
	}
	.ml {
		font-weight: 600;
		font-size: 0.9375rem;
		line-height: 1.35;
		color: var(--ink);
		max-width: 22rem;
	}
	.ml small {
		display: block;
		font-weight: 400;
		font-size: 0.8125rem;
		color: var(--ink-2);
	}
	/* the readout: pinned to the middle of the screen while the ladder passes under it */
	.pin {
		position: sticky;
		top: calc(50vh - var(--half));
		width: var(--rail);
		height: calc(2 * var(--half));
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: flex-end;
		text-align: right;
		padding-right: 12px;
		border-right: 2px solid var(--ink);
		z-index: 1;
	}
	.pin::after {
		/* the pointer to the track */
		content: '';
		position: absolute;
		right: -22px;
		top: 50%;
		width: 20px;
		border-top: 2px solid var(--ink);
	}
	.now {
		font: 600 2.1rem/1 var(--serif);
		color: var(--ink);
		font-variant-numeric: tabular-nums lining-nums;
	}
	.per {
		font-size: 0.75rem;
		color: var(--ink-2);
		margin-top: 3px;
	}
	.cov {
		font-size: 0.8125rem;
		color: var(--ink-2);
		margin-top: 3px;
	}
	.cov b {
		color: var(--ink);
	}
	.pin.done .now {
		color: var(--fed-deep);
	}
	/* the worker beside the ladder, pinned with the readout. Drawn only where it fits (weekFits); no
	   container query here: the containment one needs made Chrome's scroll anchoring move the page
	   while the readout is pinned */
	.tired {
		position: absolute;
		left: calc(46rem + 36px);
		top: 50%;
		translate: 0 -50%; /* centred on the readout's line, at the middle of the screen */
		width: 13.5rem;
		text-align: center;
		pointer-events: none;
	}
	.tr-t {
		margin: 0;
		font: 700 0.6875rem/1.3 var(--font);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--ink-2);
	}
	.tired svg {
		display: block;
		width: 12rem;
		margin: 2px auto 0;
		overflow: visible;
		color: var(--ink-2);
	}
	.tired :is(path, circle, rect) {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.tired .tint {
		fill: var(--page-2);
	}
	.tired .acc {
		stroke: var(--fed);
	}
	.tired .tint-acc {
		fill: color-mix(in srgb, var(--fed) 18%, var(--page-2));
	}
	.tired .floor {
		stroke-opacity: 0.45;
	}
	.tired .eye {
		fill: currentColor;
		stroke: none;
	}
	.tired .thin {
		stroke-width: 1;
		stroke-opacity: 0.7;
	}
	.tired .bt-fill {
		fill: currentColor;
		stroke: none;
		opacity: 0.75;
	}
	.tired .drop {
		fill: color-mix(in srgb, var(--fed) 25%, var(--page-2));
		stroke-width: 1;
	}
	.tired .spark {
		fill: var(--coin);
		stroke: none;
	}
	.tired text {
		font: 600 7px/1 var(--font);
		fill: currentColor;
	}
	.tired .z2 {
		font-size: 8.5px;
	}
	.tired .z3 {
		font-size: 10px;
	}
	.tired .head {
		transform-box: view-box;
		transform-origin: 60px 52px;
	}
	.tr-word {
		margin: 4px 0 0;
		font: 600 1.45rem/1.1 var(--serif);
		color: var(--ink);
	}
	.tr-say {
		margin: 2px 0 0;
		font-size: 0.8125rem;
		line-height: 1.35;
		color: var(--ink-2);
		text-wrap: balance;
	}
	@media (prefers-reduced-motion: no-preference) {
		/* the little motions: Zzz drifting up, a drop of sweat; only while the climb is near */
		.tired.on .zz text {
			animation: zz 2.4s ease-in-out infinite;
		}
		.tired.on .z2 {
			animation-delay: 0.4s;
		}
		.tired.on .z3 {
			animation-delay: 0.8s;
		}
		.tired.on .drop {
			animation: drop 2s ease-in infinite;
		}
		.tired.on .d2 {
			animation-delay: 1s;
		}
		.tired .head,
		.tired .bt-fill {
			transition:
				transform 200ms ease,
				width 200ms ease;
		}
	}
	@keyframes zz {
		0%,
		100% {
			opacity: 0.3;
			translate: 0 2px;
		}
		50% {
			opacity: 1;
			translate: 0 -2px;
		}
	}
	@keyframes drop {
		0%,
		20% {
			opacity: 0;
			translate: 0 -2px;
		}
		40% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			translate: 0 6px;
		}
	}
	@media (forced-colors: active) {
		.tired {
			display: none;
		}
	}
	/* the reader's guess before the climb */
	.cg {
		max-width: 34rem;
		margin: 0 0 22px;
		padding: 12px 0 2px;
		border-top: 1px solid var(--grid);
	}
	.cg-q {
		margin: 0 0 8px;
		line-height: 1.45;
	}
	.cg-q b {
		font-family: var(--serif);
		font-weight: 600;
		color: var(--fed-deep);
	}
	.cg-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
	}
	.cg-row input {
		flex: 1 1 12rem;
		min-width: 0;
		height: 28px;
		accent-color: var(--fed);
	}
	.cg-v {
		min-width: 4.2em;
		font: 600 1.45rem/1 var(--serif);
		font-variant-numeric: tabular-nums lining-nums;
	}
	.cg-said {
		margin: 8px 0 0;
	}
	/* the guess on the scale: dashed and grey, not one of the data's colours */
	.mark.you {
		border-top: 2px dashed var(--ink-2);
	}
	.mark.you b,
	.mark.you .ml {
		color: var(--ink-2);
	}
	/* the walker: line art like the drawings above the chapters (Scene.svelte) */
	.walker {
		width: 0.62em;
		height: 0.93em;
		margin-right: 0.22em;
		vertical-align: -0.08em;
		overflow: visible;
		fill: none;
		stroke: var(--ink-2);
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.walker .tint {
		fill: var(--page-2);
	}
	@media (forced-colors: active) {
		.walker {
			display: none;
		}
	}
	/* phones: the track at the left edge and the readout as a badge to its right, pinned at the
	   reading line over the landmarks (which pass under it); every text wraps, so 200% text
	   still fits the screen */
	@media (max-width: 559px) {
		.climb {
			--half: 34px;
			--tx: 0px;
			--mx: 46px;
		}
		.tick span {
			left: 16px;
			font-size: 0.6875rem;
		}
		.pin {
			width: auto;
			margin-left: var(--mx);
			flex-direction: row;
			flex-wrap: wrap;
			align-items: baseline;
			align-content: center;
			justify-content: flex-start;
			column-gap: 8px;
			text-align: left;
			padding: 0 10px;
			border-right: 0;
			border-left: 2px solid var(--ink);
			background: var(--page-2);
		}
		.pin::after {
			right: auto;
			left: -36px;
			width: 34px;
		}
		.now {
			font-size: 1.55rem;
		}
		.per,
		.cov {
			margin: 0;
			font-size: 0.75rem;
		}
		.mark {
			flex-direction: column;
			gap: 3px;
		}
		.mark b {
			font-size: 1.15rem;
		}
		/* where the readout stops (on the last rule), the last landmark's text stays clear of it */
		.mark.need {
			padding-bottom: calc(var(--half) + 6px);
		}
		.ml,
		.gap span {
			min-width: 0;
			overflow-wrap: anywhere;
		}
		.gap span {
			font-size: 1rem;
		}
	}
	@media (forced-colors: active) {
		.track {
			border: 1px solid CanvasText;
		}
	}
	@media (forced-colors: active) {
		.fill::after {
			background: CanvasText;
			box-shadow: none;
		}
	}
	@media print {
		.climb {
			display: none;
		}
	}
</style>
