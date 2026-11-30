<!--
  Conclusion as five takeaways in two tiers: "On the surface" (the falling share, as the
  Part 1 rows of figures: about 1 in 7 in 1979, 1 in 100 in 2024) above a waterline, and
  "Underneath" (four cards). Every small visual uses the story's person figure (one path,
  #lib/figure.js), blue for the group in focus: a row of 10 for "9 in 10", paired strips of
  10 figures filled to each share (a figure = 10%), and one adult filled to the share of a
  basic budget a $15 job covers. Every number is computed from the data.

  Entrance (once, when the section scrolls into view): the cards rise in with a short
  stagger, the big numbers count up to their final values, the figures fade in and the
  strips fill. Screen readers always get the final values. With reduced motion, or when the
  section is already on screen or has been scrolled past, everything is shown at once.
-->
<script>
	import { timeline, benefits, atMin2024, industryRows } from '#lib/storyData.js';
	import { MA_CASE as C } from '#lib/data/reference.js';
	import { fmtPct, fmtWorkers, fmtUSD } from '#lib/format.js';
	import { scrollFade } from '#lib/scrollFade.js';
	import { guess, fmtGuess } from '#lib/guess.svelte.js';
	import { FIGURE } from '#lib/figure.js';
	import Scene from './Scene.svelte';
	import { predict } from '#lib/predict.svelte.js';
	import { peopleModes } from '#lib/storyData.js';

	const t24 = timeline.at(-1);
	const belowShare = (100 * atMin2024.belowMin) / atMin2024.atOrBelow; // ~90%
	const lh = industryRows(2024)[0]; // leisure and hospitality
	const med = (g) => benefits.find((d) => d.benefit === 'medical' && d.group === g).access;
	const low10 = med('Lowest 10% wage category');
	const high10 = med('Highest 10% wage category');
	const cover = Math.round((100 * C.minimumWage) / C.livingWage); // 49
	// $15 / $7.25 = 2.07: "more than double the federal minimum"
	const dbl = `${C.minimumWage > 2 * t24.federalMin ? 'more than double' : 'above'} the federal minimum`;
	const filled = Math.round(belowShare / 10); // figures of 10
	// "about 1 in 7" (1979) and "about 1 in 100" (2024): 100 / the published rate, as in Part 1
	const ONE_IN = [timeline[0], t24].map((d) => [d.year, Math.round(100 / d.pct)]);
	const PER = 20; // figures per row: 2024's 100 figures as 20 × 5
	const YOUNG = peopleModes().age.find((g) => g.focus).mwN; // 43 of the 100 are 16 to 24 (Part 3)

	// ---------- entrance animation
	const DUR = 900; // count-up length per card
	const STAGGER = 110; // delay between cards
	const TOTAL = DUR + 4 * STAGGER;
	let sectionEl = $state();
	let armed = $state(false); // JS runs, motion allowed, section still below the fold: hide, then reveal
	let shown = $state(false);
	let elapsed = $state(TOTAL); // ms since the reveal started (TOTAL = finished)
	let counting = $derived(armed && elapsed < TOTAL);
	const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
	const p = (i) => ease((elapsed - i * STAGGER) / DUR);

	const finals = [fmtPct(t24.pct), `${Math.round(belowShare)}%`, '2 in 3', `${low10}%`, `${cover}%`];
	const counts = [
		() => fmtPct(t24.pct * p(0)),
		() => `${Math.round(Math.round(belowShare) * p(1))}%`,
		() => finals[2],
		() => `${Math.round(low10 * p(3))}%`,
		() => `${Math.round(cover * p(4))}%`
	];

	$effect(() => {
		if (!sectionEl) return;
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reduce || sectionEl.getBoundingClientRect().top < innerHeight * 0.9) return; // shown as is
		armed = true;
		elapsed = 0;
		let raf = 0;
		let done = false;
		const check = () => {
			if (done) return;
			const r = sectionEl.getBoundingClientRect();
			if (r.top > innerHeight * 0.8) return; // not reached yet
			done = true;
			if (r.bottom < 0) {
				// jumped past it (a link or the skip link): no animation, just the final state
				armed = false;
				return;
			}
			shown = true;
			const t0 = performance.now();
			const tick = (now) => {
				elapsed = now - t0;
				if (elapsed < TOTAL) raf = requestAnimationFrame(tick);
			};
			raf = requestAnimationFrame(tick);
		};
		const onScroll = () => requestAnimationFrame(check);
		// printing before the section was reached: the final state, not the hidden one (v4.14.2)
		const onPrint = (e) => {
			if (e.type !== 'beforeprint' && !e.matches) return;
			done = true;
			armed = false;
		};
		const mq = matchMedia('print');
		addEventListener('scroll', onScroll, { passive: true });
		addEventListener('resize', onScroll);
		addEventListener('beforeprint', onPrint);
		mq.addEventListener('change', onPrint);
		return () => {
			removeEventListener('scroll', onScroll);
			removeEventListener('resize', onScroll);
			removeEventListener('beforeprint', onPrint);
			mq.removeEventListener('change', onPrint);
			cancelAnimationFrame(raf);
		};
	});
</script>

{#snippet big(i)}
	<p class="big">
		{#if counting}<span aria-hidden="true">{counts[i]()}</span><span class="sr-only">{finals[i]}</span>{:else}{finals[i]}{/if}
	</p>
{/snippet}

<!-- one person figure, one path (#lib/figure.js, a 10 × 11.5 cell); m: 1 = data mark, 2 = data
     mark in focus, 0 = inside a strip (its <i> is the mark) -->
{#snippet fig(x, y, c, m, i)}
	<path class="f" d={FIGURE} transform="translate({x} {y})" fill={c} style:--i={i} data-fig data-mark={m ? '' : null} data-focus={m > 1 ? '' : null} />
{/snippet}

<!-- a strip of 10 figures filled to v% (the filled part clips a blue copy of the strip, drawn
     at the strip's full width: 100 / v of the clip; a percentage, so no container units) -->
{#snippet strip(label, v, c = 'var(--fed)')}
	<div class="srow">
		<span>{label}</span><b>{fmtPct(v)}</b>
		<span class="sbar">
			<svg viewBox="0 0 100 11.5" aria-hidden="true">{#each { length: 10 } as _, i}{@render fig(i * 10, 0, 'var(--ref-3)', 0, i)}{/each}</svg>
			<i style:width="{v}%" data-mark data-focus={c === 'var(--fed)' ? '' : null}><svg viewBox="0 0 100 11.5" style:width="{1e4 / v}%" aria-hidden="true">{#each { length: 10 } as _, i}{@render fig(i * 10, 0, c, 0, i)}{/each}</svg></i>
		</span>
	</div>
{/snippet}

<section id="conclusion" class="concl" class:armed class:shown aria-labelledby="concl-h" bind:this={sectionEl}>
	<div class="wrap">
		<p class="chapter closing" use:scrollFade><span class="chap-t">Takeaways</span></p>
		<p class="bridge" use:scrollFade>We began with a number that fell by 88%. On the surface, good news. Underneath, the pieces add up to the title of this story.</p>
		<h2 id="concl-h" use:scrollFade>What the data adds up to</h2>
		{#if guess.status === 'drawn' && guess.at2024 != null}
			{@const g = fmtGuess(guess.at2024)}
			<p class="callback">
				<span class="ghost" aria-hidden="true"></span>You drew <strong>{g == '0' ? 'almost none' : g}</strong> for 2024. The real number was
				<strong>{fmtWorkers(t24.atOrBelow)}</strong>, but the $7.25 line they are counted against has not moved since 2009.
			</p>
		{/if}
		{#if predict.age != null}
			<p class="callback">
				You guessed <strong>{predict.age}</strong> of the 100 were 16 to 24 years old. The real number was <strong>{YOUNG}</strong>, more than
				twice their share among all hourly workers.
			</p>
		{/if}

		<div class="tiers">
			<div class="tier surface">
				<p class="tier-label">On the surface</p>
				<ol class="cards">
					<li style="--d: 0ms">
						<div class="st">
							{@render big(0)}
							<p>of hourly workers were at or below the federal minimum in 2024, but that minimum has been stuck at $7.25 since 2009.</p>
							<p class="links"><a class="backlink" href="#part-1">See Part 1 ↑</a></p>
						</div>
						<div class="one-in" role="img" aria-label="About 1 in {ONE_IN[0][1]} hourly workers was at or below the federal minimum in {ONE_IN[0][0]}, about 1 in {ONE_IN[1][1]} in {ONE_IN[1][0]}: one blue figure in each group">
							{#each ONE_IN as [yr, n] (yr)}
								<p class="oi"><span>{yr}</span> <b>1 in {n}</b></p>
								<svg viewBox="0 0 {Math.min(n, PER) * 10} {Math.ceil(n / PER) * 11.5}" style:width="{(100 * Math.min(n, PER)) / PER}%">
									{#each { length: n } as _, i}{@render fig((i % PER) * 10, Math.floor(i / PER) * 11.5, i ? 'var(--ref)' : 'var(--fed)', i ? 1 : 2, i ? i : n + 4)}{/each}
								</svg>
							{/each}
						</div>
					</li>
				</ol>
			</div>
			<div class="tier under">
				<p class="tier-label">Underneath</p>
				<ol class="cards" start="2">
					<li style="--d: {STAGGER}ms">
						<div class="viz" role="img" aria-label="{Math.round(belowShare)}% of those counted were paid less than $7.25 in base pay: {filled} of 10 figures, each figure is 10%">
							<div class="srow">
								<span>Base pay under $7.25</span><b>{filled} of 10</b>
								<svg viewBox="0 0 100 11.5">{#each { length: 10 } as _, i}{@render fig(i * 10, 0, i < filled ? 'var(--fed)' : 'var(--ref)', i < filled ? 2 : 1, i)}{/each}</svg>
							</div>
						</div>
						{@render big(1)}
						<p>of those counted were paid less than $7.25 in base pay, which the federal tipped wage allows.</p>
						<p class="links"><a class="backlink" href="#part-2">See Part 2 ↑</a></p>
					</li>
					<li style="--d: {2 * STAGGER}ms">
						<div class="viz stack" role="img" aria-label="Leisure and hospitality's share: {fmtPct(lh.hourlyShare)} of all hourly workers, {fmtPct(lh.mwShare)} of those counted. Each figure is 10%">
							{@render strip('All hourly', lh.hourlyShare)}
							{@render strip('Those counted', lh.mwShare)}
						</div>
						{@render big(2)}
						<p>of those counted work in leisure and hospitality, an industry with {fmtPct(lh.hourlyShare)} of all hourly workers.</p>
						<p class="links"><a class="backlink" href="#part-4">See Part 4 ↑</a></p>
					</li>
					<li style="--d: {3 * STAGGER}ms">
						<div class="viz stack" role="img" aria-label="Offered health insurance: {low10}% in the lowest-paid 10% of jobs, {high10}% in the highest-paid 10%. Each figure is 10%">
							{@render strip('Lowest-paid 10%', low10)}
							{@render strip('Highest-paid 10%', high10, 'var(--ref-2)')}
						</div>
						{@render big(3)}
						<p>of private-industry workers in the lowest-paid 10% of jobs were offered health insurance, vs. {high10}% in the highest-paid 10%.</p>
						<p class="links"><a class="backlink" href="#part-5">See Part 5 ↑</a></p>
					</li>
					<li class="key" style="--d: {4 * STAGGER}ms">
						<div class="viz gauge" role="img" aria-label="One adult in Massachusetts: a full-time $15 job covers {cover}% of a basic budget, {fmtUSD(C.minimumWage)} of {fmtUSD(C.livingWage)} an hour">
							<span class="gtrack">
								<svg viewBox="1.7 0.65 6.6 9.95" aria-hidden="true">{@render fig(0, 0, 'var(--ref-3)', 0, 0)}</svg>
								<i style:width="{cover}%" data-mark data-focus><svg viewBox="1.7 0.65 6.6 9.95" aria-hidden="true">{@render fig(0, 0, 'var(--ma)', 0, 0)}</svg></i>
							</span>
							<span class="glab"><span><b>{fmtUSD(C.minimumWage)}</b> earned</span><span><b>{fmtUSD(C.livingWage)}</b> needed</span><span>for one adult</span></span>
						</div>
						{@render big(4)}
						<p>of a basic budget for one adult in Massachusetts is covered by a full-time job at $15, {dbl}.</p>
						<p class="links"><a class="backlink" href="#living">See Part 6 ↑</a><a class="backlink" href="#wage-try">Try other wages ↑</a></p>
					</li>
				</ol>
			</div>
		</div>
	</div>

	<div class="verdict band-ink">
		<div class="wrap">
			<!-- the scene from Part 1, once more, before the last words (the same numbers as the tl-ma step) -->
			<p class="echo">Remember the 16-year-old starting a $7.25 job in 2009? By 2024 they were 31, and the federal minimum still had not moved.</p>
			<p class="kicker"><span>Earning a wage,</span> <span>not</span> <span>making a living.</span></p>
			<p class="sub">
				Fewer people are paid at or below the federal minimum than in 1979, but that minimum has not moved since 2009. And a full-time
				job at $15, {C.minimumWage > 2 * t24.federalMin ? 'more than double it' : 'above it'}, still covers only {cover}% of a basic budget
				for one adult in Massachusetts.
			</p>
			<p class="handoff">
				<a class="cta cta-main" href="#dashboard">Check it yourself: explore the data ↓</a>
				<a class="cta cta-alt" href="#methods">How we measured this ↓</a>
			</p>
		</div>
		<!-- the same street as the opening, still open late (decoration) -->
		<Scene kind="street" class="verdict-street" />
	</div>
</section>

<style>
	.concl {
		padding: 56px 0 0;
	}
	.callback {
		max-width: 46rem;
		margin: -6px 0 22px;
		color: var(--ink-2);
	}
	.callback strong {
		color: var(--ink);
	}
	.ghost {
		display: inline-block;
		width: 22px;
		height: 0;
		border-top: 2px dashed var(--ink);
		margin-right: 8px;
		vertical-align: 4px;
	}
	.tier-label {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--ink-2);
		margin: 0 0 10px;
	}
	/* the waterline: what the headline number says, then what lies under it */
	.under {
		margin-top: 34px;
		padding-top: 12px;
		border-top: 1px dashed var(--ref-2);
	}
	.under .cards {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
	@media (max-width: 1000px) {
		.under .cards {
			grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
		}
	}
	.surface .cards li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 18px 48px;
		border-top: 1px solid var(--grid);
		padding-top: 14px;
	}
	.st {
		flex: 1 1 15rem;
		max-width: 27rem;
	}
	.surface .cards .big {
		margin-top: 0;
		color: var(--ink-2);
	}
	.one-in {
		flex: 1 1 15rem;
		max-width: 22rem;
		display: grid;
		gap: 4px;
	}
	.oi {
		display: flex;
		gap: 8px;
		align-items: baseline;
		font-size: 0.8125rem !important;
		margin-top: 6px !important;
	}
	.oi span {
		font-weight: 600;
	}
	.oi b {
		color: var(--fed-deep);
	}
		.links {
		display: flex;
		flex-wrap: wrap;
		gap: 0 14px;
		margin-top: 6px !important;
	}
	.backlink {
		display: inline-flex;
		align-items: center;
		min-height: 28px;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--link);
		text-decoration: none;
	}
	.backlink:hover {
		text-decoration: underline;
	}
	@media (pointer: coarse) {
		.backlink {
			min-height: 44px;
		}
	}
	/* closing verdict strip: echoes the opening (hero tokens): day in the light theme, night in the dark one */
	.verdict {
		margin-top: 48px;
		padding: 52px 0 0;
		background: var(--hero-bg);
		color: var(--hero-ink);
	}
	.verdict :global(.verdict-street) {
		/* on wide screens it grows with the width (the drawing is 8.8:1), so little of its top is cropped */
		height: max(clamp(92px, 17vh, 170px), min(11.36vw, 230px));
		margin-top: 28px;
		--scene-ink: var(--street-ink);
		--scene-tint: transparent;
	}
	.echo {
		max-width: 40rem;
		margin: 0 0 18px;
		font: italic 400 clamp(1.1rem, 1.8vw, 1.3rem) / 1.45 var(--serif);
		color: var(--hero-ink-2);
	}
	.kicker {
		font-family: var(--serif);
		font-size: clamp(2.1rem, 6vw, 4rem);
		font-weight: 600;
		line-height: 1.04;
		letter-spacing: -0.015em;
		margin: 0 0 20px;
		color: var(--hero-ink);
	}
	.kicker span {
		display: block;
	}
	.kicker span:first-child {
		color: var(--hero-ink-2);
	}
	.kicker span:nth-child(2) {
		font-size: 0.55em;
		font-style: italic;
		font-weight: 400;
		margin: 0.2em 0 0.1em;
		color: var(--hero-ink-2);
	}
	.sub {
		margin: 0 0 24px;
		max-width: 42rem;
		color: var(--hero-ink-2);
	}
	.handoff {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 12px;
		margin: 0;
	}
	.cta {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: 10px 18px;
		border-radius: 999px;
		font-weight: 600;
		text-decoration: none;
	}
	.cta-main {
		background: var(--hero-ink);
		color: var(--hero-bg);
	}
	.cta-main:hover {
		background: var(--hero-hover);
	}
	.cta-alt {
		color: var(--hero-ink);
		border: 1px solid var(--hero-line);
	}
	.cta-alt:hover {
		border-color: var(--hero-ink);
	}
	.verdict :global(a:focus-visible) {
		outline-color: var(--hero-accent-2);
	}
	h2 {
		font-size: clamp(1.8rem, 3.6vw, 2.7rem);
		margin: 4px 0 20px;
	}
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 30px 26px;
	}
	.cards li {
		border-top: 2px solid var(--ink);
		padding-top: 12px;
		min-width: 0;
	}
	.cards li.key {
		border-top-color: var(--fed);
	}
	.cards p {
		margin: 0;
		font-size: 0.9375rem;
		color: var(--ink-2);
	}
	.cards .big {
		font-family: var(--serif);
		font-size: clamp(2.5rem, 4.4vw, 3.25rem);
		font-weight: 600;
		color: var(--ink);
		line-height: 1;
		letter-spacing: -0.01em;
		margin: 14px 0 8px;
	}
	.cards .key .big {
		color: var(--fed-deep);
	}
	svg {
		display: block;
		overflow: visible;
	}
	/* every card's visual sits in the same box, bottom-aligned, so the big numbers line up */
	.viz {
		height: 100px;
		display: grid;
		align-content: end;
		gap: 8px;
		max-width: 232px;
	}
	.srow {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 3px 8px;
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	.srow > svg,
	.sbar {
		grid-column: 1 / -1;
	}
	.srow b {
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	/* a strip is a whole (100%): the blue copy is clipped to the share (its width is set inline
	   as a percentage of the clip, so it works without container query units) */
	.sbar,
	.gtrack {
		position: relative;
		display: block;
	}
	.sbar i,
	.gtrack i {
		position: absolute;
		inset: 0 auto 0 0;
		overflow: hidden;
	}
	.gauge {
		grid-template-columns: auto 1fr;
		align-items: end;
		gap: 0 14px;
	}
	.gtrack,
	.gtrack i svg {
		width: 52px;
	}
	.glab {
		display: grid;
		gap: 2px;
		font-size: 0.75rem;
		color: var(--ink-2);
		padding-bottom: 2px;
	}
	.glab b {
		color: var(--ink);
	}
	/* orange marks the $15 pay as an underline: orange text at 12px would fail 4.5:1 */
	.glab span:first-child b {
		box-shadow: inset 0 -2px 0 var(--ma);
	}

	/* ---------- entrance (only when .armed: JS ran, motion allowed, not yet seen) */
	.armed .cards li {
		opacity: 0;
		transform: translateY(18px);
	}
	.armed.shown .cards li {
		opacity: 1;
		transform: none;
		transition:
			opacity 500ms ease var(--d),
			transform 650ms cubic-bezier(0.2, 0.7, 0.2, 1) var(--d);
	}
	/* figures fade in one by one (opacity only: a CSS transform would replace the path's
	   transform="translate(…)" attribute) */
	.armed .f {
		opacity: 0;
	}
	.armed.shown .f {
		opacity: 1;
		transition: opacity 300ms ease calc(var(--d) + 200ms + var(--i) * 6ms);
	}
	.armed :is(.sbar, .gtrack) i {
		clip-path: inset(0 100% 0 0);
	}
	.armed.shown :is(.sbar, .gtrack) i {
		clip-path: inset(0);
		transition: clip-path 800ms cubic-bezier(0.3, 0.7, 0.2, 1) calc(var(--d) + 320ms);
	}
	.armed.shown .srow + .srow i {
		transition-delay: calc(var(--d) + 520ms);
	}
	/* on paper nothing waits to be revealed */
	@media print {
		.armed .cards li,
		.armed .f {
			opacity: 1;
			transform: none;
		}
		.armed :is(.sbar, .gtrack) i {
			clip-path: inset(0);
		}
	}
</style>
