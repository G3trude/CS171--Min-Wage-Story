// Accessibility and responsive audit of the single-file build.
//   node tests/a11y.cjs [path/to/index.html]        (default: build-single/index.html)
//   ONLY=axe,overflow,fit,text,keyboard,contrast    run a subset of the sections
//   SHOTS=/some/dir                                 also save a few screenshots there
//   EXTRA_CSS=/path/to/try.css                      inject a stylesheet first, to try out a fix before editing src/
//   FIT_VIEWPORTS=1366x625,1280x600                 other viewport sizes for the "fit" section
// Exit code 1 on any axe violation or any horizontal overflow of the page.
//
// Sections
//   axe       axe-core in 4 configurations (1280x800 and 390x844, light and dark), at load and
//             after opening the methods, revealing the guess chart and pinning a dashboard bar;
//             at desktop widths also with story steps 3, 4, 7 and 8 active
//   overflow  no horizontal page scroll at 320–1440 px (incl. 540 and 600), with every <details> closed and open
//   fit       does the sticky story chart fit the screen on common laptop viewports
//   text      SVG labels and axis ticks that are clipped, overlap or leave the screen
//   keyboard  tab order, visible focus, summary / radios / tabs
//   contrast  WCAG contrast of the colour pairs axe cannot see (SVG text, text on fills)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const FILE = path.resolve(process.argv[2] || path.join(ROOT, 'build-single/index.html'));
const AXE = path.join(ROOT, 'node_modules/axe-core/axe.min.js');
const URL = 'file://' + FILE;
const ONLY = (process.env.ONLY || 'axe,overflow,fit,text,keyboard,contrast,extra').split(',');
const SHOTS = process.env.SHOTS || '';
const EXTRA_CSS = process.env.EXTRA_CSS ? fs.readFileSync(process.env.EXTRA_CSS, 'utf8') : '';
const log = console.log;
const head = (t) => log(`\n=== ${t} ===`);
let failures = 0;

async function open(b, w, h, scheme = 'light', reducedMotion = 'no-preference') {
	const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, reducedMotion });
	const p = await ctx.newPage();
	p.errs = [];
	p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text()));
	p.on('pageerror', (e) => p.errs.push('PAGEERR ' + e.message));
	await p.goto(URL, { waitUntil: 'load' });
	// the dashboard and Part 6's tools are folded at load; these checks cover their content too, so open them
	await p.evaluate(() => ['#dashboard details', '#living details.try-more'].forEach((q) => { const d = document.querySelector(q); if (d) d.open = true; }));
	if (EXTRA_CSS) await p.addStyleTag({ content: EXTRA_CSS });
	await p.waitForTimeout(500);
	return p;
}
/** Scroll through the whole page once so everything has rendered, then go back to the top. */
async function tour(p) {
	await p.evaluate(async () => {
		const max = document.documentElement.scrollHeight;
		for (let y = 0; y < max; y += innerHeight * 0.8) {
			scrollTo({ top: y, behavior: 'instant' });
			await new Promise((r) => setTimeout(r, 25));
		}
		scrollTo({ top: 0, behavior: 'instant' });
	});
	await p.waitForTimeout(500);
}
const toStep = async (p, i, wait = 1300) => {
	await p.evaluate((i) => document.querySelectorAll('#story .step')[i].scrollIntoView({ block: 'center', behavior: 'instant' }), i);
	await p.waitForTimeout(wait);
};

// ------------------------------------------------------------------ axe
async function runAxe(p, context, opts = {}) {
	// Let entrance animations and transitions settle first: axe should judge the
	// colours the reader ends up with, not a label caught halfway through a fade.
	await p
		.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming?.().iterations === Infinity || a.timeline !== document.timeline), null, { timeout: 4000 })
		.catch(() => {});
	if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ path: AXE });
	// Story steps and section intros fade with scroll position (#lib/scrollFade.js): text
	// near the top or bottom edge is part-way through a fade. Judge every block at full
	// strength, the state it is read in, instead of whatever fraction the scroll gives.
	await p.evaluate(() => {
		if (!document.getElementById('axe-steps')) {
			const s = document.createElement('style');
			s.id = 'axe-steps';
			s.textContent = 'html.axe-steps [data-fade] { opacity: 1 !important; transform: none !important; }';
			document.head.appendChild(s);
		}
		document.documentElement.classList.add('axe-steps');
	});
	const out = await p.evaluate(
		async ([context, opts]) => {
			// the drawings (.scene: aria-hidden line art, shop signs included) are pictures, not text
			// to read: WCAG 1.4.3 exempts text that is part of a picture or pure decoration
			const r = await window.axe.run(context || { exclude: [['.scene']] }, { resultTypes: ['violations', 'incomplete'], ...opts });
			const msg = (n) => (n.failureSummary || n.any.concat(n.all, n.none).map((c) => c.message).join('; ') || '').replace(/\s+/g, ' ');
			// group every node of a rule by what is wrong with it, so 60 dimmed paragraphs read as one problem
			const groups = (nodes) => {
				const by = new Map();
				for (const n of nodes) {
					const m = msg(n);
					const c = m.match(/contrast of ([\d.]+) \(foreground color: (#\w+), background color: (#\w+), font size: [\d.]+pt \(([\d.]+px)\), font weight: (\w+)\)\. Expected contrast ratio of ([\d.:]+)/);
					const key = c ? `${c[1]}:1 (needs ${c[6]}) ${c[2]} on ${c[3]}, ${c[4]} ${c[5]}` : m.replace(/^Fix (any|all) of the following: /, '').slice(0, 120);
					const g = by.get(key) ?? { key, n: 0, example: n.target.flat().join(' ') };
					g.n++;
					by.set(key, g);
				}
				return [...by.values()].sort((a, b) => b.n - a.n).slice(0, 14);
			};
			const slim = (list) =>
				list.map((v) => ({
					id: v.id,
					impact: v.impact,
					help: v.help,
					wcag: v.tags.filter((t) => /^wcag\d|best-practice/.test(t)).join(' '),
					count: v.nodes.length,
					groups: groups(v.nodes),
					nodes: v.nodes.slice(0, 5).map((n) => ({
						target: n.target.flat().join(' '),
						html: n.html.slice(0, 110),
						why: (n.failureSummary || n.any.concat(n.all, n.none).map((c) => c.message).join('; ') || '').replace(/\s+/g, ' ').slice(0, 260)
					}))
				}));
			return { violations: slim(r.violations), incomplete: slim(r.incomplete) };
		},
		[context, opts]
	);
	await p.evaluate(() => document.documentElement.classList.remove('axe-steps'));
	return out;
}
function printAxe(label, r, { showIncomplete = true, verbose = true } = {}) {
	if (!r.violations.length) log(`  ${label}: no violations`);
	for (const v of r.violations) {
		failures++;
		log(`  ${label}: VIOLATION ${v.id} [${v.impact}] ${v.help} (${v.wcag}) — ${v.count} node(s)`);
		for (const g of v.groups) log(`      ${String(g.n).padStart(3)} × ${g.key}   e.g. ${g.example}`);
		if (verbose && v.id !== 'color-contrast') for (const n of v.nodes) log(`      ${n.target}\n        ${n.html}\n        ${n.why}`);
	}
	if (showIncomplete && r.incomplete.length) {
		log(`  ${label}: could not decide (needs a manual look): ` + r.incomplete.map((v) => `${v.id}×${v.count}`).join(', '));
		for (const v of r.incomplete) for (const g of v.groups.slice(0, 6)) log(`      ${String(g.n).padStart(3)} × ${g.key}   e.g. ${g.example}`);
	}
}
/**
 * Colour-contrast again with the decoration switched off. As shipped, axe cannot measure most text:
 * the page and hero have faint background gradients, the empty coin layer covers the sticky chart,
 * the street drawing sits behind the hero text and highlighted numbers have a gradient underline.
 * None of these change what the reader sees behind the text, so they are removed for this pass only.
 */
async function flatContrast(p, label, context = null) {
	await p.evaluate(() => {
		if (!document.getElementById('axe-flat')) {
			const s = document.createElement('style');
			s.id = 'axe-flat';
			s.textContent =
				'html.axe-flat body, html.axe-flat .hero, html.axe-flat .num { background-image: none !important; }' +
				'html.axe-flat .coins, html.axe-flat .scene { display: none !important; }';
			document.head.appendChild(s);
		}
		document.documentElement.classList.add('axe-flat');
	});
	const r = await runAxe(p, context, { runOnly: { type: 'rule', values: ['color-contrast'] } });
	await p.evaluate(() => document.documentElement.classList.remove('axe-flat'));
	printAxe(label + ' [decoration off, contrast only]', r, { verbose: false });
}
async function axeSection(b) {
	head('1. axe-core (default rules; WCAG 2 A/AA and best-practice tags shown per rule)');
	for (const [w, h, scheme] of [
		[1280, 800, 'light'],
		[1280, 800, 'dark'],
		[390, 844, 'light'],
		[390, 844, 'dark']
	]) {
		const tag = `${w}x${h} ${scheme}`;
		log(`\n-- ${tag}`);
		const p = await open(b, w, h, scheme);
		await tour(p);
		printAxe('at load', await runAxe(p));
		await flatContrast(p, 'at load');
		if (w >= 960) {
			// the sticky chart only renders the active step: cover the other chart types too
			// one step per bar-chart type; found by data-chart so the step count does not matter
			const idx = await p.evaluate(() => ['split', 'who', 'industry', 'benefits'].map((c) => [...document.querySelectorAll('#story .step')].findIndex((s) => s.dataset.chart === c)));
			for (const i of idx) {
				await toStep(p, i);
				printAxe(`story step ${i} active (#story only)`, await runAxe(p, { include: [['#story']] }), { showIncomplete: false });
				await flatContrast(p, `story step ${i} active, sticky chart`, { include: [['#story .graphic']] });
			}
			await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
		}
		// interact: open the methods, reveal the guess chart, pin a dashboard bar
		await p.locator('#methods summary').click();
		await p.getByRole('button', { name: 'Skip and show the data' }).click();
		await p.locator('#dashboard .gb button.row').first().click();
		await p.waitForTimeout(300);
		if (w >= 960) {
			// tooltip is open over the pinned bar right now
			printAxe('tooltip open (.tooltip only)', await runAxe(p, { include: [['.tooltip']] }), { showIncomplete: false });
		}
		await p.mouse.move(2, 2);
		await p.waitForTimeout(2200);
		printAxe('after interaction (methods open, guess revealed, bar pinned)', await runAxe(p));
		await flatContrast(p, 'after interaction');
		if (p.errs.length) log('  console errors: ' + p.errs.join(' | '));
		await p.context().close();
	}
	// common laptop height: is the sticky chart a scrollable region there, and if so is it reachable?
	log('\n-- 1366x657 light, #story only, every step');
	const p = await open(b, 1366, 657, 'light');
	await tour(p);
	for (let i = 0; i < 9; i++) {
		await toStep(p, i);
		printAxe(`story step ${i} active`, await runAxe(p, { include: [['#story']] }), { showIncomplete: false });
	}
	await p.context().close();
}

// ------------------------------------------------------------------ overflow
async function overflowSection(b) {
	head('2. Horizontal overflow (scrollWidth must not exceed the viewport width)');
	const measure = (p) =>
		p.evaluate(() => {
			scrollTo({ left: 0, top: scrollY, behavior: 'instant' });
			const vw = document.documentElement.clientWidth;
			const sw = document.documentElement.scrollWidth;
			const off = [];
			if (sw > vw) {
				const clipped = (el) => {
					for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
						const o = getComputedStyle(a).overflowX;
						if (o !== 'visible' && a.getBoundingClientRect().right <= vw + 0.5) return true;
					}
					return false;
				};
				for (const el of document.querySelectorAll('body *')) {
					if (el instanceof SVGElement && el.ownerSVGElement) continue;
					const r = el.getBoundingClientRect();
					if (r.width && r.right > vw + 0.5 && !clipped(el))
						off.push({ el: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : ''), right: Math.round(r.right), text: (el.textContent || '').trim().slice(0, 40) });
				}
				off.sort((a, c) => c.right - a.right);
			}
			return { vw, sw, off: off.slice(0, 8) };
		});
	// 540 and 600: the side-panel widths where the dashboard's big numbers once collided (556 px of content in 540)
	for (const w of [320, 360, 390, 414, 540, 600, 768, 1024, 1280, 1440]) {
		const p = await open(b, w, 800, 'light', 'reduce');
		await tour(p);
		const closed = await measure(p);
		// open everything that can be opened and reveal the guess chart, then measure again
		await p.getByRole('button', { name: 'Skip and show the data' }).click();
		await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
		if (w >= 960)
			for (const i of [4, 7]) {
				await toStep(p, i, 200);
				await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
			}
		await p.locator('#dashboard .gb button.row').first().click();
		await p.mouse.move(2, 2);
		await p.waitForTimeout(300);
		const opened = await measure(p);
		for (const [label, m] of [['closed', closed], ['all details open', opened]]) {
			const ok = m.sw <= m.vw;
			if (!ok) failures++;
			log(`  ${String(w).padStart(4)} px, ${label}: scrollWidth ${m.sw} / viewport ${m.vw} ${ok ? 'ok' : 'OVERFLOW'}`);
			for (const o of m.off) log(`        ${o.el} right=${o.right} "${o.text}"`);
		}
		await p.context().close();
	}
}

// ------------------------------------------------------------------ story frame fit
async function fitSection(b) {
	head('3. Sticky story chart vs. viewport height (frame should fit in 100vh − 32px)');
	// FIT_VIEWPORTS=1366x625,1280x600 to try other sizes
	const sizes = (process.env.FIT_VIEWPORTS || '1366x657,1280x800,1440x789').split(',').map((v) => v.split('x').map(Number));
	for (const [w, h] of sizes) {
		const p = await open(b, w, h, 'light', 'reduce');
		await tour(p);
		log(`\n-- ${w}x${h}`);
		for (let i = 0; i < 9; i++) {
			await toStep(p, i, 500);
			const m = await p.evaluate(() => {
				const f = [...document.querySelectorAll('#story .graphic .frame')].at(-1);
				const g = document.querySelector('#story .graphic-inner');
				const r = f.getBoundingClientRect();
				const focusable = g.querySelectorAll('a[href], button:not([disabled]), summary, select, [tabindex]:not([tabindex="-1"])').length;
				return {
					title: f.querySelector('.chart-title').textContent.slice(0, 46),
					frameH: Math.round(r.height),
					top: Math.round(r.top),
					bottom: Math.round(r.bottom),
					vh: innerHeight,
					scrollable: g.scrollHeight > g.clientHeight + 1,
					hidden: g.scrollHeight - g.clientHeight,
					focusable
				};
			});
			const over = m.frameH - (m.vh - 32);
			// with the step box centred the chart should still be fully on screen; a negative top means
			// the sticky chart has already started to leave (the section ends too soon after the last step)
			const cut = m.top < 0 ? `; TOP CUT OFF by ${-m.top}px while this step is centred` : '';
			log(
				`  step ${i}: frame ${m.frameH}px, room ${m.vh - 32}px → ${over > 0 ? `DOES NOT FIT by ${over}px` : 'fits'}; inner scroll: ${m.scrollable ? `yes (${m.hidden}px hidden, ${m.focusable} focusable inside)` : 'no'}${cut}   "${m.title}…"`
			);
			if (SHOTS && over > 0) await p.screenshot({ path: `${SHOTS}/fit-${w}x${h}-step${i}.png` });
		}
		await p.context().close();
	}
}

// ------------------------------------------------------------------ text clipping / overlap
const TEXT_SCAN = ([scopeSel, mode]) => {
	const vw = document.documentElement.clientWidth;
	const out = [];
	const name = (t) => `"${t.textContent.trim().replace(/\s+/g, ' ').slice(0, 44)}"${t.getAttribute('class') ? ' .' + t.getAttribute('class').split(' ')[0] : ''}`;
	const scopes = [...document.querySelectorAll(scopeSel)];
	for (const scope of scopes) {
		for (const svg of scope.querySelectorAll('svg')) {
			const sr = svg.getBoundingClientRect();
			if (!sr.width || !sr.height) continue;
			const texts = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim() && t.getBoundingClientRect().width);
			const owner = (svg.closest('figure, .split, .ss, .lw, .gb, li, .panel') || svg.parentElement);
			const where = `${scopeSel.split(' ')[0]} ${owner.className && typeof owner.className === 'string' ? '.' + owner.className.split(' ')[0] : owner.tagName.toLowerCase()}`;
			for (const t of texts) {
				const r = t.getBoundingClientRect();
				// (a) outside its own svg (narrow screens: there is no spare room next to the chart)
				if (mode === 'narrow' && (r.left < sr.left - 2 || r.right > sr.right + 2))
					out.push(`${where}: text ${name(t)} leaves its svg by ${Math.round(Math.max(sr.left - r.left, r.right - sr.right))}px (text ${Math.round(r.left)}–${Math.round(r.right)}, svg ${Math.round(sr.left)}–${Math.round(sr.right)})`);
				// (b) past the screen edge
				if (r.right > vw + 0.5 || r.left < -0.5) out.push(`${where}: text ${name(t)} leaves the SCREEN (${Math.round(r.left)}–${Math.round(r.right)}, screen 0–${vw})`);
				// (c) cut off by a clipping ancestor (overflow other than visible)
				for (let a = svg.parentElement; a && a !== document.body; a = a.parentElement) {
					if (getComputedStyle(a).overflowX === 'visible') continue;
					const ar = a.getBoundingClientRect();
					if (r.right > ar.right + 1 || r.left < ar.left - 1) {
						out.push(`${where}: text ${name(t)} is CUT OFF by ${a.tagName.toLowerCase()}.${String(a.className).split(' ')[0]} (overflow ${getComputedStyle(a).overflowX}) by ${Math.round(Math.max(ar.left - r.left, r.right - ar.right))}px`);
						break;
					}
				}
			}
			// (d) labels on top of each other
			for (let i = 0; i < texts.length; i++)
				for (let j = i + 1; j < texts.length; j++) {
					const a = texts[i].getBoundingClientRect();
					const c = texts[j].getBoundingClientRect();
					const ox = Math.min(a.right, c.right) - Math.max(a.left, c.left);
					const oy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
					if (ox > 3 && oy > 4) out.push(`${where}: labels OVERLAP ${name(texts[i])} and ${name(texts[j])} by ${Math.round(ox)}×${Math.round(oy)}px`);
				}
			// (e) a label wider than the bar segment it sits in (it gets painted over by the next segment)
			for (const g of svg.querySelectorAll('g')) {
				if (g.children.length !== 2) continue; // a segment group is exactly one rect and its label
				const rect = g.querySelector(':scope > rect');
				const t = g.querySelector(':scope > text');
				if (!rect || !t || !t.textContent.trim()) continue;
				const rr = rect.getBoundingClientRect();
				const tr = t.getBoundingClientRect();
				if (rr.width && tr.right > rr.right + 0.5) out.push(`${where}: label ${name(t)} is ${Math.round(tr.right - rr.right)}px wider than its bar segment`);
			}
		}
		// HTML tick / value labels
		for (const el of scope.querySelectorAll('.tick, .val, .v, .reflab, .reflabel')) {
			if (el instanceof SVGElement) continue;
			const r = el.getBoundingClientRect();
			if (!r.width || !el.textContent.trim()) continue;
			const label = `${scopeSel.split(' ')[0]}: <${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}> "${el.textContent.trim().slice(0, 40)}"`;
			if (r.right > vw + 0.5 || r.left < -0.5) out.push(`${label} leaves the SCREEN (${Math.round(r.left)}–${Math.round(r.right)}, screen 0–${vw})`);
			for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
				if (getComputedStyle(a).overflowX === 'visible') continue;
				const ar = a.getBoundingClientRect();
				if (r.right > ar.right + 1 || r.left < ar.left - 1) {
					out.push(`${label} is CUT OFF by ${a.tagName.toLowerCase()}.${String(a.className).split(' ')[0]} by ${Math.round(Math.max(ar.left - r.left, r.right - ar.right))}px`);
					break;
				}
			}
		}
	}
	return out;
};
async function textSection(b) {
	head('4. Clipped, overlapping or off-screen labels');
	for (const [w, h] of [
		[1280, 800],
		[390, 844]
	]) {
		const mode = w < 960 ? 'narrow' : 'wide';
		log(`\n-- ${w}x${h}`);
		const p = await open(b, w, h, 'light', 'reduce');
		await tour(p);
		const seen = new Set();
		const report = (state, list) => {
			for (const l of list) {
				const k = state.replace(/step \d/, 'step') + l;
				if (seen.has(l)) continue;
				seen.add(l);
				log(`  [${state}] ${l}`);
			}
		};
		// guess chart: empty, drawn to a value close to the real one, revealed
		report('guess, empty', await p.evaluate(TEXT_SCAN, ['#guess', mode]));
		const box = await p.locator('#guess svg').boundingBox();
		await p.evaluate(() => document.querySelector('#guess svg').scrollIntoView({ block: 'center', behavior: 'instant' }));
		const b2 = await p.locator('#guess svg').boundingBox();
		const mr = w < 520 + 32 ? 16 : 118;
		const gx = (f) => b2.x + 44 + f * (b2.width - 44 - mr);
		const gy = (millions) => b2.y + 32 + (1 - millions / 12) * (b2.height - 32 - 38);
		await p.mouse.move(gx(0.03), gy(6.5));
		await p.mouse.down();
		for (let i = 1; i <= 24; i++) await p.mouse.move(gx(0.03 + (0.97 * i) / 24), gy(6.5 - (5.4 * i) / 24), { steps: 2 });
		await p.mouse.up();
		await p.waitForTimeout(200);
		report('guess, drawn (ends at ~1.1M)', await p.evaluate(TEXT_SCAN, ['#guess', mode]));
		await p.getByRole('button', { name: 'Show me the real line' }).click();
		await p.waitForTimeout(300);
		report('guess, revealed with the guess next to the real value', await p.evaluate(TEXT_SCAN, ['#guess', mode]));
		if (SHOTS) await p.screenshot({ path: `${SHOTS}/guess-revealed-${w}.png` });
		// story: every step
		if (mode === 'wide') {
			for (let i = 0; i < 9; i++) {
				await toStep(p, i, 350);
				report(`story step ${i}`, await p.evaluate(TEXT_SCAN, ['#story .graphic', mode]));
			}
		} else {
			report('story (inline charts)', await p.evaluate(TEXT_SCAN, ['#story .step', mode]));
			if (SHOTS)
				for (const i of [0, 1, 2, 5, 6, 7, 8]) {
					await p.evaluate((i) => document.querySelectorAll('#story .step .inline-chart')[i].scrollIntoView({ block: 'start', behavior: 'instant' }), i);
					await p.waitForTimeout(150);
					await p.screenshot({ path: `${SHOTS}/step${i}-${w}.png` });
				}
		}
		report('living', await p.evaluate(TEXT_SCAN, ['#living', mode]));
		for (const k of [1, 2, 3]) {
			await p.locator('#living .hh-btn').nth(k).click();
			await p.waitForTimeout(120);
			report(`living, household ${k + 1}`, await p.evaluate(TEXT_SCAN, ['#living', mode]));
		}
		// dashboard: default, then every tab with every bar pinned, in both measures, then a narrowed range
		await p.evaluate(() => document.querySelector('#dashboard').scrollIntoView({ block: 'start', behavior: 'instant' }));
		report('dashboard', await p.evaluate(TEXT_SCAN, ['#dashboard', mode]));
		const tabs = await p.locator('#dashboard .tab').count();
		for (let t = 0; t < tabs; t++) {
			await p.locator('#dashboard .tab').nth(t).click();
			const tabName = (await p.locator('#dashboard .tab').nth(t).innerText()).trim();
			const rows = await p.locator('#dashboard .gb button.row').count();
			for (let r = 0; r < rows; r++) {
				const row = p.locator('#dashboard .gb button.row').nth(r);
				await row.click();
				await p.mouse.move(2, 2);
				await p.waitForTimeout(60);
				const rowName = (await row.locator('.lab').innerText()).replace('✓', '').trim();
				report(`dashboard, ${tabName}, "${rowName}" pinned`, await p.evaluate(TEXT_SCAN, ['#dashboard', mode]));
				if (SHOTS && tabName === 'Industry' && r === 0) await p.screenshot({ path: `${SHOTS}/dash-pinned-${w}.png` });
			}
			await p.getByRole('button', { name: 'Share of those counted' }).click();
			await p.waitForTimeout(80);
			report(`dashboard, ${tabName}, share`, await p.evaluate(TEXT_SCAN, ['#dashboard', mode]));
			await p.getByRole('button', { name: '% of the group' }).click();
		}
		for (const preset of ['Before the raises (2003–06)', 'Raises (2007–10)', '$7.25 era (2010–24)']) {
			await p.getByRole('button', { name: preset }).click();
			await p.waitForTimeout(80);
			for (let t = 0; t < tabs; t++) {
				await p.locator('#dashboard .tab').nth(t).click();
				await p.waitForTimeout(60);
				report(`dashboard, ${preset}, tab ${t + 1}`, await p.evaluate(TEXT_SCAN, ['#dashboard', mode]));
			}
		}
		await p.locator('#dashboard .yr select').first().selectOption('1985');
		await p.locator('#dashboard .yr select').nth(1).selectOption('1995');
		await p.waitForTimeout(100);
		report('dashboard, 1985–1995 (no breakdowns)', await p.evaluate(TEXT_SCAN, ['#dashboard', mode]));
		report('takeaways', await p.evaluate(TEXT_SCAN, ['#conclusion', mode]));
		if (!seen.size) log('  nothing clipped, overlapping or off-screen');
		if (p.errs.length) log('  console errors: ' + p.errs.join(' | '));
		await p.context().close();
	}
}

// ------------------------------------------------------------------ keyboard
async function keyboardSection(b) {
	head('5. Keyboard');
	for (const scheme of ['light', 'dark']) {
		const p = await open(b, 1280, 800, scheme, 'reduce');
		await tour(p);
		const stops = [];
		for (let i = 0; i < 160; i++) {
			await p.keyboard.press('Tab');
			const s = await p.evaluate(() => {
				const el = document.activeElement;
				if (!el || el === document.body) return null;
				const cs = getComputedStyle(el);
				const r = el.getBoundingClientRect();
				// colour behind the outline: nearest ancestor with a non-transparent background colour
				let bg = 'rgb(255, 255, 255)';
				for (let a = el.parentElement; a; a = a.parentElement) {
					const c = getComputedStyle(a).backgroundColor;
					if (c && !/rgba?\(0, 0, 0, 0\)|transparent/.test(c)) {
						bg = c;
						break;
					}
				}
				return {
					key: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.getAttribute('class') ? '.' + el.getAttribute('class').trim().split(/\s+/)[0] : ''),
					role: el.getAttribute('role') || '',
					text: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 38),
					section: el.closest('header, section')?.id || el.closest('header') ? (el.closest('section')?.id || 'hero') : '',
					outlineStyle: cs.outlineStyle,
					outlineWidth: cs.outlineWidth,
					outlineColor: cs.outlineColor,
					boxShadow: cs.boxShadow,
					bg,
					onscreen: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
					size: `${Math.round(r.width)}×${Math.round(r.height)}`
				};
			});
			if (!s) break;
			if (stops.length && s.key === stops[0].key && s.text === stops[0].text) break;
			stops.push(s);
		}
		log(`\n-- ${scheme}: ${stops.length} tab stops; first = ${stops[0]?.key} "${stops[0]?.text}" ${stops[0]?.key.startsWith('a.skip') ? '(skip link, ok)' : '(NOT the skip link)'}`);
		if (scheme === 'light') log('  order: ' + stops.map((s) => `${s.key}${s.role ? '[' + s.role + ']' : ''}`).join(' → '));
		const rgb = (c) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
		let bad = 0;
		for (const s of stops) {
			const none = (s.outlineStyle === 'none' || parseFloat(s.outlineWidth) === 0) && s.boxShadow === 'none';
			const cr = contrast(rgb(s.outlineColor), rgb(s.bg));
			if (none) {
				bad++;
				log(`  NO VISIBLE FOCUS: ${s.key} "${s.text}"`);
			} else if (s.boxShadow === 'none' && cr < 3) {
				bad++;
				log(`  LOW-CONTRAST FOCUS RING (${cr.toFixed(2)}:1, needs 3:1): ${s.key} "${s.text}" outline ${s.outlineColor} on ${s.bg}`);
			}
			if (!s.onscreen) log(`  focused element is off-screen (page did not scroll to it): ${s.key} "${s.text}"`);
		}
		if (!bad) log('  every tab stop has a visible focus indicator with at least 3:1 contrast');
		const guessInfo = await p.evaluate(() => {
			const btns = [...document.querySelectorAll('#guess button')].map((b) => `${b.textContent.trim()}${b.disabled ? ' (disabled until a line is drawn)' : ''}`);
			return `svg focusable: ${document.querySelector('#guess svg').hasAttribute('tabindex')}; buttons: ${btns.join(', ')}`;
		});
		// second pass: controls that only exist after interaction (data-table summary, Draw again, Clear, Show 2003–2024, source links)
		{
			await toStep(p, 4, 300);
			await p.getByRole('button', { name: 'Skip and show the data' }).click();
			await p.locator('#dashboard .gb button.row').first().click();
			await p.locator('#methods summary').click();
			await p.mouse.move(2, 2);
			// start again from the top of the document
			await p.evaluate(() => document.querySelector('a.skip').focus());
			const known = new Set(stops.map((s) => s.key + '|' + s.text));
			const extra = [];
			for (let i = 0; i < 200; i++) {
				await p.keyboard.press('Tab');
				const s = await p.evaluate(() => {
					const el = document.activeElement;
					if (!el || el === document.body) return null;
					const cs = getComputedStyle(el);
					return {
						key: el.tagName.toLowerCase() + (el.getAttribute('class') ? '.' + el.getAttribute('class').trim().split(/\s+/)[0] : ''),
						text: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 38),
						none: (cs.outlineStyle === 'none' || parseFloat(cs.outlineWidth) === 0) && cs.boxShadow === 'none'
					};
				});
				if (!s) break;
				if (extra.length && s.key === extra[0].key && s.text === extra[0].text) break;
				extra.push(s);
			}
			const fresh = extra.filter((s) => !known.has(s.key + '|' + s.text));
			const noFocus = extra.filter((s) => s.none);
			log(`  after interaction: ${extra.length} tab stops, ${fresh.length} new (${[...new Set(fresh.map((s) => s.key))].join(', ')}); without a visible focus indicator: ${noFocus.length ? noFocus.map((s) => `${s.key} "${s.text}"`).join('; ') : 'none'}`);
			// the data-table toggle inside the sticky chart: reach it by Tab from the chart title
			await toStep(p, 4, 300);
			await p.locator('#story .graphic .chart-title').click();
			await p.keyboard.press('Tab');
			const dt = await p.evaluate(() => {
				const el = document.activeElement;
				const cs = getComputedStyle(el);
				return { tag: el.tagName.toLowerCase(), text: el.textContent.trim().slice(0, 30), ring: !((cs.outlineStyle === 'none' || parseFloat(cs.outlineWidth) === 0) && cs.boxShadow === 'none') };
			});
			await p.keyboard.press('Enter');
			const dtOpen = await p.evaluate(() => document.activeElement?.parentElement?.open === true);
			log(`  sticky chart, step 4: Tab from the chart title lands on <${dt.tag}> "${dt.text}" (focus ring: ${dt.ring}); Enter opens the table: ${dtOpen}`);
			await p.keyboard.press('Enter');
			await p.locator('#methods summary').click(); // close again for the checks below
			await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
		}
		if (scheme === 'light') {
			// summary toggles with Enter
			await p.locator('#methods summary').focus();
			const before = await p.evaluate(() => document.querySelector('#methods details').open);
			await p.keyboard.press('Enter');
			const mid = await p.evaluate(() => document.querySelector('#methods details').open);
			await p.keyboard.press('Enter');
			const after = await p.evaluate(() => document.querySelector('#methods details').open);
			log(`  #methods summary with Enter: ${before} → ${mid} → ${after} ${!before && mid && !after ? '(toggles, ok)' : '(PROBLEM)'}`);
			// following the nav link opens it
			await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
			await p.locator('#conclusion a[href="#methods"]').focus();
			await p.keyboard.press('Enter');
			await p.waitForTimeout(200);
			log(`  "How we measured this" link with Enter opens the section: ${await p.evaluate(() => document.querySelector('#methods details').open)}`);
			// radios and tabs
			const has = (sel) => stops.filter((s) => s.key.startsWith(sel)).length;
			log(`  household buttons reachable by Tab: ${has('button.hh-btn')} of ${await p.locator('#living .hh-btn').count()}; dashboard tabs reachable by Tab: ${has('button.tab')} of ${await p.locator('#dashboard .tab').count()}`);
			await p.locator('#living .hh-btn').first().focus();
			await p.keyboard.press('ArrowRight');
			const arrowRadio = await p.evaluate(() => [...document.querySelectorAll('#living .hh-btn')].indexOf(document.activeElement));
			await p.locator('#living .hh-btn').nth(1).focus();
			await p.keyboard.press('Space');
			const spaceRadio = await p.evaluate(() => {
				const el = document.querySelectorAll('#living .hh-btn')[1];
				return el.getAttribute('aria-checked') ?? el.getAttribute('aria-pressed');
			});
			await p.locator('#dashboard .tab').first().focus();
			await p.keyboard.press('ArrowRight');
			const arrowTab = await p.evaluate(() => [...document.querySelectorAll('#dashboard .tab')].indexOf(document.activeElement));
			await p.locator('#dashboard .tab').nth(2).focus();
			await p.keyboard.press('Enter');
			const enterTab = await p.evaluate(() => {
				const el = document.querySelectorAll('#dashboard .tab')[2];
				return el.getAttribute('aria-selected') ?? el.getAttribute('aria-pressed');
			});
			// Two valid patterns: (1) role=radio / role=tab, which promise arrow-key navigation (and a tabpanel
			// for tabs); (2) plain toggle buttons with aria-pressed in a role=group, which promise only Tab + Enter/Space.
			const pat = await p.evaluate(() => ({
				radioRole: document.querySelectorAll('#living [role=radio]').length,
				tabRole: document.querySelectorAll('#dashboard [role=tab]').length,
				controls: document.querySelectorAll('#dashboard [role=tab][aria-controls]').length,
				panels: document.querySelectorAll('#dashboard [role=tabpanel]').length
			}));
			log(`  household selector: ${pat.radioRole ? 'role=radio' : 'toggle buttons (aria-pressed)'}; Space selects: ${spaceRadio === 'true'}; ArrowRight moves to the next one: ${arrowRadio === 1}` + (pat.radioRole && arrowRadio !== 1 ? '  → role=radio promises arrow keys (ARIA practice); not an axe violation' : ''));
			log(`  breakdown switch: ${pat.tabRole ? 'role=tab' : 'toggle buttons (aria-pressed)'}; Enter selects: ${enterTab === 'true'}; ArrowRight moves to the next one: ${arrowTab === 1}` + (pat.tabRole ? `; aria-controls on ${pat.controls} of ${pat.tabRole} tabs, ${pat.panels} tabpanel(s)` + (arrowTab !== 1 || !pat.panels ? '  → role=tab promises arrow keys and a tabpanel (ARIA practice); not an axe violation' : '') : ''));
			// guess chart: the drawing itself is pointer-only, so it needs a keyboard alternative
			log('  guess chart at load: ' + guessInfo);
		}
		if (p.errs.length) log('  console errors: ' + p.errs.join(' | '));
		await p.context().close();
	}
}

// ------------------------------------------------------------------ contrast
const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
function contrast(a, c) {
	const [hi, lo] = [lum(a), lum(c)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}
async function contrastSection(b) {
	head('6. Contrast of colour pairs axe cannot measure (SVG text, text on fills, hero)');
	for (const scheme of ['light', 'dark']) {
		const p = await open(b, 1280, 800, scheme, 'reduce');
		const c = await p.evaluate(() => {
			const probe = document.createElement('span');
			document.body.appendChild(probe);
			const get = (v) => {
				probe.style.color = v.startsWith('--') ? `var(${v})` : v;
				return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number);
			};
			const names = ['--fed', '--fed-soft', '--fed-deep', '--ma', '--ref', '--ref-2', '--ref-3', '--on-ref-2', '--on-fed', '--on-ma', '--ink', '--ink-2', '--muted', '--page', '--page-2', '--surface', '--surface-2', '--hero-bg', '--hero-ink', '--hero-ink-2', '--hero-accent', '--hero-accent-2', '--accent-btn', '--trace', '--link', '--warn-bg', '--warn-ink', '--grid', '--axis', '--focus'];
			const out = Object.fromEntries(names.map((n) => [n, get(n)]));
			for (const h of ['#ffffff', '#0b0b0b']) out[h] = get(h);
			// the hero's glow (night: blue; day, the light theme: the sun), with its alpha
			probe.style.color = 'var(--hero-glow)';
			const g = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number);
			out.glow = [g.slice(0, 3), g[3] ?? 1];
			probe.remove();
			// font sizes actually used, for the size thresholds
			const fs = (sel) => {
				const el = document.querySelector(sel);
				if (!el) return 'n/a';
				const s = getComputedStyle(el);
				return `${parseFloat(s.fontSize).toFixed(1)}px/${s.fontWeight}`;
			};
			out.sizes = { h1: fs('.hero h1'), h1span: fs('.hero h1 span'), lede: fs('.hero .lede'), eyebrow: fs('.hero .eyebrow'), caption: fs('.hero figcaption'), key: fs('.hero .key'), cue: fs('.hero .cue'), axis: fs('.axis text'), axisTitle: fs('.axis-title'), htick: fs('.haxis .tick') };
			return out;
		});
		// worst-case hero background: the glow at its strongest on top of --hero-bg (night: 28% of a
		// blue; day: half of the sun's yellow)
		const glow = c['--hero-bg'].map((v, i) => Math.round((1 - c.glow[1]) * v + c.glow[1] * c.glow[0][i]));
		const hex = (a) => '#' + a.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
		log(`\n-- ${scheme}   (sizes: ${Object.entries(c.sizes).map(([k, v]) => `${k} ${v}`).join(', ')})`);
		const rows = [
			// [text, background, where it is used, required ratio]
			['--on-fed', '--fed', 'SVG: % label in the blue stacked-bar segment (12px bold)', 4.5],
			['--on-fed', '--fed', 'HTML: "$2.13" in the tipped-wage bar (TippedWage), budget pieces in Living (12–14px semibold)', 4.5],
			['--on-ref-2', '--ref-2', 'SVG: label in the dark-gray stacked segment (12px)', 4.5],
			['--ink', '--ref', 'SVG: label in the mid-gray stacked segment; "Taxes" piece in Living (12px)', 4.5],
			['--ink', '--ref-3', 'SVG: label in the light-gray stacked segment (12px)', 4.5],
			['--muted', '--page', 'axis tick labels, SVG and HTML (11–12px)', 4.5],
			['--muted', '--page-2', 'axis tick labels inside the Living band (11px)', 4.5],
			['--ink-2', '--page', 'axis titles (11.5px semibold), notes, legends', 4.5],
			['--ink-2', '--page-2', 'axis titles and notes inside the Living band', 4.5],
			['--hero-ink', '--hero-bg', 'hero and closing band: h1 line 1, the picture caption (15px)', 4.5],
			['--hero-ink-2', '--hero-bg', 'hero and closing band: the two questions, the closing sentence (18–22px regular)', 4.5],
			['--hero-accent-2', '--hero-bg', 'hero: eyebrow (12px bold)', 4.5],
			['--hero-accent', '--hero-bg', 'hero: h1 line 2, "1 in 7" and the key "shown in blue" (15px semibold)', 4.5],
			['--hero-ink', glow, 'hero text over the brightest part of the glow', 4.5],
			['--hero-ink-2', glow, 'hero questions over the brightest part of the glow', 4.5],
			['--hero-accent-2', glow, 'hero eyebrow over the brightest part of the glow', 4.5],
			['--hero-accent', glow, 'hero blue text (h1 line 2, "1 in 7", the key) over the brightest part of the glow', 4.5],
			// extras found while auditing: other text-on-fill pairs and small coloured text
			['--on-ma', '--ma', 'extra, HTML: "$31,200" in the orange earned bar in Living (12px semibold)', 4.5],
			['#ffffff', '--accent-btn', 'extra: "Show me the real line" button', 4.5],
			['--hero-bg', '--hero-ink', 'extra: "Start with a guess" button', 4.5],
			['--fed-deep', '--page', 'extra: eyebrows (12px bold), KPI numbers, "Real:" label', 4.5],
			['--fed-deep', '--page-2', 'extra: eyebrow and big numbers in the Living band', 4.5],
			['--link', '--page', 'extra: links', 4.5],
			['--warn-ink', '--warn-bg', 'extra: badges', 4.5],
			['--ink', '--fed-soft', 'extra: highlighted numbers (.num), tip-credit hatch', 4.5],
			// non-text: marks against the surface they sit on (3:1 unless a label or table carries the value)
			['--fed', '--page', 'graphics: blue line / bars on the page', 3],
			['--ma', '--page', 'graphics: Massachusetts line', 3],
			['--trace', '--page', 'graphics: traced group line', 3],
			['--ref', '--page', 'graphics: gray comparison lines and segments', 3],
			['--ref-2', '--page', 'graphics: dark-gray segment', 3],
			['--ref-3', '--page', 'graphics: light-gray segment / gauge track', 3],
			['--fed', '--page', 'graphics: outline of the "offered, not enrolled" benefit figures', 3]
		];
		for (const [fg, bg, where, need] of rows) {
			const a = Array.isArray(fg) ? fg : c[fg];
			const bgc = Array.isArray(bg) ? bg : c[bg];
			const r = contrast(a, bgc);
			const fgName = Array.isArray(fg) ? hex(fg) : fg.startsWith('--') ? `${fg} ${hex(a)}` : fg;
			const bgName = Array.isArray(bg) ? `glow ${hex(bg)}` : `${bg} ${hex(bgc)}`;
			// marks (not text) are advisory: every value is also written next to the mark or in a table
			const verdict = r >= need ? 'ok  ' : where.startsWith('graphics') ? 'low ' : 'FAIL';
			log(`  ${r.toFixed(2).padStart(5)}:1  ${verdict} (needs ${need}:1)  ${fgName} on ${bgName} — ${where}`);
		}
		// what would pass on the two fills that carry text
		for (const fill of ['--fed', '--ma']) {
			const opts = ['#ffffff', '#0b0b0b', '#000000'].map((t) => `${t} ${contrast(t === '#ffffff' ? [255, 255, 255] : t === '#000000' ? [0, 0, 0] : [11, 11, 11], c[fill]).toFixed(2)}`);
			log(`  text options on ${fill} ${hex(c[fill])}: ${opts.join(', ')}`);
		}
		log(`  white on --fed-deep ${hex(c['--fed-deep'])}: ${contrast([255, 255, 255], c['--fed-deep']).toFixed(2)}; #0b0b0b on --fed-deep: ${contrast([11, 11, 11], c['--fed-deep']).toFixed(2)}`);
		await p.context().close();
	}
}

(async () => {
	if (!fs.existsSync(FILE)) {
		console.error('No such file: ' + FILE);
		process.exit(2);
	}
	if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
	log('Auditing ' + FILE + (EXTRA_CSS ? `\n(with extra CSS from ${process.env.EXTRA_CSS})` : ''));
	const b = await chromium.launch();
	try {
		if (ONLY.includes('axe')) await axeSection(b);
		if (ONLY.includes('overflow')) await overflowSection(b);
		if (ONLY.includes('fit')) await fitSection(b);
		if (ONLY.includes('text')) await textSection(b);
		if (ONLY.includes('keyboard')) await keyboardSection(b);
		if (ONLY.includes('contrast')) await contrastSection(b);
	} finally {
		await b.close();
	}
	// forced colors, live regions, focus under the bar, reflow/200% text, touch targets
	if (ONLY.includes('extra')) {
		log('\n=== 7. Checks axe cannot make (tests/a11y-extra.cjs) ===');
		const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'a11y-extra.cjs'), FILE], { stdio: 'inherit' });
		if (r.status !== 0) failures++;
	}
	log(`\n${failures ? `FAILED: ${failures} axe violation(s), overflow(s) or failed extra check run(s)` : 'OK: no axe violations, no horizontal overflow, extra checks pass'}`);
	process.exit(failures ? 1 : 0);
})();
