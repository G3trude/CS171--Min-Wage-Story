// Scroll-linked text fade, shared by the story steps and the section intros.
//
// A block fades in as it rises into the lower part of the screen. Story blocks (a mode
// below) also fade out as they leave under the chapter bar, in a thin band (8% of the
// screen, 6% on narrow ones), so a jump with the chapter bar never lands on faded text.
// Section intros (no mode) only fade in. It is tied to the scroll position, not to time:
// stop half way and the block stays half faded; scroll back and it reverses. While faded
// it also drifts up to DRIFT px the way it is going, so it reads as moving into place
// rather than blinking on.
//
// Narrow screens (< 960 px, phones and side panels) use a much smaller zone and drift, so
// only a thin band at the edge is dimmed and reading does not suffer. Never under
// prefers-reduced-motion. A block that holds keyboard focus, and every block in print, is
// always fully shown (app.css, [data-fade]).
//
// Usage: <p use:scrollFade>…</p> fades in at every width. A mode limits it to one layout
// and adds the fade-out under the chapter bar:
//   'wide'    only in the wide layout (a story step, whose chart is in the sticky panel)
//   'narrow'  only below 960 px (a story step's text, faded apart from its inline chart)
//   'chart'   only below 960 px, opacity without drift (an inline chart)
// One scroll listener serves every block.

const ZONE = 0.3; // fraction of the viewport height over which a block fades in (wide)
const ZONE_NARROW = 0.12;
const TOP = 0.08; // story blocks: the band under the chapter bar where they fade out (wide)
const TOP_NARROW = 0.06;
const DRIFT = 12; // px
const DRIFT_NARROW = 8;
const MIN_WIDTH = 960; // same breakpoint as the story's sticky layout

const blocks = new Map(); // element -> { m: mode, s: drift applied last frame (removed again before measuring) }
let raf = 0;
let navH = 48;
let listening = false;

const smooth = (x) => x * x * (3 - 2 * x);
const live = (m, wide) => (m === 'wide' ? wide : m ? !wide : true);
const readNav = () => (navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 0);

function reset(el) {
	el.style.opacity = '';
	el.style.transform = '';
	const b = blocks.get(el);
	if (b) b.s = 0;
}

function frame() {
	raf = 0;
	const wide = innerWidth >= MIN_WIDTH;
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const H = innerHeight;
	const zone = H * (wide ? ZONE : ZONE_NARROW);
	const top = H * (wide ? TOP : TOP_NARROW);
	const drift = wide ? DRIFT : DRIFT_NARROW;
	const list = [];
	for (const [el, b] of blocks) {
		if (!still && live(b.m, wide)) list.push(el);
		else if (b.s || el.style.opacity) reset(el);
	}
	// measure every block first, then write, so the page is laid out once per frame
	const rects = list.map((el) => el.getBoundingClientRect());
	list.forEach((el, i) => {
		const r = rects[i];
		if (!r.height) return;
		const b = blocks.get(el);
		const enter = (H - (r.top - b.s)) / zone; // 0 at the bottom edge
		const leave = b.m ? (r.bottom - b.s - navH) / top : 1; // 0 under the chapter bar; intros never fade out
		const k = smooth(Math.min(1, Math.max(0, Math.min(enter, leave))));
		b.s = k >= 1 || b.m === 'chart' ? 0 : Math.round((1 - k) * drift * (enter < leave ? 1 : -1) * 10) / 10;
		el.style.opacity = k >= 1 ? '' : String(Math.round(k * 1000) / 1000);
		el.style.transform = b.s ? `translateY(${b.s}px)` : '';
	});
}

const schedule = () => {
	if (!raf) raf = requestAnimationFrame(frame);
};
const onResize = () => {
	readNav();
	schedule();
};

/** Svelte action. @param {HTMLElement} el @param {'wide' | 'narrow' | 'chart'} [mode] */
export function scrollFade(el, mode) {
	if (typeof window === 'undefined') return;
	el.dataset.fade = '';
	blocks.set(el, { m: mode, s: 0 });
	if (!listening) {
		listening = true;
		readNav();
		addEventListener('scroll', schedule, { passive: true });
		addEventListener('resize', onResize);
	}
	schedule();
	return {
		destroy() {
			reset(el);
			blocks.delete(el);
			if (!blocks.size && listening) {
				listening = false;
				removeEventListener('scroll', schedule);
				removeEventListener('resize', onResize);
				cancelAnimationFrame(raf);
				raf = 0;
			}
		}
	};
}
