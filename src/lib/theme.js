// Day and night. html[data-theme] overrides the system setting; the street light is the switch
// (Scene.svelte, a click on the drawing) and the same switch is a button for keyboards and screen
// readers, shown on focus at the top of the page (+page.svelte).
// With a place (`at`, viewport px) the other time of day spreads from it across the page: a view
// transition styled in app.css while html.lamp-turn. Without that API, or under reduced motion,
// the switch is at once.
export function switchTheme(at) {
	const root = document.documentElement;
	const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
	const set = () => {
		root.dataset.theme = dark ? 'light' : 'dark';
		// the browser's own bar follows (the opening's colour in the chosen theme)
		const bg = getComputedStyle(root).getPropertyValue('--hero-bg').trim();
		document.querySelectorAll('meta[name="theme-color"]').forEach((m) => (m.removeAttribute('media'), (m.content = bg)));
	};
	if (!at || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return set();
	root.style.setProperty('--lamp-x', `${at.x}px`);
	root.style.setProperty('--lamp-y', `${at.y}px`);
	root.classList.add('lamp-turn');
	const id = (root.dataset.lampTurn = String(performance.now())); // the latest switch owns the class
	document.startViewTransition(set).finished.finally(() => {
		if (root.dataset.lampTurn !== id) return;
		root.classList.remove('lamp-turn');
		delete root.dataset.lampTurn;
	});
}
