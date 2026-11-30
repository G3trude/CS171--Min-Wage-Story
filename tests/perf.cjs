// Performance budget for the single-file build (Playwright + Chrome DevTools Protocol).
//   node tests/perf.cjs [path/to/index.html]
// Budgets (fail = exit 1): file size and gzip size; the longest main-thread task while
// loading; frame rate while each kind of story transition runs (wheel scrolling, so the
// story plays its real transitions); no leak after scrolling the story down and up twice.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const FILE = path.resolve(process.argv[2] || path.join(__dirname, '..', 'build-single', 'index.html'));
const URL = 'file://' + FILE;
const BUDGET = { bytes: 600_000, gzip: 260_000, longTaskMs: 300, minFps: 55, maxFrameMs: 120 };
let passed = 0;
const failed = [];
const check = (name, ok, detail) => {
	if (ok) passed++, console.log('PASS ', name);
	else failed.push(name), console.log('FAIL ', name, detail === undefined ? '' : '-> ' + JSON.stringify(detail));
};
const stats = (t) => {
	const d = [];
	for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1]);
	const dur = t.at(-1) - t[0];
	return { fps: +(d.length / (dur / 1000)).toFixed(1), max: +Math.max(...d).toFixed(1), slow: d.filter((x) => x > 34).length };
};
const activeChart = (p) => p.evaluate(() => document.querySelector('#story .step.active')?.dataset.chart);
async function settle(p) {
	// story frame and timeline expose data-settled; fall back to "no coins, one frame, no running animations"
	await p
		.waitForFunction(
			() => {
				const frames = document.querySelectorAll('#story .graphic .frame');
				const flags = [...document.querySelectorAll('#story [data-settled]')].map((e) => e.getAttribute('data-settled'));
				const anims = document.getAnimations().filter((a) => a.playState === 'running' && a.timeline === document.timeline && isFinite(a.effect?.getTiming?.().iterations ?? 1)); // scroll-driven depth animations never end by time
				return frames.length <= 1 && !document.querySelector('.coin') && flags.every((f) => f !== 'false') && anims.length === 0;
			},
			null,
			{ timeout: 5000 }
		)
		.catch(() => {});
}
async function centre(p, chart) {
	await p.evaluate((c) => document.querySelector(`#story .step[data-chart="${c}"]`).scrollIntoView({ block: 'center', behavior: 'instant' }), chart);
	await p.waitForTimeout(300);
	await settle(p);
}
async function wheelInto(p, chart, ms = 2200) {
	const sample = p.evaluate((ms) => new Promise((res) => { const t = []; const s = performance.now(); const f = (now) => { t.push(now); if (now - s < ms) requestAnimationFrame(f); else res(t); }; requestAnimationFrame(f); }), ms);
	for (let i = 0; i < 50 && (await activeChart(p)) !== chart; i++) { await p.mouse.wheel(0, 90); await p.waitForTimeout(45); }
	const reached = (await activeChart(p)) === chart;
	return { reached, ...stats(await sample) };
}
(async () => {
	if (!fs.existsSync(FILE)) { console.error('Not found: ' + FILE); process.exit(2); }
	const html = fs.readFileSync(FILE);
	const gz = zlib.gzipSync(html).length;
	console.log(`Testing ${FILE}\n\n# Size`);
	check(`file size ${html.length} B <= ${BUDGET.bytes}`, html.length <= BUDGET.bytes, html.length);
	check(`gzip size ${gz} B <= ${BUDGET.gzip}`, gz <= BUDGET.gzip, gz);

	const b = await chromium.launch();
	console.log('\n# Load (1280x800, no throttling)');
	{
		const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
		const p = await ctx.newPage();
		await p.addInitScript(() => { window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(e.duration))).observe({ type: 'longtask', buffered: true }); } catch (e) {} });
		await p.goto(URL, { waitUntil: 'load' });
		await p.waitForTimeout(1500);
		const r = await p.evaluate(() => ({ fcp: Math.round(performance.getEntriesByType('paint').find((x) => x.name === 'first-contentful-paint')?.startTime ?? -1), longest: Math.round(Math.max(0, ...window.__lt)) }));
		check(`longest task while loading ${r.longest} ms <= ${BUDGET.longTaskMs} ms`, r.longest <= BUDGET.longTaskMs, r);
		console.log(`  first contentful paint: ${r.fcp} ms`);
		await ctx.close();
	}
	console.log(`\n# Frame rate during transitions (>= ${BUDGET.minFps} fps, no frame over ${BUDGET.maxFrameMs} ms)`);
	{
		const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
		const p = await ctx.newPage();
		await p.goto(URL, { waitUntil: 'load' });
		await p.mouse.move(1000, 400);
		const runs = [
			['count → share (staged rescale, as in the Trial version)', 'tl-count', 'tl-share'],
			['the climb up the federal stairs (jumps)', 'tl-share', 'tl-jumps'],
			['zoom into 2007-09 (the lens)', 'tl-jumps', 'tl-zoom'],
			['zoom out, Massachusetts climbs, the walker (2009–24)', 'tl-zoom', 'tl-ma'],
			['the waitress pours Part 2 (counts, then coins)', 'tl-ma', 'split', 3800],
			['regroup into Part 3 (hops, rain)', 'split', 'who'],
			// from the step right before it (who-hours), like every other run: from 'who' the wheel also
			// passed two re-sorts (who-sex, who-hours), which the regroup run measures on its own
			['balloons + draw-on with the rider (education)', 'who-hours', 'edu'],
			['staged lines with the rider (education → race)', 'edu', 'race'],
			['served: race to industry', 'race', 'industry'],
			['mop to benefits', 'industry', 'benefits']
		];
		for (const [name, from, to, ms] of runs) {
			const exists = await p.evaluate(([a, b]) => !!document.querySelector(`#story .step[data-chart="${a}"]`) && !!document.querySelector(`#story .step[data-chart="${b}"]`), [from, to]);
			if (!exists) { check(`${name}: steps ${from} and ${to} exist`, false); continue; }
			await centre(p, from);
			const r = await wheelInto(p, to, ms);
			check(`${name}: ${r.fps} fps, longest frame ${r.max} ms`, r.reached && r.fps >= BUDGET.minFps && r.max <= BUDGET.maxFrameMs, r);
		}
		await ctx.close();
	}
	console.log('\n# Memory after scrolling the story down and up twice');
	{
		const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
		const p = await ctx.newPage();
		const c = await ctx.newCDPSession(p);
		await c.send('Performance.enable');
		await p.goto(URL, { waitUntil: 'load' });
		await p.waitForTimeout(1000);
		const snap = async () => { await c.send('HeapProfiler.collectGarbage'); await p.waitForTimeout(300); const m = Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); return { heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(2), listeners: m.JSEventListeners, dom: await p.evaluate(() => document.getElementsByTagName('*').length) }; };
		const [top, bottom] = await p.evaluate(() => { const r = document.getElementById('story').getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; });
		await p.mouse.move(1000, 400);
		const pass = async () => {
			await p.evaluate((y) => scrollTo({ top: y - 200, behavior: 'instant' }), top);
			await p.waitForTimeout(600);
			for (let y = top; y < bottom; y += 300) { await p.mouse.wheel(0, 300); await p.waitForTimeout(240); }
			for (let y = bottom; y > top; y -= 300) { await p.mouse.wheel(0, -300); await p.waitForTimeout(240); }
			await p.waitForTimeout(1200);
			await settle(p);
			return snap();
		};
		const first = await pass();
		const second = await pass();
		const left = await p.evaluate(() => ({ coins: document.querySelectorAll('.coin').length, frames: document.querySelectorAll('#story .graphic .frame').length }));
		check(`no leak: DOM elements ${first.dom} → ${second.dom}, listeners ${first.listeners} → ${second.listeners}`, second.dom <= first.dom + 5 && second.listeners <= first.listeners + 2, { first, second });
		check(`heap growth between passes ${(second.heapMB - first.heapMB).toFixed(2)} MB <= 1 MB`, second.heapMB - first.heapMB <= 1, { first, second });
		check('nothing left over: no coins, one chart frame', left.coins === 0 && left.frames === 1, left);
		await ctx.close();
	}
	await b.close();
	console.log(`\n${passed} passed, ${failed.length} failed.`);
	if (failed.length) console.log('Failed checks:\n  - ' + failed.join('\n  - '));
	process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('The perf run itself crashed:', e); process.exit(1); });
