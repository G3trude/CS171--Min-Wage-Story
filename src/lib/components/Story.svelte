<!--
  Guided scrollytelling, open format (no boxed text). Desktop: steps scroll past a
  sticky chart that changes per step. Narrow screens: each step shows its own chart
  inline, so nothing is cropped on a phone. Every key number is in the step text, so
  the story never depends on hover or animation.

  The active step is computed from scroll position (the step that contains the
  middle of the viewport, otherwise the nearest one), so scrolling backwards shows
  the right chart.

  TRANSITION GRAMMAR. Each kind of change between charts has one kind of motion, so
  the motion itself says what kind of change it is (Heer & Robertson 2007: consistent
  mappings, one meaning per transition). The kind is chosen in update() from the old
  chart, the new chart and the scroll direction:
    tl → tl              none     the timeline morphs and zooms itself (same data, new view); count →
                                  rate is the staged rescale: labels out, the line reshapes, labels in
    tl → people          coins    a waitress pours the counts in: where the window has room, all
                                  of her walks in from the left and stands beside the chart; on
                                  smaller windows only her arm reaches in. The counts pour out of
                                  her coffee pot as water and flow over the counted grid, filling
                                  its seats from where the stream lands; a flick of the pot tosses
                                  the coins onto the tips piece of the tipped-wage bar, and she goes
                                  back out to the left (v4.10)
    people → people      none     split → who → who-sex → who-hours: the same 100 figures are
                                  re-sorted in place (PeopleGrid colour wave), the comparison
                                  grid takes the place of the tipped-wage bar
    people → lines       float    the 100 people float up and away like balloons (each figure,
                                  in its own time); the rate lines then draw themselves left to
                                  right, a worker riding the tip of the blue one (GroupLines)
    lines → industry     serve    a server walks in from the right with a tray and serves the
                                  next chart: "where they work" arrives the way a meal does
    industry → benefits  mop      a cleaner (the hotel worker the industry step just pictured)
                                  walks across the panel and mops the old chart away; the next
                                  one is revealed behind the mop (both frames clipped at the mop)
                                  The workers of the story do the work of changing its charts,
                                  and walk on, off the panel (startMop).
    backwards            back     a quick crossfade
    rapid jumps, fast scrolling and prefers-reduced-motion: instant
  Charts that build (people, lines, benefits) start once the frame has landed
  (BUILD_AFTER); coming back up to them shows them finished (the direction of the last step
  change, even inside one chart: Part 3 → Part 2 does not rebuild the tipped-wage bar).
  The old frame has left before the new one shows.

  Frames are centred in a sticky area of fixed height, so a taller or shorter chart
  never moves the step dots or makes the panel jump.

  TEXT FADES: each step's text fades in as it rises into the lower part of the screen and
  fades out in a thin band under the chapter bar, in both directions (a jump never lands on
  faded text). It is scroll-linked, not timed (use:scrollFade, #lib/scrollFade.js, shared
  with the section intros, which only fade in): stop half way and the text stays half
  faded. Wide: the whole step. Narrow: the text and its inline chart fade apart (the chart
  without drift). Off under prefers-reduced-motion; a step that holds keyboard focus is
  always fully shown.

  Keyboard and screen readers (wide): only the active step's chart is in the sticky panel,
  so every step also carries its chart's title and description (`alt`) as screen-reader
  text and a "Go to the chart" link (shown on focus) that makes the step active and moves
  focus to the chart frame; "Back to the text" at the end of the panel returns to the step.
  Chart heights come from the room in the panel (short laptops smaller, tall screens
  larger). The active step is kept when the layout switches (resize, rotation), and print
  uses the narrow layout with every chart drawn static.

  Also here: chapter openers (on the first step of each part, with id="part-N": "Part 2 of
  6" with progress ticks, a large numeral, the part title, the hook as the bridge), hover, tap or keyboard focus on a highlighted year in the text to find it
  on the chart (data-year spans), step dots under the sticky chart, and one
  scroll-controlled moment (the story has no links out to the dashboard: it comes after): on steps whose `tl.scrub` is true the timeline is revealed as
  the reader scrolls (`progress`, complete by 45% of the step; 1 when the step is entered
  from below; null on phones and under reduced motion).
  Test hook: `.frame[data-settled]` is "false" while frames swap and "true" when done.
-->
<script>
	import { flushSync } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { fade } from 'svelte/transition';
	import { DUR, reduced } from '#lib/motion.js';
	import { guess } from '#lib/guess.svelte.js';
	import { scrollFade } from '#lib/scrollFade.js';
	import TimelineChart from './charts/TimelineChart.svelte';
	import PeopleStory from './charts/PeopleStory.svelte';
	import GroupLines from './charts/GroupLines.svelte';
	import BenefitsChart from './charts/BenefitsChart.svelte';
	import Scene from './Scene.svelte';
	import Predict from './Predict.svelte';
	import PickOne from './PickOne.svelte';
	import { predict, INDUSTRY_PICKS } from '#lib/predict.svelte.js';
	import { peopleModes, industryRows } from '#lib/storyData.js';
	import { timeline, t1979, t2024, benefits, allRate, rateSeries } from '#lib/storyData.js';
	import { STEPS, picture } from '#lib/storySteps.js';
	import { flowRanks, FLOW_STEP, SEAT_C } from '#lib/flow.js';

	let active = $state(0);
	let vw = $state(1200);
	let vh = $state(800);
	// printing: the narrow layout (each step with its own chart, drawn static) at any width
	let printing = $state(false);
	// Three layouts. 'cols' (960 px and up): the sticky chart beside the steps. 'stacked'
	// (side panels and tablets: 720–959 px wide, 820 px tall or more): the same sticky story with
	// the chart pinned under the chapter bar and the steps passing under it, read in the room
	// below the chart. 'narrow' (phones, short windows, print): each step with its own chart.
	// `wide` means the sticky panel (either of the first two).
	let cols = $derived(vw >= 960);
	let stacked = $derived(!cols && vw >= 720 && vh >= 820 && !printing);
	let wide = $derived((cols || stacked) && !printing);
	let layout = $derived(printing ? 'print' : cols ? 'cols' : stacked ? 'stacked' : 'narrow');
	let navH = $state(48);
	// stacked: the pinned panel takes 64% of the screen under the chapter bar (at least 380 px),
	// leaving at least 260 px for the text
	let panelH = $derived(Math.round(Math.max(380, Math.min((vh - navH) * 0.64, vh - navH - 260))));
	// the line a step is read at: the middle of the screen, or of the room under the stacked panel
	const focalY = () => (stacked ? navH + panelH + (innerHeight - navH - panelH) / 2 : innerHeight / 2);
	// bring a step to that line (a step taller than the room starts at its top)
	function toStep(el, behavior = 'instant') {
		if (!el) return;
		const r = el.getBoundingClientRect();
		const top = stacked ? navH + panelH : navH;
		const y = r.height > innerHeight - top - 60 ? r.top - top - 8 : r.top + r.height / 2 - focalY();
		scrollTo({ top: scrollY + y, behavior });
	}
	let reduce = $state(false);
	// direction of the last step change (every step, not only a change of chart): charts you
	// come back up to appear finished, even inside one chart (Part 3 → Part 2)
	let dir = $state(1);
	const grow = (inline) => !printing && (inline || dir > 0);

	// the two rate-line steps: [series, the group in focus, the groups' name in the title]
	const LINES = { edu: [rateSeries('education'), 'Less than HS', 'education'], race: [rateSeries('race'), 'Black', 'race/ethnicity'] };

	let stepEls = [];
	// Steps that share a chart share a key, so the chart stays mounted and animates
	// between them: the timeline steps ('tl'), and education/race ('lines').
	// Part 2 and the first three steps of Part 3 share the "100 people" chart ('people'):
	// it stays mounted and re-sorts the same 100 figures.
	const keyOf = (c) => (c.startsWith('tl-') ? 'tl' : LINES[c] ? 'lines' : c === 'split' || c.startsWith('who') ? 'people' : c);
	let chartKey = $derived(keyOf(STEPS[active].chart));

	// ---------- chart heights from the room in the sticky panel
	// The panel is the screen minus the chapter bar (48) and the step dots (62; 40 on short
	// screens, see CSS). A frame adds its rule and padding (22), its title and, above 680 px,
	// its source; their lines are estimated from the longest title and source among the steps
	// that share the chart, so a chart keeps one height while its steps change.
	const longest = (k, f) => Math.max(...STEPS.filter((s) => keyOf(s.chart) === k).map((s) => (s[f] ?? '').length));
	function room(k) {
		if (stacked) {
			// the panel minus the step dots (40), the frame's rule and padding (22), 6 to spare,
			// the title's 8 px margin and the title
			const w = vw - 40;
			const lines = (f, cw, lh) => Math.ceil((longest(k, f) * cw) / w) * lh;
			return panelH - 76 - lines('chartTitle', 8.2, 24.4);
		}
		const col = (Math.min(vw - 17, 1248) - 80) * 0.58 - 8; // the sticky column's text width
		const h = (f, w, lh) => Math.ceil((longest(k, f) * w) / col) * lh; // lines × line height
		// 48 + dots + 22 + 6 to spare + the title's 8 px margin; a source line has 10 px above it
		return vh - (vh > 760 ? 144 : 122) - h('chartTitle', 8.2, 24.4);
	}
	// the caps: 520 on laptops; a tall window (a 1080p monitor or more) gets a taller chart
	let tallCap = $derived(vh >= 1000 ? 620 : 520);
	let tlH = $derived(Math.round(Math.min(tallCap, Math.max(280, room('tl')))));
	let linesH = $derived(Math.round(Math.min(tallCap + 18, Math.max(240, room('lines') - 22)))); // GroupLines adds 22

	// "2 of 3" inside a part, for the step dots under the sticky chart
	const partInfo = STEPS.map((s) => {
		const same = STEPS.filter((t) => t.part === s.part);
		return { n: same.indexOf(s) + 1, of: same.length };
	});
	// the numbered parts, for "Part 2 of 6" and its ticks on each chapter opener: the story's
	// parts, then Part 6 (the cost of a basic life, Living.svelte), as in the chapter bar
	const PARTS = [...new Set(STEPS.map((s) => s.part).filter(Boolean)), 6];
	// a small drawing of someone at work above each chapter opener (decoration, #lib/scenes.js)
	const SCENES = { 1: 'clock', 2: 'server', 3: 'cashier', 4: 'cook', 5: 'sick' };
	let partSteps = $derived(STEPS.map((s, i) => ({ s, i })).filter((o) => o.s.part != null && o.s.part === STEPS[active].part));
	function goTo(i) {
		toStep(stepEls[i], reduce ? 'instant' : 'smooth');
	}
	// a bridge that refers to the reader's own line only makes sense if they drew one
	const bridgeOf = (s) =>
		s.chart === 'who' && predict.age != null
			? answer(predict.age)
			: s.chart === 'industry' && predict.industry
				? answerPick(predict.industry)
				: s.bridgeNoGuess && guess.status !== 'drawn'
					? s.bridgeNoGuess
					: s.bridge;
	// the answer to the reader's pick at the end of Part 3 opens the industry sort (PickOne.svelte)
	const TOP_INDUSTRY = industryRows(2024)[0].key; // leisure and hospitality, 65 of the 100
	function answerPick(key) {
		const o = INDUSTRY_PICKS.find((p) => p.key === key);
		if (!o) return '';
		return `You picked ${o.label.toLowerCase()}. ${o.group === TOP_INDUSTRY ? 'Right.' : 'Most of the 100 work somewhere else.'}`;
	}
	// the answer to the reader's guess at the end of Part 2 opens the age sort (Predict.svelte)
	const YOUNG = peopleModes().age.find((g) => g.focus).mwN; // 43 of 100
	function answer(g) {
		const off = Math.abs(g - YOUNG);
		return `You guessed ${g}. ${off === 0 ? 'Exactly right.' : off <= 4 ? 'Very close.' : g < YOUNG ? 'The real number is higher.' : 'The real number is lower.'}`;
	}
	// "Sort them and see": on to the age sort, with focus on its finding so it is read out
	function seeAnswer(i) {
		const j = i + 1;
		lastSwap = -Infinity; // a one-step move: the re-sort plays
		goTo(j);
		document.getElementById('step-h-' + j)?.focus({ preventScroll: true });
	}
	// the body's first paragraph continues the bridge and the finding; any later ones follow
	function splitBody(html) {
		const m = /^\s*<p>([\s\S]*?)<\/p>([\s\S]*)$/.exec(html ?? '');
		return m ? { first: m[1], rest: m[2].trim() } : { first: html ?? '', rest: '' };
	}

	// ---------- transition grammar
	const FORWARD = { people: 'coins', lines: 'float', industry: 'serve', benefits: 'mop' };
	const MOP = 1700; // ms for a worker (the server, the cleaner) to cross the panel
	let trans = $state({ kind: 'instant', dir: 1 });
	let lastSwap = -Infinity;
	let fast = false;
	let laidOut; // the layout ('cols', 'stacked', 'narrow', 'print') the steps were last measured in, see the effect below
	let reading = false; // the middle of the screen is inside the story's steps (set by update())
	function pick(from, to, dir) {
		const now = performance.now();
		const rapid = now - lastSwap < 600;
		lastSwap = now;
		if (reduced() || rapid || fast || !wide) return { kind: 'instant', dir };
		if (dir > 0) {
			// coins only when the timeline turns into the pay chart
			if (to === 'people' && from !== 'tl') return { kind: 'regroup', dir };
			return { kind: FORWARD[to] ?? 'back', dir };
		}
		// backwards: a quick crossfade (never coins, and no worker walks backwards)
		return { kind: 'back', dir };
	}

	// ---------- active step from scroll position (works in both directions)
	function update() {
		// the layout is switching (the effect below has not brought the step back yet): keep the step
		if (laidOut != null && laidOut !== layout) return;
		const focal = focalY();
		const first = stepEls[0]?.getBoundingClientRect();
		const last = stepEls.at(-1)?.getBoundingClientRect();
		reading = !!first && !!last && first.top <= focal && last.bottom >= focal;
		let best = 0;
		let bestD = Infinity;
		for (let i = 0; i < stepEls.length; i++) {
			const el = stepEls[i];
			if (!el) continue;
			const r = el.getBoundingClientRect();
			if (r.top <= focal && r.bottom >= focal) {
				best = i;
				break;
			}
			const d = Math.min(Math.abs(r.top - focal), Math.abs(r.bottom - focal));
			if (d < bestD) {
				bestD = d;
				best = i;
			}
		}
		if (best !== active) {
			const from = keyOf(STEPS[active].chart);
			const to = keyOf(STEPS[best].chart);
			dir = best > active ? 1 : -1;
			enteredFromBelow = dir < 0;
			// the reader has moved on (a jump passing through, or the next step): dots in flight
			// would land where the seats were, so they go at once (a new pour starts below if due)
			if (pourRaf) stopPour();
			if (waitress) stopWaitress();
			if (from !== to) {
				trans = pick(from, to, dir);
				settled = false;
				clearTimeout(settleTimer);
				settleTimer = setTimeout(() => (settled = true), 1900); // fallback if no introend fires
				if (trans.kind === 'coins') requestAnimationFrame(startCoins); // one frame after the swap
				else if (coins.length) coins = []; // scrolling back while coins fall: they go at once
				startMop(trans.kind === 'mop' || trans.kind === 'serve' ? trans.kind : null);
			}
			active = best;
		}
		progress = scrubProgress(best, focal);
	}
	// ---------- scroll-controlled reveal (steps with tl.scrub)
	let progress = $state(null);
	let enteredFromBelow = false;
	function scrubProgress(i, focal) {
		if (!wide || reduce || !STEPS[i]?.tl?.scrub) return null;
		if (enteredFromBelow) return 1; // coming back up: the line is already complete
		const r = stepEls[i]?.getBoundingClientRect();
		if (!r || !r.height) return null;
		const p = (focal - r.top) / r.height / 0.45; // complete by 45% of the step (before its text is centred)
		return Math.round(Math.min(1, Math.max(0, p)) * 1000) / 1000;
	}
	const progressFor = (i) => (i === active ? progress : null);

	// ---------- test hook: are the frames settled?
	let settled = $state(true);
	let settleTimer;
	$effect(() => {
		reduce = reduced();
		const measure = () => {
			vh = document.documentElement.clientHeight; // steady on iPad (innerHeight follows the toolbar)
			navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 48;
		};
		measure();
		let ticking = false;
		let lastY = scrollY;
		const onScroll = () => {
			if (ticking) return;
			ticking = true;
			requestAnimationFrame(() => {
				ticking = false;
				// a jump (nav link, skip link) moves far in one frame: no effects on the way
				fast = Math.abs(scrollY - lastY) > innerHeight * 0.6;
				lastY = scrollY;
				update();
			});
		};
		const onResize = () => {
			measure();
			onScroll();
		};
		// print: the narrow layout with static charts, rendered before the browser lays out the pages
		const onPrint = (e) => {
			printing = e.type === 'beforeprint' || !!e.matches;
			flushSync();
		};
		// stacked: a control in the text that gets keyboard focus while it is behind the pinned
		// chart (Shift+Tab back up the story) comes down into the room below it (focus not obscured)
		const onFocus = (e) => {
			if (!stacked || !(e.target instanceof Element) || !e.target.closest('#story .steps')) return;
			const r = e.target.getBoundingClientRect();
			const top = navH + panelH + 12;
			if (r.top < top) scrollBy({ top: r.top - top, behavior: 'instant' });
		};
		const ac = new AbortController(); // one call removes every listener below
		const o = { passive: true, signal: ac.signal };
		update();
		addEventListener('focusin', onFocus, o);
		addEventListener('scroll', onScroll, o);
		addEventListener('resize', onResize, o);
		addEventListener('beforeprint', onPrint, o);
		addEventListener('afterprint', onPrint, o);
		matchMedia('print').addEventListener?.('change', onPrint, o);
		return () => ac.abort();
	});

	// keep the reading position when the layout switches (resize across 960 or 600 px, tablet
	// rotation, print): the step that was active comes back to the reading line (or, if taller
	// than the room, to the top), once now and once more after the charts have measured themselves.
	// Only while the reader is in the story: above it (the opening, the guess) or below it, the
	// active step is just the nearest one, and bringing it back would throw the reader into
	// the story (the browser keeps the place there by itself).
	$effect(() => {
		const l = layout;
		if (laidOut != null && l !== laidOut && reading) {
			const el = stepEls[active]; // update() has not run yet: still the step that was active
			const back = () => toStep(el);
			back();
			requestAnimationFrame(() => requestAnimationFrame(back));
		}
		laidOut = l;
	});

	// ---------- keyboard and screen readers (wide): from a step to its chart and back
	function toChart(e, i) {
		e.preventDefault();
		lastSwap = performance.now(); // a jump: the chart changes at once
		toStep(stepEls[i]);
		update();
		flushSync();
		[...document.querySelectorAll('#story .frame')].at(-1)?.focus();
	}
	function toText(e) {
		e.preventDefault();
		document.getElementById('step-h-' + active)?.focus();
	}

	// The new frame: [delay, duration, css, easing]. Svelte calls css(t, u) with t: 0 → 1 and
	// u = 1 − t. It waits until the old frame has gone (delay ≥ that frame's outro below), so
	// two charts never show on top of each other. No css = a plain fade; no easing = linear.
	const op = (t) => `opacity:${t}`;
	function frameIn(node, { kind, dir }) {
		const [delay, duration, css = op, easing] = {
			coins: [520, 650, (t, u) => op(t) + `;transform:translateY(${u * 40}px)`, cubicOut], // rises from the bottom as the coins land
			regroup: [160, 360, (t, u) => op(t) + `;transform:translateY(${u * 14}px)`, cubicOut],
			fade: [140, 200],
			float: [640, 300], // after the people have floated off
			// revealed behind the mop: the part of the panel the cleaner has passed (linear, like the walk)
			mop: [0, MOP, (t) => `clip-path:inset(0 ${(1 - t) * 100}% 0 0)`],
			// served from the right: the part of the panel the server has crossed, right to left
			serve: [0, MOP, (t) => `clip-path:inset(0 0 0 ${(1 - t) * 100}%)`],
			back: [150, 240] // sequential, not overlapping: no doubled text while re-reading
		}[kind] ?? [0, 0];
		return { delay, duration, css, easing };
	}
	// The old frame: [duration, css, easing]. For an outro t goes 1 → 0 (u: 0 → 1).
	function frameOut(node, { kind, dir }) {
		node.dataset.settled = 'false'; // the leaving frame is not part of a settled view
		// float: every person figure in the leaving frame rises and fades on its own, with a little
		// sway, like a released bunch of balloons (the CSS `translate`, which adds to the seat's transform).
		// It fades by fill and stroke opacity, not `opacity`: an SVG shape with opacity is painted on a
		// layer of its own, and 200 of them cost 4–5 fps
		if (kind === 'float')
			node.querySelectorAll('[data-fig]').forEach((el, i) =>
				el.animate?.(
					{ translate: ['0 0', `${(i % 3) - 1}px -22px`, `${1 - (i % 3)}px -64px`], fillOpacity: [1, 1, 0], strokeOpacity: [1, 1, 0] },
					{ duration: 560, delay: Math.random() * 150 + (i % 10) * 6, easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)', fill: 'forwards' }
				)
			);
		const [duration, css = op, easing] = {
			// breaks up: drops a little, blurs and fades while it turns into coins (linear, so the
			// line is still there while the coins pop out of it)
			coins: [520, (t, u) => op(t) + `;transform:translateY(${u * 10}px) scale(${1 - u * 0.015});filter:blur(${u * 3}px)`],
			regroup: [160],
			fade: [130],
			float: [740, (t) => `opacity:${Math.min(1, t * 4)}`], // stays while its people float off
			// mopped away: only the part of the panel ahead of the cleaner is left
			mop: [MOP, (t, u) => `clip-path:inset(0 0 0 ${u * 100}%)`],
			serve: [MOP, (t, u) => `clip-path:inset(0 ${u * 100}% 0 0)`],
			back: [140]
		}[kind] ?? [0];
		return { duration, css, easing };
	}
	// on steps that share a chart, the title and source change as the morph lands, not before
	let late = $derived({ delay: reduce ? 0 : DUR.base, duration: reduce ? 0 : DUR.base });
	// GroupLines waits this long before drawing its lines, so the draw-on is seen after the frame arrives
	let linesIntro = $derived(trans.kind === 'instant' ? 0 : trans.kind === 'float' ? 900 : 320);
	// the bar charts wait this long once on screen, so they build after their frame has landed
	// (coming back up, every chart appears finished: build / drawOn are false when dir < 0)
	const BUILD_AFTER = { regroup: 420, fade: 300, float: 900, mop: MOP - 300, serve: MOP - 300, back: 300, coins: 1250, instant: 150 };

	// ---------- coins (timeline → Part 2): the waitress pours the counts, then the coins (v4.10).
	// The counts pour out of her coffee pot as water and flow over the counted grid into its seats
	// (after R2D3's units that flow from one chart into the next: 100 drops, one per figure); the coins
	// land on the "up to $5.12 from tips" piece of the incoming pay chart ([data-coin-target]), which
	// builds as they arrive (TippedWage buildDelay).
	let coins = $state([]);
	// ---------- the mop: a cleaner walks across the panel; the frames are clipped at the mop head
	// (frameIn / frameOut 'mop'), so the old chart is wiped away and the new one is behind it
	let mopper = $state(null); // { id, kind, from, to, dur } while a worker crosses
	let mopTimer;
	function startMop(kind) {
		clearTimeout(mopTimer);
		if (!kind) {
			mopper = null;
			return;
		}
		const r = layerEl?.getBoundingClientRect();
		const w = r?.width ?? 0;
		if (!w) return;
		// the worker's width (CSS: height min(52%, 260px), drawn 100 by 140) and where the front
		// of the mop or the tray sits in it: 88% across for the cleaner, 3% for the mirrored server
		const sw = (Math.min(0.52 * r.height, 260) * 100) / 140;
		// the front rides the edge for MOP ms, then the worker keeps walking, at the same pace, until
		// off the panel: no one simply vanishes
		const [from, to] = kind === 'mop' ? [0, w + 0.88 * sw] : [w, -0.97 * sw];
		const dur = Math.round((MOP * Math.abs(to - from)) / w);
		mopper = { id: Date.now(), kind, from, to, dur };
		mopTimer = setTimeout(() => (mopper = null), dur + 120);
	}
	// the pour is drawn on one canvas (one layer, not 100): see startFlow
	let pourCv = $state();
	let pourRaf = 0;
	const stopPour = () => {
		cancelAnimationFrame(pourRaf);
		pourRaf = 0;
		pourCv?.getContext('2d')?.clearRect(0, 0, pourCv.width, pourCv.height);
	};
	$effect(() => () => cancelAnimationFrame(pourRaf));
	let layerEl = $state();
	let timer;
	const COIN_BUILD = 2350; // the tipped-wage bar waits this long when coins are falling into it (the waitress's)
	// ---------- the waitress (tl → people, v4.10). Two ways, by the room beside the chart (startCoins):
	// 'full' where all of her fits in the page's margin left of the panel (wide windows): she walks in
	// from the left edge of the window and stands beside the chart, about as tall as it, her coffee pot
	// over the counted grid's top left corner; 'hand' on smaller windows: only her arm reaches in from
	// the left edge of the window, the pot over the grid. Both are position: fixed (in the window's
	// coordinates), so the panel does not crop them. She
	// tips the pot and the counts pour out as a stream of water that lands on the grid and flows over
	// it, filling the seats from where it lands (startFlow; PeopleGrid fills them in the same order,
	// #lib/flow.js); then a flick of the pot tosses the coins onto the tips piece of the tipped-wage bar,
	// and she walks (or the arm draws) back out to the left. Times from the swap, ms:
	const W = { tilt: 950, coins: 2300, out: 2950, end: 3700 };
	// her drawings: 'full' (viewBox 100 × 140: feet at y 131, her back at x 33) and 'hand' (120 × 70:
	// the sleeve runs on past its left edge). spout: the tip of the spout once the pot is tipped 70°
	// about her hand (level, it is at 105, 13 and 81, 16)
	const WT = {
		full: { w: 100, h: 140, feet: 131, back: 33, spout: [99.4, 46.9] },
		hand: { w: 120, h: 70, spout: [75.4, 49.9] }
	};
	let waitress = $state(null); // { id, mode: 'full' | 'hand', phase: 'in' | 'pour' | 'coins' | 'out', k, x0, x1, y }
	let waitTimers = [];
	function stopWaitress() {
		waitTimers.forEach(clearTimeout);
		waitTimers = [];
		waitress = null;
		coins = []; // her coins go with her
	}
	$effect(() => () => waitTimers.forEach(clearTimeout));
	const PEOPLE_MODE = { split: 'pay', who: 'age', 'who-sex': 'sex', 'who-hours': 'hours', industry: 'industry' };
	// the new frame still sits lower while it rises into place (frameIn 'coins')
	function frameY(el) {
		try {
			return new DOMMatrixReadOnly(getComputedStyle(el.closest('.frame')).transform).m42 || 0;
		} catch {
			return 0;
		}
	}
	function startCoins() {
		const box = layerEl?.getBoundingClientRect();
		if (!box || !box.width || trans.kind !== 'coins') return; // another swap came first
		const root = layerEl.parentElement;
		const n = innerWidth < 1100 || navigator.hardwareConcurrency <= 4 ? 8 : 12; // a handful: the pour shares the moment
		const grid = root?.querySelector('.frame .pg.subject svg.grid');
		if (grid && pourCv) {
			const r = grid.getBoundingClientRect();
			const fy = frameY(grid);
			const G = { l: r.left, t: r.top - fy, b: r.bottom - fy, w: r.width, h: r.height };
			const P = (r.width / grid.viewBox.baseVal.width) * 10; // one seat across, px
			// full: her feet a little under the grid and her spout just above its top left corner (or as
			// high as she reaches, when the margin keeps her smaller); k px per unit of her drawing
			const F = WT.full;
			const sx = G.l + 6;
			const feet = G.b + 0.12 * G.h;
			const kTop = (feet - G.t + 6) / (F.feet - F.spout[1]);
			const kf = Math.min(kTop, (sx - 8) / (F.spout[0] - F.back));
			let w, S;
			if (kf >= Math.max(3, 0.62 * kTop)) {
				S = [sx, feet - (F.feet - F.spout[1]) * kf];
				w = { mode: 'full', k: kf, x0: -F.w * kf - 40, x1: sx - F.spout[0] * kf, y: S[1] - F.spout[1] * kf };
			} else {
				// hand: the pot over the grid's top, at most halfway across, and far enough from the left
				// edge of the window that some of her sleeve shows before the cuff (x 27 of her drawing)
				const H = WT.hand;
				const k = Math.min(Math.max(1.4, Math.min(4.2, G.h / 95)), (G.l + 0.45 * G.w) / 58.4);
				S = [Math.max(G.l + 0.3 * G.w, 58.4 * k), G.t - 8];
				w = { mode: 'hand', k, x0: -H.w * k - 40, x1: S[0] - H.spout[0] * k, y: S[1] - H.spout[1] * k };
			}
			// the stream lands just past the spout, on the grid; the seats fill from there (data-flow,
			// in the grid's units, read by PeopleGrid when its build starts)
			const L = [S[0] + 0.55 * P, Math.max(S[1] + 1.2 * P, G.t + 0.6 * P)];
			const vb = grid.viewBox.baseVal;
			const kg = G.w / vb.width;
			grid.dataset.flow = `${((L[0] - G.l) / kg + vb.x).toFixed(2)} ${((L[1] - G.t) / kg + vb.y).toFixed(2)}`;
			stopWaitress();
			waitress = { id: Date.now(), phase: 'in', ...w };
			const at = (ms, fn) => waitTimers.push(setTimeout(fn, ms));
			at(W.tilt, () => waitress && (waitress.phase = 'pour'));
			at(W.coins, () => waitress && (waitress.phase = 'coins'));
			at(W.out, () => waitress && (waitress.phase = 'out'));
			at(W.end, () => (waitress = null));
			const s = [S[0] - box.left, S[1] - box.top];
			startFlow(grid, box, G, s, [L[0] - box.left, L[1] - box.top]);
			coinsFrom(root, box, n, s);
			return;
		}
	}
	// the tips piece of the incoming pay chart ([data-coin-target]) at its final place, in the panel
	function tipsPiece(root, box) {
		const target = root?.querySelector('.frame [data-coin-target]');
		if (!target) return null;
		const t = target.getBoundingClientRect();
		return t.width > 4 ? { x: t.left - box.left, y: t.top - box.top - frameY(target), w: t.width, h: t.height } : null;
	}
	// her coins: flicked out of the pot at S in an arc onto the tips piece, left to right
	function coinsFrom(root, box, n, [sx, sy]) {
		const land = tipsPiece(root, box);
		const id = Date.now();
		coins = Array.from({ length: n }, (_, i) => {
			const tx = land ? land.x + land.w * ((i + 0.5 + (Math.random() - 0.5) * 0.6) / n) : sx + 120 + Math.random() * 80;
			const ty = land ? land.y + land.h * (0.35 + Math.random() * 0.3) : sy;
			const dx = tx - sx;
			return { id: `${id}-${i}`, x: sx, y: sy, dx, fall: ty - sy, arc: 46 + 0.14 * Math.abs(dx) + Math.random() * 16, dur: 780 + Math.random() * 200, delay: W.coins + 60 + i * (280 / n), size: 11 + Math.random() * 8, spin: (Math.random() - 0.5) * 720 };
		});
		clearTimeout(timer);
		timer = setTimeout(() => (coins = []), W.end);
	}
	// ---------- the pour: the counts as water (startCoins). One canvas over the panel (100 animated
	// elements cost 3–5 fps). The counts leave the spout S in one stream that lands at L on the counted
	// grid, then run through the water to the seats, each reaching its seat as the seat fills: seat i
	// fills BUILD_AFTER.coins + 220 + rank × FLOW_STEP + 140 ms after the swap (PeopleGrid's poured
	// build, in the flow order of #lib/flow.js; this runs one frame after the swap). Under the drops,
	// the water itself, one translucent sheet (one path, so it is no darker where it overlaps): a pool
	// where the stream lands, the drops' rivulets, and around each seat a puddle that spreads to it just
	// before it fills, so the edge of the water creeps over the grid; once the grid is full, the water
	// soaks in. Splashes where the stream lands, and a ripple at each seat as it fills.
	function startFlow(grid, box, G, [sx, sy], [lx, ly]) {
		const figs = [...grid.querySelectorAll('.fig')];
		if (figs.length !== 100 || !pourCv) return;
		const vb = grid.viewBox.baseVal;
		const kg = G.w / vb.width;
		const P = 10 * kg; // one seat across, px
		const ox = G.l - box.left;
		const oy = G.t - box.top;
		const centres = figs.map((f) => {
			const m = f.transform.baseVal.consolidate()?.matrix;
			return [(m ? m.e : 0) + SEAT_C[0], (m ? m.f : 0) + SEAT_C[1]];
		});
		const rank = flowRanks([(lx - ox) / kg + vb.x, (ly - oy) / kg + vb.y], centres);
		// the stream: out along the spout's lip (47° below level), then down into L
		const len = Math.hypot(lx - sx, ly - sy);
		const cx = sx + 0.31 * len;
		const cy = sy + 0.33 * len;
		const bez = (u) => [(1 - u) * (1 - u) * sx + 2 * (1 - u) * u * cx + u * u * lx, (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * cy + u * u * ly];
		const fall = 170 + 0.6 * len;
		const rnd = (i, s) => {
			const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
			return x - Math.floor(x);
		};
		const drops = centres.map(([u, v], i) => {
			const x = ox + (u - vb.x) * kg;
			const y = oy + (v - vb.y) * kg;
			const at = BUILD_AFTER.coins + 220 + rank[i] * FLOW_STEP + 140 - 16 - 20; // just before the seat fills
			const run = 60 + Math.hypot(x - lx, y - ly) / 0.75; // through the water, 0.75 px a ms
			return { x, y, at, run, go: at - run - fall, bend: (rnd(i, 1) - 0.5) * 0.35 * P };
		});
		const first = Math.min(...drops.map((p) => p.go));
		const last = Math.max(...drops.map((p) => p.go));
		const splash = Array.from({ length: 16 }, (_, i) => ({ t: first + fall + (i / 16) * (last - first) + rnd(i, 2) * 40, a: -Math.PI * (0.12 + 0.76 * rnd(i, 3)), v: 0.07 + 0.09 * rnd(i, 4), r: 1 + rnd(i, 5) * 1.3 }));
		const full = Math.max(...drops.map((p) => p.at)) + 120; // the grid is full: the water soaks in
		const end = full + 460;
		// where drop p is at time t: falling in the stream (faster as it falls), then running over the
		// grid to its seat (slower as it spreads), a little to one side, like a rivulet
		const pos = (p, t) => {
			if (t < p.go + fall) {
				const s = Math.max(0, (t - p.go) / fall);
				return bez(0.6 * s + 0.4 * s * s);
			}
			const e = 1 - Math.pow(1 - Math.min(1, (t - p.go - fall) / p.run), 1.6);
			const dx = p.x - lx;
			const dy = p.y - ly;
			const d = Math.hypot(dx, dy) || 1;
			const side = Math.sin(Math.PI * e) * p.bend;
			return [lx + dx * e - (dy / d) * side, ly + dy * e + (dx / d) * side];
		};
		const dpr = Math.min(2, devicePixelRatio || 1);
		pourCv.width = Math.round(box.width * dpr);
		pourCv.height = Math.round(box.height * dpr);
		const ctx = pourCv.getContext('2d');
		if (!ctx) return;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.fillStyle = ctx.strokeStyle = getComputedStyle(pourCv).color; // --fed (CSS)
		ctx.lineCap = 'round';
		const rd = Math.max(2.2, Math.min(3.8, 0.12 * P)); // a drop (one of the 100)
		const sw = Math.max(4, Math.min(9, 0.3 * P)); // the stream at the spout
		const TAU = Math.PI * 2;
		const t0 = performance.now();
		cancelAnimationFrame(pourRaf);
		const frame = (now) => {
			const t = now - t0;
			ctx.clearRect(0, 0, box.width, box.height);
			// the stream, from the spout to where it lands, while the pot pours: it narrows as it falls
			const head = Math.min(1, Math.max(0, (t - first) / fall));
			const tail = Math.min(1, Math.max(0, (t - last) / fall));
			if (head > tail) {
				ctx.globalAlpha = 0.92;
				let [ax, ay] = bez(tail);
				for (let j = 1; j <= 14; j++) {
					const u = tail + ((head - tail) * j) / 14;
					const [x, y] = bez(u);
					const bx = x + Math.sin(u * 9 - t / 45) * 0.8;
					ctx.lineWidth = sw * (1 - 0.4 * u);
					ctx.beginPath();
					ctx.moveTo(ax, ay);
					ctx.lineTo(bx, y);
					ctx.stroke();
					[ax, ay] = [bx, y];
				}
			}
			// the water over the grid (one path, one fill): the pool where the stream lands, the drops'
			// rivulets, and the puddle around each seat, which spreads to it as the edge of the water
			// arrives
			ctx.beginPath();
			const blob = (x, y, r) => {
				ctx.moveTo(x + r, y);
				ctx.arc(x, y, r, 0, TAU);
			};
			const pool = Math.min(1, Math.max(0, (t - first - fall) / 160)) * (1 - Math.min(1, Math.max(0, (t - last - fall) / 320)));
			if (pool > 0) blob(lx, ly, 0.9 * P * pool);
			for (const p of drops) {
				if (t > p.go + fall && t < p.at) blob(...pos(p, t), 0.42 * P);
				const a = t - p.at;
				if (a > -150) blob(p.x, p.y, 0.8 * P * (a < 0 ? 1 - (a / 150) ** 2 : 1));
			}
			ctx.globalAlpha = 0.22 * (1 - Math.min(1, Math.max(0, (t - full) / 440)));
			ctx.fill();
			// a ripple at each seat as it fills
			ctx.lineWidth = 1.2;
			for (const p of drops) {
				const a = (t - p.at) / 380;
				if (a < 0 || a > 1) continue;
				ctx.globalAlpha = 0.3 * (1 - a);
				ctx.beginPath();
				ctx.arc(p.x, p.y, P * (0.25 + 0.4 * a), 0, TAU);
				ctx.stroke();
			}
			// the drops (the counts), carried by the water, each with a short tail; they shrink into
			// their seats
			for (const p of drops) {
				if (t < p.go || t > p.at + 100) continue;
				const k = t > p.at ? 1 - (t - p.at) / 100 : 1;
				const tt = Math.min(t, p.at);
				const [x, y] = pos(p, tt);
				const [bx, by] = pos(p, Math.max(p.go, tt - 18));
				ctx.globalAlpha = k;
				ctx.lineWidth = 1.5 * rd * k;
				ctx.beginPath();
				ctx.moveTo(bx, by);
				ctx.lineTo(x, y);
				ctx.stroke();
				ctx.beginPath();
				ctx.arc(x, y, rd * k, 0, TAU);
				ctx.fill();
			}
			// splashes where the stream lands
			for (const q of splash) {
				const a = t - q.t;
				if (a < 0 || a > 320) continue;
				ctx.globalAlpha = 0.9 * (1 - a / 320);
				ctx.beginPath();
				ctx.arc(lx + Math.cos(q.a) * q.v * a, ly + Math.sin(q.a) * q.v * a + 0.0006 * a * a, q.r, 0, TAU);
				ctx.fill();
			}
			if (t < end) pourRaf = requestAnimationFrame(frame);
			else {
				ctx.clearRect(0, 0, box.width, box.height);
				pourRaf = 0;
			}
		};
		pourRaf = requestAnimationFrame(frame);
	}

	// ---------- text → chart: a year in the text lights up on the timeline
	let hover = $state(null); // { step, year }
	let pointerType = 'mouse';
	function yearTarget(e) {
		const el = e.target?.closest?.('[data-year]');
		if (!el) return null;
		const i = +el.closest('.step')?.dataset.step;
		const c = STEPS[i]?.chart ?? '';
		if (!(c.startsWith('tl-') || LINES[c])) return null;
		return { step: i, year: +el.dataset.year, el };
	}
	function onover(e) {
		if (e.pointerType === 'touch') return;
		const t = yearTarget(e);
		if (t) hover = { step: t.step, year: t.year };
	}
	function onout(e) {
		const t = yearTarget(e);
		if (t && !t.el.contains(e.relatedTarget)) hover = null;
	}
	// a tap, Enter or Space shows the year, and again hides it
	function toggle(e) {
		const t = yearTarget(e);
		if (t) hover = hover && hover.step === t.step && hover.year === t.year ? null : { step: t.step, year: t.year };
		return t;
	}
	function ontap(e) {
		if (pointerType !== 'mouse') toggle(e); // a mouse already hovered
	}
	function onkeydown(e) {
		if ((e.key === 'Enter' || e.key === ' ') && toggle(e)) e.preventDefault(); // Space would scroll the page
	}
	const focusFor = (i) => (hover && hover.step === i ? hover.year : null);
	// Year numbers in the step text become keyboard-reachable buttons. The step copy only
	// marks them with data-year; the attributes are added here so the copy stays plain.
	function linkYears(html) {
		return (html ?? '').replace(/<span([^>]*\bdata-year="(\d{4})"[^>]*)>([^<]*)<\/span>/g, (m, attrs, year, text) =>
			/tabindex=/.test(attrs) ? m : `<span${attrs} tabindex="0" role="button" aria-label="${text.replace(/"/g, '&quot;')}: show ${year} on the chart">${text}</span>`
		);
	}	// each step's body, years linked, split into the paragraph it shares with the finding and the rest
	const PROSE = STEPS.map((s) => splitBody(linkYears(s.body)));

</script>

<svelte:window bind:innerWidth={vw} />

{#snippet chart(s, i, inline)}
	{@const id = s.chart}
	{#if id.startsWith('tl-')}
		<TimelineChart data={timeline} height={inline ? 340 : tlH} {...s.tl} focusYear={focusFor(i)} progress={inline ? null : progressFor(i)} />
	{:else if PEOPLE_MODE[id]}
		<!-- one chart for Part 2 and the people steps of Parts 3–4: it stays mounted and re-sorts -->
		<PeopleStory
			mode={PEOPLE_MODE[id]}
			build={grow(inline)}
			buildDelay={inline ? 250 : (BUILD_AFTER[trans.kind] ?? 250)}
			tipDelay={!inline && trans.kind === 'coins' ? COIN_BUILD : null}
		/>
	{:else if LINES[id]}
		<!-- one chart for both steps: it stays mounted and stages the change of groups -->
		{@const [series, focus, groups] = LINES[id]}
		<GroupLines
			{series}
			all={allRate}
			{focus}
			title="Percent of each {groups} group paid at or below the federal minimum, 2003–2024"
			height={inline ? 290 : linesH}
			introDelay={inline ? 250 : linesIntro}
			drawOn={grow(inline)}
			focusYear={focusFor(i)}
		/>
	{:else if id === 'benefits'}
		<BenefitsChart data={benefits} compact tight build={grow(inline)} buildDelay={inline ? 250 : (BUILD_AFTER[trans.kind] ?? 250)} />
	{/if}
{/snippet}

<section
	id="story"
	aria-labelledby="story-h"
	class="story"
	class:wide
	class:stacked
	data-layout={layout}
	data-focal={stacked ? Math.round(navH + panelH + (vh - navH - panelH) / 2) : null}
	style:--panel="{panelH}px"
>
	<h2 id="story-h" class="sr-only">The story, step by step</h2>
	{#if wide}
		<div class="graphic">
			<div class="graphic-inner">
				{#key chartKey}
					<!-- the focus target of "Go to the chart" -->
					<div
						class="frame"
						role="figure"
						aria-label="Chart: {STEPS[active].chartTitle}"
						tabindex="-1"
						data-settled={settled}
						in:frameIn={{ kind: trans.kind, dir: trans.dir }}
						out:frameOut={{ kind: trans.kind, dir: trans.dir }}
						onintroend={() => {
							clearTimeout(settleTimer);
							settled = true;
						}}
					>
						<!-- on steps that share a chart, the title changes as the morph lands, not before -->
						{#key STEPS[active].chartTitle}
							<p class="chart-title" in:fade={late}>{STEPS[active].chartTitle}</p>
						{/key}
						{@render chart(STEPS[active], active, false)}
					</div>
				{/key}
				<div class="coins" aria-hidden="true" bind:this={layerEl}>
					<canvas class="pour" bind:this={pourCv}></canvas>
					{#if mopper}
						{#key mopper.id}
							{#if mopper.kind === 'serve'}
							<!-- the server, walking right to left: the front of the tray rides the edge between the charts -->
							<div class="mopper serve" style="--from:{mopper.from}px; --to:{mopper.to}px; --dur:{mopper.dur}ms">
								<svg viewBox="0 0 100 140" focusable="false">
									<g class="mp-legs a"><path d="M34 86L29 130M46 86L52 130M24 131H31M49 131H56" /></g>
									<g class="mp-legs b"><path d="M34 86L38 130M46 86L42 130M33 131H40M38 131H45" /></g>
									<path class="mp-tint" d="M27 48Q28 40 35 39H43Q50 40 51 48L52 86H26Z" />
									<path class="mp-acc" d="M28 64H50L51 90H27Z" />
									<circle class="mp-tint" cx="39" cy="27" r="9" />
									<path d="M30 25Q31 17 40 17.5Q48 18.5 48 26" /><circle cx="29.5" cy="22.5" r="3" />
									<path d="M43 27H43.1" /><path d="M41 31.5Q43.5 33 46 31.5" />
									<path d="M30 48L25 64L28 74" /><path class="mp-tint" d="M23 72L21.5 82L28 83L29.5 73Z" />
									<path d="M49 46L60 56L66 40" />
									<g class="mp-tray">
										<path d="M50 39H97" /><path d="M56 38.5L58 26H65L67 38.5" /><path class="mp-acc" d="M57.4 31H65.6" />
										<path d="M73 38.5A10 9 0 0 1 93 38.5" /><path d="M83 29.5V27" />
									</g>
								</svg>
							</div>
							{:else}
							<!-- the cleaner: the mop head (x = 88 of 100) rides the edge between the two charts -->
							<div class="mopper" style="--from:{mopper.from}px; --to:{mopper.to}px; --dur:{mopper.dur}ms">
								<svg viewBox="0 0 100 140" focusable="false">
									<g class="mp-legs a"><path d="M34 86L29 130M46 86L52 130M24 131H31M49 131H56" /></g>
									<g class="mp-legs b"><path d="M34 86L38 130M46 86L42 130M33 131H40M38 131H45" /></g>
									<path class="mp-tint" d="M27 48Q28 40 35 39H43Q50 40 51 48L52 86H26Z" />
									<path class="mp-acc" d="M29 58H49L50 82H28Z" />
									<circle class="mp-tint" cx="39" cy="27" r="9" />
									<path class="mp-acc" d="M30 26Q30 16 39 16Q48 16 48 26Q44 21.5 39 22Q34 21.5 30 26Z" />
									<path d="M43 27H43.1" /><path d="M41.5 31.5Q44 33 46.5 31.5" />
									<g class="mp-mop">
										<path d="M47 36L88 128" />
										<path class="mp-tint" d="M78 127H98L96 134H80Z" /><path d="M81 134L80 139M85 134V139M89 134V139M93 134L94 139" />
									</g>
									<path d="M49 46L58 58L63 66M30 48L40 62L56 62" />
									<path class="mp-spark" d="M68 112l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4Z" />
									<path class="mp-spark s2" d="M58 124l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1Z" />
								</svg>
							</div>
							{/if}
						{/key}
					{/if}
					{#if waitress}
						{#key waitress.id}
							<!-- the waitress (tl → people) with a coffee pot full of counts (the counted's blue): all
							     of her, beside the chart, where the window has room for her ('full', in the page's
							     margin); else only her arm, in from the left edge of the window ('hand') -->
							<div
								class="waitress wt-{waitress.mode} wt-{waitress.phase}"
								style="--k:{waitress.k}; --x0:{waitress.x0}px; --x1:{waitress.x1}px; --y:{waitress.y}px; --dur:{W.end}ms"
							>
								{#if waitress.mode === 'full'}
									<svg viewBox="0 0 100 140" focusable="false">
										<defs><clipPath id="wt-bulb-f"><path d="M85 23Q76 30 80 38Q84 44 91 44Q98 44 102 38Q106 30 96 23Z" /></clipPath></defs>
										<g class="wt-legs a"><path d="M42 86L37 130M54 86L60 130M32 131H39M57 131H64" /></g>
										<g class="wt-legs b"><path d="M42 86L46 130M54 86L50 130M41 131H48M46 131H53" /></g>
										<g class="wt-legs s"><path d="M43 86L42 130M53 86L54 130M37 131H44M52 131H59" /></g>
										<path class="mp-tint" d="M35 48Q36 40 43 39H51Q58 40 59 48L61 88H33Z" />
										<path class="mp-acc" d="M36 62H58L59.5 88H34.5Z" />
										<path class="mp-acc" d="M36 56q-6 -5 -3 -9q4 -2 5 6M36 56q-7 3 -6 8q4 2 7 -5" />
										<path d="M38 48L33 64L36 74" />
										<path d="M56 45L65 35L77 27" />
										<circle class="mp-tint" cx="47" cy="27" r="9" />
										<path d="M38 25Q39 17 48 17.5Q56 18.5 56 26" />
										<circle class="mp-tint" cx="37.5" cy="22.5" r="3.2" />
										<path class="mp-acc" d="M42 17.5L51 16.5L52 19.8L43 20.8Z" />
										<path d="M51 25.5Q52.5 24.4 54 25.5" /><path d="M50 31.5Q52.5 33.2 55 31.5" />
										<g class="wt-pot">
											<path class="mp-tint" d="M85 23Q76 30 80 38Q84 44 91 44Q98 44 102 38Q106 30 96 23Z" />
											<g clip-path="url(#wt-bulb-f)"><g class="wt-level"><rect class="wt-coffee" x="40" y="31" width="100" height="70" /></g></g>
											<path d="M85 23Q76 30 80 38Q84 44 91 44Q98 44 102 38Q106 30 96 23Z" />
											<path class="mp-acc" d="M82 14H98L96 19H84Z" />
											<path d="M84 19L85 23H95L96 19" />
											<path d="M98 16L105 13" />
											<path d="M82 18Q75 22 76 28Q77 34 83 36" />
										</g>
									</svg>
								{:else}
									<svg viewBox="0 0 120 70" focusable="false">
										<defs><clipPath id="wt-bulb-h"><path d="M61 26Q52 33 56 41Q60 47 67 47Q74 47 78 41Q82 33 72 26Z" /></clipPath></defs>
										<path class="mp-tint" d="M-600 24H30Q36 25 37 31Q37 37 31 39H-600Z" />
										<path class="mp-acc" d="M27 24.3H33Q37.5 26 37.5 31Q37.5 36.5 33 38.5H27Z" />
										<path class="mp-tint" d="M37 27Q44 22 52 25Q56 28 54 33Q48 37 38 35Z" />
										<path d="M44 25Q47 21 50 22" />
										<g class="wt-pot">
											<path class="mp-tint" d="M61 26Q52 33 56 41Q60 47 67 47Q74 47 78 41Q82 33 72 26Z" />
											<g clip-path="url(#wt-bulb-h)"><g class="wt-level"><rect class="wt-coffee" x="16" y="34" width="100" height="70" /></g></g>
											<path d="M61 26Q52 33 56 41Q60 47 67 47Q74 47 78 41Q82 33 72 26Z" />
											<path class="mp-acc" d="M58 17H74L72 22H60Z" />
											<path d="M60 22L61 26H71L72 22" />
											<path d="M74 19L81 16" />
											<path d="M58 21Q51 25 52 31Q53 37 59 39" />
										</g>
									</svg>
								{/if}
							</div>
						{/key}
					{/if}
					{#each coins as c (c.id)}
						<span
							class="coin"
							style="left:{c.x}px; top:{c.y}px; --dx:{c.dx}px; --fall:{c.fall}px; --arc:{c.arc ?? 0}px; --dur:{c.dur}ms; --delay:{c.delay}ms; --size:{c.size}px; --spin:{c.spin}deg">$</span
						>
					{/each}
				</div>
			</div>
			{#if partSteps.length > 1}
				<div class="step-dots" role="group" aria-label="Steps in Part {STEPS[active].part}">
					{#each partSteps as o (o.i)}
						<button
							type="button"
							class="dot"
							class:on={o.i === active}
							aria-current={o.i === active ? 'step' : undefined}
							aria-label="Step {partInfo[o.i].n} of {partInfo[o.i].of}: {o.s.title}"
							onclick={() => goTo(o.i)}
						></button>
					{/each}
				</div>
			{/if}
			<a class="peek" href="#story" onclick={toText}>Back to the text</a>
		</div>
	{/if}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div
		class="steps"
		onpointerover={onover}
		onpointerout={onout}
		onpointerdown={(e) => (pointerType = e.pointerType)}
		onclick={ontap}
		onfocusin={onover}
		onfocusout={onout}
		{onkeydown}
	>
		{#each STEPS as s, i}
			<article
				class="step"
				class:active={i === active}
				class:opener={s.partStart}
				id={s.partStart ? `part-${s.part}` : undefined}
				data-step={i}
				data-part={s.part}
				data-chart={s.chart}
				bind:this={stepEls[i]}
				aria-labelledby="step-h-{i}"
			>
				<div class="step-inner" use:scrollFade={'wide'}>
					<!-- narrow screens fade the text and its inline chart apart (scrollFade modes) -->
					<div class="step-text" use:scrollFade={'narrow'}>
						{#if s.partStart}
							<Scene kind={SCENES[s.part]} class="spot" />
							<!-- chapter opener: "Part 2 of 5" with one tick per part, a large numeral and the title on a rule -->
							<p class="chapter">
								<span class="chap-n" aria-hidden="true">{String(s.part).padStart(2, '0')}</span>
								<span class="chap-t"
									><span class="chap-of" aria-hidden="true"
										>Part {s.part} of {PARTS.length}<span class="ticks">{#each PARTS as n}<span class:on={n <= s.part}></span>{/each}</span></span
									><span class="sr-only">Part {s.part}: </span>{s.partTitle}</span
								>
							</p>
						{/if}
						<!-- one run of prose: the bridge picks up from the last step, the finding (the step's
						     heading, in bold) and the first paragraph of the body continue the same paragraph -->
						{#snippet closing()}{#if s.why}{' '}<span class="why">{@html picture(s.why)}</span>{/if}{#if s.caveat}{' '}<span class="caveat">{s.caveat}</span>{/if}{/snippet}
						<div class="para">
							{#if bridgeOf(s)}<span class="bridge" id="step-b-{i}">{bridgeOf(s)}</span>{' '}{/if}<h3
									class="finding"
									id="step-h-{i}"
									tabindex="-1"
									aria-describedby={(s.chart === 'who' && predict.age != null) || (s.chart === 'industry' && predict.industry) ? `step-b-${i}` : undefined}>{s.title}</h3
								>{' '}{@html PROSE[i].first}{#if !PROSE[i].rest}{@render closing()}{/if}
						</div>
						{#if PROSE[i].rest}
							{@html PROSE[i].rest}
							{#if s.why || s.caveat}<p class="close">{@render closing()}</p>{/if}
						{/if}
						{#if s.chart === 'split' && wide}
							<Predict onanswer={() => seeAnswer(i)} />
						{:else if s.chart === 'race' && wide}
							<PickOne onanswer={() => seeAnswer(i)} />
						{/if}
						{#if wide}
							<!-- the sticky panel holds only the active step's chart: its description is here too -->
							{#if s.alt}<p class="sr-only">Chart: {s.chartTitle.replace(/\.$/, '')}. {s.alt}</p>{/if}
							<a class="peek" href="#story" onclick={(e) => toChart(e, i)}>Go to the chart</a>
						{/if}
					</div>
					{#if !wide}
						<!-- re-made for print, so every chart prints finished -->
						{#key printing}
							<div class="inline-chart" use:scrollFade={'chart'}>
								<p class="chart-title">{s.chartTitle}</p>
								{@render chart(s, i, true)}
							</div>
						{/key}
						{#if s.chart === 'split'}
							<!-- phones: the question comes after the 100 people it asks about -->
							<Predict onanswer={() => seeAnswer(i)} />
						{:else if s.chart === 'race'}
							<PickOne onanswer={() => seeAnswer(i)} />
						{/if}
					{/if}
				</div>
			</article>
		{/each}
	</div>
</section>

<style>
	.story {
		position: relative;
		max-width: 78rem;
		margin: 0 auto;
		padding: 0 16px;
	}
	.story.wide {
		display: grid;
		grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
		gap: 48px;
	}
	/* the sticky chart sits below the fixed chapter bar (--nav-h, defined in app.css) */
	/* dvh after vh: iPad Safari's 100vh is taller than what is on screen */
	.graphic {
		grid-column: 1;
		grid-row: 1;
		position: sticky;
		top: var(--nav-h);
		height: calc(100vh - var(--nav-h));
		height: calc(100dvh - var(--nav-h));
		display: flex;
		flex-direction: column;
		justify-content: center;
	}
	/* A fixed height (not max-height): frames of different heights swap inside it, so the
	   panel and the step dots never jump. Each frame is centred; one taller than the space
	   starts at the top and the area scrolls ("safe"). The line charts take their height
	   from this room (room() in the script uses the same numbers). */
	.graphic-inner {
		--dots: 62px; /* room for the step dots */
		width: 100%;
		height: calc(100vh - var(--nav-h) - var(--dots));
		height: calc(100dvh - var(--nav-h) - var(--dots));
		overflow-x: hidden; /* a sliding frame starts just outside its place */
		overflow-y: auto;
		position: relative;
		display: grid;
	}
	.frame {
		grid-area: 1 / 1;
		align-self: safe center;
		padding: 14px 4px 6px;
		border-top: 2px solid var(--ink);
		transform-origin: 50% 40%;
	}
	.frame:focus-visible {
		outline-offset: -2px;
	}
	.coins {
		grid-area: 1 / 1;
		position: relative;
		pointer-events: none;
		overflow: hidden;
		z-index: 3;
	}
	.coin {
		position: absolute;
		display: grid;
		place-items: center;
		width: var(--size);
		height: var(--size);
		translate: -50% -50%; /* centred on its point; the animation owns transform */
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffd766, var(--coin) 60%, var(--coin-rim));
		box-shadow: inset 0 0 0 1.5px var(--coin-rim);
		color: #5a3a00;
		font-size: calc(var(--size) * 0.62);
		font-weight: 800;
		line-height: 1;
		animation: cointoss var(--dur) linear var(--delay) both;
	}
	/* the cleaner who mops one chart away (transition 'mop'): walks from the left edge to the right
	   edge of the panel in MOP ms, linear like the clip, the mop head on the edge between the charts,
	   then on, off the panel (startMop works out --from, --to and --dur) */
	.mopper {
		position: absolute;
		left: 0;
		bottom: 4%;
		height: min(52%, 260px);
		aspect-ratio: 100 / 140;
		translate: -88% 0; /* the mop head (88 of 100 units across) on the edge between the charts */
		animation: worker-walk var(--dur) linear both;
		color: var(--ink-2);
		pointer-events: none;
	}
	.mopper svg {
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.mopper :is(path, circle) {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.mopper .mp-tint,
	.waitress .mp-tint {
		fill: var(--page-2);
	}
	.mopper .mp-acc,
	.waitress .mp-acc {
		stroke: var(--fed);
		fill: color-mix(in srgb, var(--fed) 18%, var(--page-2));
	}
	/* the waitress who pours the counts (transition 'coins'); startCoins works out where. 'full': all
	   of her, beside the chart, in the page's margin, walks in from the left, pours and walks back out;
	   'hand': only her arm, in from the left edge of the window. Fixed, so the panel does not crop her */
	.waitress {
		position: fixed;
		left: 0;
		top: 0;
		color: var(--ink-2);
		pointer-events: none;
	}
	.waitress.wt-full {
		width: calc(100px * var(--k));
		height: calc(140px * var(--k));
		animation: wt-walk var(--dur) both;
	}
	.waitress.wt-hand {
		width: calc(120px * var(--k));
		height: calc(70px * var(--k));
		transform-origin: 0 50%;
		animation: wt-reach var(--dur) both;
	}
	.waitress svg {
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.waitress :is(path, circle) {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.1;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.waitress.wt-hand :is(path, circle) {
		stroke-width: 0.9;
	}
	.waitress .wt-coffee {
		fill: var(--fed);
		stroke: none;
		opacity: 0.85;
	}
	/* walking: two leg poses swap and she bobs; standing: the third pose. Walking out, she faces
	   left: the drawing is mirrored, not the box (a scale on the box would mirror the walk too) */
	.waitress .wt-legs:is(.a, .b) {
		opacity: 0;
	}
	.waitress:is(.wt-in, .wt-out) .wt-legs.s {
		opacity: 0;
	}
	.waitress:is(.wt-in, .wt-out) .wt-legs.a {
		animation: mop-step 360ms steps(1) infinite;
	}
	.waitress:is(.wt-in, .wt-out) .wt-legs.b {
		animation: mop-step 360ms steps(1) 180ms infinite;
	}
	.waitress.wt-full:is(.wt-in, .wt-out) svg {
		animation: wt-bob 180ms ease-in-out infinite alternate;
	}
	.waitress.wt-full.wt-out svg {
		scale: -1 1;
	}
	/* the pot tips about her hand to pour, flicks further to toss the coins, and is held level
	   while she comes and goes. The coffee inside turns the other way at the same pace, so its
	   surface stays level, and drops as the counts pour out (the pot empties) */
	.waitress :is(.wt-pot, .wt-level) {
		transform-box: view-box;
		transform-origin: 78px 26px;
		transition: rotate 260ms ease;
	}
	.waitress.wt-hand :is(.wt-pot, .wt-level) {
		transform-origin: 54px 29px;
	}
	.waitress.wt-pour .wt-pot {
		rotate: 70deg;
	}
	.waitress.wt-pour .wt-level {
		rotate: -70deg;
	}
	.waitress.wt-coins :is(.wt-pot, .wt-level) {
		transition-duration: 160ms;
	}
	.waitress.wt-coins .wt-pot {
		rotate: 100deg;
	}
	.waitress.wt-coins .wt-level {
		rotate: -100deg;
	}
	.waitress .wt-coffee {
		transition: translate 1000ms linear 300ms;
	}
	.waitress:is(.wt-pour, .wt-coins, .wt-out) .wt-coffee {
		translate: 0 18px;
	}
	@keyframes wt-walk {
		0% {
			transform: translate(var(--x0), var(--y));
			animation-timing-function: cubic-bezier(0.3, 0.45, 0.45, 1);
		}
		25.7% {
			transform: translate(var(--x1), var(--y));
		}
		79.7% {
			transform: translate(var(--x1), var(--y));
			animation-timing-function: cubic-bezier(0.5, 0, 0.75, 0.6);
		}
		100% {
			transform: translate(var(--x0), var(--y));
		}
	}
	@keyframes wt-bob {
		to {
			translate: 0 calc(-1.2px * var(--k));
		}
	}
	/* the arm: in from the left with a little swing, held still while it pours, then back out */
	@keyframes wt-reach {
		0% {
			transform: translate(var(--x0), calc(var(--y) + 12px)) rotate(5deg);
			animation-timing-function: cubic-bezier(0.25, 0.8, 0.35, 1.08);
		}
		21.6% {
			transform: translate(var(--x1), var(--y)) rotate(0deg);
		}
		79.7% {
			transform: translate(var(--x1), var(--y)) rotate(0deg);
			animation-timing-function: cubic-bezier(0.55, 0, 0.8, 0.45);
		}
		95%,
		100% {
			transform: translate(var(--x0), calc(var(--y) + 12px)) rotate(5deg);
		}
	}
	@media (forced-colors: active) {
		.waitress {
			display: none;
		}
	}
	/* her coins: flicked out of the pot in an arc onto the tips piece (--arc: how high over the
	   straight line they fly; x moves evenly, y follows the arc), a small bounce, then gone */
	@keyframes cointoss {
		0% {
			transform: translate(0, 0) rotate(0deg) scale(0.4);
			opacity: 0;
		}
		7% {
			transform: translate(calc(var(--dx) * 0.1), calc(var(--fall) * 0.1 - var(--arc) * 0.36)) rotate(calc(var(--spin) * 0.1)) scale(1);
			opacity: 1;
		}
		17.5% {
			transform: translate(calc(var(--dx) * 0.25), calc(var(--fall) * 0.25 - var(--arc) * 0.75)) rotate(calc(var(--spin) * 0.25));
		}
		28% {
			transform: translate(calc(var(--dx) * 0.4), calc(var(--fall) * 0.4 - var(--arc) * 0.96)) rotate(calc(var(--spin) * 0.4));
		}
		38.5% {
			transform: translate(calc(var(--dx) * 0.55), calc(var(--fall) * 0.55 - var(--arc) * 0.99)) rotate(calc(var(--spin) * 0.55));
		}
		49% {
			transform: translate(calc(var(--dx) * 0.7), calc(var(--fall) * 0.7 - var(--arc) * 0.84)) rotate(calc(var(--spin) * 0.7));
		}
		59.5% {
			transform: translate(calc(var(--dx) * 0.85), calc(var(--fall) * 0.85 - var(--arc) * 0.51)) rotate(calc(var(--spin) * 0.85));
		}
		70%,
		90% {
			transform: translate(var(--dx), var(--fall)) rotate(var(--spin)) scale(1);
			opacity: 1;
		}
		80% {
			transform: translate(var(--dx), calc(var(--fall) - 7px)) rotate(var(--spin)) scale(1, 0.92);
		}
		100% {
			transform: translate(var(--dx), var(--fall)) rotate(var(--spin)) scale(0.9);
			opacity: 0;
		}
	}
	.mopper .mp-spark {
		fill: var(--coin);
		stroke: none;
		animation: mop-spark 600ms ease-out infinite;
	}
	.mopper .s2 {
		animation-delay: 300ms;
	}
	/* two leg poses swap as the cleaner walks; the mop sweeps */
	.mopper .mp-legs.b {
		opacity: 0;
	}
	.mopper .mp-legs.a {
		animation: mop-step 360ms steps(1) infinite;
	}
	.mopper .mp-legs.b {
		animation: mop-step 360ms steps(1) 180ms infinite;
	}
	.mopper .mp-mop {
		transform-box: view-box;
		transform-origin: 47px 36px;
		animation: mop-sweep 360ms ease-in-out infinite alternate;
	}
	/* the server walks the other way, the tray's front (3 of 100 once mirrored) on the edge. The
	   drawing is mirrored, not the box: a scale on the box would mirror its walk as well */
	.mopper.serve {
		translate: -3% 0;
	}
	.mopper.serve svg {
		scale: -1 1;
	}
	.mopper .mp-tray {
		transform-box: view-box;
		transform-origin: 66px 40px;
		animation: mop-sweep 420ms ease-in-out infinite alternate;
	}
	@keyframes worker-walk {
		from {
			transform: translateX(var(--from));
		}
		to {
			transform: translateX(var(--to));
		}
	}
	@keyframes mop-step {
		0% {
			opacity: 1;
		}
		50% {
			opacity: 0;
		}
	}
	@keyframes mop-sweep {
		from {
			rotate: -4deg;
		}
		to {
			rotate: 4deg;
		}
	}
	@keyframes mop-spark {
		from {
			opacity: 1;
			scale: 0.6;
		}
		to {
			opacity: 0;
			scale: 1.3;
		}
	}
	/* the pour: one canvas over the panel, the counts as water (startFlow) */
	.pour {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		color: var(--fed);
	}
	.steps {
		grid-column: 2;
		grid-row: 1;
	}
	/* steps sit close enough that the next paragraph is already rising into view while the
	   current one is read: the text reads on like a story, the chart still changes at the middle */
	.wide .step {
		min-height: 62vh;
		display: flex;
		align-items: center;
	}
	/* the story starts with the chart and its text side by side, both centred: the first step is
	   as tall as the chart's area (the screen under the chapter bar), so when
	   the story reaches the top of the screen (a link, or the reader scrolling in) its text sits
	   on the middle of the chart */
	.wide:not(.stacked) .step:first-child {
		/* the chart sits at the middle of the panel less half the step dots under it (30 px) */
		min-height: calc(100vh - var(--nav-h) - 30px);
		min-height: calc(100dvh - var(--nav-h) - 30px);
		padding-block: 0;
	}
	.wide .step:last-child {
		padding-bottom: 45vh;
	}
	.step {
		padding: 16px 0;
	}
	.step-inner {
		padding: 6px 0 6px 20px;
		border-left: 2px solid transparent;
		transition: border-color 450ms ease;
	}
	.wide .step.active .step-inner {
		border-left-color: var(--fed);
	}
	/* the text keeps its measure; on narrow screens the chart under it uses the full width
	   (wide: the steps column is narrower than this anyway) */
	.step-text {
		max-width: 36rem;
	}
	/* the step reads as prose: the finding is a bold sentence inside its paragraph (it is
	   also the step's heading for screen readers), the bridge is ordinary text before it */
	.para {
		margin: 0 0 12px;
	}
	.para .bridge {
		font: inherit;
		color: inherit;
		margin: 0;
		max-width: none;
	}
	.para .finding {
		display: inline;
		font: inherit;
		font-weight: 700;
		letter-spacing: normal;
		color: var(--ink);
		margin: 0;
	}
	/* a scene the reader is asked to picture ("Picture a 16-year-old…", "Imagine waking up with a
	   fever."): the story's own voice, the italic serif of the bridges, inside the paragraph */
	.step-inner :global(.picture) {
		font-family: var(--serif);
		font-style: italic;
		font-size: 1.04em;
		color: var(--ink);
	}
	/* the first paragraph of a part is its lede */
	.opener .para {
		font-size: 1.125rem;
		line-height: 1.6;
	}
	.step-inner :global(p) {
		margin: 0 0 10px;
	}
	/* Chapter opener (first step of each part): the numbered .chapter of app.css (a big
	   numeral, the part title in the display serif and "Part 2 of 6" with one tick per part).
	   The paragraph under it opens with the part's hook question. */
	/* the drawing above a chapter opener: someone at work (none in the stacked layout, where
	   the room under the pinned chart is for the text) */
	.step-text :global(.spot) {
		width: clamp(132px, 13vw, 176px);
		aspect-ratio: 1.6;
		margin: 0 0 6px -4px;
	}
	.stacked .step-text :global(.spot) {
		display: none;
	}
	/* narrow: a part break is a pause, not just the next step */
	.story:not(.wide) .opener:not(:first-child) {
		padding-top: 56px;
	}
	/* what the finding means and the limit of the data close the same paragraph, in the
	   same voice: no labels, no boxes, nothing that takes the reader out of the story
	   (.close only when a body has more than one paragraph) */
	.close {
		margin: 0 0 10px;
	}
	/* step dots under the sticky chart: where you are inside the current part */
	.step-dots {
		display: flex;
		gap: 2px;
		margin-top: 2px;
	}
	.dot {
		width: 28px;
		height: 28px;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		display: grid;
		place-items: center;
		border-radius: 50%;
	}
	.dot::before {
		content: '';
		width: 9px;
		height: 9px;
		border-radius: 50%;
		border: 1.5px solid var(--ink-2);
		transition:
			background var(--dur-fast),
			transform var(--dur-fast);
	}
	.dot.on::before {
		background: var(--fed);
		border-color: var(--fed);
		transform: scale(1.25);
	}
	.dot:hover::before {
		background: var(--fed-soft);
	}
	/* a highlighted year in the text can be hovered or tapped to find it on the chart */
	.step-inner :global(.num[data-year]) {
		cursor: pointer;
		text-decoration: underline dotted var(--fed);
		text-decoration-thickness: 2px;
		text-underline-offset: 4px;
	}
	.step-inner :global(.num[data-year]:hover),
	.step-inner :global(.num[data-year]:focus-visible) {
		background: var(--fed-soft);
	}
	.inline-chart {
		margin-top: 16px;
		padding-top: 14px;
		border-top: 2px solid var(--ink);
	}
	/* "Go to the chart" (end of each step) and "Back to the text" (end of the sticky panel):
	   for keyboard users, shown only while focused */
	.peek:not(:focus) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.graphic .peek {
		position: absolute;
		right: 0;
		bottom: 6px;
	}
	/* stacked (side panels and tablets): one column. The chart is pinned under the chapter bar
	   (--panel, set from the script, which sizes the charts from the same number) and the steps
	   pass under it; a step is read in the room below the panel, where update() looks for it.
	   The panel and the steps share one grid cell, so the panel stays pinned for the whole story;
	   the steps start below it. A soft edge under the panel lets the text slide away. */
	.story.wide.stacked {
		grid-template-columns: minmax(0, 1fr);
		gap: 0;
	}
	.stacked .graphic {
		align-self: start;
		height: var(--panel);
		z-index: 2;
		background: var(--page);
	}
	.stacked .graphic::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 28px;
		background: linear-gradient(var(--page), transparent);
		pointer-events: none;
	}
	.stacked .graphic-inner {
		--dots: 40px;
		height: calc(var(--panel) - var(--dots));
	}
	.stacked .steps {
		grid-column: 1;
		padding-top: var(--panel);
	}
	/* a step's text starts near the top of its box, so it is in view when its chart arrives
	   (the box's top crosses the reading line) and can be read to its end before the next one */
	.wide.stacked .step {
		--room: calc(100vh - var(--nav-h) - var(--panel));
		min-height: calc(var(--room) * 1.2);
		align-items: flex-start;
		padding-top: calc(var(--room) * 0.12);
		scroll-margin-top: var(--panel);
	}
	.wide.stacked .step:first-child {
		padding-top: 12px;
	}
	.wide.stacked .step:last-child {
		padding-bottom: calc((100vh - var(--nav-h) - var(--panel)) * 0.5);
	}
	/* short laptop screens: less space around the panel */
	@media (max-height: 760px) {
		.graphic-inner {
			--dots: 40px;
		}
	}
</style>
