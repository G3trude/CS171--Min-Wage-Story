// Scroll-direction check for the story (the Milestone 11 "wrong chart when scrolling
// backwards" bug). Scrolls forward through every step, then backwards, then in small
// wheel steps in both directions, then in fast wheel flicks, and checks at every stop that
//   1. the highlighted step is the one under the middle of the screen, and
//   2. the sticky chart shows that step's chart (same title as on the way down).
// Also fails on any console warning or error (fast scrolling once raised Svelte's
// `derived_inert`), and checks that on short laptop screens (1366x657, 1280x720, 1024x640)
// every step's chart fits the sticky panel: '#story .graphic-inner' never has to scroll.
// Usage: node tests/scroll.cjs [path/to/index.html]
const { chromium } = require('playwright');
const path = require('path');
const file = path.resolve(process.argv[2] || 'build-single/index.html');

(async () => {
	const b = await chromium.launch();
	const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
	const errs = [];
	p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); });
	p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
	await p.goto('file://' + file, { waitUntil: 'networkidle' });
	const n = await p.locator('#story .step').count();
	const state = () =>
		p.evaluate(() => {
			const steps = [...document.querySelectorAll('#story .step')];
			const mid = innerHeight / 2;
			const under = steps.findIndex((s) => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; });
			const active = steps.findIndex((s) => s.classList.contains('active'));
			const frames = [...document.querySelectorAll('#story .graphic .frame')];
			return { under, active, frames: frames.length, title: frames.at(-1)?.querySelector('.chart-title')?.textContent ?? '' };
		});
	const go = async (i) => {
		await p.evaluate((i) => document.querySelectorAll('#story .step')[i].scrollIntoView({ block: 'center', behavior: 'instant' }), i);
		await p.waitForTimeout(1300);
		return state();
	};
	let bad = 0;
	const fwd = [];
	for (let i = 0; i < n; i++) {
		const s = await go(i);
		fwd.push(s.title);
		if (s.active !== i || s.frames !== 1) { bad++; console.log('FORWARD mismatch at', i, s); }
	}
	for (let i = n - 1; i >= 0; i--) {
		const s = await go(i);
		if (s.active !== i || s.title !== fwd[i] || s.frames !== 1) { bad++; console.log('BACKWARD mismatch at', i, s, 'expected', fwd[i]); }
	}
	// random jumps
	for (const i of [5, 1, 8, 3, 4, 0, 7, 2, 6]) {
		const s = await go(i);
		if (s.active !== i || s.title !== fwd[i]) { bad++; console.log('JUMP mismatch at', i, s); }
	}
	// small wheel steps, down then up, checking at every stop
	await go(0);
	let checks = 0;
	for (const dy of [360, -360]) {
		for (let k = 0; k < 26; k++) {
			await p.mouse.wheel(0, dy);
			await p.waitForTimeout(1250);
			const s = await state();
			if (s.under < 0) continue; // above or below the story
			checks++;
			if (s.active !== s.under || s.title !== fwd[s.under]) { bad++; console.log('WHEEL mismatch', dy > 0 ? 'down' : 'up', s, 'expected', fwd[s.under]); }
		}
	}
	// rapid scrolling: pass through many steps without waiting for transitions to finish,
	// then check the chart that is left once things settle
	let rapid = 0;
	for (const [from, to] of [[0, 8], [8, 2], [2, 6], [6, 0], [0, 4], [4, 3]]) {
		const dir = to > from ? 1 : -1;
		for (let i = from; i !== to + dir; i += dir) {
			await p.evaluate((i) => document.querySelectorAll('#story .step')[i].scrollIntoView({ block: 'center', behavior: 'instant' }), i);
			await p.waitForTimeout(70);
		}
		await p.waitForTimeout(1600);
		const s = await state();
		rapid++;
		if (s.active !== to || s.title !== fwd[to] || s.frames !== 1) { bad++; console.log('RAPID mismatch', from, '->', to, s, 'expected', fwd[to]); }
	}
	// fast wheel flicks through the whole story and back (frames leave while charts still
	// build): the chart must match once things settle, with no console warning on the way
	await go(0);
	await p.mouse.move(900, 420);
	const errsBefore = errs.length;
	let flicks = 0;
	for (const dy of [700, -700]) {
		for (let k = 0; k < 28; k++) {
			await p.mouse.wheel(0, dy);
			await p.waitForTimeout(35);
		}
		await p.waitForTimeout(1600);
		const s = await state();
		flicks++;
		if (s.under >= 0 && (s.active !== s.under || s.title !== fwd[s.under] || s.frames !== 1)) { bad++; console.log('FAST WHEEL mismatch', dy > 0 ? 'down' : 'up', s, 'expected', fwd[s.under]); }
	}
	// leave the pay chart while it is still building (its frame goes while a build timer is
	// pending: v3.4 warned `derived_inert` here), at several moments after entering it
	const split = await p.evaluate(() => [...document.querySelectorAll('#story .step')].findIndex((st) => st.dataset.chart === 'split'));
	for (const ms of [650, 790, 930]) {
		await p.evaluate((i) => { const r = document.querySelectorAll('#story .step')[i].getBoundingClientRect(); scrollTo({ top: scrollY + r.top - (innerHeight * 0.5 + 40), behavior: 'instant' }); }, split);
		await p.waitForTimeout(1900);
		await p.evaluate(() => scrollBy({ top: 80, behavior: 'instant' })); // a small step in: the coins transition runs
		await p.waitForTimeout(ms);
		await p.evaluate(() => scrollBy({ top: -160, behavior: 'instant' })); // and back out before it has built
		await p.waitForTimeout(1200);
		flicks++;
	}
	if (errs.length > errsBefore) console.log('FAST SCROLLING console warnings/errors:\n  ' + errs.slice(errsBefore).join('\n  '));
	// frame fit on short laptop screens and, stacked (chart pinned above the text), on side
	// panels and tablets (reduced motion, so no frame is caught mid-swap)
	let fits = 0;
	// the last three are large screens, where the type and the charts grow a step (v4.14.2)
	for (const [w, h] of [[1366, 657], [1280, 720], [1024, 640], [720, 860], [768, 1024], [820, 1180], [959, 820], [1680, 930], [1920, 1080], [2560, 1440]]) {
		const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
		const q = await ctx.newPage();
		q.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(`[${w}x${h}] ${m.text()}`); });
		q.on('pageerror', (e) => errs.push(`[${w}x${h}] PAGEERR ${e.message}`));
		await q.goto('file://' + file, { waitUntil: 'networkidle' });
		await q.waitForTimeout(300);
		const charts = await q.evaluate(() => [...document.querySelectorAll('#story .step')].map((st) => st.dataset.chart));
		for (let i = 0; i < charts.length; i++) {
			// put the step on the line it is read at (the middle of the screen, or of the room under a stacked panel)
			await q.evaluate((i) => {
				const f = +(document.getElementById('story').dataset.focal || innerHeight / 2);
				const r = document.querySelectorAll('#story .step')[i].getBoundingClientRect();
				scrollTo({ top: scrollY + r.top + r.height / 2 - f, behavior: 'instant' });
			}, i);
			await q.waitForTimeout(450);
			const lay = await q.evaluate(() => document.getElementById('story').dataset.layout);
			if (lay !== (w >= 960 ? 'cols' : 'stacked')) { bad++; console.log(`LAYOUT ${w}x${h}: ${lay}`); }
			const m = await q.evaluate(() => { const g = document.querySelector('#story .graphic-inner'); return g ? { sh: g.scrollHeight, ch: g.clientHeight } : null; });
			fits++;
			if (!m || m.sh > m.ch + 1) { bad++; console.log(`FRAME FIT ${w}x${h}: step ${i} (${charts[i]}) is ${m ? m.sh - m.ch : '?'}px taller than the sticky panel`); }
		}
		await ctx.close();
	}
	console.log(`steps: ${n}; rapid passes: ${rapid}; forward/backward/jump stops: ${n * 2 + 9}; wheel stops inside the story: ${checks}; fast passes: ${flicks}; frame-fit stops: ${fits}`);
	if (errs.length) bad++;
	console.log(bad ? `FAILED: ${bad} problem(s) (mismatches, frames that do not fit, console warnings/errors)` : 'OK: the chart matched the step at every stop, in both directions; every frame fits; no console warnings');
	console.log('CONSOLE:', errs.length ? errs.join('\n') : 'none');
	await b.close();
	process.exit(bad ? 1 : 0);
})();
