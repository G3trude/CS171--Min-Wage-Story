<!--
  Main timeline: hourly-paid workers at or below the FEDERAL minimum, 1979–2024,
  shown as the rate, % of hourly workers (measure 'pct'), or as a number of workers in
  millions (measure 'count'), with an optional second panel (its own y-axis, never a
  dual axis) showing the federal and Massachusetts minimum wages in dollars.

  Used twice: in the scrollytelling (annotations, no brush) and in the dashboard
  (brushable, with a "Breakdowns start here" marker at 2003 and the years before
  it shaded, because the breakdown panels have no data there). The svg is a slider
  named after the instance and the measure ("Timeline …" / "Dashboard timeline …").
  Touch (dashboard): a mostly-vertical drag scrolls the page; a horizontal one selects
  years; a selection narrower than one year is ignored.

  Transitions in the story (Heer & Robertson 2007: stage complex changes, one
  second or so per stage, same marks for the same data):
    - count <-> share: the old y-axis labels fade out, then the line and area morph
      to the new values, then the new labels fade in (no moment where the labels
      and the line disagree);
    - zoom (xDomain): the x scale itself is tweened, so the line, the wage steps,
      the markers and the band all move together and every frame is a valid chart;
      marks are clipped to the plot; x ticks re-pick for the span (yearly when zoomed);
    - the top panel resizes smoothly when the wage panel appears or goes away.
  Everything is instant under prefers-reduced-motion.
  Story extras: `showGuess` draws the reader's own line from the opening (count
  scale only; it fades out as the chart changes to the share), `progress` (0–1)
  reveals the real line up to a year while the reader scrolls, `gap` labels the
  federal–Massachusetts gap, and federal raises sit on the dates they took effect
  (fedSteps.js) rather than on the July-1 sample in the data.
  D3 computes scales/paths and owns the brush <g>; Svelte renders marks.
-->
<script>
	import * as d3 from 'd3';
	import { untrack } from 'svelte';
	import { fade, draw } from 'svelte/transition';
	import { Tween } from 'svelte/motion';
	import { cubicInOut } from 'svelte/easing';
	import { showTip, hideTip } from '#lib/tooltip.svelte.js';
	import { fmtPct, fmtWorkers, fmtUSD } from '#lib/format.js';
	import { guess, fmtGuess } from '#lib/guess.svelte.js';
	import { raisesBetween, fedRateAt } from '#lib/fedSteps.js';

	let {
		data,
		height = 380,
		measure = 'pct', // 'pct' = the rate, % of hourly workers | 'count' = workers, in millions
		xDomain = [1979, 2024], // zoom: the years shown
		focusYear = null, // a year to point at (e.g. while the reader hovers a number in the text)
		showGuess = false, // draw the reader's guess from the opening (count measure only)
		progress = null, // 0–1: reveal the real line up to this point of the x range (scroll-controlled); null = all
		gap: showGap = false, // prop `gap`: label the gap between the Massachusetts and federal minimums (wage panel)
		showWage = true,
		showMA = true,
		annotations = [], // [{year, text, anchor:'start'|'middle'|'end', dy}]
		shade = null, // [y0, y1] highlighted period (orange)
		band = null, // {from, to, label}: the 2007–09 federal raises
		jumps = false, // mark years when the federal minimum rose
		breakdownStart = null, // year: shade the years before it and mark where the breakdowns begin
		brushable = false,
		range = null, // [y0, y1] current selection (dashboard)
		onbrush = () => {},
		trace = null, // {label, short, color, preview, values:[{year, value}]}
		ageWalk = false, // tl-ma: a 16-year-old walks the frozen $7.25 line from July 2009, 31 by 2024 (decoration)
		climb = false, // tl-jumps: a worker climbs the federal minimum's stairs as they draw on (decoration)
		title = null // accessible name; by default the instance and what the line shows
	} = $props();

	// count scale (millions): 8M fits every year (the largest is 7.8M, 1981); a higher guess widens it,
	// so the reader's whole line stays inside the plot
	let ghostVals = $derived(showGuess && guess.status === 'drawn' && guess.values?.length ? guess.values : null);
	let countMax = $derived(ghostVals ? Math.max(8, Math.ceil(Math.max(...ghostVals.map((g) => g.v)) / 2) * 2) : 8);
	const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const dur = (ms) => (reduce ? 0 : ms);

	let width = $state(640);
	// the right margin holds direct labels (wage panel, trace); without them the plot takes the room
	let wantR = $derived(trace ? 104 : showWage ? 96 : 22); // a trace label ("Wholesale/retail") needs a little more
	const mr = new Tween(untrack(() => wantR), { duration: 0 });
	let m = $derived({ top: 40, right: mr.current, bottom: 34, left: 44 });
	const gap = 56;
	let innerW = $derived(Math.max(10, width - m.left - m.right));
	let topH = $derived(showWage ? (height - m.top - m.bottom - gap) * 0.64 : height - m.top - m.bottom);
	let wageH = $derived(showWage ? height - m.top - m.bottom - gap - topH : 0);
	let yMax = $derived(d3.scaleLinear().domain([0, Math.max(16, ...(trace?.values ?? []).map((d) => d.value + 1))]).nice().domain()[1]);

	// Transitions are switched on only after the first measurement, so the chart
	// does not animate from its default width or state when it first appears.
	let ready = $state(false);
	$effect(() => {
		const id = requestAnimationFrame(() => requestAnimationFrame(() => (ready = true)));
		return () => cancelAnimationFrame(id);
	});

	// ---------- tweened geometry (the "camera")
	const xd = new Tween(untrack(() => [xDomain[0], xDomain[1]]), { duration: 0 });
	const kT = new Tween(untrack(() => (measure === 'count' ? 1 : 0)), { duration: 0 }); // 0 = share, 1 = count
	const th = new Tween(untrack(() => topH), { duration: 0 });
	const ym = new Tween(untrack(() => yMax), { duration: 0 });
	const go = (ms) => (untrack(() => ready) ? dur(ms) : 0);
	$effect(() => {
		const d = [xDomain[0], xDomain[1]];
		untrack(() => {
			if (d[0] !== xd.target[0] || d[1] !== xd.target[1]) xd.set(d, { duration: go(1000), easing: cubicInOut });
		});
	});
	$effect(() => {
		const k = measure === 'count' ? 1 : 0;
		// stage 2 of 3: the line morphs after the old labels have faded out
		untrack(() => {
			if (k !== kT.target) kT.set(k, { duration: go(800), delay: go(150), easing: cubicInOut });
		});
	});
	$effect(() => {
		const v = topH;
		untrack(() => {
			if (v !== th.target) th.set(v, { duration: go(700), easing: cubicInOut });
		});
	});
	$effect(() => {
		const v = yMax;
		untrack(() => {
			if (v !== ym.target) ym.set(v, { duration: go(600), easing: cubicInOut });
		});
	});
	$effect(() => {
		const v = wantR;
		untrack(() => {
			if (v !== mr.target) mr.set(v, { duration: go(700), easing: cubicInOut });
		});
	});

	let TH = $derived(th.current);
	let plotBottom = $derived(TH + (showWage ? gap + wageH : 0));
	let x = $derived(d3.scaleLinear().domain(xd.current).range([0, innerW]));
	let y = $derived(d3.scaleLinear().domain([0, ym.current]).range([TH, 0])); // share (%)
	let yC = $derived(d3.scaleLinear().domain([0, countMax]).range([TH, 0])); // count (millions)
	let yW = $derived(d3.scaleLinear().domain([0, 16]).range([wageH, 0]));
	/** Pixel y of a row: the share position and the count position, mixed by the tween. */
	let py = $derived.by(() => {
		const k = kT.current;
		return (d) => (1 - k) * y(d.pct) + k * yC(d.atOrBelow / 1000);
	});

	let area = $derived(d3.area().x((d) => x(d.year)).y0(TH).y1(py).curve(d3.curveMonotoneX)(data));
	let line = $derived(d3.line().x((d) => x(d.year)).y(py).curve(d3.curveMonotoneX)(data));
	// federal minimum as steps on the dates they took effect (the data's July-1 sample is up to a year late)
	const FED_PTS = [{ t: 1979, r: fedRateAt(1979) }, ...raisesBetween(1979, 2024).map((s) => ({ t: s.year, r: s.rate })), { t: 2024, r: fedRateAt(2024) }];
	let fedLine = $derived(d3.line().x((d) => x(d.t)).y((d) => yW(d.r)).curve(d3.curveStepAfter)(FED_PTS));
	let maLine = $derived(d3.line().x((d) => x(d.year)).y((d) => yW(d.maMin)).curve(d3.curveStepAfter)(data));
	let traceLine = $derived(
		trace ? d3.line().x((d) => x(d.year)).y((d) => y(d.value)).defined((d) => !Number.isNaN(d.value))(trace.values) : null
	);

	// x ticks re-picked for the visible span: decades on the full range, yearly when zoomed in
	let xTicks = $derived.by(() => {
		const [a, b] = xd.current;
		const span = Math.max(1, b - a);
		const minPx = span <= 12 ? 56 : 80;
		const step = [1, 2, 5, 10, 20].find((s) => (innerW / span) * s >= minPx) ?? 20;
		const out = [];
		for (let t = Math.ceil(a / step - 1e-9) * step; t <= b + 1e-9; t += step) out.push(Math.round(t));
		return out;
	});
	// y ticks for the measure being shown (the other set fades out during a change)
	let yTicks = $derived.by(() => {
		const n = innerW < 380 ? 3 : 4;
		if (measure === 'count') return yC.ticks(n).map((t) => ({ key: 'c' + t, label: t + 'M', at: yC(t) }));
		return y.ticks(n).map((t) => ({ key: 'p' + t, label: t + '%', at: y(t) }));
	});
	let byYear = $derived(new Map(data.map((d) => [d.year, d])));
	// Federal raises, on the date each took effect: [{ date, year (decimal), rate }]
	const raises = raisesBetween(1979, 2024);
	let narrow = $derived(innerW < 420);
	let zoomed = $derived(xDomain[1] - xDomain[0] <= 12);
	// annotations for this step: inside the target domain; `minor` ones are left out on narrow charts
	let annos = $derived(
		annotations.filter((a) => byYear.has(a.year) && a.year >= xDomain[0] && a.year <= xDomain[1] && !(a.minor && narrow) && !(revealing && a.year > tCut + 0.01))
	);
	// label each new federal rate on its step only when the steps are far enough apart to read
	let wageLabels = $derived(zoomed && jumps && innerW / Math.max(1, xDomain[1] - xDomain[0]) >= 48);
	const inView = (yr) => yr >= xd.current[0] - 1e-6 && yr <= xd.current[1] + 1e-6;
	const usd = (v) => fmtUSD(v, v % 1 ? 2 : 0);
	// what the line shows (the % of hourly workers is the "rate"): the slider's name and the
	// y-axis title, which is compact on narrow charts so it fits on a 360 px phone
	let what = $derived(measure === 'count' ? 'Hourly workers at or below the federal minimum (millions)' : '% of hourly workers at or below the federal minimum');
	let yTitle = $derived(narrow ? what.replace(' or ', '/') : what);
	// ---------- the reader's guess (count scale only; fades out as the chart morphs to the share)
	let ghostLine = $derived(ghostVals ? d3.line().x((d) => x(d.year)).y((d) => yC(d.v)).curve(d3.curveMonotoneX)(ghostVals) : null);
	/** [highest, lowest] pixel y of a series between two x positions (fy: year -> y; linear at the ends) */
	function ext(x0, x1, fy) {
		const t0 = Math.max(1979, x.invert(x0));
		const t1 = Math.min(2024, x.invert(x1));
		const at = (t) => {
			const a = fy(Math.floor(t));
			const b = fy(Math.ceil(t));
			return a == null ? b : b == null ? a : a + (b - a) * (t - Math.floor(t));
		};
		const v = [at(t0), at(t1)];
		for (let t = Math.ceil(t0); t <= t1; t++) v.push(fy(t));
		const ok = v.filter((q) => q != null);
		return ok.length ? [Math.min(...ok), Math.max(...ok)] : [TH, 0];
	}
	const realY = (yr) => (byYear.has(yr) ? py(byYear.get(yr)) : null);
	// Callouts: a dot, a leader and a label ("1979" in gray, the value in bold), set above or below the
	// line, whichever needs the shorter leader without crossing it. Narrow charts use the `short` text.
	let callouts = $derived(
		annos.map((a) => {
			const ax = x(a.year);
			const ay = py(byYear.get(a.year));
			const i = a.text.indexOf(': ');
			const head = i > 0 ? a.text.slice(0, i) : '';
			const body = narrow && a.short ? a.short : i > 0 ? a.text.slice(i + 2) : a.text;
			const w = head.length * 7 + body.length * 7.6 + (head ? 4 : 0);
			const anc = a.anchor ?? 'start';
			const x0 = anc === 'end' ? ax - w : anc === 'middle' ? ax - w / 2 : ax;
			const [top, bot] = ext(x0 - 4, x0 + w + 4, realY);
			const lim = 30 - m.top; // highest baseline that keeps clear of the y-axis title
			const up = Math.min(ay - 14, top - 9); // label baseline above the line
			const dn = Math.max(ay + 24, bot + 17); // … or below it
			const below = dn <= TH - 4 && (up < lim || dn - ay < ay - up);
			const b = (below ? dn : Math.max(lim, up)) - ay;
			return { key: a.year + a.text, year: a.year, ax, ay, head, body, anc, b, tx: anc === 'end' ? 1 : anc === 'middle' ? 0 : -1, l: below ? 7 : -7, l1: below ? b - 13 : b + 5 };
		})
	);
	let ghostLabel = $derived.by(() => {
		if (!ghostVals) return null;
		const text = `${narrow ? 'You' : 'Your guess'}: ${fmtGuess(ghostVals.at(-1).v)}`;
		const gy = yC(ghostVals.at(-1).v);
		const c = callouts.find((q) => q.year === 2024);
		// above or below the guess's end, whichever keeps clear of the 2024 callout
		const ok = (b) => b >= 12 && b <= TH - 4 && !(c && Math.abs(b - c.ay - c.b) < 17);
		return { x: x(2024) - 8, y: [gy - 9, gy + 17].find(ok) ?? gy - 9, text };
	});

	// ---------- scroll-controlled reveal (progress 0–1 across the x range)
	const fmtM = (v) => (v >= 0.95 ? `${v.toFixed(1)}M` : `${Math.round(v * 1000)}K`);
	let prog = $derived(progress == null || Number.isNaN(+progress) ? null : Math.max(0, Math.min(1, +progress)));
	let revealing = $derived(prog != null && prog < 0.999);
	let tCut = $derived(prog == null ? xd.current[1] : xd.current[0] + prog * (xd.current[1] - xd.current[0]));
	let lead = $derived.by(() => {
		if (!revealing) return null;
		const t = Math.max(1979, Math.min(2024, tCut));
		const y0 = Math.floor(t);
		const a = byYear.get(y0);
		const b = byYear.get(Math.min(2024, y0 + 1)) ?? a;
		if (!a) return null;
		const f = t - y0;
		const d = byYear.get(Math.round(t));
		const real = measure === 'count' ? fmtM(d.atOrBelow / 1000) : fmtPct(d.pct);
		const gv = measure === 'count' ? ghostVals?.find((g) => g.year === d.year)?.v : null;
		// "real" only next to the reader's guess
		return { x: x(t), y: py(a) * (1 - f) + py(b) * f, text: gv != null ? `${d.year} · real ${real} · you ${fmtM(gv)}` : `${d.year} · ${real}` };
	});

	// ---------- the gap between the Massachusetts and federal minimums (latest year)
	let wageDots = $derived([
		...(jumps ? raises.map((r) => ({ k: r.date, t: r.year, r: r.rate, c: 'var(--fed)' })) : []),
		...(showMA ? [{ k: 'ma', t: 2024, r: data.at(-1).maMin, c: 'var(--ma)' }] : []),
		{ k: 'fed', t: 2024, r: data.at(-1).federalMin, c: 'var(--fed)' }
	].filter((w) => inView(w.t) && (w.k === 'fed' || w.k === 'ma' || w.t <= climbT)));
	let gapInfo = $derived.by(() => {
		if (!showGap || !showWage || !showMA) return null;
		const l = data.at(-1);
		return { v: l.maMin - l.federalMin, top: yW(l.maMin), bot: yW(l.federalMin) };
	});

	// ---------- the walker (tl-ma, decoration): «a 16-year-old starting a $7.25 job in 2009 … by 2024
	// they were 31». A small worker in the federal blue walks the flat federal line from July 2009 to
	// 2024 while the age under them counts up: fifteen years go by and the line does not move. It
	// walks once each time the step comes on screen; under reduced motion they stand at 2024, 31.
	const WALK_FROM = 2009.56; // $7.25 took effect on July 24, 2009
	const WALK_MS = 5200;
	const WALK_DELAY = 1100; // after the zoom out from the step before (1000 ms)
	const walkP = new Tween(0, { duration: 0 });
	let figEl = $state();
	let onScreen = $state(false);
	let striding = $state(false);
	let walkTimers = [];
	let walked = false; // plain: the walk already ran for this showing of the step
	let walkOn = $derived(ageWalk && showWage);
	$effect(() => {
		if (!figEl || typeof IntersectionObserver === 'undefined') return;
		const io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting), { threshold: 0.5 });
		io.observe(figEl);
		return () => io.disconnect();
	});
	$effect(() => {
		const on = walkOn;
		const vis = onScreen;
		untrack(() => {
			if (!on) {
				walked = false;
				walkTimers.forEach(clearTimeout);
				walkTimers = [];
				striding = false;
				walkP.set(0, { duration: 0 });
				return;
			}
			if (reduce || typeof IntersectionObserver === 'undefined') return walkP.set(1, { duration: 0 });
			if (!vis || walked) return;
			walked = true;
			walkP.set(0, { duration: 0 });
			walkP.set(1, { duration: WALK_MS, delay: WALK_DELAY }); // linear: a year per 350 ms
			walkTimers.push(
				setTimeout(() => (striding = true), WALK_DELAY),
				setTimeout(() => (striding = false), WALK_DELAY + WALK_MS)
			);
		});
	});
	$effect(() => () => walkTimers.forEach(clearTimeout));
	// from the July 2009 step (just after it, on the new $7.25) to 2024, stopping short of the gap
	// bracket drawn at 2024; the age counts with the walk, 16 to 31, and the figure grows a little
	let walker = $derived.by(() => {
		if (!walkOn) return null;
		const p = walkP.current;
		const x0 = x(WALK_FROM) + 6;
		const x1 = x(2024) - 13;
		return { x: x0 + p * (x1 - x0), age: 16 + Math.min(15, Math.floor(p * 15 + 1e-6)), s: 0.9 + 0.25 * p };
	});

	// ---------- small touches on the timeline's own changes. The chart changes exactly as before
	// (morph, zoom, panels); these ride on top: decoration, aria-hidden, never under reduced motion.
	// Count → rate has none (v4.9): it is the plain staged rescale of the Trial version (v3.7), the
	// line changing smoothly within the chart between its two axes; a roller (v4.7) and a three-stage
	// "divide by the workforce" sequence (v4.8) were tried there and taken out.
	// 2. «It jumps.» (`climb`): the worker climbs the federal minimum's stairs from 1979 as they draw
	//    on; each raise they step up drops its dotted line into the rate panel, and the rate line
	//    rings where it jumped. Once each time the step is shown; `data-climbing` while it runs.
	const CLIMB_MS = 3200;
	const CLIMB_DELAY = 600; // the wage panel fades in first
	const climbP = new Tween(1, { duration: 0 });
	let climbing = $state(false);
	let climbTimers = [];
	let climbed = false; // plain: the climb already ran for this showing of the step
	let climbOn = $derived(climb && showWage && jumps);
	$effect(() => {
		const on = climbOn;
		const vis = onScreen;
		untrack(() => {
			if (!on) {
				climbed = false;
				climbTimers.forEach(clearTimeout);
				climbTimers = [];
				climbing = false;
				climbP.set(1, { duration: 0 });
				return;
			}
			if (reduce || typeof IntersectionObserver === 'undefined' || !vis || climbed) return;
			climbed = true;
			climbing = true;
			climbP.set(0, { duration: 0 });
			climbP.set(1, { duration: CLIMB_MS, delay: CLIMB_DELAY });
			climbTimers.push(setTimeout(() => (climbing = false), CLIMB_DELAY + CLIMB_MS + 80));
		});
	});
	let climbT = $derived(climbing ? 1979 + climbP.current * 45 : 2024); // the year the climber has reached
	// on the step of the rate in effect; at a raise, a small hop up to the new step
	let climber = $derived.by(() => {
		if (!climbing) return null;
		const t = climbT;
		const r = raises.findLast((q) => q.year <= t);
		let rate = fedRateAt(t);
		let hop = 0;
		if (r && t - r.year < 0.7) {
			const k = (t - r.year) / 0.7;
			const before = fedRateAt(r.year - 1e-3);
			rate = before + (r.rate - before) * Math.min(1, k * 2);
			hop = Math.sin(Math.PI * k) * 7;
		}
		return { x: x(t), y: yW(rate) - hop };
	});
	// a raise's dotted line drops in from the top of the rate panel
	const dropLine = (node, { delay = 0, duration = 400 }) => ({ delay, duration, easing: cubicInOut, css: (t) => `opacity:${Math.min(1, t * 2.5)};transform:scaleY(${t})` });
	// 3. zoom in: a magnifying glass comes down on the years being zoomed, and the view grows
	//    through it (it follows the middle of the new range while the scale tweens)
	let lens = $state(null);
	let lensTimer;
	let lastSpan = untrack(() => xDomain[1] - xDomain[0]);
	$effect(() => {
		const span = xDomain[1] - xDomain[0];
		const mid = (xDomain[0] + xDomain[1]) / 2;
		untrack(() => {
			if (span <= 12 && lastSpan > 12 && ready && !reduce) {
				lens = { id: performance.now(), at: mid };
				clearTimeout(lensTimer);
				lensTimer = setTimeout(() => (lens = null), 1500);
			}
			lastSpan = span;
		});
	});
	$effect(() => () => (climbTimers.forEach(clearTimeout), clearTimeout(lensTimer)));
	// 4. Massachusetts (tl-ma): its line draws itself up its stairs (in:draw), while the federal one stays

	// ---------- test and transition hooks
	const near = (a, b) => Math.abs(a - b) < 1e-6;
	let settled = $derived(
		near(xd.current[0], xd.target[0]) && near(xd.current[1], xd.target[1]) && near(kT.current, kT.target) && near(th.current, th.target) && near(ym.current, ym.target) && near(mr.current, mr.target)
	);

	// End labels for the traced group and "All": keep them 13px apart and inside the panel.
	let endLab = $derived.by(() => {
		if (!trace) return null;
		const it = [
			{ k: 'trace', y: y(trace.values.at(-1).value) },
			{ k: 'all', y: y(data.at(-1).pct) }
		].sort((a, b) => a.y - b.y);
		if (it[1].y - it[0].y < 13) it[1].y = it[0].y + 13;
		const over = it[1].y - (TH - 4);
		if (over > 0) for (const i of it) i.y -= over;
		return Object.fromEntries(it.map((i) => [i.k, i.y]));
	});

	// ---------- crosshair + tooltip (pointer and keyboard)
	let hoverYear = $state(null);
	let valueText = $derived.by(() => {
		const d = byYear.get(hoverYear ?? 2024);
		return `${d.year}: ${fmtPct(d.pct)} of hourly workers, ${fmtWorkers(d.atOrBelow)} people; federal minimum ${fmtUSD(d.federalMin)}`;
	});
	function tipFor(yr, ev) {
		const d = byYear.get(yr);
		if (!d) return;
		hoverYear = yr;
		const share = { label: 'of hourly workers at/below federal min.', value: fmtPct(d.pct), color: measure === 'pct' ? 'var(--fed)' : undefined };
		const count = { label: 'workers', value: fmtWorkers(d.atOrBelow), color: measure === 'count' ? 'var(--fed)' : undefined };
		const rows = measure === 'count' ? [count, share] : [share, count];
		rows.push({ label: 'federal minimum (July 1)', value: fmtUSD(d.federalMin) });
		if (showMA) rows.push({ label: 'Massachusetts minimum (Jan 1)', value: fmtUSD(d.maMin), color: 'var(--ma)' });
		const t = trace?.values.find((v) => v.year === yr);
		if (t) rows.push({ label: trace.label, value: fmtPct(t.value), color: trace.color });
		if (breakdownStart && yr < breakdownStart) rows.push({ label: 'no race, education or industry breakdown for this year', value: '' });
		showTip(ev, String(yr), rows);
	}
	function onmove(ev) {
		const svgX = ev.offsetX ?? ev.clientX - ev.currentTarget.getBoundingClientRect().left;
		const yr = Math.round(x.invert(svgX - m.left));
		if (yr >= Math.max(1979, Math.ceil(xd.current[0])) && yr <= Math.min(2024, Math.floor(xd.current[1]))) tipFor(yr, ev);
	}
	function leave() {
		hoverYear = null;
		hideTip();
	}
	function onkey(ev) {
		if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
		ev.preventDefault();
		const lo = Math.max(1979, Math.ceil(xDomain[0]));
		const hi = Math.min(2024, Math.floor(xDomain[1]));
		let yr = hoverYear ?? hi;
		if (ev.key === 'ArrowLeft') yr = Math.max(lo, yr - 1);
		if (ev.key === 'ArrowRight') yr = Math.min(hi, yr + 1);
		if (ev.key === 'Home') yr = lo;
		if (ev.key === 'End') yr = hi;
		tipFor(yr, ev);
	}

	// the year being pointed at: pointer/keyboard first, then the text the reader hovers
	let fy = $derived(hoverYear ?? (focusYear != null && byYear.has(+focusYear) ? +focusYear : null));
	let fyLabel = $derived.by(() => {
		if (fy == null || hoverYear != null || annos.some((a) => a.year === fy)) return null;
		const d = byYear.get(fy);
		return `${fy}: ${measure === 'count' ? fmtWorkers(d.atOrBelow) : fmtPct(d.pct)}`;
	});

	// ---------- brush (dashboard only). D3 owns this <g>.
	let brushG = $state();
	let brush;
	let internal = false;
	// pixels -> years, snapped to whole years
	const toYears = (s) => [Math.max(1979, Math.round(x.invert(s[0]))), Math.min(2024, Math.round(x.invert(s[1])))];
	// draw a selection (pixels, or null) without reporting it back
	function put(s) {
		internal = true;
		d3.select(brushG).call(brush.move, s);
		internal = false;
	}
	// a range of years; a one-year range gets a few pixels of width so it stays visible
	function show(r) {
		const pad = r && r[0] === r[1] ? Math.min(5, (x(1980) - x(1979)) * 0.45) : 0.0001;
		put(r ? [Math.max(0, x(r[0]) - pad), Math.min(innerW, x(r[1]) + pad)] : null);
	}
	// Touch: D3's own touch brushing is off (it sets touch-action: none, so the page could not
	// scroll over the chart). The svg's touch-action: pan-y lets a mostly-vertical drag scroll
	// the page (the browser then cancels the pointer); a horizontal drag draws a selection. One
	// narrower than a year, or a drag that ends mostly vertical, keeps the previous range.
	let tp = null; // [x0, y0, x, y] of the touch, in plot pixels
	let touchAt = -1e9; // the emulated mouse events after a tap must not start D3's mouse brush
	function touch(ev) {
		if (ev.pointerType != 'touch') return;
		const t = ev.type;
		const p = d3.pointer(ev, brushG);
		touchAt = performance.now();
		if (t == 'pointerdown') return (tp = [...p, ...p]);
		if (!tp) return;
		if (t != 'pointercancel') [tp[2], tp[3]] = p;
		const s = [Math.max(0, Math.min(tp[0], tp[2])), Math.min(innerW, Math.max(tp[0], tp[2]))];
		const flat = Math.abs(tp[2] - tp[0]) > Math.abs(tp[3] - tp[1]);
		if (t == 'pointermove') return flat && put(s);
		tp = null;
		t == 'pointerup' && flat && s[1] - s[0] >= x(1980) - x(1979) ? onbrush(toYears(s)) : show(range);
	}
	$effect(() => {
		if (!brushable || !brushG) return;
		brush = d3
			.brushX()
			.extent([
				[0, 0],
				[innerW, topH]
			])
			.touchable(false)
			.filter((e) => !e.ctrlKey && !e.button && performance.now() - touchAt > 800)
			.on('end', (event) => internal || onbrush(event.selection && toYears(event.selection)));
		const g = d3.select(brushG).call(brush).on('pointerdown.t pointermove.t pointerup.t pointercancel.t', touch);
		g.selectAll('.selection').attr('fill', 'var(--fed)').attr('fill-opacity', 0.12).attr('stroke', 'var(--fed)');
		return () => g.on('.brush .t', null);
	});
	// Keep the drawn brush in sync with external changes (reset, year selects, presets)
	$effect(() => {
		if (brushable && brushG && brush) show(range);
	});
	const uid = $props.id();
	let rangeTag = $derived(brushable && range ? { x: Math.max(40, Math.min(innerW - 40, (x(range[0]) + x(range[1])) / 2)), text: range[0] === range[1] ? `${range[0]}` : `${range[0]}–${range[1]}` } : null);
</script>

<!-- the story's little worker (line art, a cap and an apron in the federal blue), feet at 0 -->
{#snippet worker()}
	<g class="wk-a"><path d="M-1 -11L-3.4 -1.3M1 -11L3.4 -1.3M-2.4 -16.4L-4.2 -12.4M2.4 -16.4L4.2 -12.4" /></g>
	<g class="wk-b"><path d="M-0.6 -11L-0.5 -1.3M0.6 -11L0.5 -1.3M-2.4 -16.4L-2.9 -11.8M2.4 -16.4L2.9 -11.8" /></g>
	<path d="M-3 -10.6Q-3.3 -18.4 0 -18.4Q3.3 -18.4 3 -10.6Z" />
	<path class="wk-acc" d="M-2.5 -15H2.5L2.8 -10.2H-2.8Z" />
	<circle cx="0" cy="-21.5" r="3" />
	<path class="wk-acc" d="M-2.9 -22.2Q-2.9 -25.2 0 -25.2Q2.9 -25.2 2.9 -22.2ZM2.8 -22.4H5" />
{/snippet}

<figure class="tl" class:ready bind:clientWidth={width} bind:this={figEl}>
	<svg
		{width}
		{height}
		role="slider"
		aria-label="{title ?? `${brushable ? 'Dashboard timeline' : 'Timeline'}, ${Math.round(xDomain[0])}–${Math.round(xDomain[1])}: ${measure === 'count' ? '' : 'rate, '}${what}`}. Line chart; use the left and right arrow keys to read each year."
		aria-valuemin={Math.max(1979, Math.ceil(xDomain[0]))}
		aria-valuemax={Math.min(2024, Math.floor(xDomain[1]))}
		aria-valuenow={hoverYear ?? Math.min(2024, Math.floor(xDomain[1]))}
		aria-valuetext={valueText}
		data-plot-left={m.left}
		data-plot-top={m.top}
		data-plot-width={innerW}
		data-domain="{xDomain[0]}-{xDomain[1]}"
		data-settled={settled ? 'true' : 'false'}
		data-progress={prog == null ? null : prog.toFixed(3)}
		data-guess={ghostVals ? 'shown' : null}
		data-climbing={climbing ? 'true' : null}
		tabindex="0"
		onpointermove={onmove}
		onpointerleave={leave}
		onkeydown={onkey}
		onblur={leave}
	>
		<defs>
			<pattern id={uid} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
				<line x1="0" y1="0" x2="0" y2="7" stroke="var(--ref)" stroke-width="1.2" />
			</pattern>
			<!-- clip data marks to the plot's x range (tall, so it works in both panels) -->
			<clipPath id="{uid}-clip"><rect x="-2" y="-2000" width={innerW + 4} height="4000" /></clipPath>
			<!-- scroll-controlled reveal of the real line (full width when no progress is set) -->
			<clipPath id="{uid}-rev"><rect x="-2" y="-2000" width={revealing ? Math.max(0, x(tCut)) + 2 : innerW + 4} height="4000" /></clipPath>
			<!-- the federal stairs, drawn on as the climber goes (tl-jumps) -->
			<clipPath id="{uid}-climb"><rect x="-4" y="-2000" width={climbing ? Math.max(0, x(climbT)) + 4 : innerW + 8} height="4000" /></clipPath>
			<!-- area under the line: deepest under the line, fading to the baseline -->
			<linearGradient id="{uid}-g" x1="0" x2="0" y1="0" y2="1">
				<stop offset="0" stop-color="var(--fed)" stop-opacity="0.3" />
				<stop offset="1" stop-color="var(--fed)" stop-opacity="0.02" />
			</linearGradient>
		</defs>
		<g transform="translate({m.left},{m.top})">
			<!-- axis titles: the y title crossfades when the measure changes -->
			{#key measure}
				<text class="axis-title" x="-{m.left - 2}" y="-26" in:fade={{ duration: go(300), delay: go(650) }} out:fade={{ duration: go(180) }}>{yTitle}</text>
			{/key}
			<text class="axis-title" x={innerW} y={TH + 30} text-anchor="end">Year</text>

			<!-- grid + y axis (stage 1: old labels fade out; stage 3: new labels fade in) -->
			<g class="grid">
				{#each yTicks as t (t.key)}<line x1="0" x2={innerW} y1={t.at} y2={t.at} in:fade={{ duration: go(300), delay: go(650) }} out:fade={{ duration: go(180) }} />{/each}
			</g>
			<g class="axis">
				{#each yTicks as t (t.key)}<text x="-8" y={t.at} dy="0.32em" text-anchor="end" in:fade={{ duration: go(300), delay: go(650) }} out:fade={{ duration: go(180) }}>{t.label}</text>{/each}
			</g>

			{#if breakdownStart}
				<!-- years without breakdown data: hatched, with the start marked -->
				<rect class="nobreak" x="0" width={x(breakdownStart)} y="0" height={TH} fill="url(#{uid})" opacity="0.5" />
				<line class="bstart" x1={x(breakdownStart)} x2={x(breakdownStart)} y1="-4" y2={TH} />
				<text class="bstart-text" x={x(breakdownStart) + 6} y="10">Breakdowns start here ({breakdownStart})</text>
				{#if !narrow}<text class="nobreak-text" x={x(breakdownStart) - 6} y="10" text-anchor="end">No race, education or industry data</text>{/if}
			{/if}
			<g clip-path="url(#{uid}-clip)">
				{#if shade}
					<rect class="shade" in:fade={{ duration: go(600), delay: go(300) }} x={x(shade[0])} width={Math.max(0, x(shade[1]) - x(shade[0]))} y="0" height={plotBottom} />
				{/if}
				{#if band}
					<rect class="band" in:fade={{ duration: go(500), delay: go(500) }} out:fade={{ duration: go(250) }} x={x(band.from)} width={Math.max(0, x(band.to) - x(band.from))} y="0" height={plotBottom} />
				{/if}
				{#if jumps}
					{#each raises as r (r.date)}
						{#if r.year <= climbT}
							<line class="raise" in:dropLine|global={{ duration: go(climbing ? 420 : 500), delay: go(climbing ? 0 : 300) }} out:fade={{ duration: go(200) }} x1={x(r.year)} x2={x(r.year)} y1="0" y2={TH} />
						{/if}
					{/each}
					{#if climbing}
						<!-- the rate line rings where it jumped, as the climber reaches each raise -->
						{#each raises as r (r.date)}
							{#if r.year <= climbT && byYear.has(Math.ceil(r.year))}
								{@const d = byYear.get(Math.ceil(r.year))}
								<circle class="jump-ring" cx={x(d.year)} cy={py(d)} r="11" aria-hidden="true" />
							{/if}
						{/each}
					{/if}
				{/if}

				{#if revealing}
					<!-- the part of the real line still ahead of the reader, kept faint so the frame is never empty -->
					<path d={area} fill="var(--fed)" fill-opacity="0.035" />
					<path class="tl-rest" d={line} fill="none" stroke="var(--fed)" stroke-width="1.5" stroke-opacity="0.25" />
				{/if}
				{#if ghostLine && kT.current > 0.01}
					<path class="ghost" d={ghostLine} fill="none" stroke="var(--ink-2)" stroke-width="2" stroke-dasharray="6 5" stroke-linecap="round" opacity={kT.current} />
				{/if}
				<g clip-path="url(#{uid}-rev)">
					<path d={area} fill="url(#{uid}-g)" />
					<path class="tl-main" data-mark data-focus d={line} fill="none" stroke="var(--fed)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
				</g>
				{#if traceLine}
					<path class="trace anim" d={traceLine} fill="none" stroke={trace.color} stroke-width="2.5" stroke-dasharray={trace.preview ? '5 4' : null} />
				{/if}
			</g>
			{#if band}
				<!-- wage panel: centred between the $15 and $10 gridlines (the wages there stay under $9), never on one -->
				<text class="band-text" in:fade={{ duration: go(400), delay: go(700) }} out:fade={{ duration: go(200) }} x={x(band.from) + (x(band.to) - x(band.from)) / 2} y={showWage ? TH + gap + (yW(15) + yW(10)) / 2 : TH - 10} dy="0.32em" text-anchor="middle">{band.label}</text>
			{/if}
			{#if ghostLabel && kT.current > 0.01}
				<text class="ghost-label" x={ghostLabel.x} y={ghostLabel.y} text-anchor="end" opacity={kT.current}>{ghostLabel.text}</text>
			{/if}
			{#if lead}
				<g class="lead" transform="translate({lead.x},{lead.y})">
					<circle r="10" class="ring" />
					<circle r="5" fill="var(--fed)" stroke="var(--page)" stroke-width="2" />
					<text x={lead.x > innerW * 0.62 ? -10 : 10} y="-12" text-anchor={lead.x > innerW * 0.62 ? 'end' : 'start'} class="lead-label">{lead.text}</text>
				</g>
			{/if}
			{#if rangeTag}
				<text class="range-tag" x={rangeTag.x} y="-4" text-anchor="middle">{rangeTag.text}</text>
			{/if}
			{#if traceLine}
				<text class="direct" x={x(2024) + 6} y={endLab.trace} dy="0.32em" fill="var(--ink)">{trace.short ?? trace.label}</text>
				<text class="direct" x={x(2024) + 6} y={endLab.all} dy="0.32em" fill="var(--ink)">All</text>
			{/if}

			{#if lens}
				<!-- zoom in: a magnifying glass comes down on the years, and the view grows through it -->
				{#key lens.id}
					<g class="lens" transform="translate({x(lens.at)},{TH * 0.42})" aria-hidden="true">
						<g class="lens-in">
							<circle class="glass" r="30" />
							<path class="shine" d="M-18,-9A20,20 0 0 1 -8,-19" />
							<path class="hdl" d="M21.5,21.5L40,40" />
						</g>
					</g>
				{/key}
			{/if}

			{#each callouts as c (c.key)}
				<g class="anno" class:hl={fy === c.year && hoverYear == null} transform="translate({c.ax},{c.ay})" in:fade={{ duration: go(400), delay: go(850) }} out:fade={{ duration: go(180) }}>
					<line class="leader" y1={c.l} y2={c.l1} />
					<circle class="ring" r="9" />
					<circle data-mark r="4.5" fill="var(--fed)" stroke="var(--page)" stroke-width="2" />
					<text x={c.tx} y={c.b} text-anchor={c.anc} class="anno-text"><tspan class="yr">{c.head}</tspan> {c.body}</text>
				</g>
			{/each}

			{#if fy != null && inView(fy)}
				{@const d = byYear.get(fy)}
				<line class="cross" x1={x(fy)} x2={x(fy)} y1="0" y2={plotBottom} />
				<circle class="focus-dot" cx={x(fy)} cy={py(d)} r={hoverYear != null ? 4 : 6} fill="var(--fed)" stroke="var(--page)" stroke-width="2" />
				{#if hoverYear == null}
					<!-- pointed at from the text: a halo, so the link is visible even under an annotation -->
					{#key fy}<circle class="focus-halo" cx={x(fy)} cy={py(d)} r="13" />{/key}
				{/if}
				{#if fyLabel}
					<text class="focus-label" x={x(fy) + (x(fy) > innerW * 0.7 ? -10 : 10)} y={Math.max(12, py(d) - 12)} text-anchor={x(fy) > innerW * 0.7 ? 'end' : 'start'}>{fyLabel}</text>
				{/if}
			{/if}

			{#if brushable}
				<g bind:this={brushG} class="brush"></g>
			{/if}

			<!-- x axis for top panel: ticks re-pick for the span and move with the zoom -->
			<g class="axis" transform="translate(0,{TH})">
				<line x1="0" x2={innerW} />
				{#each xTicks as t (t)}<text x={x(t)} y="18" text-anchor="middle" in:fade={{ duration: go(250) }}>{t}</text>{/each}
			</g>

			{#if showWage}
				<g transform="translate(0,{TH + gap})" in:fade={{ duration: go(500), delay: go(400) }}>
					<text class="axis-title" x="-{m.left - 2}" y="-12">Minimum wage, $/hour (not inflation-adjusted)</text>
					<g class="grid">
						{#each [0, 5, 10, 15] as t}<line x1="0" x2={innerW} y1={yW(t)} y2={yW(t)} />{/each}
					</g>
					<g class="axis">
						{#each [0, 5, 10, 15] as t}<text x="-8" y={yW(t)} dy="0.32em" text-anchor="end">${t}</text>{/each}
						<line x1="0" x2={innerW} y1={wageH} y2={wageH} />
					</g>
					<g clip-path="url(#{uid}-clip)">
						{#if showMA}
							<path data-mark d={maLine} fill="none" stroke="var(--ma)" stroke-width="2.25" stroke-linejoin="round" in:draw|global={{ duration: go(1500), delay: go(800), easing: cubicInOut }} />
						{/if}
						<path data-mark d={fedLine} fill="none" stroke="var(--fed)" stroke-width="2.25" stroke-linejoin="round" clip-path={climbing ? `url(#${uid}-climb)` : null} />
					</g>
					<!-- dots: each raise on the step where it took effect (under the dotted line above), and the 2024 rates -->
					{#each wageDots as w (w.k)}
						<circle data-mark cx={x(w.t)} cy={yW(w.r)} r="3" fill={w.c} stroke="var(--page)" stroke-width="1.5" />
					{/each}
					{#if gapInfo}
						<!-- the gap, measured between the two 2024 end points; its label sits between theirs -->
						<g class="gapb" in:fade|global={{ duration: go(400), delay: go(2100) }} out:fade={{ duration: go(150) }}>
							<path d="M{x(2024)},{gapInfo.top + 6} V{gapInfo.bot - 6}" />
							<text x={innerW + 12} y={(gapInfo.top + gapInfo.bot) / 2} dy="0.32em">{fmtUSD(gapInfo.v)} gap</text>
						</g>
					{/if}
					{#if wageLabels}
						<!-- zoomed in: label each new federal rate on its step -->
						{#each raises.filter((r) => r.year >= xDomain[0] && r.year <= xDomain[1]) as r (r.date)}
							<text class="wage-lab" x={x(r.year) + 4} y={yW(r.rate) - 6} in:fade|global={{ duration: go(400), delay: go(950) }} out:fade={{ duration: go(150) }}>{fmtUSD(r.rate)}</text>
						{/each}
					{/if}
					{#if showMA}
						<text class="direct" x={innerW + 12} y={yW(data.at(-1).maMin)} dy="0.32em" in:fade|global={{ duration: go(500), delay: go(2100) }}>MA {usd(data.at(-1).maMin)}</text>
					{/if}
					<text class="direct fed" x={innerW + 12} y={yW(data.at(-1).federalMin)} dy="0.32em">Fed. {usd(data.at(-1).federalMin)}</text>
					{#if walker}
						<!-- the 16-year-old of the step's text, on the $7.25 line; the age is under the line, clear of
						     the bracket and the end labels -->
						<g class="walker" class:striding transform="translate({walker.x},{yW(7.25)})" aria-hidden="true" in:fade|global={{ duration: go(400), delay: go(600) }} out:fade={{ duration: go(200) }}>
							<g transform="scale({walker.s})">{@render worker()}</g>
							<text class="wk-age" y="15" text-anchor="middle">age {walker.age}</text>
						</g>
					{/if}
					{#if climber}
						<!-- «It jumps.»: the worker climbs the federal minimum's stairs as they draw on -->
						<g class="walker striding" transform="translate({climber.x},{climber.y})" aria-hidden="true" out:fade={{ duration: go(250) }}>{@render worker()}</g>
					{/if}
				</g>
			{/if}
		</g>
	</svg>
</figure>

<style>
	.tl {
		margin: 0;
		width: 100%;
	}
	svg {
		display: block;
		overflow: visible;
		touch-action: pan-y;
	}
	svg:focus-visible {
		outline: 3px solid var(--focus);
	}
	/* a mouse press focuses the chart too (the arrow keys then work), and the browser draws its
	   own ring on a focused svg whatever focused it: the ring is for keyboards only */
	svg:focus:not(:focus-visible) {
		outline: none;
	}
	/* chart text sits on a halo of the page colour, so it stays readable over lines and fills */
	.direct,
	.ghost-label,
	.lead-label,
	.range-tag,
	.gapb text,
	.anno-text,
	.focus-label,
	.wage-lab,
	.band-text,
	.bstart-text,
	.nobreak-text {
		font-size: 12px;
		font-weight: 700;
		fill: var(--ink);
		font-variant-numeric: tabular-nums;
		paint-order: stroke;
		stroke: var(--page);
		stroke-width: 4px;
		stroke-linejoin: round;
	}
	.direct,
	.band-text,
	.nobreak-text {
		font-weight: 600;
		fill: var(--ink-2);
	}
	.anno-text,
	.focus-label {
		font-size: 13.5px;
	}
	.anno-text .yr {
		font-size: 12px;
		font-weight: 500;
		fill: var(--ink-2);
	}
	.lead-label,
	.range-tag,
	.focus-label,
	.anno.hl .anno-text,
	.direct.fed {
		fill: var(--fed-deep);
	}
	.gapb path,
	.leader {
		fill: none;
		stroke: var(--ink-2);
		stroke-width: 1.5;
		stroke-linecap: round;
	}
	.leader {
		stroke-width: 1;
	}
	.ring {
		fill: var(--fed);
		opacity: 0.18;
	}
	.focus-halo {
		fill: none;
		stroke: var(--fed);
		stroke-width: 2;
		opacity: 0.6;
		transform-box: fill-box;
		transform-origin: center;
		animation: halo 650ms ease-out both;
		pointer-events: none;
	}
	@keyframes halo {
		from {
			opacity: 0;
			transform: scale(0.35);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.focus-halo {
			animation: none;
		}
	}
	.cross {
		stroke: var(--ink-2);
		stroke-width: 1;
	}
	.shade {
		fill: var(--ma);
		fill-opacity: 0.08;
	}
	.band {
		fill: var(--ink);
		fill-opacity: 0.06;
	}
	.raise,
	.bstart {
		stroke: var(--ink-2);
		stroke-dasharray: 2 3;
	}
	.bstart {
		stroke: var(--ink);
		stroke-width: 1.5;
		stroke-dasharray: 4 3;
	}
	/* the walker on the $7.25 line (tl-ma): line art like the story's drawings, a cap and an apron in
	   the federal blue. Two poses swap while they walk; standing, the legs are together */
	.walker :is(path, circle) {
		fill: var(--page);
		stroke: var(--ink);
		stroke-width: 1.3;
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	.walker :is(.wk-a, .wk-b) path {
		fill: none;
	}
	.walker .wk-acc {
		fill: var(--fed);
		stroke: var(--fed);
	}
	.wk-age {
		font-size: 11.5px;
		font-weight: 700;
		fill: var(--ink-2);
		font-variant-numeric: tabular-nums;
		paint-order: stroke;
		stroke: var(--page);
		stroke-width: 4px;
		stroke-linejoin: round;
	}
	.walker .wk-a {
		opacity: 0;
	}
	.walker.striding .wk-a {
		animation: wk-step 360ms steps(1) infinite;
	}
	.walker.striding .wk-b {
		animation: wk-step 360ms steps(1) -180ms infinite;
	}
	@keyframes wk-step {
		0% {
			opacity: 1;
		}
		50% {
			opacity: 0;
		}
	}
	/* the raises' dotted lines drop from the top of the rate panel (dropLine) */
	.raise {
		transform-box: fill-box;
		transform-origin: 50% 0;
	}
	.jump-ring {
		fill: none;
		stroke: var(--fed);
		stroke-width: 2.5;
		transform-box: fill-box;
		transform-origin: center;
		animation: jump-ring 800ms ease-out both;
		pointer-events: none;
	}
	@keyframes jump-ring {
		from {
			transform: scale(0.2);
			opacity: 1;
		}
		to {
			transform: scale(2);
			opacity: 0;
		}
	}
	/* zoom in: the magnifying glass */
	.lens {
		pointer-events: none;
	}
	.lens-in {
		transform-box: fill-box;
		transform-origin: 30px 30px;
		animation: lens 1400ms cubic-bezier(0.5, 0, 0.3, 1) both;
	}
	.lens .glass {
		fill: color-mix(in srgb, var(--page) 40%, transparent);
		stroke: var(--ink);
		stroke-width: 2.5;
		vector-effect: non-scaling-stroke;
	}
	.lens .shine {
		fill: none;
		stroke: var(--ink-2);
		stroke-width: 2;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	.lens .hdl {
		stroke: var(--ink);
		stroke-width: 6;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	@keyframes lens {
		0% {
			transform: scale(0.2) rotate(-30deg);
			opacity: 0;
		}
		24% {
			transform: scale(1) rotate(0deg);
			opacity: 1;
		}
		100% {
			transform: scale(6);
			opacity: 0;
		}
	}
	@media (forced-colors: active) {
		.walker,
		.lens,
		.jump-ring {
			display: none;
		}
	}
</style>
