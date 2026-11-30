<script>
	import Story from '#lib/components/Story.svelte';
	import Living from '#lib/components/Living.svelte';
	import Dashboard from '#lib/components/Dashboard.svelte';
	import Takeaways from '#lib/components/Takeaways.svelte';
	import { scrollFade } from '#lib/scrollFade.js';
	import Tooltip from '#lib/components/Tooltip.svelte';
	import Methods from '#lib/components/Methods.svelte';
	import GuessChart from '#lib/components/charts/GuessChart.svelte';
	import ChapterNav from '#lib/components/ChapterNav.svelte';
	import { timeline } from '#lib/storyData.js';
	import { FIGURE, FIG_W, FIG_H } from '#lib/figure.js';
	import Scene from '#lib/components/Scene.svelte';
	import { switchTheme } from '#lib/theme.js';
	import { keepPlace } from '#lib/keepPlace.js';

	const start = timeline[0];
	const end = timeline.at(-1);
	const startMillions = (start.atOrBelow / 1000).toFixed(1); // 6.9
	// The opening's people: groups of `oneIn` hourly workers in 1979 (about 1 in 7 was
	// counted), one blue figure per group, in a different seat each time. Only 1979, so
	// the guess below is not spoiled.
	const oneIn = Math.round(100 / start.pct); // 7
	const crowd = Array.from({ length: 6 }, (_, g) => (g * 3 + 2) % oneIn);
	// a resized window or a rotated tablet keeps the reader where they were (#lib/keepPlace.js)
	$effect(() => keepPlace());
</script>

<svelte:head>
	<title>Earning a Wage, Not Making a Living: U.S. Minimum-Wage Workers</title>
	<!-- link previews (a shared link shows the title and one sentence) -->
	<meta property="og:type" content="article" />
	<meta property="og:title" content="Earning a wage, not making a living" />
	<meta property="og:description" content="Who works for the federal minimum wage or less, and is that paycheck enough to live on? An interactive story about U.S. minimum-wage workers, 1979–2024." />
	<meta name="twitter:card" content="summary" />
	<!-- the browser's own bar takes the opening's colour: day in the light theme, night in the dark one
	     (--hero-bg; the street light's switch updates it, Scene.svelte) -->
	<meta name="theme-color" media="(prefers-color-scheme: light)" content="#e8eef2" />
	<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0a0c10" />
	<link
		rel="icon"
		href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%2312161c'/%3E%3Ctext x='32' y='45' font-family='Georgia,serif' font-size='40' font-weight='700' text-anchor='middle' fill='%2386b6ef'%3E$%3C/text%3E%3C/svg%3E"
	/>
</svelte:head>

<a class="skip" href="#dashboard">Skip to the dashboard</a>
<!-- the street light's switch, for keyboards and screen readers: like the skip link, it shows on focus -->
<button class="skip" type="button" onclick={(e) => { const r = e.currentTarget.getBoundingClientRect(); switchTheme({ x: r.left + r.width / 2, y: r.bottom }); }}>Switch between day and night</button>
<ChapterNav />

<!-- The opening does one job: a title, one question, one picture and one way in. Numbers
     live in the sections that use them (6.9 million in the guess, $30.58 in Part 6), and the
     chapter bar does the navigating once the opening scrolls away. The picture is 1979
     only, so the guess is not spoiled. -->
<header class="hero" id="top">
	<!-- the street: a child care center, a diner that is hiring at $7.25, a hotel, the bus stop, a nail salon
	     and a store (decoration); busy by
	     day (the light theme), quiet at night (the dark one). Its street light switches the two -->
	<Scene kind="street" class="hero-street" />
	<div class="wrap hero-inner">
		<div class="hero-text">
			<p class="eyebrow">U.S. minimum-wage workers, {start.year}–{end.year}</p>
			<h1>Earning a wage, <span>not making a living.</span></h1>
			<p class="lede"><span>Who works for the federal minimum wage or less?</span> <span>And is that paycheck enough to live on?</span></p>
		</div>
		<figure class="crowd">
			<div class="seats" aria-hidden="true">
				{#each crowd as on, g}
					<svg viewBox="0 0 {oneIn * FIG_W} {FIG_H}" style:--g={g}>
						{#each { length: oneIn } as _, k}
							<path d={FIGURE} transform="translate({k * FIG_W})" data-mark data-fig data-focus={k === on || null} />
						{/each}
					</svg>
				{/each}
			</div>
			<figcaption>
				<strong>1 in {oneIn}</strong> hourly workers, <span class="key">shown in blue</span>, was paid at or below the federal minimum in {start.year}.
			</figcaption>
		</figure>
		<a class="cue" href="#guess"><span>Start with a guess</span><span class="arrow" aria-hidden="true">↓</span></a>
	</div>
</header>

<main>
	<section id="guess" class="guess-sec" aria-labelledby="guess-h">
		<div class="wrap">
			<p class="eyebrow" use:scrollFade>Before you read on</p>
			<h2 id="guess-h" use:scrollFade>First, take a guess</h2>
			<p class="ask" use:scrollFade>
				Picture {start.year}: <span class="num">{startMillions} million</span> hourly workers in the United States were paid the federal
				minimum wage or less. What do you think happened to that number over the next 45 years? Draw your guess, then see what
				really happened.
			</p>
			<!-- what "counted" means, once and early; says nothing about how the count changed, and leaves
			     Massachusetts ($15, not counted) to the story (tl-ma) -->
			<p class="note prose" use:scrollFade>
				In this story, “counted” means paid the federal minimum wage of that year, or less.
			</p>
			<GuessChart data={timeline} />
		</div>
	</section>

	<!-- Martini-glass order: the author-driven story and its conclusion first,
	     then the reader-driven dashboard, then the reference material. -->
	<Story />
	<Living />
	<Takeaways />
	<Dashboard />
	<Methods />
</main>

<footer class="wrap foot note">
	<p class="credits">CS 171 Visualization, Fall 2026 · Shallon Uwase, Leonard Amo-Kodieh, Getrude Ncube. Built with Svelte and D3.</p>
	<p>Data: BLS Current Population Survey and National Compensation Survey, U.S. Department of Labor, FRED, MIT Living Wage Calculator. Every number on the page is computed from the data files and checked by automated tests.</p>
	<p><a href="#top">Back to top ↑</a> · Prototype III · v4.14.3</p>
</footer>

<Tooltip />

<style>
	.hero {
		/* the street's height: by the screen's height, or on wide screens by its width (the drawing
		   is 8.8:1), so little of its top is cropped; the opening's content keeps clear of it */
		--street-h: max(clamp(92px, 19vh, 190px), min(11.36vw, 230px));
		position: relative;
		overflow: hidden;
		min-height: min(100vh, 900px);
		display: flex;
		align-items: center;
		padding: clamp(40px, 7vh, 90px) 0 max(clamp(72px, 15vh, 150px), calc(var(--street-h) - 40px));
		/* night: a blue glow above, a warm one from the street; by day (the light theme), the sun and a
		   haze (the tokens in app.css) */
		background:
			radial-gradient(900px 520px at 85% 0%, var(--hero-glow), transparent 62%),
			radial-gradient(700px 500px at 0% 100%, var(--hero-glow-2), transparent 60%), var(--hero-bg);
		color: var(--hero-ink);
	}
	/* the street along the bottom of the opening: faint lines; at night a few lit windows, by day a
	   busy street */
	.hero :global(.hero-street) {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: var(--street-h);
		--scene-ink: var(--street-ink);
		--scene-tint: transparent;
	}
	.hero-inner {
		position: relative;
		z-index: 1;
		width: 100%;
	}
	/* the opening's people: 1979 only (1 in 7), so the guess is not spoiled */
	.crowd {
		margin: clamp(22px, 3.6vh, 32px) 0 0;
		max-width: 36rem;
	}
	.seats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px 18px;
		margin-bottom: 10px;
	}
	.seats :global(svg) {
		width: 100%;
	}
	@media (forced-colors: none) {
		.seats :global([data-mark]) {
			fill: var(--hero-ink-2);
			fill-opacity: 0.3;
		}
		.seats :global([data-focus]) {
			fill: var(--fed);
			fill-opacity: 1;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		/* the people take their seats, then the counted ones light up (once, on load) */
		.seats :global(svg) {
			animation: seat 500ms var(--ease-out) calc(100ms + var(--g) * 90ms) backwards;
		}
		.seats :global([data-focus]) {
			animation: lit 650ms ease-out calc(850ms + var(--g) * 110ms) backwards;
		}
	}
	@keyframes seat {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
	@keyframes lit {
		from {
			fill: var(--hero-ink-2);
			fill-opacity: 0.3;
		}
	}
	figcaption {
		font-size: 0.9375rem;
		line-height: 1.45;
		text-wrap: pretty;
	}
	figcaption :global(strong) {
		font: 600 2rem/1 var(--serif);
		color: var(--hero-accent);
	}
	/* the key, inside the sentence: the words are the colour of the figures they name */
	.key {
		color: var(--hero-accent);
		font-weight: 600;
		white-space: nowrap;
	}
	@media (max-width: 559px) {
		.seats {
			grid-template-columns: 1fr 1fr;
		}
		.seats :global(svg:nth-child(n + 5)) {
			display: none;
		}
	}
	/* wide screens: the words and the button on the left, the picture beside them */
	@media (min-width: 1024px) {
		.hero-inner {
			display: grid;
			grid-template-columns: minmax(0, 1fr) clamp(220px, 21vw, 280px);
			grid-template-areas: 'text crowd' 'cue crowd';
			column-gap: 56px;
		}
		.hero-text {
			grid-area: text;
			align-self: end;
		}
		.crowd {
			grid-area: crowd;
			align-self: center;
			margin: 0;
		}
		.cue {
			grid-area: cue;
			align-self: start;
			justify-self: start;
		}
		.seats {
			grid-template-columns: 1fr;
			gap: 9px;
		}
	}
	.hero .eyebrow {
		color: var(--hero-accent-2);
	}
	h1 {
		font: 600 var(--fs-display) / 1.02 var(--serif);
		letter-spacing: -0.025em;
		margin: 8px 0 clamp(14px, 2.4vh, 24px);
		max-width: 16ch;
	}
	h1 span {
		display: block;
		font-style: italic;
		font-weight: 400;
		color: var(--hero-accent);
	}
	/* the smallest phones: the title keeps its two lines */
	@media (max-width: 359px) {
		h1 {
			font-size: 2.15rem;
		}
	}
	.lede {
		font-size: clamp(1.1rem, 1.7vw, 1.35rem);
		line-height: 1.5;
		color: var(--hero-ink-2);
		max-width: 34rem;
		margin: 0;
	}
	/* the two questions, one line each where they fit */
	.lede span {
		display: block;
		text-wrap: balance;
	}
	.cue {
		margin-top: clamp(22px, 3.8vh, 36px);
		display: inline-flex;
		align-items: center;
		gap: 10px;
		font-weight: 600;
		font-size: 0.95rem;
		color: var(--hero-bg);
		background: var(--hero-ink);
		padding: 10px 18px;
		border-radius: 999px;
		text-decoration: none;
	}
	.cue:hover {
		background: var(--hero-hover);
	}
	.hero :global(a:focus-visible) {
		outline-color: var(--hero-accent-2);
	}
	.guess-sec {
		padding: clamp(48px, 9vh, 96px) 0 clamp(40px, 7vh, 72px);
	}
	.guess-sec h2 {
		font-size: clamp(2rem, 4.4vw, 3.2rem);
		margin: 4px 0 14px;
	}
	.ask {
		font-size: 1.15rem;
		max-width: 44rem;
		margin: 0 0 22px;
	}
	.foot {
		padding: 24px 16px 48px;
		border-top: 1px solid var(--grid);
		margin-top: 24px;
	}
	.foot p {
		margin: 0 0 6px;
		max-width: 52rem;
	}
	.foot .credits {
		color: var(--ink);
		font-weight: 600;
	}
	/* phones: the opening is as tall as its content, so the guess shows below it */
	@media (max-width: 759px) {
		.hero {
			min-height: auto;
			padding: 36px 0 112px;
		}
		/* phones: the street stays under the button, in the opening's bottom padding */
		.hero :global(.hero-street) {
			height: 100px;
		}
	}
	/* paper: page ink on white (no dark band, no glow, no $7.25 watermark, no button to press) */
	@media print {
		.hero {
			--hero-ink-2: var(--ink-2);
			min-height: 0;
			padding: 0 0 16px;
			background: none;
			color: var(--ink);
		}
		.hero :global(*) {
			color: inherit !important;
		}
		.cue {
			display: none;
		}
	}
</style>
