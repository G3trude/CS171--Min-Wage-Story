// Accessibility checks axe-core cannot make (Playwright). Run on its own or from tests/a11y.cjs.
//   node tests/a11y-extra.cjs [path/to/index.html]
//   1. forced colors (Windows high contrast): every data mark stays visible
//   2. live regions: the tooltip is not live; one live region in the dashboard (.answer);
//      Part 6's .readout is debounced; nothing in the story announces while scrolling
//   3. focus not obscured: a focused element is never hidden under the fixed chapter bar
//   4. reflow and text size: 320x200 (400% zoom), 200% text at 1280 and at 390 (no sideways
//      scroll) keep every chapter link reachable
//   5. touch: on a coarse pointer, small buttons, chips, tabs and selects are at least 44 px tall
//   6. the guess after "Show me the real line" (390x844): focus moves into .result, the chart
//      lets the page scroll on touch (touch-action auto or pan-y); no <output> elements and at
//      most 2 live regions on the page
//   7. the Chapters menu (390x844): after choosing a part, focus is inside that part
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const FILE = path.resolve(process.argv[2] || path.join(__dirname, '..', 'build-single', 'index.html'));
const URL = 'file://' + FILE;
let passed = 0;
const failed = [];
const check = (name, ok, detail) => {
	if (ok) passed++, console.log('PASS ', name);
	else failed.push(name), console.log('FAIL ', name, detail === undefined ? '' : '-> ' + JSON.stringify(detail).slice(0, 600));
};
const NO_SMOOTH = 'html { scroll-behavior: auto !important; }';
async function open(b, opts, css = NO_SMOOTH) {
	const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, ...opts });
	const p = await ctx.newPage();
	await p.goto(URL, { waitUntil: 'load' });
	// the dashboard and Part 6's tools are folded at load; these checks cover their content too, so open them
	await p.evaluate(() => ['#dashboard details', '#living details.try-more'].forEach((q) => { const d = document.querySelector(q); if (d) d.open = true; }));
	if (css) await p.addStyleTag({ content: css });
	await p.waitForTimeout(400);
	return { ctx, p };
}
async function walk(p) {
	const h = await p.evaluate(() => document.documentElement.scrollHeight);
	const vh = await p.evaluate(() => innerHeight);
	for (let y = 0; y < h; y += Math.max(300, vh * 0.8)) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(60); }
	await p.waitForTimeout(500);
}
(async () => {
	if (!fs.existsSync(FILE)) { console.error('Not found: ' + FILE); process.exit(2); }
	console.log('Testing ' + FILE);
	const b = await chromium.launch();

	console.log('\n# 1. Forced colors: data marks stay visible');
	for (const scheme of ['dark', 'light']) {
		const { ctx, p } = await open(b, { forcedColors: 'active', colorScheme: scheme });
		await walk(p);
		const r = await p.evaluate(() => {
			const bgOf = (e) => { for (let a = e.parentElement; a; a = a.parentElement) { const c = getComputedStyle(a).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') return c; } return getComputedStyle(document.body).backgroundColor; };
			const marks = [...document.querySelectorAll('[data-mark]')].filter((e) => e.getClientRects().length);
			const gone = [];
			for (const e of marks) {
				const cs = getComputedStyle(e);
				const isSvg = e instanceof SVGElement;
				const paint = isSvg ? (cs.fill !== 'none' ? cs.fill : cs.stroke) : cs.backgroundColor;
				const outline = !isSvg && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
				const border = !isSvg && parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none';
				if (!outline && !border && (paint === 'rgba(0, 0, 0, 0)' || paint === 'none' || paint === bgOf(e))) gone.push(`${e.tagName.toLowerCase()}.${(e.getAttribute('class') || '').split(' ')[0]} in #${e.closest('section,header,footer')?.id}`);
			}
			// HTML marks that should carry data-mark (known selectors)
			const known = ['#dashboard .gb .bar', '#living .piece', '#living .blk', '#conclusion .waffle span', '#conclusion .sbar i', '#conclusion .gtrack i', '#story .split .piece'];
			const untagged = known.flatMap((s) => [...document.querySelectorAll(s)].filter((e) => !e.hasAttribute('data-mark') && !e.closest('[data-mark]')).map(() => s));
			return { marks: marks.length, gone: gone.slice(0, 12), goneCount: gone.length, untagged: [...new Set(untagged)] };
		});
		check(`forced colors (${scheme}): data marks are tagged [data-mark] (${r.marks} found)`, r.marks >= 30 && r.untagged.length === 0, { marks: r.marks, untagged: r.untagged });
		check(`forced colors (${scheme}): no data mark paints the same as its background`, r.goneCount === 0, r);
		await ctx.close();
	}

	console.log('\n# 2. Live regions');
	{
		const { ctx, p } = await open(b, {});
		const regions = await p.evaluate(() => [...document.querySelectorAll('[aria-live]:not([aria-live="off"]),[role=status],[role=alert],[role=log]')].map((e) => ({ cls: (e.getAttribute('class') || '').split(' ')[0], live: e.getAttribute('aria-live') || e.getAttribute('role'), hidden: e.closest('[aria-hidden="true"]') != null, sec: e.closest('section,header,footer,main')?.id || e.parentElement?.tagName })));
		const tip = await p.evaluate(() => { const t = document.querySelector('.tooltip'); return t ? { live: t.getAttribute('aria-live'), role: t.getAttribute('role'), hidden: t.getAttribute('aria-hidden') } : null; });
		check('the chart tooltip is not a live region (aria-hidden, no role=status/aria-live)', tip != null && tip.hidden === 'true' && !tip.role && (!tip.live || tip.live === 'off'), tip);
		const dash = regions.filter((r) => r.sec === 'dashboard' && !r.hidden);
		check('the dashboard has exactly one live region, the .answer sentence', dash.length === 1 && dash[0].cls === 'answer', dash);
		const story = regions.filter((r) => r.sec === 'story' && !r.hidden);
		check('nothing in the story is a live region', story.length === 0, story);
		// Part 6: five quick slider steps announce at most twice
		const hasSlider = await p.evaluate(() => !!document.querySelector('#wage-try'));
		if (hasSlider) {
			await p.evaluate(() => {
				document.querySelector('#wage-try').scrollIntoView({ block: 'center' });
				window.__ann = 0;
				document.querySelectorAll('#living [aria-live]:not([aria-live="off"]), #living [role=status]').forEach((r) => new MutationObserver(() => window.__ann++).observe(r, { childList: true, subtree: true, characterData: true }));
			});
			await p.focus('#wage-try');
			for (let i = 0; i < 5; i++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(80); }
			await p.waitForTimeout(1200);
			const ann = await p.evaluate(() => ({ n: window.__ann, regions: document.querySelectorAll('#living [aria-live]:not([aria-live="off"]), #living [role=status]').length, readout: document.querySelector('#living .readout')?.textContent.replace(/\s+/g, ' ').trim() }));
			check('Part 6: five quick slider steps cause at most 2 live updates (debounced .readout)', ann.n <= 2 && ann.regions <= 1, ann);
		} else check('Part 6: the wage slider #wage-try exists', false);
		await ctx.close();
	}

	console.log('\n# 3. Focus is never hidden under the chapter bar');
	{
		const { ctx, p } = await open(b, {});
		const bad = [];
		let stops = 0;
		for (let i = 0; i < 110; i++) {
			await p.keyboard.press('Tab');
			await p.waitForTimeout(25);
			const s = await p.evaluate(() => {
				const e = document.activeElement;
				if (!e || e === document.body) return null;
				const nav = document.querySelector('nav.chapnav');
				const nb = nav && nav.classList.contains('visible') ? nav.getBoundingClientRect().bottom : 0;
				const r = e.getBoundingClientRect();
				return { t: `${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30)}"`, inNav: !!(nav && nav.contains(e)), top: Math.round(r.top), bottom: Math.round(r.bottom), nb: Math.round(nb), vh: innerHeight };
			});
			if (!s) continue;
			stops++;
			if (!s.inNav && (s.bottom <= s.nb + 1 || (s.top < s.nb - 2 && s.bottom - s.nb < 24))) bad.push(s);
		}
		check(`no focused element hidden under the chapter bar (${stops} tab stops)`, bad.length === 0, bad.slice(0, 6));
		await ctx.close();
	}

	console.log('\n# 4. Reflow (320x200) and 200% text');
	const BIG = NO_SMOOTH + ' html { font-size: 200% !important; }';
	for (const [name, vp, css] of [['320x200 (400% zoom)', { width: 320, height: 200 }, NO_SMOOTH], ['1280x800, 200% text', { width: 1280, height: 800 }, BIG], ['390x844, 200% text', { width: 390, height: 844 }, BIG]]) {
		const { ctx, p } = await open(b, { viewport: vp }, css);
		await walk(p);
		await p.evaluate(() => document.getElementById('living').scrollIntoView({ block: 'start' }));
		await p.waitForTimeout(500);
		const r = await p.evaluate(() => {
			const vw = document.documentElement.clientWidth;
			const nav = document.querySelector('nav.chapnav');
			const links = nav ? [...nav.querySelectorAll('.list a')] : [];
			const listShown = links.some((a) => a.getClientRects().length && getComputedStyle(a).visibility !== 'hidden');
			const cut = links.filter((a) => { const q = a.getBoundingClientRect(); return a.getClientRects().length && getComputedStyle(a).visibility !== 'hidden' && (q.right > vw + 1 || q.left < -1); }).map((a) => a.textContent.trim());
			const menu = nav ? [...nav.querySelectorAll('button')].find((x) => /chapters/i.test(x.textContent) && x.getClientRects().length) : null;
			return { scrollWidth: document.documentElement.scrollWidth, vw, cut, listShown, menu: !!menu, navShare: nav ? +(nav.getBoundingClientRect().height / innerHeight).toFixed(2) : 0 };
		});
		check(`${name}: no horizontal page scroll`, r.scrollWidth <= r.vw, r);
		check(`${name}: every chapter link is reachable (whole list on screen, or the Chapters menu instead)`, r.cut.length === 0 && (r.listShown || r.menu), r);
		await ctx.close();
	}

	console.log('\n# 5. Touch targets on a coarse pointer (390x844)');
	{
		const { ctx, p } = await open(b, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
		await walk(p);
		const r = await p.evaluate(() => {
			const coarse = matchMedia('(pointer: coarse)').matches;
			const els = [...document.querySelectorAll('.btn.small, .chip, .tab, select, .q, .hh-btn, nav.chapnav button')].filter((e) => e.getClientRects().length);
			const small = els.filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => `${e.tagName.toLowerCase()}.${(e.getAttribute('class') || '').split(' ')[0]} "${e.textContent.replace(/\s+/g, ' ').trim().slice(0, 24)}" ${Math.round(e.getBoundingClientRect().height)}px`);
			return { coarse, count: els.length, small: small.slice(0, 12), smallCount: small.length };
		});
		check(`coarse pointer: buttons, chips, tabs and selects are at least 44 px tall (${r.count} checked)`, r.coarse && r.smallCount === 0, r);
		await ctx.close();
	}

	console.log('\n# 6. The guess after the reveal (390x844): focus, touch, live regions');
	{
		const { ctx, p } = await open(b, { viewport: { width: 390, height: 844 } });
		await p.evaluate(() => document.querySelector('#guess svg').scrollIntoView({ block: 'center', behavior: 'instant' }));
		await p.waitForTimeout(300);
		const bx = await p.locator('#guess svg').first().boundingBox();
		const gx = (f) => bx.x + 44 + f * (bx.width - 44 - (bx.width < 520 ? 16 : 118));
		const gy = (f) => bx.y + 32 + f * (bx.height - 32 - 38);
		await p.mouse.move(gx(0.01), gy(0.45));
		await p.mouse.down();
		for (let i = 1; i <= 24; i++) await p.mouse.move(gx(Math.min(1, 0.01 + i / 23)), gy(0.45 - 0.006 * i), { steps: 2 });
		await p.mouse.up();
		await p.getByRole('button', { name: 'Show me the real line' }).focus();
		await p.keyboard.press('Enter'); // keyboard users: focus must not drop to the page body
		await p.waitForTimeout(700);
		const r = await p.evaluate(() => {
			const a = document.activeElement;
			const svg = document.querySelector('#guess svg');
			// the effective touch-action is set by the svg and every ancestor: none may block vertical panning
			const chain = [];
			for (let e = svg; e && e !== document.documentElement; e = e.parentElement) chain.push(getComputedStyle(e).touchAction);
			return {
				focus: a === document.body ? 'body' : `${a.tagName.toLowerCase()}.${(a.getAttribute('class') || '').split(' ')[0]}`,
				inResult: !!a.closest?.('#guess .result'),
				touch: chain,
				outputs: document.querySelectorAll('output').length,
				live: [...document.querySelectorAll('[aria-live]:not([aria-live="off"]),[role=status],[role=alert],[role=log],output')].map((e) => `${e.tagName.toLowerCase()}.${(e.getAttribute('class') || '').split(' ')[0]} in #${e.closest('section,header,footer')?.id}`)
			};
		});
		check('guess: after "Show me the real line" (Enter), focus is inside the result (#guess .result)', r.inResult, r.focus);
		check('guess: once revealed, the chart lets the page scroll on touch (touch-action auto or pan-y on the svg and its ancestors)', r.touch.length > 0 && r.touch.every((t) => /^(auto|manipulation)$|pan-y/.test(t)), r.touch);
		check('no <output> elements (each one is a live region)', r.outputs === 0, r.outputs);
		check('at most 2 live regions on the page (the dashboard answer and Part 6)', r.live.length <= 2, r.live);
		await ctx.close();
	}

	console.log('\n# 7. Chapters menu (390x844): focus follows the jump');
	{
		const { ctx, p } = await open(b, { viewport: { width: 390, height: 844 } });
		await p.evaluate(() => document.querySelector('#guess').scrollIntoView({ block: 'start', behavior: 'instant' }));
		await p.waitForTimeout(500);
		await p.locator('nav.chapnav button', { hasText: 'Chapters' }).click();
		await p.waitForTimeout(250);
		await p.locator('#chapter-menu a', { hasText: 'Where they work' }).click();
		await p.waitForTimeout(1500);
		const r = await p.evaluate(() => {
			const a = document.activeElement;
			return { focus: a === document.body ? 'body' : `${a.tagName.toLowerCase()}${a.id ? '#' + a.id : ''}.${(a.getAttribute('class') || '').split(' ')[0]}`, part: a.closest?.('[data-part]')?.getAttribute('data-part') ?? null };
		});
		check('Chapters menu: after choosing "Where they work" (Part 4), focus is inside Part 4', r.part === '4', r);
		await ctx.close();
	}
	await b.close();
	console.log(`\n${passed} passed, ${failed.length} failed.`);
	if (failed.length) console.log('Failed checks:\n  - ' + failed.join('\n  - '));
	process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('The run itself crashed:', e); process.exit(1); });
