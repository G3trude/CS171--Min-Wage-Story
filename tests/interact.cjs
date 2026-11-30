// Browser interaction checks for Prototype III (Playwright).
//   npm run build:single                      -> writes build-single/index.html
//   node tests/interact.cjs [path/to/index.html]
// Every check prints PASS or FAIL; the exit code is 1 if anything fails.
// Expected numbers are computed here from src/lib/data/*.json (pooling = add up the
// counts first, then divide), they are not typed in. Set OUT=some/dir to also save
// a few screenshots. The scroll-direction checks for the story are in tests/scroll.cjs.
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const FILE = path.resolve(process.argv[2] || path.join(ROOT, 'build-single', 'index.html'));
const PAGE_URL = pathToFileURL(FILE).href;
const OUT = process.env.OUT || '';

// ---------------------------------------------------------------- data + expected values
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'lib', 'data', f), 'utf8'));
const timeline = json('timeline.json'); // {year, hourly, atOrBelow (thousands), pct, federalMin, maMin}
const composition = json('composition.json'); // {year, dimension, group, hourly, atOrBelow}
const sum = (rows, k) => rows.reduce((a, r) => a + r[k], 0);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const COMP_YEARS = [...new Set(composition.map((d) => d.year))].sort((a, b) => a - b);

/** Pooled totals for a list of years: add up the counts, then divide once. */
function pooled(years) {
	const rows = timeline.filter((d) => years.includes(d.year));
	const a = sum(rows, 'atOrBelow');
	const h = sum(rows, 'hourly');
	const fed = rows.map((d) => d.federalMin);
	return { rate: (100 * a) / h, workersPerYear: (1000 * a) / rows.length, fed: [Math.min(...fed), Math.max(...fed)], atOrBelow: a, hourly: h };
}
/** Pooled within-group rate and share of the minimum-wage workforce for one group. */
function pooledGroup(dimension, group, years) {
	const ys = years.filter((y) => COMP_YEARS.includes(y));
	const rows = composition.filter((d) => d.dimension === dimension && d.group === group && ys.includes(d.year));
	const tot = pooled(ys);
	return { rate: (100 * sum(rows, 'atOrBelow')) / sum(rows, 'hourly'), share: (100 * sum(rows, 'atOrBelow')) / tot.atOrBelow };
}

// ---------------------------------------------------------------- reading numbers off the page
const num = (s) => parseFloat(String(s).replace(/,/g, ''));
/** "4.9%▲0.3" -> {v: 4.9, tol}: one decimal shown means it was rounded to 0.1, none means to 1. */
function pctOf(text) {
	const m = String(text).match(/-?\d+(?:\.\d+)?(?=%)/);
	if (!m) return null;
	return { v: parseFloat(m[0]), tol: m[0].includes('.') ? 0.0501 : 0.501 };
}
/** "3.61 million" or "843,000" -> {v: people, tol} */
function workersOf(text) {
	const t = String(text).trim();
	const mm = t.match(/^([\d.]+)\s*million$/);
	return mm ? { v: parseFloat(mm[1]) * 1e6, tol: 5001 } : { v: num(t), tol: 0.51 };
}
const dollarsOf = (text) => (String(text).match(/\$[\d,]+(?:\.\d+)?/g) || []).map((t) => num(t.slice(1)));
const close = (shown, expected) => shown != null && Math.abs(shown.v - expected) <= shown.tol;
/** CSS time to milliseconds: "0ms", "0s", ".6s", "600ms" (the build minifies 600ms to .6s). */
const toMs = (t) => (/ms$/.test(t) ? parseFloat(t) : /s$/.test(t) ? parseFloat(t) * 1000 : NaN);

// ---------------------------------------------------------------- tiny test runner
let passed = 0;
const failed = [];
function check(name, ok, detail) {
	if (ok) {
		passed++;
		console.log('PASS ', name);
	} else {
		failed.push(name);
		console.log('FAIL ', name, detail === undefined ? '' : `-> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`);
	}
}
// ONLY=13,14 node tests/interact.cjs runs just those sections (while working on one)
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
async function section(title, fn) {
	if (ONLY.length && !ONLY.some((n) => title.startsWith(n + '.'))) return;
	console.log(`\n# ${title}`);
	try {
		await fn();
	} catch (e) {
		check(`${title}: ran to the end`, false, String((e && e.message) || e).split('\n')[0]);
	}
}
const problems = []; // console errors/warnings and page errors, from every page
function watch(page, label) {
	page.on('console', (m) => {
		if (['error', 'warning'].includes(m.type())) problems.push(`[${label}] console ${m.type()}: ${m.text()}`);
	});
	page.on('pageerror', (e) => problems.push(`[${label}] page error: ${e.message}`));
}
const centre = (page, sel) => page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), sel);
const shot = async (page, name) => {
	if (OUT) await page.screenshot({ path: path.join(OUT, name) });
};

// ---------------------------------------------------------------- guess chart helpers
// Margins in GuessChart.svelte: left 44, top 32, bottom 38, right 118 (16 when narrower than 520px); y is 0-12 million.
async function guessGeom(page) {
	const b = await page.locator('#guess figure.guess svg').boundingBox();
	const mr = b.width < 520 ? 16 : 118;
	const iw = b.width - 44 - mr;
	const ih = b.height - 32 - 38;
	return { X: (yr) => b.x + 44 + ((yr - 1979) / 45) * iw, Y: (millions) => b.y + 32 + (1 - millions / 12) * ih };
}
/** Press at the first [year, millions] point and drag through the rest. */
async function drag(page, pts) {
	const { X, Y } = await guessGeom(page);
	await page.mouse.move(X(pts[0][0]), Y(pts[0][1]));
	await page.mouse.down();
	for (const [yr, m] of pts.slice(1)) await page.mouse.move(X(yr), Y(m), { steps: 4 });
	await page.mouse.up();
	await page.waitForTimeout(200);
}
const FULL_LINE = [[1979, 6.9], [1985, 6.2], [1990, 5.6], [1995, 5.0], [2000, 4.5], [2005, 4.1], [2010, 3.8], [2015, 3.4], [2020, 3.2], [2024, 3.0]];
const guessState = (page) =>
	page.evaluate(() => {
		const q = (s) => document.querySelector(s);
		const btn = [...document.querySelectorAll('#guess button')].find((b) => b.textContent.trim() === 'Show me the real line');
		return {
			showDisabled: btn ? btn.disabled : null,
			real: document.querySelectorAll('#guess path.real').length,
			mine: q('#guess path.mine') ? q('#guess path.mine').getAttribute('d') : null,
			labels: [...document.querySelectorAll('#guess svg text.lbl')].map((t) => t.textContent.trim()),
			result: q('#guess .result') ? q('#guess .result').textContent.replace(/\s+/g, ' ').trim() : null
		};
	});

(async () => {
	if (!fs.existsSync(FILE)) {
		console.error(`Not found: ${FILE}\nRun \`npm run build:single\` first, or pass the path to an index.html.`);
		process.exit(2);
	}
	const { MA_CASE } = await import(pathToFileURL(path.join(ROOT, 'src', 'lib', 'data', 'reference.js')).href);
	const { GROUP_ORDER, GROUP_LABEL } = await import(pathToFileURL(path.join(ROOT, 'src', 'lib', 'aggregate.js')).href);
	console.log(`Testing ${FILE}`);

	// the dashboard is a dropdown, closed until the reader asks for it: tests that use its
	// controls open it the way a reader does, with a click on its row
	// (programmatic here, so the page does not scroll; section 3 tests the click itself)
	const openDash = async (p) => {
		await p.evaluate(() => {
			const d = document.querySelector('#dashboard details');
			if (d && !d.open) d.open = true;
		});
		await p.waitForFunction(() => !!document.querySelector('#dashboard .controls'), null, { timeout: 4000 }).catch(() => {});
		await p.waitForTimeout(300);
	};
	const browser = await chromium.launch();
	const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
	watch(page, 'desktop 1366x900');
	await page.goto(PAGE_URL, { waitUntil: 'networkidle' });
	await page.waitForTimeout(400);

	// ============================================================ 1. guess chart
	await section('1. Guess chart', async () => {
		await centre(page, '#guess figure.guess');
		await page.waitForTimeout(250);
		const showBtn = page.getByRole('button', { name: 'Show me the real line' });
		let s = await guessState(page);
		check('guess: "Show me the real line" is disabled at load', s.showDisabled === true && s.real === 0 && s.mine === null, s);

		await drag(page, FULL_LINE.slice(0, 5)); // only as far as 2000
		s = await guessState(page);
		check('guess: still disabled while the line stops short of 2024', s.showDisabled === true && s.mine !== null, { showDisabled: s.showDisabled, labels: s.labels });

		await page.getByRole('button', { name: 'Skip and show the data' }).waitFor();
		await drag(page, FULL_LINE.slice(4)); // carry on from 2000 to 2024
		s = await guessState(page);
		check('guess: enabled once the line reaches 2024', s.showDisabled === false, { showDisabled: s.showDisabled, labels: s.labels });
		check('guess: the end label shows the drawn 2024 value (3.0 million)', s.labels.includes('2024: 3.0 million'), s.labels);

		// redraw the middle: the path changes, the 2024 end and the button do not
		const before = s.mine;
		await drag(page, [[1995, 10], [2000, 10.6], [2005, 10]]);
		s = await guessState(page);
		check('guess: redrawing the middle years changes the line', s.mine !== null && s.mine !== before);
		check('guess: after redrawing, the button stays enabled and the 2024 end is unchanged', s.showDisabled === false && s.labels.includes('2024: 3.0 million'), { showDisabled: s.showDisabled, labels: s.labels });
		const beforeStart = s.mine;
		await drag(page, [[1979, 11], [1979, 11.6]]); // press on the 1979 point and pull it up
		s = await guessState(page);
		const g0 = await page.locator('#guess figure.guess svg').boundingBox();
		const y1979 = (g0.height - 32 - 38) * (1 - timeline[0].atOrBelow / 1000 / 12);
		const startY = s.mine ? parseFloat((s.mine.match(/^M0,([\d.]+)/) || [])[1]) : NaN;
		check('guess: the 1979 starting point is fixed at the real value (6.9 million)', s.mine === beforeStart && Math.abs(startY - y1979) <= 0.6, { startY, expected: y1979 });
		await shot(page, 'guess-drawn.png');

		await showBtn.click();
		await page.locator('#guess path.real').waitFor({ state: 'attached', timeout: 3000 });
		await page.waitForTimeout(300);
		s = await guessState(page);
		check('guess: clicking it draws the real line (path.real)', s.real === 1, s.real);
		check('guess: the result gives the real 2024 number (843,000) and leaves the rest to the story (no rate, no verdict: v4.6)', !!s.result && s.result.includes('843,000') && !/13\.4%|jump/.test(s.result), s.result);
		check('guess: the result text repeats the drawn 2024 value', !!s.result && /You drew\s*3\.0 million/.test(s.result), s.result);
		const real2024 = timeline.find((d) => d.year === 2024).atOrBelow * 1000;
		check('guess: 843,000 is the 2024 count in timeline.json', real2024 === 843000, real2024);
		await shot(page, 'guess-revealed.png');

		// after the reveal the chart must ignore further drawing
		const lockedD = s.mine;
		await drag(page, [[1990, 11], [2000, 11]]);
		s = await guessState(page);
		check('guess: the line cannot be changed after the reveal', s.mine === lockedD);

		await page.getByRole('button', { name: 'Draw again' }).click();
		await page.waitForTimeout(250);
		s = await guessState(page);
		check('guess: "Draw again" resets (button disabled, no real line, no drawn line)', s.showDisabled === true && s.real === 0 && s.mine === null && s.result === null, s);

		await page.getByRole('button', { name: 'Skip and show the data' }).click();
		await page.locator('#guess path.real').waitFor({ state: 'attached', timeout: 3000 });
		await page.waitForTimeout(300);
		s = await guessState(page);
		check('guess: "Skip and show the data" reveals without a drawn line', s.real === 1 && s.mine === null && !!s.result && s.result.includes('843,000') && !s.result.includes('You drew'), s);
		await page.getByRole('button', { name: 'Draw again' }).click();
		await page.waitForTimeout(200);
	});

	// ============================================================ 2. living-wage section
	await section('2. Cost of a basic life (household selector)', async () => {
		const min = MA_CASE.minimumWage;
		const households = [
			{ wage: MA_CASE.livingWage, earners: 1 },
			{ wage: MA_CASE.otherHouseholds[0].livingWage, earners: 1 },
			{ wage: MA_CASE.otherHouseholds[1].livingWage, earners: 1 },
			{ wage: MA_CASE.otherHouseholds[2].livingWage, earners: 2 }
		].map((h) => {
			const need = h.wage * h.earners;
			const jobs = need / min;
			return { ...h, jobs, blocks: jobs - Math.floor(jobs) < 0.05 ? Math.floor(jobs) : Math.ceil(jobs), cover: Math.round((100 * min * h.earners) / need), hours: Math.round((need * 40) / min / h.earners) };
		});
		check('living: expected jobs from reference.js are 2.0 / 3.9 / 2.6 / 5.3 and blocks 2 / 4 / 3 / 6', households.map((h) => h.jobs.toFixed(1)).join(' ') === '2.0 3.9 2.6 5.3' && households.map((h) => h.blocks).join(' ') === '2 4 3 6', households);
		// v4.6: the tools come folded after the one answer ($15 covers 49%); the summary opens them
		const folded = await page.evaluate(() => {
			const d = document.querySelector('#living details.try-more');
			return { has: !!d, open: d?.open, summary: d?.querySelector('summary')?.textContent.trim(), slider: !!document.getElementById('wage-try')?.checkVisibility(), budget: !!document.querySelector('#living .budget')?.checkVisibility() };
		});
		check('living: the household and wage tools are folded at first, under "Try other households and wages"; the $15 budget is not', folded.has && folded.open === false && folded.summary === 'Try other households and wages' && !folded.slider && folded.budget, folded);
		await centre(page, '#living .try-more > summary');
		await page.locator('#living .try-more > summary').click();
		await page.waitForTimeout(150);
		check('living: the summary opens them', await page.evaluate(() => document.querySelector('#living details.try-more').open && document.getElementById('wage-try').checkVisibility()));
		await centre(page, '#living .hh');
		const btns = page.locator('#living .hh-btn[aria-pressed]');
		check('living: four household toggle buttons (aria-pressed)', (await btns.count()) === 4, await btns.count());
		for (let i = 0; i < 4; i++) {
			await btns.nth(i).click();
			await page.waitForTimeout(200);
			const st = await page.evaluate(() => ({
				checked: [...document.querySelectorAll('#living .hh-btn')].map((b) => b.getAttribute('aria-pressed')),
				big: [...document.querySelectorAll('#living .big')].map((p) => p.textContent.replace(/\s+/g, ' ').trim()),
				blocks: document.querySelectorAll('#living .blocks .blk').length,
				name: document.querySelectorAll('#living .hh-btn')[[...document.querySelectorAll('#living .hh-btn')].findIndex((b) => b.getAttribute('aria-pressed') === 'true')]?.textContent.replace(/\s+/g, ' ').trim()
			}));
			const h = households[i];
			const onlyThis = st.checked.every((c, k) => c === (k === i ? 'true' : 'false'));
			check(`living: household ${i + 1} (${st.name}) is the only one checked`, onlyThis, st.checked);
			check(`living: household ${i + 1} shows ${h.jobs.toFixed(2)} jobs, ${h.hours} hours a week and ${h.cover}% covered`, st.big.length === 2 && st.big[0].includes(`${h.cover}%`) && st.big[1].includes(`${h.jobs.toFixed(2)} jobs`) && st.big[1].includes(`${h.hours} hours a week`), st.big);
			check(`living: household ${i + 1} draws ${h.blocks} job blocks`, st.blocks === h.blocks, st.blocks);
		}
		await btns.nth(0).click();

		// "Try an hourly wage" slider (one adult): keyboard, then the preset chips
		const liv = () =>
			page.evaluate(() => ({
				out: document.querySelector('#living .try-v')?.textContent.trim(),
				vt: document.getElementById('wage-try')?.getAttribute('aria-valuetext'),
				big: [...document.querySelectorAll('#living .big')].map((p) => p.textContent.replace(/\s+/g, ' ').trim()),
				blocks: document.querySelectorAll('#living .blocks .blk').length,
				earned: [...document.querySelectorAll('#living .budget .endval')].map((x) => x.textContent.trim())
			}));
		const slider = page.locator('#wage-try');
		check('living: the wage slider exists, $7.25–$60 in $0.25 steps, default $15', (await slider.count()) === 1 && (await slider.getAttribute('min')) === '7.25' && (await slider.getAttribute('max')) === '60' && (await slider.getAttribute('step')) === '0.25' && +(await slider.inputValue()) === 15, { min: await slider.getAttribute('min'), max: await slider.getAttribute('max'), value: await slider.inputValue() });
		await slider.focus();
		for (let k = 0; k < 20; k++) await page.keyboard.press('ArrowRight'); // 20 × $0.25 = +$5
		await page.waitForTimeout(250);
		let L = await liv();
		const at20 = { cover: Math.round((100 * 20) / MA_CASE.livingWage), jobs: (MA_CASE.livingWage / 20).toFixed(2), hours: Math.round((MA_CASE.livingWage * 40) / 20), earned: (20 * MA_CASE.hoursPerYear).toLocaleString('en-US') };
		check(`living: ArrowRight ×20 moves the slider to $20.00 and everything follows (${at20.cover}%, ${at20.jobs} jobs, ${at20.hours} hours, $${at20.earned})`, L.out === '$20.00' && L.vt.startsWith('$20.00 an hour') && L.big[0].includes(`${at20.cover}%`) && L.big[1].includes(`${at20.jobs} jobs`) && L.big[1].includes(`${at20.hours} hours a week`) && L.earned[0] === `$${at20.earned}`, L);
		await page.locator('#living .chip', { hasText: 'Living wage' }).click();
		await page.waitForTimeout(250);
		L = await liv();
		check('living: the "Living wage" chip sets $30.58: one job is enough, 40 hours a week, the chip is pressed', L.out === '$30.58' && L.big[0].includes('all of what this household needs') && L.big[1].includes('one job') && L.big[1].includes('40 hours a week') && L.blocks === 1 && (await page.locator('#living .chip', { hasText: 'Living wage' }).getAttribute('aria-pressed')) === 'true', L);
		await btns.nth(3).click();
		await page.waitForTimeout(200);
		await page.locator('#wage-try').evaluate((el) => { el.value = 45; el.dispatchEvent(new Event('input', { bubbles: true })); });
		await page.waitForTimeout(250);
		L = await liv();
		const fam = MA_CASE.otherHouseholds[2].livingWage;
		const fam45 = { cover: Math.round((100 * 45 * 2) / (fam * 2)), hours: Math.round((fam * 2 * 40) / 45 / 2) };
		check(`living: two earners at $45: "all … with ${fam45.cover - 100}% to spare", one job each, ${fam45.hours} hours a week each`, L.big[0].includes(`with ${fam45.cover - 100}% to spare`) && L.big[1].includes('one job each') && L.big[1].includes(`${fam45.hours} hours a week each`), L);
		await page.locator('#living .chip', { hasText: 'Massachusetts minimum' }).click();
		await btns.nth(0).click();
		await page.waitForTimeout(250);
		L = await liv();
		check('living: the "Massachusetts minimum" chip returns to $15 (49%, 2.04 jobs, 82 hours)', L.out === '$15.00' && L.big[0].includes('49%') && L.big[1].includes('2.04 jobs') && L.big[1].includes('82 hours a week'), L);
		// the takeaways' "Try other wages ↑" opens the folded tools first, so it lands on a visible slider
		await page.evaluate(() => (document.querySelector('#living details.try-more').open = false));
		await centre(page, '#conclusion a[href="#wage-try"]');
		await page.locator('#conclusion a[href="#wage-try"]').click();
		await page.waitForTimeout(1500);
		const jump = await page.evaluate(() => {
			const r = document.getElementById('wage-try').getBoundingClientRect();
			return { open: document.querySelector('#living details.try-more').open, top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight };
		});
		check('living: the takeaways link "Try other wages" opens the tools and shows the slider', jump.open && jump.top >= 0 && jump.bottom <= jump.vh, jump);
	});

	// ============================================================ 3. dashboard
	const rowsSel = '#dashboard .gb button.row';
	const tlSel = '#dashboard figure.tl svg';
	const traceSel = `${tlSel} path[stroke="var(--trace)"]`;
	const dash = () =>
		page.evaluate(
			({ rowsSel, traceSel }) => {
				const all = (s) => [...document.querySelectorAll(s)];
				const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : null);
				const trace = document.querySelector(traceSel);
				return {
					kpis: all('#dashboard .kpi .k').map(txt),
					selects: all('#dashboard .yr select').map((s) => s.value),
					panelYrs: txt(document.querySelector('#dashboard .panel-yrs')),
					rows: all(rowsSel).map((r) => ({ label: txt(r.querySelector('.lab')).replace(/^✓\s*/, ''), val: txt(r.querySelector('.val')), pressed: r.getAttribute('aria-pressed'), base: r.querySelector('.base') ? r.querySelector('.base').getAttribute('title') : null })),
					bigchg: txt(document.querySelector('#dashboard .bigchg')),
					note: txt(document.querySelector('#dashboard .tl-note')),
					trace: trace ? { dash: trace.getAttribute('stroke-dasharray') } : null,
					tabs: all('#dashboard .tabs button').map((t) => ({ label: txt(t), selected: t.getAttribute('aria-selected') ?? t.getAttribute('aria-pressed') })),
					measure: all('#dashboard .mtoggle button').map((b) => b.getAttribute('aria-pressed')),
					presets: all('#dashboard .presets button').map((b) => ({ label: txt(b), pressed: b.getAttribute('aria-pressed') })),
					resetDisabled: document.querySelector('#dashboard button.reset').disabled,
					empty: txt(document.querySelector('#dashboard .empty')),
					badge: txt(document.querySelector('#dashboard .badge-row .badge')),
					axisTitle: txt(document.querySelector('#dashboard .gb .haxis-title')),
					brushW: document.querySelector('#dashboard .brush .selection') ? +document.querySelector('#dashboard .brush .selection').getAttribute('width') : null,
					brushShown: document.querySelector('#dashboard .brush .selection') ? getComputedStyle(document.querySelector('#dashboard .brush .selection')).display !== 'none' : false
				};
			},
			{ rowsSel, traceSel }
		);
	/** Timeline geometry, read from the data-plot-* attributes TimelineChart.svelte writes on its svg (x is 1979-2024). */
	const tlGeom = async () => {
		const b = await page.locator(tlSel).boundingBox();
		const g = await page.locator(tlSel).evaluate((el) => ({ left: +el.dataset.plotLeft, top: +el.dataset.plotTop, width: +el.dataset.plotWidth }));
		const iw = g.width;
		return { b, iw, X: (yr) => b.x + g.left + ((yr - 1979) / 45) * iw, Y: b.y + g.top + 70 };
	};
	const tab = (name) => page.locator('#dashboard .tabs button', { hasText: name });
	const away = async () => {
		await page.locator('#dash-h').hover();
		await page.waitForTimeout(250);
	};
	const pickYears = async (a, b) => {
		const sel = page.locator('#dashboard .yr select');
		await sel.nth(0).selectOption(String(a));
		await page.waitForTimeout(120);
		await sel.nth(1).selectOption(String(b));
		await page.waitForTimeout(300);
	};

	await section('3. Dashboard: a dropdown, hidden until requested', async () => {
		const st = await page.evaluate(() => ({
			open: document.querySelector('#dashboard details').open,
			rendered: !!document.querySelector('#dashboard .controls'),
			summary: document.querySelector('#dashboard summary')?.textContent.replace(/\s+/g, ' ').trim()
		}));
		check('dashboard: closed at load and not rendered (only its row shows)', st.open === false && st.rendered === false && /Pick the years, compare the groups/.test(st.summary) && /Open the dashboard/.test(st.summary), st);
		await page.locator('#dashboard summary').click();
		await page.waitForFunction(() => !!document.querySelector('#dashboard .controls'), null, { timeout: 4000 }).catch(() => {});
		await page.waitForTimeout(300);
		const op = await page.evaluate(() => ({ open: document.querySelector('#dashboard details').open, rendered: !!document.querySelector('#dashboard .controls'), brush: !!document.querySelector('#dashboard .brush .selection'), hint: document.querySelector('#dashboard .sum-hint').textContent }));
		check('dashboard: a click on its row opens it, with the timeline and its brush', op.open && op.rendered && op.brush && /Hide/.test(op.hint), op);
	});

	await section('3a. Dashboard: where the breakdowns start', async () => {
		await centre(page, '#dashboard figure.tl');
		await page.waitForTimeout(400);
		const g = await tlGeom();
		const m = await page.evaluate((tlSel) => {
			const svg = document.querySelector(tlSel);
			const r = svg.querySelector('rect.nobreak');
			const l = svg.querySelector('line.bstart');
			return {
				text: svg.querySelector('text.bstart-text') ? svg.querySelector('text.bstart-text').textContent.trim() : null,
				x: r ? r.getAttribute('x') : null,
				width: r ? +r.getAttribute('width') : null,
				left: r ? r.getBoundingClientRect().left : null,
				right: r ? r.getBoundingClientRect().right : null,
				lineX: l ? l.getBoundingClientRect().left + l.getBoundingClientRect().width / 2 : null,
				fill: r ? r.getAttribute('fill') : null,
				patterns: svg.querySelectorAll('defs pattern').length
			};
		}, tlSel);
		check('dashboard: the timeline says "Breakdowns start here (2003)"', m.text === 'Breakdowns start here (2003)', m.text);
		check('dashboard: the first breakdown year in composition.json is 2003', COMP_YEARS[0] === 2003 && COMP_YEARS.at(-1) === 2024, [COMP_YEARS[0], COMP_YEARS.at(-1)]);
		const w2003 = ((2003 - 1979) / 45) * g.iw;
		check('dashboard: the shaded rect starts at x=0 and is as wide as the x position of 2003', m.x === '0' && Math.abs(m.width - w2003) <= 0.6, { x: m.x, width: m.width, expected: w2003 });
		check('dashboard: on screen the shading runs from 1979 to the 2003 marker line', Math.abs(m.left - g.X(1979)) <= 1 && Math.abs(m.right - g.X(2003)) <= 1 && Math.abs(m.lineX - g.X(2003)) <= 1.5, { left: m.left, x1979: g.X(1979), right: m.right, line: m.lineX, x2003: g.X(2003) });
		check('dashboard: the shading uses a hatch pattern that exists in the svg', /^url\(#.+\)$/.test(m.fill || '') && m.patterns >= 1, { fill: m.fill, patterns: m.patterns });
	});

	await section('3b. Dashboard: brush 2010-2014', async () => {
		await centre(page, '#dashboard figure.tl');
		await page.waitForTimeout(300);
		const g = await tlGeom();
		await page.mouse.move(g.X(2010), g.Y);
		await page.mouse.down();
		await page.mouse.move(g.X(2012), g.Y, { steps: 5 });
		await page.mouse.move(g.X(2014), g.Y, { steps: 5 });
		await page.mouse.up();
		await page.waitForTimeout(500);
		const d = await dash();
		const years = range(2010, 2014);
		const p = pooled(years);
		check('dashboard: KPI 1 = pooled share of hourly workers for 2010-2014', close(pctOf(d.kpis[0]), p.rate), { shown: d.kpis[0], expected: p.rate });
		check('dashboard: KPI 2 = average workers per year for 2010-2014', close(workersOf(d.kpis[1]), p.workersPerYear), { shown: d.kpis[1], expected: p.workersPerYear });
		const fedShown = dollarsOf(d.kpis[2]);
		const fedExp = p.fed[0] === p.fed[1] ? [p.fed[0]] : p.fed;
		check('dashboard: KPI 3 = federal minimum (range) in 2010-2014', JSON.stringify(fedShown) === JSON.stringify(fedExp), { shown: d.kpis[2], expected: fedExp });
		check('dashboard: the year menus show 2010 and 2014', d.selects.join(' ') === '2010 2014', d.selects);
		check('dashboard: the panel label shows 2010–2014', !!d.panelYrs && d.panelYrs.includes('2010–2014'), d.panelYrs);
		check('dashboard: the drawn brush snaps to 2010-2014', d.brushShown && Math.abs(d.brushW - (g.X(2014) - g.X(2010))) <= 1.5, { brushW: d.brushW, expected: g.X(2014) - g.X(2010) });
		const edu = GROUP_ORDER.education;
		check('dashboard: education has 4 rows in the documented order', d.rows.length === 4 && d.rows.every((r, i) => r.label === GROUP_LABEL[edu[i]]), d.rows.map((r) => r.label));
		check('dashboard: education bars = pooled within-group rates for 2010-2014', d.rows.length === 4 && d.rows.every((r, i) => close(pctOf(r.val), pooledGroup('education', edu[i], years).rate)), d.rows.map((r, i) => ({ shown: r.val, expected: pooledGroup('education', edu[i], years).rate })));
		check('dashboard: every bar gets a hollow all-years circle (.base)', d.rows.length === 4 && d.rows.every((r) => r.base !== null), d.rows.map((r) => r.base));
		check('dashboard: the circles carry the pooled 2003-2024 rates', d.rows.every((r, i) => r.base && close(pctOf(r.base.split(':').pop()), pooledGroup('education', edu[i], COMP_YEARS).rate)), d.rows.map((r, i) => ({ shown: r.base, expected: pooledGroup('education', edu[i], COMP_YEARS).rate })));
		const diffs = edu.map((gk, i) => ({ label: GROUP_LABEL[gk], d: pooledGroup('education', gk, years).rate - pooledGroup('education', gk, COMP_YEARS).rate })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
		check('dashboard: the "Biggest change" line names the group that moved most', !!d.bigchg && d.bigchg.startsWith('Biggest change vs. all years:') && d.bigchg.includes(diffs[0].label), { shown: d.bigchg, expected: diffs[0] });
		await shot(page, 'dash-brush.png');
	});

	await section('3c. Dashboard: tabs and measure', async () => {
		const years = range(2010, 2014);
		await tab('Race & ethnicity').click();
		await page.waitForTimeout(250);
		let d = await dash();
		check('dashboard: Race & ethnicity tab shows its 4 groups', d.rows.length === 4 && d.rows.every((r, i) => r.label === GROUP_LABEL[GROUP_ORDER.race[i]]) && d.tabs.find((t) => t.selected === 'true')?.label === 'Race & ethnicity', d.rows.map((r) => r.label));
		check('dashboard: race bars = pooled within-group rates for 2010-2014', d.rows.every((r, i) => close(pctOf(r.val), pooledGroup('race', GROUP_ORDER.race[i], years).rate)), d.rows.map((r) => r.val));
		await tab('Industry').click();
		await page.waitForTimeout(250);
		d = await dash();
		const indVals = d.rows.map((r) => pctOf(r.val)?.v);
		check('dashboard: Industry tab shows 12 groups, largest first', d.rows.length === 12 && indVals.every((v, i) => i === 0 || v <= indVals[i - 1]), d.rows.map((r) => `${r.label} ${r.val}`));
		const industries = [...new Set(composition.filter((c) => c.dimension === 'industry').map((c) => c.group))];
		check('dashboard: industry bars = pooled within-group rates for 2010-2014', industries.length === 12 && d.rows.every((r) => industries.includes(r.label) && close(pctOf(r.val), pooledGroup('industry', r.label, years).rate)), d.rows.map((r) => `${r.label} ${r.val}`));
		await tab('Education').click();
		await page.waitForTimeout(250);
		d = await dash();
		check('dashboard: Education tab shows 4 groups again', d.rows.length === 4 && d.tabs.find((t) => t.selected === 'true')?.label === 'Education', d.rows.map((r) => r.label));

		await page.locator('#dashboard .mtoggle').getByRole('button', { name: 'Share of those counted' }).click();
		await page.waitForTimeout(250);
		d = await dash();
		const shares = d.rows.map((r) => pctOf(r.val)?.v);
		const total = shares.reduce((a, v) => a + v, 0);
		check('dashboard: as shares, the education bars add up to about 100', Math.abs(total - 100) <= 2, { shares, total });
		check('dashboard: education shares = pooled shares for 2010-2014', d.rows.every((r, i) => close(pctOf(r.val), pooledGroup('education', GROUP_ORDER.education[i], years).share)), d.rows.map((r) => r.val));
		check('dashboard: the bar axis title switches to the share wording', !!d.axisTitle && d.axisTitle.includes('of all workers at or below'), d.axisTitle);
		check('dashboard: the measure toggle marks "Share" as pressed', d.measure.join(' ') === 'false true', d.measure);
		await page.locator('#dashboard .mtoggle').getByRole('button', { name: '% of the group' }).click();
		await page.waitForTimeout(200);
		d = await dash();
		check('dashboard: back on "% of the group" the axis title is the rate wording', d.measure.join(' ') === 'true false' && !!d.axisTitle && d.axisTitle.includes('of the group'), { measure: d.measure, axis: d.axisTitle });
	});

	await section('3d. Dashboard: hover preview, click to pin', async () => {
		await page.locator('#dashboard button.reset').click();
		await away();
		let d = await dash();
		check('dashboard: no trace before hovering', d.trace === null && !!d.note && d.note.startsWith('Drag on the top chart'), { trace: d.trace, note: d.note });
		const rows = page.locator(rowsSel);
		await rows.nth(0).hover();
		await page.waitForTimeout(300);
		d = await dash();
		check('dashboard: hovering a bar draws a dashed trace on the timeline', !!d.trace && !!d.trace.dash, d.trace);
		check('dashboard: the note says it is a preview', !!d.note && d.note.includes('preview'), d.note);
		check('dashboard: hovering alone does not press the bar', d.rows.every((r) => r.pressed === 'false'), d.rows.map((r) => r.pressed));
		await shot(page, 'dash-preview.png');
		await away();
		d = await dash();
		check('dashboard: moving away removes the preview', d.trace === null && !!d.note && !d.note.includes('preview'), { trace: d.trace, note: d.note });

		await rows.nth(0).click();
		await page.waitForTimeout(250);
		d = await dash();
		check('dashboard: clicking a bar presses it (aria-pressed=true)', d.rows[0].pressed === 'true' && d.rows.slice(1).every((r) => r.pressed === 'false'), d.rows.map((r) => r.pressed));
		await away();
		d = await dash();
		check('dashboard: the pinned trace stays after the pointer leaves, solid, and the note says pinned', !!d.trace && !d.trace.dash && !!d.note && d.note.includes('pinned'), { trace: d.trace, note: d.note });
		check('dashboard: pinning enables Reset', d.resetDisabled === false);
		await page.locator('#dashboard .tl-note .linkbtn').click();
		await away();
		d = await dash();
		check('dashboard: "Clear" removes the pinned trace and un-presses the bar', d.trace === null && d.rows.every((r) => r.pressed === 'false'), { trace: d.trace, pressed: d.rows.map((r) => r.pressed) });

		// a pinned race group, then the Industry tab
		await tab('Race & ethnicity').click();
		await page.waitForTimeout(200);
		await page.locator(rowsSel, { hasText: 'Black' }).click();
		await away();
		await tab('Industry').click();
		await away();
		d = await dash();
		check('dashboard: with Black pinned, the Industry tab shows "Not filtered by Black"', d.badge === 'Not filtered by Black', d.badge);
		check('dashboard: on the Industry tab the pinned race trace is still drawn and no industry bar is pressed', !!d.trace && !d.trace.dash && d.rows.length === 12 && d.rows.every((r) => r.pressed === 'false'), { trace: d.trace, rows: d.rows.length });
		await page.locator('#dashboard .tl-note .linkbtn').click();
		await away();
		d = await dash();
		check('dashboard: clearing the pin removes the badge', d.badge === null && d.trace === null, { badge: d.badge, trace: d.trace });
		await tab('Education').click();
		await page.waitForTimeout(200);
	});

	await section('3e. Dashboard: years with no breakdowns (1985-1995)', async () => {
		await pickYears(1985, 1995);
		let d = await dash();
		const g = await tlGeom();
		const p = pooled(range(1985, 1995));
		check('dashboard: the year menus accept 1985 and 1995', d.selects.join(' ') === '1985 1995', d.selects);
		check('dashboard: the empty message explains there is no breakdown data', !!d.empty && d.empty.includes('No race, education or industry data for 1985–1995'), d.empty);
		check('dashboard: no bars are shown for 1985-1995', d.rows.length === 0, d.rows.length);
		check('dashboard: the KPIs still update for 1985-1995', close(pctOf(d.kpis[0]), p.rate) && close(workersOf(d.kpis[1]), p.workersPerYear) && JSON.stringify(dollarsOf(d.kpis[2])) === JSON.stringify(p.fed), { shown: d.kpis, expected: p });
		check('dashboard: the brush follows the year menus', d.brushShown && Math.abs(d.brushW - (g.X(1995) - g.X(1985))) <= 1.5, { brushW: d.brushW, expected: g.X(1995) - g.X(1985) });
		await shot(page, 'dash-empty.png');
		await page.locator('#dashboard .empty').getByRole('button', { name: 'Show 2003–2024' }).click();
		await page.waitForTimeout(300);
		d = await dash();
		check('dashboard: "Show 2003–2024" brings the bars back', d.rows.length === 4 && d.empty === null && d.selects.join(' ') === '2003 2024', { rows: d.rows.length, empty: d.empty, selects: d.selects });
		check('dashboard: for 2003-2024 (every breakdown year) there are no all-years circles', d.rows.every((r) => r.base === null), d.rows.map((r) => r.base));

		// a range that starts before 2003: bars use only the overlapping years and say so
		await pickYears(1995, 2005);
		d = await dash();
		const overlap = range(2003, 2005);
		check('dashboard: 1995-2005 uses only 2003–2005 for the bars and flags it', !!d.panelYrs && d.panelYrs.includes('2003–2005') && d.panelYrs.includes('breakdown years only') && d.rows.every((r, i) => close(pctOf(r.val), pooledGroup('education', GROUP_ORDER.education[i], overlap).rate)), { panelYrs: d.panelYrs, rows: d.rows.map((r) => r.val) });
	});

	await section('3f. Dashboard: presets and Reset', async () => {
		const expected = [
			['All years', 1979, 2024],
			['Before the raises (2003–06)', 2003, 2006],
			['Raises (2007–10)', 2007, 2010],
			['$7.25 era (2010–24)', 2010, 2024]
		];
		const presets = page.locator('#dashboard .presets button');
		check('dashboard: four preset buttons', (await presets.count()) === 4, await presets.count());
		for (const i of [1, 2, 3, 0]) {
			await presets.nth(i).click();
			await page.waitForTimeout(300);
			const d = await dash();
			const [label, a, b] = expected[i];
			const p = pooled(range(a, b));
			check(`dashboard: preset "${label}" sets ${a}-${b}, is the only one pressed, and updates KPI 1`, d.presets[i].label === label && d.selects.join(' ') === `${a} ${b}` && d.presets.every((q, k) => q.pressed === (k === i ? 'true' : 'false')) && close(pctOf(d.kpis[0]), p.rate), { selects: d.selects, presets: d.presets, kpi: d.kpis[0], expected: p.rate });
		}
		let d = await dash();
		check('dashboard: Reset is disabled when nothing is changed', d.resetDisabled === true);
		check('dashboard: with all years the brush is cleared', d.brushShown === false, { brushShown: d.brushShown, brushW: d.brushW });

		await presets.nth(2).click();
		await page.locator('#dashboard .mtoggle').getByRole('button', { name: 'Share of those counted' }).click();
		await page.locator(rowsSel).nth(1).click();
		await away();
		d = await dash();
		check('dashboard: range + share + pinned bar are all set before Reset', d.selects.join(' ') === '2007 2010' && d.measure.join(' ') === 'false true' && d.rows[1].pressed === 'true' && d.resetDisabled === false, { selects: d.selects, measure: d.measure, pressed: d.rows.map((r) => r.pressed) });
		await page.locator('#dashboard button.reset').click();
		await away();
		d = await dash();
		check('dashboard: Reset clears the range, the pin and the measure, then disables itself', d.selects.join(' ') === '1979 2024' && d.measure.join(' ') === 'true false' && d.rows.every((r) => r.pressed === 'false') && d.trace === null && d.rows.every((r) => r.base === null) && d.resetDisabled === true && d.presets[0].pressed === 'true', { selects: d.selects, measure: d.measure, trace: d.trace, resetDisabled: d.resetDisabled });
		const all = pooled(range(1979, 2024));
		check('dashboard: after Reset the KPIs are the 1979-2024 values', close(pctOf(d.kpis[0]), all.rate) && close(workersOf(d.kpis[1]), all.workersPerYear) && JSON.stringify(dollarsOf(d.kpis[2])) === JSON.stringify(all.fed), { shown: d.kpis, expected: all });
	});

	await section('3g. Dashboard: keyboard on the timeline', async () => {
		await centre(page, '#dashboard figure.tl');
		await page.waitForTimeout(300);
		const svg = page.locator(tlSel);
		await svg.focus();
		await page.keyboard.press('ArrowLeft');
		await page.waitForTimeout(250);
		const read = () =>
			page.evaluate((tlSel) => {
				const tip = document.querySelector('.tooltip');
				const svg = document.querySelector(tlSel);
				const rows = [...tip.querySelectorAll('.row')].map((r) => ({ value: r.querySelector('strong') ? r.querySelector('strong').textContent.trim() : '', label: r.querySelector('.label') ? r.querySelector('.label').textContent.trim() : '' }));
				return { open: tip.classList.contains('open'), title: tip.querySelector('.title') ? tip.querySelector('.title').textContent.trim() : null, rows, valuetext: svg.getAttribute('aria-valuetext'), valuenow: svg.getAttribute('aria-valuenow'), focused: document.activeElement === svg };
			}, tlSel);
		let k = await read();
		const y2023 = timeline.find((d) => d.year === 2023);
		check('dashboard: the timeline takes keyboard focus', k.focused === true);
		check('dashboard: ArrowLeft opens the tooltip for 2023 with that year\'s share and count', k.open && k.title === '2023' && close(pctOf(k.rows[0]?.value), y2023.pct) && close(workersOf(k.rows[1]?.value), y2023.atOrBelow * 1000), k);
		check('dashboard: aria-valuetext and aria-valuenow update to 2023', !!k.valuetext && k.valuetext.startsWith('2023:') && k.valuenow === '2023', { valuetext: k.valuetext, valuenow: k.valuenow });
		await page.keyboard.press('Home');
		await page.waitForTimeout(200);
		k = await read();
		check('dashboard: Home jumps to 1979 and the tooltip says that year has no breakdown', k.title === '1979' && k.valuenow === '1979' && k.rows.some((r) => r.label.includes('no race, education or industry breakdown')), k);
		await page.keyboard.press('End');
		await page.waitForTimeout(150);
		k = await read();
		check('dashboard: End jumps to 2024', k.title === '2024' && k.valuenow === '2024', k);
		await svg.evaluate((el) => el.blur());
		await page.waitForTimeout(200);
		k = await read();
		check('dashboard: leaving the chart closes the tooltip', k.open === false, k);

		// bars are buttons: focus previews, Enter pins
		const first = page.locator(rowsSel).nth(0);
		await first.focus();
		await page.waitForTimeout(250);
		let d = await dash();
		check('dashboard: focusing a bar with the keyboard previews it', !!d.trace && !!d.trace.dash, d.trace);
		await page.keyboard.press('Enter');
		await page.waitForTimeout(250);
		d = await dash();
		check('dashboard: Enter pins the focused bar', d.rows[0].pressed === 'true' && !!d.trace && !d.trace.dash, { pressed: d.rows.map((r) => r.pressed), trace: d.trace });
		await page.keyboard.press('Enter');
		await first.evaluate((el) => el.blur());
		await page.waitForTimeout(250);
		d = await dash();
		check('dashboard: Enter again un-pins it', d.rows.every((r) => r.pressed === 'false') && d.trace === null, { pressed: d.rows.map((r) => r.pressed), trace: d.trace });
	});

	await section('3h. Dashboard: resizing the window', async () => {
		await page.locator('#dashboard .presets button').nth(2).click(); // 2007-2010
		await page.waitForTimeout(300);
		const edges = async () => {
			await centre(page, '#dashboard figure.tl');
			await page.waitForTimeout(500);
			const g = await tlGeom();
			const r = await page.evaluate(() => {
				const b = document.querySelector('#dashboard .brush .selection').getBoundingClientRect();
				const n = document.querySelector('#dashboard rect.nobreak').getBoundingClientRect();
				return { left: b.left, right: b.right, hatchRight: n.right, selects: [...document.querySelectorAll('#dashboard .yr select')].map((q) => q.value).join(' '), scrollWidth: document.documentElement.scrollWidth };
			});
			return { ok: Math.abs(r.left - g.X(2007)) <= 1.5 && Math.abs(r.right - g.X(2010)) <= 1.5 && Math.abs(r.hatchRight - g.X(2003)) <= 1.5 && r.selects === '2007 2010', r, expected: [g.X(2007), g.X(2010), g.X(2003)] };
		};
		for (const w of [1100, 700, 1366]) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.waitForTimeout(500);
			// 1100 -> 700 -> 1366 crosses the story's 960 px layout switch: the reader stays here
			const stay = await page.evaluate(() => {
				const r = document.querySelector('#dashboard').getBoundingClientRect();
				return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight };
			});
			check(`dashboard: at ${w}px wide the reader is still at the dashboard (no jump back into the story)`, stay.top < stay.vh && stay.bottom > 0, stay);
			const e = await edges();
			check(`dashboard: at ${w}px wide the brush still covers 2007-2010 and the hatching still ends at 2003`, e.ok && e.r.scrollWidth <= w, e);
		}
		await page.locator('#dashboard button.reset').click();
		await page.waitForTimeout(200);
	});

	// ============================================================ 4. methods
	await section('4. Sources, methods and limitations', async () => {
		const isOpen = () => page.evaluate(() => document.querySelector('#methods details').open);
		check('methods: collapsed at load', (await isOpen()) === false);
		// a closed <details> keeps its content in the DOM but does not render it
		const collapsed = await page.evaluate(() => {
			const d = document.querySelector('#methods details');
			const c = d.querySelector('.cols');
			return { extra: d.getBoundingClientRect().height - d.querySelector('summary').getBoundingClientRect().height, rendered: c.checkVisibility ? c.checkVisibility() : null };
		});
		check('methods: while collapsed only the summary row shows (content not rendered)', collapsed.extra <= 6 && collapsed.rendered !== true, collapsed);
		await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
		await page.waitForTimeout(200);
		await page.locator('#conclusion a[href="#methods"]').click();
		await page.waitForTimeout(1500); // smooth scroll
		const st = await page.evaluate(() => {
			const r = document.querySelector('#methods').getBoundingClientRect();
			return { open: document.querySelector('#methods details').open, top: r.top, vh: innerHeight, hash: location.hash, sources: document.querySelectorAll('#methods .sources li').length };
		});
		check('methods: the takeaways link "How we measured this" opens it', st.open === true && st.hash === '#methods', st);
		check('methods: the page scrolls to it and the source list is there', st.top < st.vh && st.top > -5 && st.sources >= 8, st);
		await shot(page, 'methods-open.png');
		await page.locator('#methods summary').click();
		await page.waitForTimeout(250);
		check('methods: clicking the summary closes it', (await isOpen()) === false);
		await page.locator('#methods summary').click();
		await page.waitForTimeout(250);
		check('methods: clicking the summary again opens it', (await isOpen()) === true);
		// closed again, the same link must still open it (the hash does not change this time)
		await page.locator('#methods summary').click();
		await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
		await page.waitForTimeout(200);
		await page.locator('#conclusion a[href="#methods"]').click();
		await page.waitForTimeout(600);
		check('methods: the same link opens it a second time (same hash)', (await isOpen()) === true);
		await page.locator('#methods summary').focus();
		await page.keyboard.press('Enter');
		await page.waitForTimeout(200);
		check('methods: the summary works from the keyboard (Enter)', (await isOpen()) === false);
		const direct = await browser.newPage({ viewport: { width: 1366, height: 900 } });
		watch(direct, 'opened with #methods');
		await direct.goto(PAGE_URL + '#methods', { waitUntil: 'networkidle' });
		const inView = () => document.querySelector('#methods details').open && document.querySelector('#methods').getBoundingClientRect().top < innerHeight;
		await direct.waitForFunction(inView, null, { timeout: 6000 }).catch(() => {}); // the page scrolls there smoothly
		check('methods: opening the page with #methods in the address shows it open and in view', await direct.evaluate(inView));
		await direct.close();
	});

	await section('4b. The opening, the skip link and the chapter bar', async () => {
		const np = await browser.newPage({ viewport: { width: 1366, height: 900 } });
		watch(np, 'navigation');
		await np.goto(PAGE_URL, { waitUntil: 'networkidle' });
		// the opening does one job: no fact row, no link row (the chapter bar navigates), one way in,
		// and that way in is on the first screen
		const opening = [];
		for (const [w, h] of [[1280, 720], [1024, 640], [390, 844], [1366, 900]]) {
			await np.setViewportSize({ width: w, height: h });
			await np.waitForTimeout(150);
			opening.push(
				await np.evaluate(() => {
					const hero = document.querySelector('header.hero');
					const cue = hero.querySelector('a.cue');
					return { size: `${innerWidth}x${innerHeight}`, y: Math.round(scrollY), links: hero.querySelectorAll('a, button').length, words: hero.innerText.split(/\s+/).filter(Boolean).length - [...hero.querySelectorAll('[aria-hidden="true"] text')].reduce((n, t) => n + t.textContent.split(/\s+/).filter(Boolean).length, 0) /* the street's shop signs are part of the drawing */, cueBottom: cue ? Math.round(cue.getBoundingClientRect().bottom) : null, vh: innerHeight };
				})
			);
		}
		check('opening: one way in (the "Start with a guess" button) and no more than 60 words', opening.every((o) => o.links === 1 && o.words <= 60), opening);
		check('opening: the button is on the first screen at 1280×720, 1024×640, 390×844 and 1366×900', opening.every((o) => o.cueBottom != null && o.cueBottom <= o.vh), opening);
		// 1024 -> 390 -> 1366 crosses the story's 960 px layout switch twice: the reader stays at the opening
		check('opening: resizing across the 960 px layout switch leaves the reader at the opening (no jump into the story)', opening.every((o) => o.y === 0), opening.map((o) => [o.size, o.y]));
		const links = await np.evaluate(() => [...document.querySelectorAll('a.skip, a.cue, nav.chapnav a')].map((a) => ({ href: a.getAttribute('href'), found: !!document.querySelector(a.getAttribute('href')) })));
		const hrefs = new Set(links.map((l) => l.href));
		check('navigation: the skip link, the opening button and every chapter-bar link point at sections that exist (guess, Part 6, takeaways, dashboard, sources included)', links.every((l) => l.found) && ['#top', '#guess', '#living', '#conclusion', '#dashboard', '#methods'].every((h) => hrefs.has(h)), links);
		await np.keyboard.press('Tab');
		const first = await np.evaluate(() => ({ text: document.activeElement.textContent.trim(), href: document.activeElement.getAttribute('href') }));
		check('navigation: the first Tab stop is "Skip to the dashboard"', first.text === 'Skip to the dashboard' && first.href === '#dashboard', first);
		await np.keyboard.press('Enter');
		// with html { scroll-padding-top } the target lands just below the fixed chapter bar
		const atTop = () => {
			const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
			return Math.abs(document.querySelector('#dashboard').getBoundingClientRect().top - pad) < 12;
		};
		await np.waitForFunction(atTop, null, { timeout: 6000 }).catch(() => {});
		const landed = await np.evaluate(() => {
			const nav = document.querySelector('nav.chapnav.visible');
			const h = document.querySelector('#dashboard h2');
			return { top: Math.round(document.querySelector('#dashboard').getBoundingClientRect().top), pad: getComputedStyle(document.documentElement).scrollPaddingTop, navBottom: nav ? Math.round(nav.getBoundingClientRect().bottom) : 0, headingTop: h ? Math.round(h.getBoundingClientRect().top) : null };
		});
		check('navigation: Enter on it brings the dashboard to the top of the screen (below the chapter bar)', (await np.evaluate(atTop)) && (landed.headingTop == null || landed.headingTop >= landed.navBottom), landed);
		check('navigation: following the skip link opens the dashboard', await np.evaluate(() => document.querySelector('#dashboard details').open && !!document.querySelector('#dashboard .controls')));
		// inside the story the same switch keeps the reading position: the step being read comes back
		// under the middle of the screen (wide -> narrow -> wide)
		const mid = Math.floor((await np.evaluate(() => document.querySelectorAll('#story .step').length)) / 2);
		await np.evaluate((i) => document.querySelectorAll('#story .step')[i].scrollIntoView({ block: 'center', behavior: 'instant' }), mid);
		await np.waitForTimeout(400);
		const kept = [];
		for (const w of [800, 1366]) {
			await np.setViewportSize({ width: w, height: 900 });
			await np.waitForTimeout(500);
			kept.push(
				await np.evaluate((i) => {
					const r = document.querySelectorAll('#story .step')[i].getBoundingClientRect();
					// the reading line: the middle of the screen, or of the room under a stacked panel
					const st = document.getElementById('story');
					return { w: innerWidth, layout: st.dataset.layout, top: Math.round(r.top), bottom: Math.round(r.bottom), mid: +(st.dataset.focal || innerHeight / 2) };
				}, mid)
			);
		}
		check(`story: switching layouts (stacked at 800 px, side by side at 1366) keeps the step being read (step ${mid + 1}) on the reading line`, kept[0].layout === 'stacked' && kept[1].layout === 'cols' && kept.every((k) => k.top <= k.mid && k.bottom >= k.mid), kept);
		await np.close();
	});

	await section('4f. Sources in one place', async () => {
		const src = await page.evaluate(() => ({
			lines: [...document.querySelectorAll('.chart-source, .step-source, #living .src')].length,
			inStory: [...document.querySelectorAll('#story, #living, #conclusion, #guess')].map((sec) => sec.innerText).join(' ').match(/\bSources?: /g)?.length ?? 0,
			listed: document.querySelectorAll('#methods .sources li').length
		}));
		check('sources: no per-chart source lines in the story, Part 6, the guess or the takeaways; the Sources section lists them all', src.lines === 0 && src.inStory === 0 && src.listed >= 8, src);
	});

	await section('4c. Part 6 opens with the climb to a living wage (scroll as a dimension)', async () => {
		const cp = await browser.newPage({ viewport: { width: 1366, height: 900 } });
		watch(cp, 'climb');
		await cp.goto(PAGE_URL, { waitUntil: 'networkidle' });
		const order = await cp.evaluate(() => {
			const sec = document.querySelector('#living');
			const els = [...sec.querySelectorAll('.bridge, .climb, #living-h')];
			return els.map((e) => (e.matches('.bridge') ? 'bridge' : e.matches('.climb') ? 'climb' : 'h2'));
		});
		check('climb: it sits between the Part 6 question and the section heading', order.join(' ') === 'bridge climb h2', order);
		const sr = await cp.evaluate(() => document.querySelector('.climb .sr-only').textContent.replace(/\s+/g, ' '));
		check('climb: screen readers get the whole scale once ($7.25 24%, $15 49%, $30.58, $15.58 further on)', ['$7.25', '24%', '$15', '49%', '$30.58', '$15.58'].every((t) => sr.includes(t)), sr);
		// put the middle of the screen (where the readout is pinned) at a given wage
		const goTo = async (d) => {
			await cp.evaluate((d) => {
				const l = document.querySelector('.climb .ladder').getBoundingClientRect();
				const r = document.querySelector('.climb .pin').getBoundingClientRect();
				const per = (l.height - r.height) / 30.58;
				scrollTo({ top: scrollY + l.top + r.height / 2 + per * d - innerHeight / 2, behavior: 'instant' });
			}, d);
			await cp.waitForTimeout(200);
			return cp.evaluate(() => {
				const p = document.querySelector('.climb .pin');
				const f = document.querySelector('.climb .fill').getBoundingClientRect();
				const r = p.getBoundingClientRect();
				return { at: p.dataset.at, cover: p.dataset.cover, text: p.innerText.replace(/\s+/g, ' '), fillEnd: Math.round(f.bottom), pinMid: Math.round(r.top + r.height / 2), passed: [...document.querySelectorAll('.climb .mark.passed')].map((m) => m.dataset.v) };
			});
		};
		const a = await goTo(7.25);
		check('climb: at the federal minimum the readout says $7.25 and 24% of a basic budget', a.at === '7.25' && a.cover === '24' && a.text.includes('$7.25') && a.passed.join() === '7.25', a);
		const b = await goTo(15);
		check('climb: at the Massachusetts minimum it says $15 and 49%', b.at === '15' && b.cover === '49' && b.passed.join() === '7.25,15', b);
		check('climb: the fill ends at the pinned readout', Math.abs(b.fillEnd - b.pinMid) <= 3, b);
		const c = await goTo(30.4);
		check('climb: just short of a living wage it never says 100% (99%)', c.cover === '99', c);
		const d = await goTo(34);
		check('climb: at the end it says $30.58 and 100%', d.at === '30.58' && d.cover === '100' && d.passed.length === 3, d);
		// every dollar is the same length of page: the $7.25 → $15 and $15 → $30.58 stretches keep their ratio
		const geo = await cp.evaluate(() => {
			const y = (v) => {
				const m = document.querySelector(`.climb .mark[data-v="${v}"]`);
				const r = m.getBoundingClientRect();
				return m.classList.contains('need') ? r.bottom : r.top; // the last landmark sits on its rule
			};
			return { a: y(7.25), b: y(15), c: y(30.58) };
		});
		const ratio = (geo.b - geo.a) / (geo.c - geo.b);
		check('climb: drawn to scale ($7.25→$15 vs. $15→$30.58 = 7.75 / 15.58)', Math.abs(ratio - 7.75 / 15.58) < 0.02, { ...geo, ratio });
		// readers in a hurry can skip the long scroll
		await cp.evaluate(() => document.querySelector('.climb-intro').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await cp.waitForTimeout(200);
		await cp.locator('.climb .skip-climb').click();
		const landed = () => {
			const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
			const t = document.getElementById('living-h').getBoundingClientRect().top;
			return t >= pad - 4 && t < pad + 80;
		};
		await cp.waitForFunction(landed, null, { timeout: 5000 }).catch(() => {});
		check('climb: "Skip to the numbers" goes past the climb to the Part 6 heading', await cp.evaluate(landed), await cp.evaluate(() => Math.round(document.getElementById('living-h').getBoundingClientRect().top)));
		await cp.close();
	});

	await section('4d. Stacked layout (side panels and tablets): the chart pinned above the text', async () => {
		const sp = await browser.newPage({ viewport: { width: 768, height: 1024 } });
		watch(sp, 'stacked 768x1024');
		await sp.goto(PAGE_URL, { waitUntil: 'networkidle' });
		const layout = await sp.evaluate(() => document.getElementById('story').dataset.layout);
		check('stacked: a 768 × 1024 tablet gets the stacked sticky story', layout === 'stacked', layout);
		// bring a step to the reading line (the middle of the room under the panel)
		const read = async (chart) => {
			await sp.evaluate((c) => {
				// like Story's toStep: the middle of the step on the reading line, or, for a step taller
				// than the room under the panel, its top just under the panel
				const f = +document.getElementById('story').dataset.focal;
				const r = document.querySelector(`#story .step[data-chart="${c}"]`).getBoundingClientRect();
				const panel = parseFloat(getComputedStyle(document.getElementById('story')).getPropertyValue('--panel'));
				const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) + panel;
				const y = r.height > innerHeight - top - 60 ? r.top - top - 8 : r.top + r.height / 2 - f;
				scrollTo({ top: scrollY + y, behavior: 'instant' });
			}, chart);
			await sp.waitForFunction(() => document.querySelector('#story .frame:last-child')?.dataset.settled === 'true', null, { timeout: 4000 }).catch(() => {});
			await sp.waitForTimeout(300);
			return sp.evaluate((c) => {
				const g = document.querySelector('#story .graphic').getBoundingClientRect();
				const st = document.querySelector(`#story .step[data-chart="${c}"]`);
				const t = st.querySelector('.step-text').getBoundingClientRect();
				const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h'));
				return {
					active: st.classList.contains('active'),
					pinnedAt: Math.round(g.top - nav),
					panelBottom: Math.round(g.bottom),
					textTop: Math.round(t.top),
					textBottom: Math.round(t.bottom),
					vh: innerHeight,
					frames: document.querySelectorAll('#story .frame').length,
					people: !!document.querySelector('#story .frame .ps'),
					benefitRows: document.querySelectorAll('#story .frame .bc .r').length,
					sources: document.querySelectorAll('#story .chart-source, #story .step-source').length,
					chapter: document.querySelector('nav.chapnav a[aria-current="true"]')?.textContent.trim() ?? ''
				};
			}, chart);
		};
		const a = await read('split');
		check('stacked: the chart is pinned under the chapter bar', a.active && Math.abs(a.pinnedAt) <= 2, a);
		check('stacked: the step is read below the panel, in view (its text starts under the panel and on screen)', a.textTop >= a.panelBottom - 2 && a.textTop < a.vh - 40, a);
		check('stacked: the panel shows the step\'s chart (the 100 people)', a.people && a.frames === 1, a);
		check('stacked: no source line in the panel or under the step (the Sources section lists them all)', a.sources === 0, a.sources);
		check('stacked: the chapter bar marks Part 2 while its step is read', /Pay/.test(a.chapter), a.chapter);
		const b = await read('benefits');
		check('stacked: the benefits chart shows the lowest- and highest-paid tenths (6 rows: what the text quotes)', b.active && b.benefitRows === 6, b);
		// coins still fall from the timeline into Part 2 (motion on)
		await read('tl-ma');
		await sp.evaluate(() => {
			const f = +document.getElementById('story').dataset.focal;
			const r = document.querySelector('#story .step[data-chart="split"]').getBoundingClientRect();
			scrollTo({ top: scrollY + r.top - f - 40, behavior: 'instant' });
		});
		await sp.waitForTimeout(1900);
		await sp.evaluate(() => scrollBy({ top: 80, behavior: 'instant' }));
		await sp.waitForTimeout(160);
		const coins = await sp.evaluate(() => document.querySelectorAll('.coin').length);
		check('stacked: the coin transition plays (timeline → Part 2)', coins > 0, coins);
		// a jump to a part lands with its text below the panel, not hidden behind it
		await sp.waitForTimeout(1500);
		await sp.evaluate(() => document.getElementById('part-3').scrollIntoView({ block: 'start', behavior: 'instant' }));
		await sp.waitForTimeout(600);
		const j = await sp.evaluate(() => {
			const g = document.querySelector('#story .graphic').getBoundingClientRect();
			const st = document.getElementById('part-3');
			return { active: st.classList.contains('active'), textTop: Math.round(st.querySelector('.step-text').getBoundingClientRect().top), panelBottom: Math.round(g.bottom) };
		});
		check('stacked: a jump to Part 3 lands with its text below the panel and its chart showing', j.active && j.textTop >= j.panelBottom - 2, j);
		// focus not obscured: a control behind the pinned chart that gets focus comes into the room below it
		const fo = await sp.evaluate(async () => {
			const el = document.querySelector('#story .step[data-chart="tl-zoom"] [data-year][tabindex="0"]');
			const r0 = el.getBoundingClientRect();
			scrollTo({ top: scrollY + r0.top - 120, behavior: 'instant' }); // just under the chapter bar: behind the panel
			await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
			el.focus();
			await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
			const g = document.querySelector('#story .graphic').getBoundingClientRect();
			const r = el.getBoundingClientRect();
			return { top: Math.round(r.top), bottom: Math.round(r.bottom), panelBottom: Math.round(g.bottom), vh: innerHeight };
		});
		check('stacked: a focused control behind the pinned chart scrolls into view below it (focus not obscured)', fo.top >= fo.panelBottom && fo.bottom <= fo.vh, fo);
		await sp.close();
	});

	await section('4e. Part 6: coins drop into the "Earned at $15" bar when it is in view', async () => {
		const kp = await browser.newPage({ viewport: { width: 1366, height: 900 } });
		watch(kp, 'coins 1366x900');
		await kp.goto(PAGE_URL, { waitUntil: 'networkidle' });
		// the bar just entering at the bottom of the screen, as a reader arrives from the climb
		await kp.evaluate(() => {
			const r = document.querySelector('#living .ybw').getBoundingClientRect();
			scrollTo({ top: scrollY + r.top - innerHeight * 0.88, behavior: 'instant' });
		});
		await kp.waitForTimeout(500);
		const low = await kp.evaluate(() => ({ coins: document.querySelectorAll('#living .coin').length, w: document.querySelector('#living .earnp').style.width }));
		check('Part 6: no coins yet while the bar is low on the screen (it waits, empty)', low.coins === 0 && parseFloat(low.w) === 0, low);
		for (let i = 0; i < 6; i++) {
			await kp.mouse.wheel(0, 80);
			await kp.waitForTimeout(60);
		}
		await kp.waitForTimeout(450);
		const mid = await kp.evaluate(() => {
			const r = document.querySelector('#living .ybw').getBoundingClientRect();
			return { coins: document.querySelectorAll('#living .coin').length, top: Math.round(r.top), vh: innerHeight };
		});
		check('Part 6: the coins drop once the bar is in the upper 60% of the screen', mid.coins > 0 && mid.top < mid.vh * 0.6, mid);
		await kp.waitForTimeout(2800);
		const end = await kp.evaluate(() => ({ coins: document.querySelectorAll('#living .coin').length, w: parseFloat(document.querySelector('#living .earnp').style.width) }));
		check('Part 6: afterwards the coins are gone and the bar shows the full $31,200', end.coins === 0 && end.w > 40, end);
		await kp.close();
	});

	// ============================================================ 5. motion
	const goStep = (p, i) => p.evaluate((i) => document.querySelectorAll('#story .step')[i].scrollIntoView({ block: 'center', behavior: 'instant' }), i);
	const coinCount = (p) => p.evaluate(() => document.querySelectorAll('.coin').length);
	// the step where the timeline turns into the pay chart (coins), found by data-chart
	const splitIdx = await page.evaluate(() => [...document.querySelectorAll('#story .step')].findIndex((s) => s.dataset.chart === 'split'));
	// cross the boundary into that step with a small, wheel-like scroll: a one-frame jump of
	// most of a screen counts as a jump (nav link) and gets no effects, on purpose
	const crossInto = async (p, i) => {
		await p.evaluate((i) => {
			const r = document.querySelectorAll('#story .step')[i].getBoundingClientRect();
			scrollTo({ top: scrollY + r.top - (innerHeight * 0.5 + 40), behavior: 'instant' });
		}, i);
		await p.waitForTimeout(1900);
		await p.evaluate(() => scrollBy({ top: 80, behavior: 'instant' }));
	};
	await section('5. Reduced motion', async () => {
		// control: with normal motion the coin transition does run. v4.10: a waitress pours the counts in
		// from a coffee pot (at 1366 px only her arm, in from the left edge of the window), then tosses the
		// coins onto the tips piece
		await crossInto(page, splitIdx);
		await page.waitForTimeout(160);
		const walkIn = await page.evaluate(() => { const w = document.querySelector('#story .coins .waitress'); return w ? { cls: w.className, x: Math.round(w.getBoundingClientRect().left - document.querySelector('#story .coins').getBoundingClientRect().left) } : null; });
		check('motion (control): the waitress comes in from the left with the counts (.waitress, coming in: her arm at this width)', !!walkIn && /wt-in/.test(walkIn.cls) && /wt-hand/.test(walkIn.cls) && walkIn.x < 200, walkIn);
		await page.waitForTimeout(2400);
		const normal = await coinCount(page);
		check('motion (control): with normal motion, changing chart type creates coins (hers, after the counts)', normal > 0, normal);
		await page.waitForTimeout(2000);
		check('motion (control): the coins and the waitress are gone once the transition is over', (await coinCount(page)) === 0 && !(await page.evaluate(() => !!document.querySelector('.waitress'))));

		const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
		const rp = await ctx.newPage();
		watch(rp, 'reduced motion 1280x800');
		await rp.goto(PAGE_URL, { waitUntil: 'networkidle' });
		await openDash(rp);
		await rp.waitForTimeout(300);
		await goStep(rp, splitIdx - 1);
		await rp.waitForTimeout(700);
		const titleBefore = await rp.evaluate(() => document.querySelector('#story .graphic .chart-title').textContent);
		await goStep(rp, splitIdx);
		const counts = [];
		for (const wait of [40, 120, 250, 500]) {
			await rp.waitForTimeout(wait);
			counts.push(await coinCount(rp));
		}
		const after = await rp.evaluate(() => ({ t: getComputedStyle(document.documentElement).getPropertyValue('--t').trim(), frames: document.querySelectorAll('#story .graphic .frame').length, title: document.querySelector('#story .graphic .chart-title').textContent, active: [...document.querySelectorAll('#story .step')].findIndex((s) => s.classList.contains('active')) }));
		check('reduced motion: going from the timeline to the pay chart creates no .coin elements', counts.every((c) => c === 0), counts);
		check('reduced motion: the chart still changes, at once (one frame, new title, pay step active)', after.frames === 1 && after.title !== titleBefore && after.active === splitIdx, after);
		check('reduced motion: --t is 0ms (zero-length transitions)', toMs(after.t) === 0, after.t);
		const normalT = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--t').trim());
		check('motion (control): with normal motion --t is 600ms', toMs(normalT) === 600, normalT);
		await ctx.close();
	});

	// ============================================================ 6. phone
	await section('6. Phone (390x844)', async () => {
		const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
		const pp = await ctx.newPage();
		watch(pp, 'phone 390x844');
		await pp.goto(PAGE_URL, { waitUntil: 'networkidle' });
		await openDash(pp);
		await pp.waitForTimeout(400);
		const m = await pp.evaluate(() => {
			const steps = [...document.querySelectorAll('#story .step')];
			return {
				scrollWidth: document.documentElement.scrollWidth,
				graphic: document.querySelectorAll('#story .graphic').length,
				steps: steps.length,
				inline: steps.filter((s) => s.querySelector('.inline-chart')).length,
				drawn: steps.filter((s) => {
					const c = s.querySelector('.inline-chart');
					return c && c.getBoundingClientRect().height > 120 && c.querySelector('svg, .bar');
				}).length,
				wider: [...document.querySelectorAll('#story .inline-chart, #guess figure, #dashboard figure.tl, #dashboard .gb, #living .panel, #conclusion .cards li')].filter((el) => el.getBoundingClientRect().right > innerWidth + 0.5 || el.getBoundingClientRect().left < -0.5).length
			};
		});
		check('phone: no horizontal scroll (scrollWidth <= 390)', m.scrollWidth <= 390, m.scrollWidth);
		check('phone: the sticky .graphic is not rendered', m.graphic === 0, m.graphic);
		check(`phone: each of the ${m.steps} steps has its own .inline-chart with a drawn chart`, m.steps >= 9 && m.inline === m.steps && m.drawn === m.steps, m);
		check('phone: no chart block sticks out past the screen edge', m.wider === 0, m.wider);

		await centre(pp, '#guess figure.guess svg');
		await pp.waitForTimeout(300);
		const { X, Y } = await guessGeom(pp);
		await pp.mouse.move(X(1979) + 2, Y(6.9));
		await pp.mouse.down();
		for (const [yr, v] of FULL_LINE.slice(1)) await pp.mouse.move(X(yr), Y(v), { steps: 3 });
		await pp.mouse.up();
		await pp.waitForTimeout(250);
		let s = await guessState(pp);
		check('phone: the guess line can be drawn to 2024', s.showDisabled === false && s.mine !== null, { showDisabled: s.showDisabled, labels: s.labels });
		await pp.getByRole('button', { name: 'Show me the real line' }).click();
		await pp.locator('#guess path.real').waitFor({ state: 'attached', timeout: 3000 });
		await pp.waitForTimeout(400);
		s = await guessState(pp);
		check('phone: the reveal works and the text gives 843,000', s.real === 1 && !!s.result && s.result.includes('843,000'), s.result);
		if (OUT) await pp.screenshot({ path: path.join(OUT, 'phone-guess.png') });

		// the dashboard stacks; tapping a bar still pins it
		await centre(pp, '#dashboard .gb');
		await pp.waitForTimeout(300);
		await pp.locator(rowsSel).nth(0).click();
		await pp.waitForTimeout(250);
		const pinned = await pp.evaluate((sel) => ({ pressed: document.querySelector(sel).getAttribute('aria-pressed'), note: document.querySelector('#dashboard .tl-note').textContent.replace(/\s+/g, ' ').trim() }), rowsSel);
		check('phone: tapping a bar pins it', pinned.pressed === 'true' && pinned.note.includes('pinned'), pinned);
		check('phone: still no horizontal scroll after using the page', (await pp.evaluate(() => document.documentElement.scrollWidth)) <= 390);
		await ctx.close();
	});

	// ============================================================ 6b. bars drawn to scale
	// A bar's length must be proportional to its value. (A bar that shares a flex row with its
	// label can be squeezed by the browser when the label does not fit; these checks catch that.)
	await section('6b. Bars are drawn to scale (dashboard, cost of living, takeaways)', async () => {
		await page.setViewportSize({ width: 1366, height: 900 });
		const settle = () => page.waitForTimeout(900); // bar widths animate for 600ms
		const bars = () =>
			page.evaluate((rowsSel) => {
				const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
				return [...document.querySelectorAll(rowsSel)].map((r) => {
					const base = r.querySelector('.base');
					return { label: r.querySelector('.lab').textContent.replace(/^✓\s*/, '').trim(), w: r.querySelector('.bar').getBoundingClientRect().width, val: r.querySelector('.val').textContent, circleOnLabel: base ? hit(base.getBoundingClientRect(), r.querySelector('.val').getBoundingClientRect()) : false };
				});
			}, rowsSel);
		/** worst gap between drawn length and value, both as a fraction of the largest */
		const worst = (drawn, values) => {
			const iMax = values.indexOf(Math.max(...values));
			return Math.max(...drawn.map((w, i) => Math.abs(w / drawn[iMax] - values[i] / values[iMax])));
		};
		const labelToGroup = (dim) => Object.fromEntries(GROUP_ORDER[dim].map((g) => [GROUP_LABEL[g], g]));

		await page.locator('#dashboard button.reset').click().catch(() => {});
		await tab('Education').click();
		await settle();
		let b = await bars();
		let vals = b.map((r) => pooledGroup('education', labelToGroup('education')[r.label], COMP_YEARS).rate);
		check('scale: dashboard education bars (all years) are proportional to their rates', worst(b.map((r) => r.w), vals) <= 0.02, b.map((r, i) => ({ label: r.label, value: +vals[i].toFixed(2), drawnVsLongest: +(r.w / Math.max(...b.map((q) => q.w))).toFixed(3), shouldBe: +(vals[i] / Math.max(...vals)).toFixed(3) })));

		await page.locator('#dashboard .presets button').nth(2).click(); // 2007-2010, shows ▲▼ next to the values
		await tab('Race & ethnicity').click();
		await settle();
		b = await bars();
		vals = b.map((r) => pooledGroup('race', labelToGroup('race')[r.label], range(2007, 2010)).rate);
		check('scale: dashboard race bars for 2007-2010 are proportional to their rates', worst(b.map((r) => r.w), vals) <= 0.02, b.map((r, i) => ({ label: r.label, value: +vals[i].toFixed(2), drawnPx: Math.round(r.w) })));

		for (const [presetIndex, name] of [[1, '2003-2006'], [3, '2010-2024']]) {
			await page.locator('#dashboard .presets button').nth(presetIndex).click();
			await tab('Education').click();
			await settle();
			b = await bars();
			check(`scale: for ${name} no all-years circle sits on top of a value label`, b.every((r) => !r.circleOnLabel), b.filter((r) => r.circleOnLabel).map((r) => `${r.label} "${r.val}"`));
		}
		await page.locator('#dashboard button.reset').click();


		// takeaway cards: the small paired bars (they grow in when the section first
		// scrolls into view, so bring it on screen and let the entrance finish first)
		await page.evaluate(() => document.querySelector('#conclusion').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await page.waitForTimeout(1800);
		const pairs = await page.evaluate(() => [...document.querySelectorAll('#conclusion .stack')].map((st) => [...st.querySelectorAll('.sbar i')].map((x) => x.getBoundingClientRect().width)));
		const t24 = timeline.find((d) => d.year === 2024);
		const lh = composition.find((c) => c.year === 2024 && c.dimension === 'industry' && c.group === 'Leisure and hospitality');
		const benefits = json('benefits.json');
		const med = (g) => benefits.find((d) => d.benefit === 'medical' && d.group === g).access;
		const expectedPairs = [
			[(100 * lh.hourly) / t24.hourly, (100 * lh.atOrBelow) / t24.atOrBelow],
			[med('Lowest 10% wage category'), med('Highest 10% wage category')]
		];
		check('scale: takeaway cards have two paired-bar visuals', pairs.length === 2 && pairs.every((q) => q.length === 2), pairs);
		expectedPairs.forEach((exp, i) => {
			const drawn = pairs[i] || [];
			check(`scale: takeaway paired bars ${i + 1} are proportional to ${exp.map((v) => v.toFixed(1) + '%').join(' vs. ')}`, drawn.length === 2 && worst(drawn, exp) <= 0.012, { drawnPx: drawn.map((x) => Math.round(x)), drawnRatio: drawn.length === 2 ? +(drawn[1] / drawn[0]).toFixed(2) : null, shouldBe: +(exp[1] / exp[0]).toFixed(2) });
		});
	});

	// ============================================================ 8. second pass: chapters, Part 1, year links, deep link, takeaways
	await section('8. Chapter nav, Part 1 zoom and units, year links, dashboard link, takeaways', async () => {
		const np = await browser.newPage({ viewport: { width: 1366, height: 900 } });
		watch(np, 'second pass 1366x900');
		await np.goto(PAGE_URL, { waitUntil: 'networkidle' });
		await np.waitForTimeout(400);
		const navVisible = () => np.evaluate(() => !!document.querySelector('nav.chapnav.visible'));
		const activeChapter = () => np.evaluate(() => document.querySelector('nav.chapnav .list a[aria-current="true"]')?.textContent.replace(/\s+/g, ' ').trim() ?? null);
		// put an element's top just below the nav bar (above the nav's 40% focal line;
		// the bar only shows once the opening has scrolled up under it)
		const bringTop = async (sel) => {
			await np.evaluate((s) => {
				const el = document.querySelector(s);
				window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 30, behavior: 'instant' });
			}, sel);
			await np.waitForTimeout(450);
		};
		check('nav: hidden while the opening is on screen', (await navVisible()) === false);
		const stops = [
			['#guess', 'Guess'],
			['#story .step[data-part="1"]', 'Good news'],
			['#story .step[data-part="3"]', 'Who'],
			['#living', 'A basic life'],
			['#conclusion', 'Takeaways'],
			['#dashboard', 'Explore']
		];
		for (const [sel, name] of stops) {
			// closed, the dashboard is one row at the end of the page (Sources is then the last chapter in view)
			if (sel === '#dashboard') await openDash(np);
			await bringTop(sel);
			const a = await activeChapter();
			check(`nav: visible and "${name}" is the active chapter at ${sel}`, (await navVisible()) && a != null && a.endsWith(name), a);
		}
		// closed again: the chapter link and the story's Explore button below must open it themselves
		await np.evaluate(() => (document.querySelector('#dashboard details').open = false));
		await np.waitForTimeout(200);
		// clicking a chapter link lands on that chapter
		await bringTop('#guess');
		await np.locator('nav.chapnav .list a', { hasText: 'Where' }).click();
		await np.waitForTimeout(2000);
		const landed = await activeChapter();
		const partUnder = await np.evaluate(() => {
			const mid = innerHeight / 2;
			const st = [...document.querySelectorAll('#story .step')].find((e) => { const r = e.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; });
			return st ? st.dataset.part : null;
		});
		check('nav: clicking "4 Where" lands on Part 4 with it active', landed != null && landed.endsWith('Where') && partUnder === '4', { landed, partUnder });

		// Part 1: the count step uses millions on the y-axis, the zoom step yearly x ticks 2005-2012
		const frameTexts = () => np.evaluate(() => [...document.querySelectorAll('#story .graphic .frame svg text')].map((t) => t.textContent.trim()));
		await np.evaluate(() => document.querySelector('#story .step[data-chart="tl-count"]').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await np.waitForTimeout(1600);
		const mTicks = (await frameTexts()).filter((t) => /^\d+M$/.test(t));
		check('Part 1 count step: y-axis ticks are in millions ("M")', mTicks.length >= 3, mTicks);
		// year link: hovering a highlighted number points at that year on the chart
		const numSel = '#story .step[data-chart="tl-count"] .num[data-year]';
		const yr = await np.locator(numSel).first().getAttribute('data-year');
		await np.locator(numSel).first().hover();
		await np.waitForTimeout(300);
		const mark = await np.evaluate(() => document.querySelectorAll('#story .graphic .frame svg .focus-dot').length);
		check(`year link: hovering the ${yr} number draws the focus mark on the timeline`, mark === 1, mark);
		await np.locator('#story .step[data-chart="tl-count"] h3').hover();
		await np.waitForTimeout(300);
		const markGone = await np.evaluate(() => document.querySelectorAll('#story .graphic .frame svg .focus-dot').length);
		check('year link: moving off the number removes the focus mark', markGone === 0, markGone);

		await np.evaluate(() => document.querySelector('#story .step[data-chart="tl-zoom"]').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await np.waitForTimeout(1900);
		const years = (await frameTexts()).filter((t) => /^\d{4}$/.test(t)).map(Number);
		const want = range(2005, 2012);
		check('Part 1 zoom step: yearly x ticks 2005-2012, nothing outside', want.every((y) => years.includes(y)) && years.every((y) => y >= 2005 && y <= 2012), [...new Set(years)].sort());

		// the story keeps the reader: no button or link in the steps leads out to the dashboard
		// (an "Explore … in the dashboard" button skipped the rest of the story; the dashboard comes after)
		const exits = await np.evaluate(() => document.querySelectorAll('#story .steps a[href="#dashboard"], #story .steps button.explore').length);
		check('story: no step leads out to the dashboard (narrative first, exploration after)', exits === 0, exits);

		// takeaways: the count-up ends exactly on the published values
		await np.evaluate(() => document.querySelector('#conclusion').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await np.waitForTimeout(2200);
		const bigs = await np.evaluate(() => [...document.querySelectorAll('#conclusion .big')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
		check('takeaways: big numbers end at 1.0% / 90% / 2 in 3 / 31% / 49%', JSON.stringify(bigs) === JSON.stringify(['1.0%', '90%', '2 in 3', '31%', '49%']), bigs);
		await np.close();
	});

	// ============================================================ 9. third pass (ten-agent review)
	// Each check names the selector or text it looked for, so a failure after a merge says what is missing.
	const settled = async (p) => {
		await p
			.waitForFunction(() => {
				const flags = [...document.querySelectorAll('#story [data-settled]')].map((e) => e.getAttribute('data-settled'));
				const frames = document.querySelectorAll('#story .graphic .frame').length;
				return frames <= 1 && !document.querySelector('.coin') && flags.every((f) => f !== 'false');
			}, null, { timeout: 5000 })
			.catch(() => {});
		await p.waitForTimeout(150);
	};
	const stepEl = (chart) => `#story .step[data-chart="${chart}"]`;
	const drawGuess = async (p) => {
		await p.evaluate(() => document.querySelector('#guess').scrollIntoView({ block: 'start', behavior: 'instant' }));
		await p.waitForTimeout(300);
		const bx = await p.locator('#guess svg').first().boundingBox();
		const gx = (f) => bx.x + 44 + f * (bx.width - 44 - (bx.width < 520 ? 16 : 118));
		const gy = (f) => bx.y + 32 + f * (bx.height - 32 - 38);
		await p.mouse.move(gx(0.01), gy(0.45));
		await p.mouse.down();
		for (let i = 1; i <= 24; i++) await p.mouse.move(gx(Math.min(1, 0.01 + i / 23)), gy(0.45 - 0.006 * i), { steps: 2 });
		await p.mouse.up();
		await p.getByRole('button', { name: 'Show me the real line' }).click();
		await p.waitForTimeout(400);
	};
	await section('9. Third pass: guess in the story, scroll progress, coins, real raise dates, dashboard questions, closing', async () => {
		// --- page A: the reader draws a guess
		const pa = await browser.newPage({ viewport: { width: 1366, height: 900 } });
		watch(pa, 'third pass A 1366x900');
		await pa.goto(PAGE_URL, { waitUntil: 'networkidle' });
		await openDash(pa);
		await drawGuess(pa);
		const parts = await pa.evaluate(() => [1, 2, 3, 4, 5].map((n) => { const e = document.getElementById('part-' + n); return e ? (e.matches('.step') || !!e.querySelector('.step')) : false; }));
		check('story: #part-1 … #part-5 exist on the first step of each part (looked for id="part-N")', parts.every(Boolean), parts);
		const caveats = await pa.evaluate(() => [...document.querySelectorAll('#story .step')].filter((s) => s.querySelector('.caveat')?.textContent.trim()).map((s) => s.dataset.chart));
		check('story: steps close with a caveat sentence on the data (at least 4)', caveats.length >= 4, caveats);
		await pa.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), stepEl('tl-count'));
		await settled(pa);
		const a = await pa.evaluate((s) => ({
			bridge: document.querySelector(s + ' .bridge')?.textContent.trim(),
			ghost: [...document.querySelectorAll('#story .graphic svg text')].map((t) => t.textContent).filter((t) => /your guess|\byou\b/i.test(t)),
			dots: [...document.querySelectorAll('#story .graphic .step-dots button')].map((b) => b.getAttribute('aria-current'))
		}), stepEl('tl-count'));
		check('guess → story: with a drawn guess, the count step shows "Your guess" on the chart (looked for svg text /your guess|you/)', a.ghost.length > 0, a);
		check('guess → story: with a drawn guess, the bridge mentions the dashed guess', /guess dashed|your guess/i.test(a.bridge || ''), a.bridge);
		check('story: step dots in the sticky graphic, exactly one aria-current (looked for .step-dots button)', a.dots.length >= 2 && a.dots.filter((x) => x === 'true' || x === 'step').length === 1, a.dots);
		// scroll-controlled reveal on the count step: partial near the start, full by ~60%, full when entered from below
		const prog = async (frac) => {
			await pa.evaluate(([s, f]) => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height * f - innerHeight / 2, behavior: 'instant' }); }, [stepEl('tl-count'), frac]);
			await pa.waitForTimeout(350);
			return pa.evaluate(() => { const v = document.querySelector('#story .graphic svg[data-progress]'); return v ? +v.getAttribute('data-progress') : null; });
		};
		const p0 = await prog(0.05);
		const p1 = await prog(0.7);
		await pa.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), stepEl('tl-share'));
		// v4.9: count → rate is the smooth change within the chart, as in the Trial version (v3.7): the
		// line reshapes between the two axes with nothing drawn over it, then the rate's labels come in
		const svgQ = '#story .graphic svg[data-plot-width]';
		await pa.waitForTimeout(450);
		const mid = await pa.evaluate((q) => {
			const svg = document.querySelector(q);
			return { overlays: svg ? svg.querySelectorAll('.workforce, .roller, .pusher, .walker').length : -1, settled: svg?.getAttribute('data-settled') };
		}, svgQ);
		await settled(pa);
		const done = await pa.evaluate((q) => [...(document.querySelector(q)?.querySelectorAll('text') ?? [])].map((t) => t.textContent.trim()), svgQ);
		check('count → rate: the line changes smoothly within the chart, nothing drawn over it, and ends on the rate (15%, "about 1 in 7")', mid.overlays === 0 && mid.settled === 'false' && done.includes('15%') && done.some((t) => /about 1 in 7/.test(t)), { mid, done: done.slice(0, 12) });
		const pBack = await prog(0.9);
		const vt = await pa.evaluate(() => document.querySelector('#story .graphic svg[role="slider"]')?.getAttribute('aria-valuetext') || '');
		check('scroll progress: the count step reveals the line with the scroll (data-progress < 0.5 at the start, ≥ 0.95 by 70%)', p0 != null && p0 < 0.5 && p1 != null && p1 >= 0.95, { p0, p1 });
		check('scroll progress: entering the count step from below shows the full line (data-progress 1 or absent)', pBack == null || pBack >= 0.99, pBack);
		check('scroll progress: aria-valuetext still describes the series (mentions a year and a value)', /\b(19|20)\d\d\b/.test(vt) && /%|million|\d/.test(vt), vt.slice(0, 120));
		// raises drawn at their real effective dates (U.S. DOL), not at the July-1 year
		await pa.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), stepEl('tl-jumps'));
		await settled(pa);
		// v4.7: a worker climbs the federal stairs first, dropping each raise's line as they reach it
		const climb = await pa.evaluate(() => {
			const svg = document.querySelector('#story .graphic svg[data-plot-width]');
			return { climbing: svg?.getAttribute('data-climbing'), lines: svg?.querySelectorAll('line.raise').length, climber: !!svg?.querySelector('g.walker.striding') };
		});
		check('timeline (jumps): a worker climbs the federal stairs and the raises appear as they are reached (data-climbing, fewer than 9 lines so far)', climb.climbing === 'true' && climb.climber && climb.lines < 9, climb);
		await pa.waitForFunction(() => !document.querySelector('#story .graphic svg[data-plot-width]')?.hasAttribute('data-climbing'), null, { timeout: 6000 }).catch(() => {});
		await pa.waitForTimeout(700);
		const raises = await pa.evaluate(() => {
			const svg = document.querySelector('#story .graphic svg[data-plot-width]');
			if (!svg) return null;
			const dom = (svg.getAttribute('data-domain') || '1979,2024').match(/[\d.]+/g).map(Number);
			const w = +svg.dataset.plotWidth;
			return [...svg.querySelectorAll('line.raise')].map((l) => +(dom[0] + (+l.getAttribute('x1') / w) * (dom[1] - dom[0])).toFixed(2));
		});
		const REAL = [1980.0, 1981.0, 1990.25, 1991.25, 1996.75, 1997.67, 2007.56, 2008.56, 2009.56];
		const off = (raises || []).filter((y) => Math.min(...REAL.map((r) => Math.abs(r - y))) > 0.15);
		check('timeline: raise markers sit at the real effective dates, e.g. 2007.56 for July 24, 2007 (looked for line.raise)', raises && raises.length >= 6 && off.length === 0, { raises, off });
		// coins: start at the line, land on the tipped-wage "tips" piece ([data-coin-target])
		await crossInto(pa, splitIdx);
		const seen = {};
		let maxCoins = 0;
		for (let t = 0; t < 44; t++) {
			const cs = await pa.evaluate(() => [...document.querySelectorAll('.coin')].map((c, i) => { const r = c.getBoundingClientRect(); return { i, x: r.x + r.width / 2, y: r.y + r.height / 2, hid: !!c.closest('[aria-hidden="true"]'), pe: getComputedStyle(c).pointerEvents }; }));
			maxCoins = Math.max(maxCoins, cs.length);
			for (const c of cs) seen[c.i] = c;
			await pa.waitForTimeout(80);
		}
		await settled(pa);
		const target = await pa.evaluate(() => { const t = document.querySelector('#story .graphic [data-coin-target]'); if (!t) return null; const r = t.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, text: t.textContent.trim() }; });
		const last = Object.values(seen);
		const onTarget = target ? last.filter((c) => c.x >= target.l - 30 && c.x <= target.r + 30 && c.y >= target.t - 60 && c.y <= target.b + 30).length : 0;
		check('coins: the tipped-wage "tips" piece is the landing target (looked for [data-coin-target] in Part 2)', target != null && /tip/i.test(target.text), target);
		check('coins: between 1 and 40 coins, all aria-hidden and pointer-events none', maxCoins >= 1 && maxCoins <= 40 && last.every((c) => c.hid && c.pe === 'none'), { maxCoins, sample: last.slice(0, 3) });
		check('coins: most coins end on the target (≥ 60% of last-seen positions)', last.length > 0 && onTarget / last.length >= 0.6, { onTarget, of: last.length, target });
		// closing: guess callback when a guess was drawn
		await pa.evaluate(() => document.querySelector('#conclusion').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await pa.waitForTimeout(1500);
		const closeA = await pa.evaluate(() => ({ callback: /You drew/.test(document.querySelector('#conclusion')?.textContent || ''), h2: document.querySelector('#conclusion h2')?.textContent.trim(), h1: document.querySelector('h1')?.textContent.trim(), verdict: !!document.querySelector('#conclusion .verdict'), back: [...document.querySelectorAll('#conclusion a.backlink')].map((x) => ({ href: x.getAttribute('href'), ok: !!document.querySelector(x.getAttribute('href')) })) }));
		check('takeaways: the guess callback ("You drew …") appears when a guess was drawn', closeA.callback, closeA);
		check('takeaways: the h2 no longer repeats the h1', closeA.h2 && closeA.h1 && closeA.h2.replace(/\W/g, '').toLowerCase() !== closeA.h1.replace(/\W/g, '').toLowerCase(), { h1: closeA.h1, h2: closeA.h2 });
		check('takeaways: verdict strip and "See Part N ↑" back-links that resolve (looked for .verdict, a.backlink)', closeA.verdict && closeA.back.length >= 3 && closeA.back.every((x) => x.ok), closeA);
		await pa.close();

		// --- page B: the reader skips the guess
		const pb = await browser.newPage({ viewport: { width: 1366, height: 900 } });
		watch(pb, 'third pass B 1366x900');
		await pb.goto(PAGE_URL, { waitUntil: 'networkidle' });
		await openDash(pb);
		await pb.evaluate(() => document.querySelector('#guess').scrollIntoView({ block: 'start', behavior: 'instant' }));
		await pb.getByRole('button', { name: 'Skip and show the data' }).click();
		await pb.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), stepEl('tl-count'));
		await settled(pb);
		const b = await pb.evaluate((s) => ({ bridge: document.querySelector(s + ' .bridge')?.textContent.trim(), ghost: [...document.querySelectorAll('#story .graphic svg text')].map((t) => t.textContent).filter((t) => /your guess/i.test(t)) }), stepEl('tl-count'));
		check('guess skipped: no "Your guess" line and the bridge does not mention a guess the reader did not draw', b.ghost.length === 0 && !/your guess/i.test(b.bridge || ''), b);
		await pb.evaluate(() => document.querySelector('#conclusion').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await pb.waitForTimeout(800);
		check('guess skipped: no "You drew" callback in the takeaways', !(await pb.evaluate(() => /You drew/.test(document.querySelector('#conclusion')?.textContent || ''))));
		// dashboard questions, answer sentence, measure definition, deep link with a group
		await pb.evaluate(() => document.getElementById('dashboard').scrollIntoView({ block: 'start', behavior: 'instant' }));
		await pb.waitForTimeout(300);
		const qs = pb.locator('#dashboard .questions button.q');
		const nq = await qs.count();
		check('dashboard: at least 4 question chips (looked for .questions button.q)', nq >= 4, nq);
		const dstate = () => pb.evaluate(() => ({
			from: document.querySelectorAll('#dashboard .yr select')[0]?.value, to: document.querySelectorAll('#dashboard .yr select')[1]?.value,
			tab: [...document.querySelectorAll('#dashboard .tabs button')].find((t) => t.getAttribute('aria-pressed') === 'true')?.textContent.trim(),
			pinned: [...document.querySelectorAll('#dashboard .gb button.row[aria-pressed="true"]')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()),
			chip: [...document.querySelectorAll('#dashboard .questions button.q')].map((q) => q.getAttribute('aria-pressed')),
			answer: document.querySelector('#dashboard .answer')?.textContent.replace(/\s+/g, ' ').trim(),
			mdef: document.querySelector('#dashboard .mdef')?.textContent.replace(/\s+/g, ' ').trim()
		}));
		if (nq) {
			await qs.first().click();
			await pb.waitForTimeout(700);
			const s1 = await dstate();
			check('dashboard: the first question sets 2007–2010, Education, pins a group and stays pressed', s1.from === '2007' && s1.to === '2010' && /Education/.test(s1.tab || '') && s1.pinned.length === 1 && s1.chip[0] === 'true', s1);
			await qs.first().click();
			await pb.waitForTimeout(500);
			const s2 = await dstate();
			check('dashboard: pressing a pressed question re-applies it (does not toggle off)', s2.chip[0] === 'true' && s2.from === '2007' && s2.pinned.length === 1, s2);
			check('dashboard: the .answer sentence names the pinned group', !!s2.answer && s2.pinned.length === 1 && s2.answer.toLowerCase().includes(s2.pinned[0].replace('✓', '').replace(/\s*[\d.]+%.*$/, '').trim().toLowerCase().split(' ').slice(-2).join(' ')), { answer: s2.answer, pinned: s2.pinned });
			const m1 = s2.mdef;
			await pb.locator('#dashboard .mtoggle').getByRole('button', { name: 'Share of those counted' }).click();
			await pb.waitForTimeout(300);
			check('dashboard: the measure definition (.mdef) follows the toggle', !!m1 && (await dstate()).mdef !== m1, { before: m1, after: (await dstate()).mdef });
		}

		// Part 6 slider readout and methods close button
		const hasRange = await pb.evaluate(() => document.querySelector('#wage-try')?.type === 'range');
		check('Part 6: the wage slider is input#wage-try[type=range]', hasRange);
		if (hasRange) {
			await pb.evaluate(() => (document.querySelector('#living details.try-more').open = true));
			await pb.evaluate(() => document.querySelector('#wage-try').scrollIntoView({ block: 'center', behavior: 'instant' }));
			await pb.focus('#wage-try');
			for (let i = 0; i < 4; i++) await pb.keyboard.press('ArrowRight');
			await pb.waitForTimeout(900);
			const ro = await pb.evaluate(() => ({ val: document.querySelector('#wage-try').value, readout: document.querySelector('#living .readout')?.textContent.replace(/\s+/g, ' ').trim() }));
			check('Part 6: the .readout line shows the chosen wage ($16.00 after four steps)', !!ro.readout && ro.readout.includes('$16.00'), ro);
		}
		await pb.evaluate(() => { const d = document.querySelector('#methods details'); if (d) d.open = true; document.querySelector('#methods').scrollIntoView({ block: 'start', behavior: 'instant' }); });
		await pb.waitForTimeout(300);
		const closeBtn = pb.locator('#methods button.close-sources');
		check('sources: a close button inside the open section (looked for #methods button.close-sources)', (await closeBtn.count()) > 0);
		if (await closeBtn.count()) {
			await closeBtn.first().click();
			await pb.waitForTimeout(300);
			check('sources: the close button closes the section', await pb.evaluate(() => !document.querySelector('#methods details').open));
		}
		const marks = await pb.evaluate(() => document.querySelectorAll('[data-mark]').length);
		check('data marks are tagged for forced colors (at least 30 [data-mark])', marks >= 30, marks);
		await pb.close();
	});

	// ============================================================ 10. coming back up (v3.5)
	// Charts you scroll back up to appear finished, also when the chart stays mounted between
	// two steps (Part 3 → Part 2 is one "100 people" chart): the tipped-wage bar
	// ([data-coin-target] is its tips piece) must not build in again.
	await section('10. Scrolling back from Part 3 to Part 2 does not rebuild the tipped-wage bar', async () => {
		const pc = await browser.newPage({ viewport: { width: 1366, height: 900 } });
		watch(pc, 'back to Part 2 1366x900');
		await pc.goto(PAGE_URL, { waitUntil: 'networkidle' });
		await openDash(pc);
		await crossInto(pc, splitIdx); // coins: the bar builds once, on the way down
		await settled(pc);
		await pc.waitForTimeout(1500);
		const whoIdx = await pc.evaluate(() => [...document.querySelectorAll('#story .step')].findIndex((s) => s.dataset.chart === 'who'));
		await crossInto(pc, whoIdx);
		await settled(pc);
		await pc.waitForTimeout(600);
		await pc.mouse.move(900, 420);
		const activeChart = () => pc.evaluate(() => document.querySelector('#story .step.active')?.dataset.chart);
		for (let k = 0; k < 40 && (await activeChart()) !== 'split'; k++) {
			await pc.mouse.wheel(0, -160); // small wheel steps, not a jump
			await pc.waitForTimeout(90);
		}
		const samples = [];
		for (let t = 0; t < 10; t++) {
			samples.push(
				await pc.evaluate(() => {
					const tip = document.querySelector('#story .graphic .frame [data-coin-target]');
					if (!tip) return 'no tipped-wage bar';
					if (tip.closest('.armed')) return 'armed (waiting to build)';
					const run = (tip.closest('.go') ?? tip.parentElement).getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length;
					return run ? `building (${run} running animations)` : 'finished';
				})
			);
			await pc.waitForTimeout(120);
		}
		const active = await activeChart();
		check('back from "who" to "split": the tipped-wage bar stays finished (no .armed, no running .go build)', active === 'split' && samples.every((x) => x === 'finished'), { active, samples });
		await pc.close();
	});

	// ============================================================ 11. day and night (v4.10)
	// The opening's street is daytime in the light theme and night in the dark one; clicking its
	// street light switches the theme (html[data-theme]), and clicking again switches back.
	await section('11. The street light switches day and night', async () => {
		for (const scheme of ['light', 'dark']) {
			const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, colorScheme: scheme });
			const pl = await ctx.newPage();
			watch(pl, `street light ${scheme}`);
			await pl.goto(PAGE_URL, { waitUntil: 'networkidle' });
			await pl.waitForTimeout(400);
			const look = () => pl.evaluate(() => {
				const st = document.querySelector('.hero-street');
				const vis = (sel) => { const el = st.querySelector(sel); return !!el && getComputedStyle(el).display !== 'none'; };
				return { theme: document.documentElement.dataset.theme ?? null, hero: getComputedStyle(document.querySelector('.hero')).backgroundColor, day: vis('.day'), glow: vis('.lamp.glow') };
			});
			const at = await pl.evaluate(() => { const r = document.querySelector('.hero-street .lamp-hit').getBoundingClientRect(); return [r.left + r.width * 0.3, r.top + r.height * 0.75]; });
			const note = () => pl.evaluate(() => [...document.querySelectorAll('.hero-street text.hint')].filter((t) => getComputedStyle(t).display !== 'none').map((t) => t.textContent));
			const hint = await pl.evaluate(() => ({ chain: !!document.querySelector('.hero-street .pull .bead'), title: document.querySelector('.hero-street .lamp-hit title')?.textContent ?? null, cursor: getComputedStyle(document.querySelector('.hero-street .lamp-hit')).cursor }));
			check(`${scheme}: a hint to click the street light (a pull chain, a tooltip, a pointer)`, hint.chain && /click the street light/i.test(hint.title || '') && hint.cursor === 'pointer', hint);
			const said = await note();
			const want = (sc) => `click the light for ${sc === 'light' ? 'night' : 'day'}`;
			check(`${scheme}: and in words, beside the light: "${want(scheme)}"`, said.length === 1 && said[0] === want(scheme), said);
			const a = await look();
			check(`${scheme}: the opening is ${scheme === 'light' ? 'day (a busy street, the light off)' : 'night (a quiet street, the light on)'}`, a.theme === null && a.day === (scheme === 'light') && a.glow === (scheme === 'dark'), a);
			await pl.mouse.click(at[0], at[1]);
			await pl.waitForTimeout(250);
			const b = await look();
			const other = scheme === 'light' ? 'dark' : 'light';
			check(`${scheme}: clicking the street light switches to ${other === 'light' ? 'day' : 'night'} (html[data-theme="${other}"])`, b.theme === other && b.day === (other === 'light') && b.glow === (other === 'dark') && b.hero !== a.hero, b);
			const said2 = await note();
			check(`${scheme}: the note then offers the way back ("${want(other)}")`, said2.length === 1 && said2[0] === want(other), said2);
			await pl.mouse.click(at[0], at[1]);
			await pl.waitForTimeout(250);
			const c = await look();
			check(`${scheme}: clicking it again switches back`, c.theme === scheme && c.day === a.day && c.hero === a.hero, c);
			await ctx.close();
		}
	});

	// ============================================================ 12. the comparison line (v4.11)
	// The counted grid draws the comparison with all hourly workers in itself again: a dashed line
	// where the blue would end if those counted matched them, and under the grid "Where 12 would end,
	// as among all hourly workers / +53 figures beyond it". Part 2 (pay) has no comparison, so no line.
	await section('12. The counted grid draws the comparison: a dashed line where the blue would end', async () => {
		const pg = await browser.newPage({ viewport: { width: 1366, height: 900 } });
		watch(pg, 'comparison line 1366x900');
		await pg.goto(PAGE_URL, { waitUntil: 'networkidle' });
		const read = () => pg.evaluate(() => {
			const grids = [...document.querySelectorAll('#story .graphic .frame .pg')];
			const subj = grids.find((g) => g.classList.contains('subject'));
			const other = grids.find((g) => !g.classList.contains('subject'));
			const focus = (g) => (g ? g.querySelectorAll('path.fig[data-focus]').length : -1);
			const line = subj?.querySelector('path.ghost');
			return { counted: focus(subj), all: focus(other), line: !!line && getComputedStyle(line).opacity !== '0', gap: subj?.querySelector('.gap')?.textContent.replace(/\s+/g, ' ').trim() ?? null };
		});
		const lineBack = () =>
			pg.waitForFunction(() => { const g = document.querySelector('#story .graphic .frame .pg.subject path.ghost'); return !!g && getComputedStyle(g).opacity === '1'; }, null, { timeout: 8000 }).catch(() => {});
		for (const chart of ['who', 'industry']) {
			await pg.evaluate((c) => document.querySelector(`#story .step[data-chart="${c}"]`).scrollIntoView({ block: 'center', behavior: 'instant' }), chart);
			await pg.waitForTimeout(300);
			await settled(pg);
			await lineBack();
			const r = await read();
			const want = `Where ${r.all} would end, as among all hourly workers`;
			check(`${chart}: the counted grid shows the dashed line and "${want}", +${r.counted - r.all} figures beyond it`, r.all > 0 && r.line && !!r.gap && r.gap.startsWith(want) && r.gap.includes(`+${r.counted - r.all} figures beyond it`), r);
		}
		await pg.evaluate(() => document.querySelector('#story .step[data-chart="split"]').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await pg.waitForTimeout(300);
		await settled(pg);
		await pg.waitForFunction(() => !document.querySelector('#story .graphic .frame .pg:not(.subject)'), null, { timeout: 8000 }).catch(() => {});
		const p2 = await read();
		check('split (Part 2, pay): no comparison grid and no dashed line', p2.all === -1 && !p2.line && p2.gap === null, p2);
		await pg.close();
	});

	await section('13. Pay the bills: one paycheck, seven bills (Part 6)', async () => {
		const pg = await browser.newPage({ viewport: { width: 1366, height: 900 } });
		watch(pg, 'pay the bills 1366x900');
		await pg.goto(PAGE_URL, { waitUntil: 'networkidle' });
		await pg.evaluate(() => document.querySelector('.pay').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await pg.waitForTimeout(300);
		const bills = MA_CASE.expenses;
		const paycheck = MA_CASE.minimumWage * MA_CASE.hoursPerYear;
		const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
		const read = () =>
			pg.evaluate(() => ({
				left: document.querySelector('.pay-left b').textContent.trim(),
				result: document.querySelector('.pay-result').textContent.replace(/\s+/g, ' ').trim(),
				bills: [...document.querySelectorAll('.pay-bill')].map((b) => ({ n: b.querySelector('.pb-n').textContent.trim(), a: b.querySelector('.pb-a').textContent.trim(), s: b.querySelector('.pb-s').textContent.trim(), pressed: b.getAttribute('aria-pressed'), off: b.getAttribute('aria-disabled') })),
				segs: [...document.querySelectorAll('.pay-check .pay-seg')].map((x) => x.getBoundingClientRect().width / document.querySelector('.pay-check').getBoundingClientRect().width),
				reset: !!document.querySelector('.pay-reset'),
				live: document.querySelectorAll('.pay [aria-live], .pay output, .pay [role="status"], .pay [role="alert"]').length,
				focus: document.activeElement?.querySelector?.('.pb-n')?.textContent.trim() ?? null
			}));
		const pay = (name, force = false) => pg.locator('.pay-bill', { hasText: name }).click({ force });
		const place = await pg.evaluate(() => {
			const pay = document.querySelector('#living .pay');
			const more = document.querySelector('#living details.try-more');
			return { inPart6: !!pay, beforeTools: !!pay && !!more && !!(pay.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING), q: document.querySelector('.pay-q')?.textContent.replace(/\s+/g, ' ').trim() ?? '', labelled: document.querySelector('.pay-bills')?.getAttribute('aria-labelledby') === 'pay-q' };
		});
		check('the game sits in Part 6, before "Try other households and wages", and its group of buttons is named by the question', place.inPart6 && place.beforeTools && place.labelled, place);
		check(`the question gives the paycheck from the data (${usd(MA_CASE.minimumWage)} an hour, ${usd(paycheck)} a year)`, place.q.includes(`A full-time year at ${usd(MA_CASE.minimumWage)} pays ${usd(paycheck)} before taxes`), place.q);
		let r = await read();
		check('the bills are the budget\'s items, in its order, with their yearly amounts', r.bills.length === bills.length && r.bills.every((b, i) => b.n === bills[i].item && b.a === `${usd(bills[i].amount)} a year`), r.bills);
		check('at the start nothing is paid: the whole paycheck is left, the bar is empty, no "Start over"', r.left === usd(paycheck) && r.result === 'Nothing is paid yet.' && r.segs.length === 0 && !r.reset && r.bills.every((b) => b.pressed === 'false' && b.off === null), r);
		check('the paycheck never covers every bill (the items add up to more)', sum(bills, 'amount') > paycheck, { bills: sum(bills, 'amount'), paycheck });
		const [first, second] = [...bills].sort((a, b) => b.amount - a.amount); // housing, then transportation
		await pay(first.item);
		await pg.waitForTimeout(350);
		r = await read();
		const left1 = paycheck - first.amount;
		check(`paying ${first.item}: ${usd(left1)} left, the button is pressed and says "Paid"`, r.left === usd(left1) && r.bills.find((b) => b.n === first.item).pressed === 'true' && r.bills.find((b) => b.n === first.item).s === 'Paid', r);
		check('its piece of the bar is drawn to scale (its share of the paycheck)', r.segs.length === 1 && Math.abs(r.segs[0] - first.amount / paycheck) < 0.01, { segs: r.segs, want: first.amount / paycheck });
		const b2 = r.bills.find((b) => b.n === second.item);
		check(`${second.item} no longer fits: "${usd(second.amount - left1)} short", marked unavailable (aria-disabled)`, second.amount > left1 && b2.s === `${usd(second.amount - left1)} short` && b2.off === 'true' && b2.pressed === 'false', b2);
		await pay(second.item, true);
		await pg.waitForTimeout(500);
		r = await read();
		check('clicking a bill that does not fit pays nothing', r.left === usd(left1) && r.bills.find((b) => b.n === second.item).pressed === 'false' && r.segs.length === 1, r);
		// pay whatever still fits, largest first, until nothing does
		let left = left1;
		const paid = [first.item];
		for (const b of [...bills].sort((a, c) => c.amount - a.amount)) {
			if (paid.includes(b.item) || b.amount > left) continue;
			await pay(b.item);
			left -= b.amount;
			paid.push(b.item);
		}
		await pg.waitForTimeout(350);
		r = await read();
		const unpaid = bills.filter((b) => !paid.includes(b.item));
		const names = unpaid.map((b) => b.item);
		const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
		const want = `Nothing else fits in the paycheck. Still unpaid: ${list}, ${usd(sum(unpaid, 'amount'))} a year (${usd(sum(unpaid, 'amount') / 12)} a month). And taxes have not come out yet.`;
		check(`when nothing else fits, the result says what stays unpaid ("${want}")`, unpaid.length > 0 && r.left === usd(left) && r.result === want, r);
		check('the result is plain text, not a live region (Part 6 keeps its one)', r.live === 0, r.live);
		await pay(first.item);
		await pg.waitForTimeout(350);
		r = await read();
		check(`a paid bill can be taken back: ${usd(left + first.amount)} left again, "Paid ${paid.length - 1} of ${bills.length} bills."`, r.left === usd(left + first.amount) && r.result === `Paid ${paid.length - 1} of ${bills.length} bills.`, r);
		await pg.locator('.pay-reset').click();
		await pg.waitForTimeout(350);
		r = await read();
		check('"Start over" empties the bar, and focus returns to the first bill', r.left === usd(paycheck) && r.segs.length === 0 && !r.reset && r.focus === bills[0].item, r);
		await pg.keyboard.press('Enter');
		await pg.waitForTimeout(200);
		r = await read();
		check('the keyboard pays a bill too (Enter on the focused bill)', r.bills[0].pressed === 'true' && r.left === usd(paycheck - bills[0].amount), r);
		await pg.close();
		const ph = await browser.newPage({ viewport: { width: 320, height: 700 } });
		watch(ph, 'pay the bills 320x700');
		await ph.goto(PAGE_URL, { waitUntil: 'networkidle' });
		await ph.evaluate(() => document.querySelector('.pay').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await ph.locator('.pay-bill').first().click();
		await ph.waitForTimeout(300);
		const fit = await ph.evaluate(() => ({ sw: document.documentElement.scrollWidth, small: Math.min(...[...document.querySelectorAll('.pay-bill')].map((b) => b.getBoundingClientRect().height)) }));
		check('320 px: no sideways scrolling, and every bill is at least 44 px tall', fit.sw <= 320 && fit.small >= 44, fit);
		await ph.close();
	});

	await section('14. The takeaways go from the cards to the closing band (the postcard is gone)', async () => {
		const pg = await browser.newPage({ viewport: { width: 1366, height: 900 } });
		watch(pg, 'takeaways 1366x900');
		await pg.goto(PAGE_URL, { waitUntil: 'networkidle' });
		const t = await pg.evaluate(() => {
			const c = document.querySelector('#conclusion');
			const tiers = c.querySelector('.tiers');
			return { postcard: document.querySelectorAll('.pc, .pc-card, .pc-actions').length, cards: c.querySelectorAll('.cards li').length, next: tiers.parentElement.nextElementSibling?.className ?? null, after: tiers.nextElementSibling?.tagName ?? null };
		});
		check('no postcard: the five cards are followed by the closing band', t.postcard === 0 && t.cards === 5 && t.after === null && /verdict/.test(t.next || ''), t);
		await pg.close();
	});

	await section('15. The car drives the way it faces, behind the bus (day street)', async () => {
		const pg = await browser.newPage({ viewport: { width: 1366, height: 900 }, colorScheme: 'light' });
		watch(pg, 'car direction');
		await pg.goto(PAGE_URL, { waitUntil: 'networkidle' });
		await pg.waitForTimeout(400);
		const r = await pg.evaluate(() => {
			const st = document.querySelector('.hero-street');
			const at = (sel, ms) => {
				const el = st.querySelector(sel);
				const a = el.getAnimations()[0];
				a.pause();
				a.currentTime = ms;
				const x = new DOMMatrix(getComputedStyle(el).transform).m41;
				return x;
			};
			// the drawing's own direction: the car's windscreen (its sloped end) is on the side it faces
			const car = st.querySelector('.car');
			const out = { carShown: getComputedStyle(car).display !== 'none', car: [at('.car', 3000), at('.car', 5000)], bus: [at('.bus', 3000), at('.bus', 5000)] };
			for (const sel of ['.car', '.bus']) st.querySelector(sel).getAnimations()[0].play();
			return out;
		});
		const speed = (v) => (v[1] - v[0]) / 2;
		check('the car is on the day street and moves left to right', r.carShown && r.car[1] > r.car[0], r);
		check('at the bus\'s pace, on the same clock (it follows the bus, never meets it)', r.bus[1] > r.bus[0] && Math.abs(speed(r.car) - speed(r.bus)) < 2, { car: speed(r.car), bus: speed(r.bus) });
		await pg.close();
	});

	await section('16. Polish (v4.14.2): the lamp note on phones, the takeaways on paper, large screens', async () => {
		const ph = await browser.newPage({ viewport: { width: 390, height: 844 } });
		watch(ph, 'polish phone 390x844');
		await ph.goto(PAGE_URL, { waitUntil: 'networkidle' });
		const note = await ph.evaluate(() =>
			[...document.querySelectorAll('.hero-street text.hint')]
				.filter((t) => getComputedStyle(t).display !== 'none')
				.map((t) => { const r = t.getBoundingClientRect(); return { text: t.textContent, h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) }; })
		);
		check('phones: the note beside the street light is the short one ("tap the light"), large enough to read and inside the screen', note.length === 1 && note[0].text === 'tap the light' && note[0].h >= 11 && note[0].left >= 0 && note[0].right <= 390, note);
		const bar = await ph.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => `${m.media} ${m.content}`));
		check('the browser’s own bar takes the opening’s colour in each theme (two theme-color tags)', bar.length === 2 && bar.some((t) => /light/.test(t)) && bar.some((t) => /dark/.test(t)) && new Set(bar.map((t) => t.split(' ').pop())).size === 2, bar);
		await ph.close();

		const pr = await browser.newPage({ viewport: { width: 1280, height: 800 } });
		watch(pr, 'polish print');
		await pr.goto(PAGE_URL, { waitUntil: 'networkidle' });
		const waiting = await pr.evaluate(() => getComputedStyle(document.querySelector('#conclusion .cards li')).opacity);
		await pr.emulateMedia({ media: 'print' });
		await pr.waitForTimeout(300);
		const paper = await pr.evaluate(() => ({ cards: [...document.querySelectorAll('#conclusion .cards li')].map((li) => getComputedStyle(li).opacity), big: [...document.querySelectorAll('#conclusion .big')].map((x) => x.textContent.trim()) }));
		const cover = `${Math.round((100 * MA_CASE.minimumWage) / MA_CASE.livingWage)}%`;
		check(`on paper the takeaways are all there before anyone scrolls to them: five cards, final numbers (… ${cover})`, waiting === '0' && paper.cards.length === 5 && paper.cards.every((o) => o === '1') && paper.big.at(-1) === cover && !paper.big.some((t) => /^0(\.0)?%$/.test(t)), { waiting, ...paper });
		await pr.close();

		const sizes = [];
		for (const [w, h] of [[1366, 768], [1920, 1080]]) {
			const pg = await browser.newPage({ viewport: { width: w, height: h } });
			watch(pg, `polish ${w}x${h}`);
			await pg.goto(PAGE_URL, { waitUntil: 'networkidle' });
			await pg.evaluate(() => document.querySelector('#story .step[data-chart="tl-share"]').scrollIntoView({ block: 'center', behavior: 'instant' }));
			await pg.waitForTimeout(1500);
			sizes.push(await pg.evaluate(() => ({ root: getComputedStyle(document.documentElement).fontSize, chart: Math.round(document.querySelector('#story .graphic svg[data-plot-width]').getBoundingClientRect().height), sw: document.documentElement.scrollWidth, vw: innerWidth, doubled: [...document.querySelectorAll('#story .step .sr-only')].filter((x) => /\.\.(\s|$)/.test(x.textContent)).length })));
			await pg.close();
		}
		check('large screens: on a 1080p monitor the type is a step larger (18 px) and the chart taller than on a laptop, with no sideways scrolling', sizes[0].root === '16px' && sizes[1].root === '18px' && sizes[1].chart > sizes[0].chart && sizes.every((z) => z.sw <= z.vw), sizes);
		check('screen-reader chart descriptions have no doubled full stop', sizes[0].doubled === 0, sizes[0].doubled);

		const kb = await browser.newPage({ viewport: { width: 1366, height: 768 }, colorScheme: 'light' });
		watch(kb, 'polish keyboard');
		await kb.goto(PAGE_URL, { waitUntil: 'networkidle' });
		await kb.keyboard.press('Tab');
		await kb.keyboard.press('Tab');
		const focused = await kb.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { tag: a.tagName, text: a.textContent.trim(), top: Math.round(r.top), left: Math.round(r.left) }; });
		await kb.keyboard.press('Enter');
		await kb.waitForTimeout(300);
		const t1 = await kb.evaluate(() => document.documentElement.dataset.theme);
		await kb.keyboard.press('Enter');
		await kb.waitForTimeout(300);
		const t2 = await kb.evaluate(() => document.documentElement.dataset.theme);
		check('keyboard: the second Tab stop is "Switch between day and night", shown on focus; Enter switches to night and back', focused.tag === 'BUTTON' && focused.text === 'Switch between day and night' && focused.top >= 0 && focused.left >= 0 && t1 === 'dark' && t2 === 'light', { focused, t1, t2 });
		await kb.close();

		// v4.14.3: a mouse press on a focusable chart leaves no ring (the browser draws one on any focused svg); the keyboard keeps its ring
		const fr = await browser.newPage({ viewport: { width: 1280, height: 720 } });
		watch(fr, 'polish focus ring');
		await fr.goto(PAGE_URL, { waitUntil: 'networkidle' });
		await openDash(fr);
		await fr.evaluate(() => document.querySelector('#dashboard g.brush .overlay').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await fr.waitForTimeout(400);
		const ov = await fr.evaluate(() => { const r = document.querySelector('#dashboard g.brush .overlay').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
		await fr.mouse.move(ov.x + ov.w * 0.6, ov.y + ov.h * 0.5);
		await fr.mouse.down();
		await fr.mouse.move(ov.x + ov.w * 0.8, ov.y + ov.h * 0.5, { steps: 6 });
		await fr.mouse.up();
		await fr.waitForTimeout(200);
		const ring = () => fr.evaluate(() => { const a = document.activeElement; const cs = getComputedStyle(a); return { tag: a.tagName.toLowerCase(), on: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, w: cs.outlineWidth }; });
		const byMouse = await ring();
		await fr.keyboard.press('ArrowRight'); // a key: from here on the focus is the keyboard's
		await fr.waitForTimeout(200);
		const byKeys = await ring();
		check('dashboard: brushing with the mouse leaves no focus ring around the chart; once a key is used the chart shows its 3 px ring', byMouse.tag === 'svg' && !byMouse.on && byKeys.tag === 'svg' && byKeys.on && byKeys.w === '3px', { byMouse, byKeys });
		await fr.evaluate(() => document.querySelector('#story .step[data-chart="edu"]').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await fr.waitForTimeout(2500);
		const gl = await fr.evaluate(() => { const r = document.querySelector('#story .graphic svg[role="slider"]').getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 }; });
		await fr.mouse.click(gl.x, gl.y);
		await fr.waitForTimeout(200);
		const lines = await ring();
		check('story: a click on the rate lines leaves no focus ring around that chart either', lines.tag === 'svg' && !lines.on, lines);
		await fr.close();
	});

	// ============================================================ 7. console
	console.log('\n# 7. Console');
	check('no console errors or warnings and no page errors on any page', problems.length === 0, problems);

	await browser.close();
	console.log(`\n${passed} passed, ${failed.length} failed.`);
	if (failed.length) console.log('Failed checks:\n  - ' + failed.join('\n  - '));
	console.log('Console errors/warnings and page errors: ' + (problems.length ? '\n  ' + problems.join('\n  ') : 'none'));
	process.exit(failed.length ? 1 : 0);
})().catch((e) => {
	console.error('The test run itself crashed:', e);
	process.exit(1);
});
