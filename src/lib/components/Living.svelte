<!--
  Part 6, "The cost of a basic life": a wage against the MIT living wage for four
  household types in Massachusetts. It opens with the climb (WageClimb.svelte), then one
  year at $15 against a basic budget. The tools come last and folded ("Try other households
  and wages", a <details>; v4.6, so the part shows one answer at a time): the reader picks a
  household and can try any hourly wage from $7.25 to $60 (default: the $15 Massachusetts
  minimum). A link to #wage-try (the takeaways' "Try other wages") opens them first. The "full-time jobs needed" figures, the sentences and the
  budget bar all follow the chosen wage (the hourly comparison is the climb's). Every "enough"/"all" wording follows ONE boolean,
  summary().enough (#lib/living.js): one step short of a living wage reads 99%, never "all".

  Transition: when the budget panel first scrolls into view, coins drop into the
  "earned" bar while it fills to its true length (coins = dollars of pay, the same
  meaning as the coin transition in Part 2). Off under prefers-reduced-motion.

  Look (same product as Parts 2–4): the "needed" bar is a treemap-like block (housing and
  taxes full height, the smaller items in two rows; widths still add up on the dollar
  axis); big serif numbers lead the two answers; one person figure (#lib/figure.js, one
  path each) per full-time job, a part-filled figure is part of a job. Pay colour (--pk):
  orange at the $15 MA minimum, green for another wage. New tiles draw on from the left
  and new figures rise in.
-->
<script>
	import { MA_CASE as C } from '#lib/data/reference.js';
	import { fmtUSD } from '#lib/format.js';
	import { FIGURE } from '#lib/figure.js';
	import { scrollFade } from '#lib/scrollFade.js';
	import { showTip, hideTip } from '#lib/tooltip.svelte.js';
	import { HOUSEHOLDS, WAGE_MIN, WAGE_MAX, WAGE_STEP, FEDERAL_MIN, summary, readoutText, yearlyPay, jobBlocks, yearEarned, yearNeed, hasBreakdown } from '#lib/living.js';
	import { reduced } from '#lib/motion.js';
	import WageClimb from './WageClimb.svelte';
	import PayBills from './PayBills.svelte';
	import Scene from './Scene.svelte';

	let hh = $state('single');
	let wage = $state(C.minimumWage);
	let h = $derived(HOUSEHOLDS.find((x) => x.key === hh));
	// cover, jobs, hours, week and THE boolean `enough`: every number and "enough"/"all" below reads it
	let s = $derived(summary(h, wage));
	let each = $derived(h.earners === 2 ? ' each' : '');
	let blocks = $derived(jobBlocks(h, wage));
	const same = (a, b) => Math.abs(a - b) < 1e-9;
	let isMA = $derived(same(wage, C.minimumWage));

	/** "$15" for whole dollars, "$15.25" otherwise. */
	const fmtW = (w) => (Number.isInteger(w) ? '$' + w : fmtUSD(w));
	const usd0 = (v) => '$' + Math.round(v).toLocaleString('en-US');
	const pickColor = (ma) => (ma ? 'var(--ma)' : 'var(--trace)');


	// ---------- the tools, folded until the reader asks for them. A link to the slider opens them
	// before the browser scrolls (capture phase), so it lands on a visible slider
	let tryEl = $state();
	$effect(() => {
		if (!tryEl) return;
		const open = (e) => {
			if (e.target.closest?.('a[href="#wage-try"]')) tryEl.open = true;
		};
		document.addEventListener('click', open, true);
		if (location.hash === '#wage-try') {
			tryEl.open = true;
			requestAnimationFrame(() => document.getElementById('wage-try')?.scrollIntoView({ block: 'center' }));
		}
		return () => document.removeEventListener('click', open, true);
	});

	// ---------- the "try a wage" slider
	let sliderPct = $derived((100 * (wage - WAGE_MIN)) / (WAGE_MAX - WAGE_MIN));
	let presets = $derived([
		{ key: 'fed', label: 'Federal minimum', v: FEDERAL_MIN, color: 'var(--fed)' },
		{ key: 'ma', label: 'Massachusetts minimum', v: C.minimumWage, color: 'var(--ma)' },
		{ key: 'need', label: h.earners === 2 ? 'Living wage, per earner' : 'Living wage', v: h.wage, color: 'var(--ink)' }
	]);
	const markLeft = (v) => `calc(11px + (100% - 22px) * ${(v - WAGE_MIN) / (WAGE_MAX - WAGE_MIN)})`;
	let valueText = $derived(
		`${fmtUSD(wage)} an hour${isMA ? ', the Massachusetts minimum' : same(wage, FEDERAL_MIN) ? ', the federal minimum' : ''}. ` +
			(s.enough ? `One full-time job${each} is enough for this household.` : `${s.jobs} full-time jobs needed.`)
	);
	function onwage(e) {
		wage = +e.currentTarget.value;
	}

	// ---------- readout under the slider: visible at once, announced once the reader pauses
	let readout = $derived(readoutText(h, wage));
	let announced = $state('');
	let primed = false;
	$effect(() => {
		const t = readout;
		if (!primed) {
			primed = true; // nothing is announced on load
			return;
		}
		const id = setTimeout(() => (announced = t), 500);
		return () => clearTimeout(id);
	});

	// ---------- the household's year: earned vs. needed (before taxes)
	let earned = $derived(yearEarned(h, wage));
	let need = $derived(yearNeed(h));
	let breakdown = $derived(hasBreakdown(h));
	let domain = $derived(Math.max(need, earned));
	const pctOf = (v, d) => (100 * v) / d;
	let yearTicks = $derived.by(() => {
		const step = domain > 90000 ? 40000 : 20000;
		const t = [];
		for (let v = 0; v <= domain + 1; v += step) t.push(v);
		return t;
	});
	const parts = [...C.expenses, { item: 'Taxes', amount: C.taxes }];
	const sum = (a) => a.reduce((s, p) => s + p.amount, 0);
	// treemap-like block: [first item] [the items between, in two rows of about equal sum] [taxes]
	const mid = parts.slice(1, -1);
	let acc = 0;
	const cut = mid.findIndex((p) => (acc += p.amount) >= sum(mid) / 2);
	const MOSAIC = [[[parts[0]]], [mid.slice(0, cut), mid.slice(cut)], [[parts.at(-1)]]];
	const H = 96; // block height in px (labels wrap inside it)
	// a piece shows its label (name, then amount) only when it fits inside it (estimated in pixels at
	// 12 px text; z = text zoom, so 200% text labels fewer pieces instead of clipping them)
	const fits = (t, amt, w, hgt, z) =>
		Math.max(amt.length, ...t.split(' ').map((x) => x.length)) * 6.8 * z <= w - 10 && (Math.ceil((t.length * 6.8 * z) / (w - 10)) + !!amt) * 14 * z + 8 <= hgt;
	let barW = $state(600);
	let tiles = $derived.by(() => {
		const z = typeof document > 'u' ? 1 : parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1; // read again when barW changes
		return (breakdown ? MOSAIC : [[[{ item: needLabel(h), amount: need }]]]).map((col) => {
			const cs = sum(col.flat());
			return {
				cs,
				rows: col.map((row) => {
					const rs = sum(row);
					return { rs, items: row.map((p) => ({ ...p, show: fits(p.item, breakdown ? usd0(p.amount) : '', (barW * cs * p.amount) / domain / rs, (H * rs) / cs, z) })) };
				})
			};
		});
	});
	const housing = C.expenses[0].amount;
	function needLabel(hh) {
		return `MIT living wage × 2,080 hours${hh.earners === 2 ? ' × 2 earners' : ''}`;
	}

	// ---------- jobs: one figure per full-time job, in one SVG (figure units, 4.4 px each).
	// Columns follow the panel width; only the last figure can be part-filled (#lv-part).
	const PX = 11; // figure 10 wide + gap
	const PY = 13; // figure 11.5 tall + gap
	const SC = 4.4;
	let blocksW = $state(320);
	let cols = $derived(Math.max(1, Math.min(blocks.length, Math.floor((blocksW + SC) / (PX * SC)))));
	let vb = $derived([cols * PX - 1, Math.ceil(blocks.length / cols) * PY - 1.5]); // viewBox size
	let part = $derived(blocks.at(-1));
	// household picker glyphs: [x, child (2/3 size), not working (outlined)], one figure path each
	const GL = { single: [[0]], parent: [[0], [10.5, 1]], couple: [[0], [10.5, 0, 1]], family: [[0], [10.5], [21, 1], [28, 1]] };
	const GW = { single: 10, parent: 17, couple: 20.5, family: 34.5 };

	// ---------- coin fill: coins drop into the earned bar as it fills. It starts when the bar
	// reaches the upper 60% of the screen (where the reader is looking), not as soon as the panel
	// peeks in at the bottom: after the climb the panel arrives from below, and the coins used to
	// fall at the screen's bottom edge, unseen. Printing shows the bar filled.
	const FILL_DELAY = 350;
	const FILL_DUR = 1300;
	let budgetEl = $state();
	let earnEl = $state();
	let shown = $state(false);
	let filling = $state(false);
	let coins = $state([]);
	$effect(() => {
		if (!budgetEl || !earnEl) return;
		if (reduced() || typeof IntersectionObserver === 'undefined') {
			shown = true;
			return;
		}
		const onPrint = () => (shown = true);
		addEventListener('beforeprint', onPrint);
		let timers = [];
		const io = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) return;
				io.disconnect();
				const final = pctOf(earned, domain);
				const narrow = innerWidth < 641; // one column: the label sits right above the bar, so coins fall a short way
				const N = narrow ? 14 : 20;
				coins = Array.from({ length: N }, (_, i) => {
					const f = (i + 0.35 + Math.random() * 0.3) / N; // where along the final bar it lands
					const land = FILL_DELAY + f * FILL_DUR;
					const dur = 480 + Math.random() * 160;
					return {
						id: i,
						x: f * final,
						delay: Math.max(0, land - dur),
						dur,
						size: 14 + Math.random() * 8,
						drop: narrow ? 10 + Math.random() * 6 : 26 + Math.random() * 14,
						spin: (Math.random() - 0.5) * 540
					};
				});
				filling = true;
				shown = true;
				timers.push(setTimeout(() => (filling = false), FILL_DELAY + FILL_DUR + 60));
				timers.push(setTimeout(() => (coins = []), FILL_DELAY + FILL_DUR + 900));
			},
			{ rootMargin: '0px 0px -40% 0px' }
		);
		io.observe(earnEl);
		return () => {
			io.disconnect();
			removeEventListener('beforeprint', onPrint);
			timers.forEach(clearTimeout);
		};
	});
</script>

<section id="living" class="living" aria-labelledby="living-h" style:--pk={pickColor(isMA)}>
	<div class="wrap">
		<!-- "a place to live": apartment blocks behind the opener, wide screens only (decoration) -->
		<Scene kind="homes" class="homes" />
		<Scene kind="bills" class="spot" />
		<p class="chapter" use:scrollFade>
			<span class="chap-n" aria-hidden="true">06</span>
			<span class="chap-t"
				><span class="chap-of" aria-hidden="true">Part 6 of 6<span class="ticks">{#each [1, 2, 3, 4, 5, 6] as n (n)}<span class="on"></span>{/each}</span></span
				><span class="sr-only">Part 6: </span>The cost of a basic life</span
			>
		</p>
		<p class="bridge" use:scrollFade>Remember the worker in Massachusetts paid $15, too much to be counted in this story? One last question: is $15 an hour, full time, enough to live on?</p>
		<WageClimb />
		<h2 id="living-h" use:scrollFade>In Massachusetts, $15 an hour covers about half of a basic budget</h2>
		<p class="lede prose" use:scrollFade>
			Not a comfortable life, a basic one: a place to live, food, getting to work, health care and taxes, with nothing saved and
			nothing extra. MIT estimates what that costs. Here is a full-time year at $15 against it.
		</p>

		<div class="panel budget" bind:this={budgetEl}>
			<h3>
				{breakdown ? 'One adult’s year' : 'This household’s year'}: {h.earners === 2 ? `two full-time jobs at ${fmtW(wage)}` : `full-time pay at ${fmtW(wage)}`}
				vs. the estimated cost of a basic life (before taxes)
			</h3>
			<div class="year">
				<div class="yl">{h.earners === 2 ? `Earned, 2 jobs at ${fmtW(wage)}` : `Earned at ${fmtW(wage)}`}</div>
				<div class="ybw" bind:this={earnEl}>
					<div class="yb" role="img" aria-label="Full-time earnings at {fmtUSD(wage)} per hour{h.earners === 2 ? ' for two earners' : ''}: {usd0(earned)} a year before taxes">
						<span
							data-mark
							data-focus
							class="earnp"
							class:filling
							style:width="{shown ? pctOf(earned, domain) : 0}%"
						></span>
					</div>
					<span class="endval" class:filling class:waiting={!shown} style:left="{shown ? pctOf(earned, domain) : 0}%">{usd0(earned)}</span>
					{#each coins as c (c.id)}
						<span
							class="coin"
							aria-hidden="true"
							style="left:{c.x}%; --delay:{c.delay}ms; --dur:{c.dur}ms; --size:{c.size}px; --drop:{c.drop}px; --spin:{c.spin}deg">$</span
						>
					{/each}
				</div>
				<div class="yl">Needed</div>
				<div class="ybw" bind:clientWidth={barW}>
					{#key breakdown}
						<div
							class="yb mosaic"
							role="img"
							aria-label="Estimated income needed before taxes: {usd0(need)}{breakdown ? `. ${parts.map((p) => `${p.item} ${usd0(p.amount)}`).join(', ')}` : ` (${needLabel(h)})`}."
						>
							{#each tiles as c}
								<span class="col" style:width="{pctOf(c.cs, domain)}%">
									{#each c.rows as r}
										<span class="row" style:flex-grow={r.rs}>
											{#each r.items as p (p.item)}
												<span
													data-mark
													class="piece"
													class:tax={p.item === 'Taxes'}
													role="presentation"
													style:flex-grow={p.amount}
													onpointermove={(e) => showTip(e, p.item, [{ label: 'per year', value: usd0(p.amount) }])}
													onpointerleave={hideTip}
												>
													{#if p.show}<span>{p.item}{#if breakdown}<b>{usd0(p.amount)}</b>{/if}</span>{/if}
												</span>
											{/each}
										</span>
									{/each}
								</span>
							{/each}
						</div>
					{/key}
					<span class="endval" style:left="{pctOf(need, domain)}%">{usd0(need)}</span>
				</div>
				<div class="yl"></div>
				<div class="axiswrap ybw" aria-hidden="true">
					<span class="haxis">{#each yearTicks as t}<span class="tick" class:first={t === 0} style:left="{pctOf(t, domain)}%">${t / 1000}k</span>{/each}</span>
					<span class="haxis-title">Dollars per year, before taxes</span>
				</div>
			</div>
			<p class="big">
				<b class="stat">{s.enough ? 'all' : s.cover + '%'}</b>
				<span>
					of what this household needs is covered by {h.earners === 2 ? 'two full-time' : 'a full-time'}
					{fmtW(wage)}
					{h.earners === 2 ? 'jobs' : 'job'}{#if s.cover > 100}, with {s.cover - 100}% to spare{/if}.
				</span>
			</p>
			<p class="note">
				{#if breakdown}
					{#if s.enough}
						At {fmtW(wage)} an hour, a full-time year ({usd0(earned)}) {earned >= need ? 'covers' : 'matches, within MIT’s rounding,'} the estimated cost for one adult.
					{:else}
						Housing alone ({usd0(housing)} a year) takes <strong>{Math.round((100 * housing) / earned)}%</strong> of a full-time {fmtW(wage)} paycheck before taxes.
					{/if}
				{:else}
					{h.earners === 2 ? 'Two full-time jobs' : 'A full-time year'} at {fmtW(wage)} earn{h.earners === 2 ? '' : 's'} {usd0(earned)}, {s.enough ? 'enough for' : `${s.cover}% of`} what this household needs.
					The item-by-item budget is shown for one adult only.
				{/if}
			</p>
		</div>
		<!-- the same budget as a game: one paycheck, seven bills (v4.14) -->
		<PayBills />
		<details class="try-more" bind:this={tryEl}>
		<summary class="btn">Try other households and wages</summary>

		<div class="hh" role="group" aria-label="Household type">
			{#each HOUSEHOLDS as o (o.key)}
				<button class="btn hh-btn" aria-pressed={hh === o.key} onclick={() => (hh = o.key)}>
					<svg class="hg" viewBox="0 0 {GW[o.key]} 11.5" aria-hidden="true"
						>{#each GL[o.key] as [x, k, out]}<path class:o={out} d={FIGURE} transform="translate({x} {k ? 4 : 0}){k ? ' scale(.65)' : ''}" />{/each}</svg
					>
					<span class="hl">{o.label}</span>
					<span class="hs">{o.sub}</span>
				</button>
			{/each}
		</div>

		<div class="try">
			<div class="try-head">
				<label for="wage-try" class="try-l">Try an hourly wage</label>
				<span class="try-v">{fmtUSD(wage)}</span>
				<span class="try-sub">an hour · {usd0(yearlyPay(wage))} a year, full time{h.earners === 2 ? ', per earner' : ''}</span>
			</div>
			<div class="range-wrap" style:--p="{sliderPct}%">
				<input
					id="wage-try"
					type="range"
					min={WAGE_MIN}
					max={WAGE_MAX}
					step={WAGE_STEP}
					value={wage}
					oninput={onwage}
					aria-valuetext={valueText}
				/>
				{#each presets as p (p.key)}
					<span class="mark" style:left={markLeft(p.v)} style:background={p.color} aria-hidden="true"></span>
				{/each}
				<span class="rlab min" aria-hidden="true">{fmtW(WAGE_MIN)}</span>
				<span class="rlab max" aria-hidden="true">{fmtW(WAGE_MAX)}</span>
			</div>
			<div class="chips" role="group" aria-label="Set the wage to">
				{#each presets as p (p.key)}
					<button class="chip" aria-pressed={same(wage, p.v)} onclick={() => (wage = p.v)}>
						<i style:background={p.color} aria-hidden="true"></i>{p.label} <strong>{fmtUSD(p.v)}</strong>
					</button>
				{/each}
			</div>
			<p class="readout">{readout}</p>
			<div class="sr-only" aria-live="polite">{announced}</div>
		</div>

		<div class="grid">
			<div class="panel">
				<h3>Full-time jobs needed at {fmtW(wage)} an hour (40 hours a week each)</h3>
				<div
					class="blocks"
					bind:clientWidth={blocksW}
					role="img"
					aria-label="{s.jobs} full-time jobs needed at {fmtW(wage)} an hour; the household holds {h.earners}."
				>
					<svg width={vb[0] * SC} height={vb[1] * SC} viewBox="0 0 {vb[0]} {vb[1]}"
						><linearGradient id="lv-part"
							><stop offset={part.fill} style:stop-color={part.held ? 'var(--pk)' : 'var(--ink)'} /><stop offset={part.fill} style="stop-color:var(--ref-3)" /></linearGradient
						>{#each blocks as b (b.i)}<path
								class="blk"
								class:held={b.held}
								class:part={b.fill < 1}
								d={FIGURE}
								transform="translate({(b.i % cols) * PX} {Math.floor(b.i / cols) * PY})"
								style:--i={b.i}
								data-mark
								data-fig
								data-focus={b.held ? '' : undefined}
							/>{/each}</svg
					>
				</div>
				<div class="legend" aria-hidden="true">
					<span><svg viewBox="0 0 10 11.5"><path class="held" d={FIGURE} data-mark data-fig data-focus /></svg>Jobs the household’s earners hold</span>
					<span><svg viewBox="0 0 10 11.5"><path d={FIGURE} data-mark data-fig /></svg>Extra jobs needed</span>
					<span>One figure = one full-time job</span>
				</div>
				<p class="big">
					{#if s.enough}
						<b class="stat">one</b>
						<span>job{each} is enough at {fmtW(wage)}: <strong>{s.hours} hours a week</strong>{each} covers it.</span>
					{:else}
						<b class="stat">{s.jobs}</b>
						<span>jobs, or <strong>{s.hours} hours a week</strong>{h.earners === 2 ? ' for each adult' : ''} at {fmtW(wage)}{s.week}.</span>
					{/if}
				</p>
			</div>
		</div>
		</details>
	</div>
</section>

<style>
	/* Part 6's backdrop: apartment blocks, faint, to the right of the opener (wide screens) */
	.living {
		position: relative;
	}
	.living :global(.homes) {
		position: absolute;
		top: clamp(28px, 5vh, 56px);
		right: 0;
		width: min(40vw, 560px);
		aspect-ratio: 3;
		--scene-ink: color-mix(in srgb, var(--ink-2) 42%, transparent);
		--scene-tint: transparent;
	}
	@media (max-width: 959px) {
		.living :global(.homes) {
			display: none;
		}
	}
	/* the drawing above the chapter opener: after a shift, the bills (decoration) */
	.living :global(.spot) {
		width: clamp(132px, 13vw, 176px);
		aspect-ratio: 1.6;
		margin: 0 0 6px -4px;
	}
	.living {
		padding: 56px 0 48px;
		background: var(--page-2);
		border-top: 1px solid var(--grid);
		border-bottom: 1px solid var(--grid);
	}
	/* 200% text on a phone: the opener's numeral and title stack instead of running off the page */
	.chapter,
	.chap-of {
		flex-wrap: wrap;
	}
	h2 {
		font-size: clamp(1.7rem, 3.4vw, 2.5rem);
		margin: 4px 0 12px;
	}
	.lede {
		font-size: 1.1rem;
		margin: 0 0 20px;
	}

	/* ---------- household picker: one .btn card per household with its people; pressed = the shared blue look */
	.hh {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 8px;
		margin-bottom: 20px;
		max-width: 46rem;
	}
	.hh-btn {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		padding: 10px 12px 8px;
		border-radius: 10px;
		text-align: left;
		line-height: 1.3;
	}
	.hg {
		height: 26px;
		margin-bottom: 6px;
		fill: currentColor;
		color: var(--ref-2);
		transition: color var(--dur-base);
	}
	.o {
		fill: none;
		stroke: currentColor;
		stroke-width: 0.8;
	}
	[aria-pressed='true'] .hg {
		color: var(--fed-deep);
	}
	.hl {
		font-weight: 700;
	}
	.hs {
		font-size: 0.8125rem;
		color: var(--ink-2);
	}

	/* ---------- "try a wage" slider */
	.try {
		max-width: 46rem;
		margin: 0 0 26px;
	}
	/* a jump to the slider (#wage-try) also shows the line that names it, "Try an hourly wage $15.00" */
	#wage-try {
		scroll-margin-top: 4.5rem;
	}
	.try-head {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 2px 10px;
	}
	.try-l {
		font-weight: 600;
		font-size: 0.9375rem;
	}
	.try-v {
		font-family: var(--serif);
		font-size: 2rem;
		font-weight: 600;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}
	.try-sub {
		font-size: 0.875rem;
		color: var(--ink-2);
	}
	.range-wrap {
		position: relative;
		padding: 4px 0 1.4rem;
	}
	input[type='range'] {
		-webkit-appearance: none;
		appearance: none;
		display: block;
		width: 100%;
		height: 30px;
		margin: 0;
		background: transparent;
		cursor: pointer;
		touch-action: pan-y;
	}
	input[type='range']:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 3px;
		border-radius: 8px;
	}
	input[type='range']::-webkit-slider-runnable-track {
		height: 8px;
		border-radius: 4px;
		background: linear-gradient(to right, var(--pk) 0 var(--p), var(--ref-3) var(--p) 100%);
	}
	input[type='range']::-moz-range-track {
		height: 8px;
		border-radius: 4px;
		background: var(--ref-3);
	}
	input[type='range']::-moz-range-progress {
		height: 8px;
		border-radius: 4px;
		background: var(--pk);
	}
	input[type='range']::-webkit-slider-thumb {
		-webkit-appearance: none;
		appearance: none;
		width: 24px;
		height: 24px;
		margin-top: -8px;
		border-radius: 50%;
		background: var(--surface);
		border: 3px solid var(--ink);
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
	}
	input[type='range']::-moz-range-thumb {
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: var(--surface);
		border: 3px solid var(--ink);
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
	}
	.mark {
		position: absolute;
		top: 25px;
		width: 3px;
		height: 10px;
		margin-left: -1.5px;
		border-radius: 1px;
		pointer-events: none;
	}
	.rlab {
		position: absolute;
		top: 38px;
		font-size: 0.6875rem;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.rlab.min {
		left: 0;
	}
	.rlab.max {
		right: 0;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 2px;
	}
	.chip i {
		width: 10px;
		height: 10px;
		border-radius: 50%;
	}
	.readout {
		margin: 12px 0 0;
		padding-left: 10px;
		border-left: 3px solid var(--pk);
		font-size: 0.9375rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}

	/* ---------- panels */
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
		gap: 16px 32px;
		margin-bottom: 16px;
	}
	.panel {
		border-top: 2px solid var(--ink);
		padding-top: 12px;
		min-width: 0;
	}
	h3 {
		font-size: 1rem;
		margin: 0 0 10px;
		font-family: var(--font);
		font-weight: 600;
	}
	.axiswrap {
		display: block;
		position: relative;
		margin-right: 4.5rem;
	}
	.haxis {
		display: block;
	}

	/* the two answers: a big serif number, then the sentence it belongs to (below it with large text) */
	.big {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 14px;
		margin: 14px 0 0;
		font-size: 1.0625rem;
		line-height: 1.4;
	}
	.big span {
		flex: 1 1 12rem;
		max-width: 34rem;
		text-wrap: balance;
	}
	.stat {
		font-family: var(--serif);
		font-size: clamp(2.6rem, 5.4vw, 3.5rem);
		font-weight: 600;
		line-height: 1;
		letter-spacing: -0.02em;
		text-transform: capitalize;
		box-shadow: 0 0.12em var(--pk); /* the pay colour, as on the earned bar */
	}

	/* ---------- jobs: one person figure per full-time job */
	.blocks {
		display: flex; /* no gap under the inline svg */
	}
	.blk {
		fill: var(--ink);
		animation: lv-pop var(--dur-base) var(--ease-out) backwards;
		animation-delay: calc(var(--i) * var(--dur-fast) / 4);
	}
	.held {
		fill: var(--pk);
	}
	/* part of a job: filled up to its share (#lv-part), outlined so an almost empty one still shows */
	.part {
		fill: url(#lv-part);
		stroke: var(--ref-2);
		stroke-width: 0.35;
	}
	@keyframes lv-pop {
		from {
			opacity: 0;
			translate: 0 1.5px;
		}
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		font-size: 0.8125rem;
		color: var(--ink-2);
		margin-top: 8px;
	}
	.legend svg {
		width: 11px;
		height: 13px;
		margin-right: 5px;
		vertical-align: -2px;
		fill: var(--ink);
	}

	/* ---------- the household's year (the answer, shown first) */
	.budget {
		margin: 6px 0 22px;
	}
	.year {
		display: grid;
		grid-template-columns: 9rem 1fr;
		gap: 8px;
		align-items: center;
		font-size: 0.8125rem;
		padding-top: 22px; /* the coins fall through this band, never over the heading */
	}
	/* the folded tools: a pill with a chevron that turns when open */
	.try-more {
		margin-top: 22px;
	}
	.try-more > summary {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		padding: 8px 18px;
		font-weight: 600;
		list-style: none;
	}
	.try-more > summary::-webkit-details-marker {
		display: none;
	}
	.try-more > summary::after {
		content: '';
		width: 7px;
		height: 7px;
		border-right: 2px solid currentColor;
		border-bottom: 2px solid currentColor;
		rotate: 45deg;
		translate: 0 -2px;
		transition: rotate var(--dur-fast) ease;
	}
	.try-more[open] > summary {
		margin-bottom: 20px;
	}
	.try-more[open] > summary::after {
		rotate: 225deg;
		translate: 0 2px;
	}
	.try-more > summary:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	@media (pointer: coarse) {
		input[type='range']::-webkit-slider-thumb {
			width: 28px;
			height: 28px;
			margin-top: -10px;
		}
		input[type='range']::-moz-range-thumb {
			width: 28px;
			height: 28px;
		}
	}
	.yl {
		color: var(--ink-2);
	}
	.ybw {
		position: relative;
		margin-right: 4.8rem; /* room for the value at the end of the bar */
		min-width: 0;
	}
	.yb {
		display: flex;
		height: 36px;
		border-radius: 4px;
		overflow: hidden;
	}
	/* treemap-like block: column widths are dollars on the axis, rows and pieces split them */
	.mosaic {
		height: 96px;
		animation: lv-draw var(--dur-slow) var(--ease-out);
	}
	@keyframes lv-draw {
		from {
			clip-path: inset(0 100% 0 0);
		}
		to {
			clip-path: inset(0);
		}
	}
	.col,
	.row {
		display: flex;
		min-width: 0;
		min-height: 0;
	}
	.col {
		flex: none;
		flex-direction: column;
		transition: width var(--dur-base) ease;
	}
	.row {
		flex-basis: 0;
	}
	.piece {
		flex: 1 1 0;
		min-width: 0;
		overflow: hidden;
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1.17; /* 14px at 12px text */
		background: var(--fed);
		color: var(--on-fed);
		box-shadow: inset -2px -2px 0 var(--page-2); /* separators drawn inside the piece */
	}
	.piece > span {
		display: block;
		padding: 4px 5px; /* on the label, not the piece: padding would skew the flex split */
	}
	.piece.tax {
		background: var(--ref);
		color: var(--ink);
	}
	.piece b {
		display: block;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	.earnp {
		display: block;
		height: 100%;
		background: var(--pk);
		border-radius: 0 4px 4px 0;
		transition:
			width 350ms ease,
			background-color 200ms ease;
	}
	.earnp.filling {
		transition: width 1300ms linear 350ms;
	}
	.endval {
		position: absolute;
		top: 50%;
		margin-left: 6px;
		transform: translateY(-50%);
		font-weight: 700;
		font-size: 0.8125rem;
		color: var(--ink);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
		transition: left 350ms ease;
	}
	/* while the coins land, the value is hidden (never under a coin) and appears when the fill is done */
	.endval.filling {
		visibility: hidden;
		transition: none;
	}
	.endval.waiting {
		visibility: hidden;
	}
	.coin {
		position: absolute;
		top: calc(50% - var(--size) / 2);
		width: var(--size);
		height: var(--size);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffd766, var(--coin) 60%, var(--coin-rim));
		box-shadow: inset 0 0 0 1.5px var(--coin-rim);
		color: #5a3a00;
		font-size: calc(var(--size) * 0.62);
		font-weight: 800;
		line-height: 1;
		pointer-events: none;
		z-index: 2;
		animation: coindrop var(--dur) cubic-bezier(0.45, 0, 0.9, 0.55) var(--delay) both;
	}
	@keyframes coindrop {
		0% {
			transform: translate(-50%, calc(-1 * var(--drop))) rotate(0deg);
			opacity: 0;
		}
		12% {
			opacity: 1;
		}
		82% {
			transform: translate(-50%, 0) rotate(var(--spin));
			opacity: 1;
		}
		100% {
			transform: translate(-50%, 3px) rotate(var(--spin)) scale(0.55);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.coin {
			display: none;
		}
		.earnp,
		.earnp.filling,
		.endval,
		.endval.filling {
			transition: none;
		}
	}
	.budget .note {
		margin: 12px 0 0;
	}
	@media (max-width: 640px) {
		.hh {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.ybw {
			margin-right: 4rem;
		}
		.year {
			grid-template-columns: 1fr;
			gap: 4px;
			padding-top: 4px;
		}
		.yl:empty {
			display: none;
		}
	}
</style>
