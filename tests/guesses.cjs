// The reader's guesses along the story (v4.0): the age guess at the end of Part 2, the industry
// pick at the end of Part 3 and the guess before the climb in Part 6, each answered further on.
//   node tests/guesses.cjs [path/to/index.html]
const { chromium } = require('playwright');
const path = require('path');
const FILE = path.resolve(process.argv[2] || path.join(__dirname, '..', 'build-single', 'index.html'));
const URL = 'file://' + FILE;
let passed = 0;
const failed = [];
const check = (name, ok, detail) => {
	if (ok) passed++, console.log('PASS ', name);
	else failed.push(name), console.log('FAIL ', name, detail === undefined ? '' : '-> ' + JSON.stringify(detail));
};
const setRange = (p, sel, v) =>
	p.evaluate(
		([s, x]) => {
			const el = document.querySelector(s);
			el.value = String(x);
			el.dispatchEvent(new Event('input', { bubbles: true }));
		},
		[sel, v]
	);
const centre = (p, sel) => p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), sel);
const stepState = (p, chart) =>
	p.evaluate((c) => {
		const st = document.querySelector(`#story .step[data-chart="${c}"]`);
		const h = st.querySelector('h3.finding');
		return {
			active: st.classList.contains('active'),
			bridge: st.querySelector('.bridge')?.textContent ?? '',
			focused: document.activeElement === h,
			described: h.getAttribute('aria-describedby') === st.querySelector('.bridge')?.id
		};
	}, chart);

(async () => {
	const b = await chromium.launch();
	const errors = [];
	{
		const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
		p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text()));
		p.on('pageerror', (e) => errors.push(String(e)));
		await p.goto(URL, { waitUntil: 'load' });

		console.log('# Age: guess, then see (end of Part 2)');
		await centre(p, '.predict');
		await p.waitForTimeout(400);
		await setRange(p, '.predict input[type=range]', 30);
		const dots = await p.evaluate(() => document.querySelectorAll('.predict .pq-dots circle.on').length);
		check('the row of dots fills to the guess (30 of 100)', dots === 30, dots);
		await p.locator('.predict button').click();
		await p.waitForTimeout(2400);
		const who = await stepState(p, 'who');
		check('"Sort them and see" moves on to the age sort, with focus on its finding', who.active && who.focused, who);
		check('the age step answers the guess ("You guessed 30. The real number is higher.")', who.bridge === 'You guessed 30. The real number is higher.', who.bridge);
		check('screen readers hear the answer with the finding (aria-describedby)', who.described, who);

		console.log('\n# Industry: pick one, then see (end of Part 3)');
		await centre(p, '.pick');
		await p.waitForTimeout(400);
		await p.locator('.pick button', { hasText: 'Restaurants, bars and hotels' }).click();
		await p.waitForTimeout(2400);
		let ind = await stepState(p, 'industry');
		check('a pick moves on to the industry sort, with focus on its finding', ind.active && ind.focused, ind);
		check('a right pick: "You picked restaurants, bars and hotels. Right."', ind.bridge === 'You picked restaurants, bars and hotels. Right.', ind.bridge);
		await centre(p, '.pick');
		await p.waitForTimeout(400);
		await p.locator('.pick button', { hasText: 'Stores and shops' }).click();
		await p.waitForTimeout(2400);
		ind = await stepState(p, 'industry');
		check('another pick: "You picked stores and shops. Most of the 100 work somewhere else."', ind.bridge === 'You picked stores and shops. Most of the 100 work somewhere else.', ind.bridge);
		const pressed = await p.evaluate(() => [...document.querySelectorAll('.pick button')].map((x) => x.getAttribute('aria-pressed')).join());
		check('the pick is pressed (aria-pressed), the others are not', pressed === 'true,false,false', pressed);

		console.log('\n# The climb: a guess becomes a landmark (Part 6)');
		const mark = async (v) => {
			await centre(p, '.cg');
			await setRange(p, '.cg input[type=range]', v);
			await p.locator('.cg button').click();
			await p.waitForTimeout(150);
			return p.evaluate(() => ({
				you: document.querySelector('.climb .mark.you')?.innerText.replace(/\s+/g, ' ') ?? null,
				need: document.querySelector('.climb .mark.need')?.innerText.replace(/\s+/g, ' ') ?? '',
				ma: document.querySelector('.climb .mark.ma')?.innerText.replace(/\s+/g, ' ') ?? '',
				said: document.querySelector('.cg-said')?.textContent.replace(/\s+/g, ' ').trim() ?? ''
			}));
		};
		let c = await mark(22);
		check('$22 gets a landmark of its own ("Your guess")', !!c.you && c.you.includes('$22') && c.you.includes('Your guess'), c);
		check('the living-wage landmark says how far off it was ("$8.58 short")', c.need.includes('You guessed $22.00: $8.58 short.'), c.need);
		check('the guess is confirmed in words', /Your guess, \$22\.00, is marked on the scale/.test(c.said), c.said);
		const geo = await p.evaluate(() => {
			const y = (s) => document.querySelector(s).getBoundingClientRect().top;
			return { fed: y('.climb .mark.fed'), ma: y('.climb .mark.ma'), you: y('.climb .mark.you') };
		});
		check('drawn to scale: $22 sits where it should between $7.25 and $15 → beyond $15', Math.abs((geo.you - geo.ma) / (geo.ma - geo.fed) - (22 - 15) / (15 - 7.25)) < 0.02, geo);
		c = await mark(15.5);
		check('a guess within $1.25 of a landmark joins it (no overlapping labels)', c.you === null && c.ma.includes('Your guess, $15.50, is about here.'), c);
		c = await mark(33);
		check('a guess past the living wage: no landmark, "$2.42 too high"', c.you === null && c.need.includes('You guessed $33.00: $2.42 too high.'), c);

		console.log('\n# The takeaways echo the age guess');
		const echo = await p.evaluate(() => [...document.querySelectorAll('#conclusion .callback')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
		check('"You guessed 30 of the 100 were 16 to 24 years old. The real number was 43"', echo.includes('You guessed 30 of the 100 were 16 to 24 years old. The real number was 43'), echo);
		await p.close();
	}
	{
		console.log('\n# Phones: each question comes after the chart it asks about');
		const p = await b.newPage({ viewport: { width: 390, height: 844 } });
		p.on('pageerror', (e) => errors.push(String(e)));
		await p.goto(URL, { waitUntil: 'load' });
		const order = await p.evaluate(() =>
			['split', 'race'].map((c) => {
				const st = document.querySelector(`#story .step[data-chart="${c}"]`);
				const chart = st.querySelector('.inline-chart');
				const q = st.querySelector('.predict, .pick');
				return !!chart && !!q && !!(chart.compareDocumentPosition(q) & Node.DOCUMENT_POSITION_FOLLOWING);
			})
		);
		check('phones: the age question follows the pay chart, the industry question the race chart', order.every(Boolean), order);
		const sw = await p.evaluate(() => document.documentElement.scrollWidth);
		check('phones: no sideways scrolling', sw <= 390, sw);
		await p.close();
	}
	{
		console.log('\n# Reduced motion');
		const p = await b.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
		p.on('pageerror', (e) => errors.push(String(e)));
		await p.goto(URL, { waitUntil: 'load' });
		await p.waitForTimeout(600);
		const r = await p.evaluate(() => {
			const bus = document.querySelector('.hero-street .bus');
			const moving = document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.target?.closest?.('.scene')).length;
			return { busTransform: bus ? getComputedStyle(bus).transform : 'missing', moving };
		});
		check('reduced motion: the drawings do not move (the bus stays parked)', r.moving === 0 && r.busTransform === 'none', r);
		await p.close();
	}
	check('no console errors or page errors', errors.length === 0, errors.slice(0, 3));
	await b.close();
	console.log(`\n${passed} passed, ${failed.length} failed.`);
	if (failed.length) console.log('Failed checks:\n  - ' + failed.join('\n  - '));
	process.exit(failed.length ? 1 : 0);
})().catch((e) => {
	console.error('The run itself crashed:', e);
	process.exit(1);
});
