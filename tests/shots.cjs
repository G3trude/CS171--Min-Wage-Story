// Screenshot tour of the single-file build (visual check). Usage:
//   node tests/shots.cjs [path/to/index.html] [outDir] [width] [height] [scheme]
const { chromium } = require('playwright');
const path = require('path');
const file = path.resolve(process.argv[2] || 'build-single/index.html');
const OUT = process.argv[3] || '.';
const W = +(process.argv[4] || 1280);
const H = +(process.argv[5] || 800);
const scheme = process.argv[6] || 'light';

(async () => {
	const b = await chromium.launch();
	const p = await b.newPage({ viewport: { width: W, height: H }, colorScheme: scheme });
	const errs = [];
	p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); });
	p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
	await p.goto('file://' + file, { waitUntil: 'networkidle' });
	await p.waitForTimeout(600);
	const tag = `${W}-${scheme}`;
	const shot = (n) => p.screenshot({ path: `${OUT}/${tag}-${n}.png` });
	await shot('00-hero');
	// guess section
	await p.locator('#guess').scrollIntoViewIfNeeded();
	await p.evaluate(() => document.querySelector('#guess').scrollIntoView({ block: 'start', behavior: 'instant' }));
	await p.waitForTimeout(400);
	await shot('01-guess-empty');
	const svg = p.locator('#guess svg');
	const box = await svg.boundingBox();
	const gx = (f) => box.x + 44 + f * (box.width - 44 - (W < 560 ? 16 : 118));
	const gy = (f) => box.y + 32 + f * (box.height - 32 - 38);
	await p.mouse.move(gx(0.02), gy(0.45));
	await p.mouse.down();
	for (let i = 1; i <= 20; i++) await p.mouse.move(gx(0.02 + (0.98 * i) / 20), gy(0.45 + 0.1 * Math.sin(i / 3) - 0.012 * i), { steps: 2 });
	await p.mouse.up();
	await p.waitForTimeout(300);
	await shot('02-guess-drawn');
	await p.getByRole('button', { name: 'Show me the real line' }).click();
	await p.waitForTimeout(2400);
	await shot('03-guess-revealed');
	// story steps
	const n = await p.locator('#story .step').count();
	for (let i = 0; i < n; i++) {
		await p.evaluate((i) => document.querySelectorAll('#story .step')[i].scrollIntoView({ block: 'center', behavior: 'instant' }), i);
		await p.waitForTimeout(1900);
		await shot(`1${i}-step`);
	}
	for (const [id, name] of [['living', '20-living'], ['dashboard', '21-dashboard'], ['conclusion', '22-takeaways'], ['methods', '23-methods-closed']]) {
		await p.evaluate((id) => document.getElementById(id).scrollIntoView({ block: 'start', behavior: 'instant' }), id);
		await p.waitForTimeout(700);
		await shot(name);
	}
	// dashboard with a narrowed range and a pinned group (the dashboard is a dropdown: open it first)
	await p.evaluate(() => {
		const d = document.querySelector('#dashboard details');
		if (d && !d.open) d.open = true;
		document.getElementById('dashboard').scrollIntoView({ block: 'start', behavior: 'instant' });
	});
	await p.waitForFunction(() => !!document.querySelector('#dashboard .controls'), null, { timeout: 4000 }).catch(() => {});
	await p.waitForTimeout(300);
	await p.getByRole('button', { name: 'Raises (2007–10)' }).click();
	await p.locator('#dashboard .gb .row').first().click();
	await p.locator('#dash-h').hover();
	await p.waitForTimeout(900);
	await shot('21b-dashboard-range-pinned');
	await p.getByRole('button', { name: 'Reset', exact: true }).click();
	await p.locator('#methods summary').click();
	await p.waitForTimeout(400);
	await shot('24-methods-open');
	console.log('scrollWidth', await p.evaluate(() => document.documentElement.scrollWidth), 'viewport', W);
	console.log('CONSOLE:', errs.length ? errs.join('\n') : 'none');
	await b.close();
})();
