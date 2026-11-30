// Keep the reader's place when the window changes width (a resized window, a rotated tablet).
// Content above the reader can change height a lot at a new width (the story switches between
// its sticky and its one-column layouts), and the browser's scroll anchoring does not always
// hold the place: the reader could land far from where they were. While the page scrolls,
// remember the block at the middle of the screen and where it sat; after a change of width,
// bring that block back to the same height. Inside the story's steps the story does this
// itself (Story.svelte, the layout-switch effect), so it is left alone there.
export function keepPlace() {
	let anchor = null;
	let at = 0;
	let width = innerWidth;
	let raf = 0;
	const pick = () => {
		let el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
		// a block no taller than the screen, so its top is a precise reference
		while (el && el !== document.body && el.getBoundingClientRect().height > innerHeight) el = el.parentElement;
		if (!el || el === document.body || el.closest('#story .steps, #story .graphic, .chapnav')) {
			anchor = null;
			return;
		}
		anchor = el;
		at = el.getBoundingClientRect().top;
	};
	// once the page has stopped scrolling, not on every frame: picking reads the layout
	const onScroll = () => {
		clearTimeout(raf);
		raf = setTimeout(pick, 180);
	};
	const onResize = () => {
		if (innerWidth === width) return; // height only (a phone's toolbar): nothing to keep
		width = innerWidth;
		const el = anchor;
		const top = at;
		if (!el?.isConnected) return;
		const back = () => {
			const d = el.getBoundingClientRect().top - top;
			if (Math.abs(d) > 1) scrollBy({ top: d, behavior: 'instant' });
		};
		back();
		requestAnimationFrame(() => requestAnimationFrame(back)); // once more after charts measure themselves
	};
	addEventListener('scroll', onScroll, { passive: true });
	addEventListener('resize', onResize);
	pick();
	return () => {
		removeEventListener('scroll', onScroll);
		removeEventListener('resize', onResize);
		clearTimeout(raf);
	};
}
