<!--
  Chapter navigation. A slim bar that slides in once the opening has scrolled away,
  so readers always know where they are and can jump to any chapter.
    - The active chapter is the one under ~40% of the screen height.
    - Along the bottom edge, one segment per chapter (its width = the chapter's share
      of the page) fills as the reader moves through it: where chapters begin and end,
      and how much is left, at a glance.
    - When every chapter fits, the bar lists them all; when it does not (measured with a
      ResizeObserver, not a fixed breakpoint), it shows the current chapter and a
      "Chapters" button that opens the list (Escape or a click outside closes it).
    - Hidden, it sits above the screen but stays in the tab order (right after the skip
      link): keyboard focus slides it in (:has(:focus-visible), so a mouse click that
      leaves a link focused does not keep it over the opening).
    - Choosing a chapter scrolls there and moves keyboard focus to its heading (Sources:
      the summary row), so Tab continues from the chapter, not from the top of the page.
  Chapters 1–5 are story steps (`.step[data-part]` in Story.svelte, the first one has
  id="part-N"); the rest are sections.
-->
<script>
	import { flushSync } from 'svelte';
	const CHAPTERS = [
		{ id: 'guess', short: 'Guess', long: 'First, take a guess', target: '#guess' },
		{ id: 'p1', part: 1, short: 'Good news', long: 'The good news' },
		{ id: 'p2', part: 2, short: 'Pay', long: 'Less than $7.25' },
		{ id: 'p3', part: 3, short: 'Who', long: 'Who they are' },
		{ id: 'p4', part: 4, short: 'Where', long: 'Where they work' },
		{ id: 'p5', part: 5, short: 'Benefits', long: 'More than a paycheck' },
		{ id: 'p6', num: 6, short: 'A basic life', long: 'The cost of a basic life', target: '#living' },
		{ id: 'takeaways', short: 'Takeaways', long: 'Takeaways', target: '#conclusion' },
		{ id: 'explore', short: 'Explore', long: 'Explore the data', target: '#dashboard' },
		{ id: 'sources', short: 'Sources', long: 'Sources & methods', target: '#methods' }
	];
	const numOf = (c) => c.part ?? c.num ?? null;
	const hrefOf = (c) => c.target ?? '#part-' + c.part;

	let visible = $state(false);
	let active = $state(null);
	let open = $state(false);
	let navEl = $state();
	let btnEl = $state();
	let innerEl = $state();
	let titleEl = $state();
	let listEl = $state();
	// compact until measured: the bar is hidden on the opening, so nothing flashes
	let compact = $state(true);
	/** one segment per chapter present on the page: { id, w (px of page), fill 0–1 } */
	let segs = $state([]);

	let current = $derived(CHAPTERS.find((c) => c.id === active) ?? null);
	// the compact label mirrors the chapter openers: "03  WHO IS COUNTED"
	const pad = (n) => String(n).padStart(2, '0');

	/** The elements a chapter covers, in page order. */
	function elementsOf(c) {
		if (c.part) {
			const steps = [...document.querySelectorAll(`#story .step[data-part="${c.part}"]`)];
			if (steps.length) return steps;
			return c.part === 1 ? [document.getElementById('story')].filter(Boolean) : [];
		}
		const el = document.querySelector(c.target);
		return el ? [el] : [];
	}

	function update() {
		const root = document.documentElement;
		const navH = navEl?.offsetHeight || 48;
		const hero = document.querySelector('header.hero');
		// + 2 px: a jump to #guess lands its top exactly under the bar (scroll-padding-top),
		// where the hero's bottom sits a fraction of a pixel below navH
		visible = hero ? hero.getBoundingClientRect().bottom <= navH + 2 : root.scrollTop > 200;
		// active chapter: the last chapter (in page order) whose top is above the focal line.
		// At the very bottom of the page the last chapters can never reach that line, so
		// the focal line drops to the bottom of the screen there (Sources becomes active).
		const atBottom = root.scrollTop + root.clientHeight >= root.scrollHeight - 4;
		let focal = innerHeight * 0.4;
		// a stacked story (side panels, tablets) reads its steps under the pinned chart, lower down
		const story = document.getElementById('story');
		const sf = +(story?.dataset.focal ?? 0);
		if (sf) {
			const r = story.getBoundingClientRect();
			if (r.top <= sf && r.bottom >= sf) focal = sf;
		}
		if (atBottom) focal = innerHeight - 1;
		let id = null;
		const sy = scrollY;
		const starts = [];
		for (const c of CHAPTERS) {
			const els = elementsOf(c);
			if (!els.length) continue;
			const top = els[0].getBoundingClientRect().top;
			starts.push({ id: c.id, y: top + sy });
			if (top <= focal) id = c.id;
		}
		active = id;
		if (!visible) open = false;
		// segments: each chapter runs from its start to the next chapter's start
		const end = root.scrollHeight;
		const at = sy + focal;
		segs = starts.map((c, i) => {
			const stop = i + 1 < starts.length ? starts[i + 1].y : end;
			const w = Math.max(1, stop - c.y);
			return { id: c.id, w, fill: Math.min(1, Math.max(0, (at - c.y) / w)) };
		});
	}

	// Show every chapter when they fit beside the title; otherwise the compact bar.
	function measureFit() {
		if (!innerEl || !listEl) return;
		const room = innerEl.clientWidth - (titleEl?.offsetWidth ?? 0) - 48;
		compact = listEl.scrollWidth > room;
	}
	$effect(() => {
		if (!innerEl) return;
		const ro = new ResizeObserver(measureFit);
		ro.observe(innerEl);
		measureFit();
		// fonts change the list's width once they load
		document.fonts?.ready?.then(measureFit);
		return () => ro.disconnect();
	});

	$effect(() => {
		let ticking = false;
		const onScroll = () => {
			if (ticking) return;
			ticking = true;
			requestAnimationFrame(() => {
				ticking = false;
				update();
			});
		};
		update();
		addEventListener('scroll', onScroll, { passive: true });
		addEventListener('resize', onScroll);
		return () => {
			removeEventListener('scroll', onScroll);
			removeEventListener('resize', onScroll);
		};
	});

	// close the menu on a click or tap outside the bar
	$effect(() => {
		if (!open) return;
		const outside = (e) => {
			if (navEl && !navEl.contains(e.target)) open = false;
		};
		document.addEventListener('pointerdown', outside);
		return () => document.removeEventListener('pointerdown', outside);
	});

	// Scroll ourselves (html { scroll-behavior } makes it smooth, or instant under reduced
	// motion; scroll-padding keeps it below the bar) and focus the chapter's heading: the
	// browser's own jump would drop keyboard focus to the page.
	function go(e, c) {
		open = false;
		const el = document.querySelector(hrefOf(c));
		if (!el) return;
		e.preventDefault();
		// the dashboard is a dropdown: open (and render) it before jumping there
		if (c.target === '#dashboard') {
			window.dispatchEvent(new CustomEvent('dashboard:open'));
			flushSync();
		}
		el.scrollIntoView({ block: 'start' });
		const h = el.querySelector(c.id === 'sources' ? 'summary' : c.part ? 'h3' : 'h2');
		if (!h) return;
		if (h.tabIndex < 0) h.tabIndex = -1;
		h.focus({ preventScroll: true });
	}

	function onkeydown(e) {
		if (e.key === 'Escape' && open) {
			open = false;
			btnEl?.focus();
		}
	}
</script>

<svelte:window {onkeydown} />

<nav class="chapnav" class:visible class:compact aria-label="Chapters" bind:this={navEl}>
	<div class="inner" bind:this={innerEl}>
		<a class="title" href="#top" bind:this={titleEl}>Earning a wage</a>

		<ul class="list" bind:this={listEl}>
			{#each CHAPTERS as c (c.id)}
				<li>
					<a href={hrefOf(c)} aria-current={active === c.id ? 'true' : undefined} onclick={(e) => go(e, c)}>
						{#if numOf(c)}<span class="n" aria-hidden="true">{numOf(c)}</span><span class="sr-only">Part {numOf(c)}:</span>{/if}{c.short}
					</a>
				</li>
			{/each}
		</ul>

		<p class="current" aria-hidden="true">
			{#if current}{#if numOf(current)}<span class="cn">{pad(numOf(current))}</span>{/if}<span class="ct">{current.long}</span>{/if}
		</p>
		<button
			class="menu-btn"
			type="button"
			aria-expanded={open}
			aria-controls="chapter-menu"
			bind:this={btnEl}
			onclick={() => (open = !open)}
		>
			Chapters <span class="chev" class:up={open} aria-hidden="true"></span>
		</button>
	</div>

	<div class="cp-track" aria-hidden="true">
		{#each segs as sg (sg.id)}
			<span class="cp-seg" class:now={active === sg.id} data-chapter={sg.id} style:flex-grow={sg.w} style:--fill={sg.fill}></span>
		{/each}
	</div>

	<div class="menu" id="chapter-menu" hidden={!open}>
		<ul>
			{#each CHAPTERS as c (c.id)}
				<li>
					<a href={hrefOf(c)} aria-current={active === c.id ? 'true' : undefined} onclick={(e) => go(e, c)}>
						<span class="n">{numOf(c) ? pad(numOf(c)) : ''}</span><span>{c.long}</span>
					</a>
				</li>
			{/each}
		</ul>
	</div>
</nav>

<style>
	.chapnav {
		position: fixed;
		inset: 0 0 auto 0;
		height: var(--nav-h);
		z-index: 40;
		background: var(--page);
		border-bottom: 1px solid var(--grid);
		box-shadow: 0 2px 14px rgba(0, 0, 0, 0.06);
		/* hidden: far enough up that its shadow and progress track are off screen too */
		transform: translateY(-150%);
		transition: transform 260ms ease;
	}
	.chapnav.visible {
		transform: none;
	}
	/* a rule of its own: a browser without :has() must still show the bar on scroll */
	.chapnav:has(:global(:focus-visible)) {
		transform: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.chapnav {
			transition: none;
		}
	}
	.inner {
		max-width: 78rem;
		height: 100%;
		margin: 0 auto;
		padding: 0 16px;
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.title {
		font-family: var(--serif);
		font-weight: 600;
		font-size: 1.02rem;
		color: var(--ink);
		text-decoration: none;
		white-space: nowrap;
		flex: none;
	}
	.list {
		display: flex;
		align-items: center;
		gap: 2px;
		list-style: none;
		margin: 0 0 0 auto;
		padding: 0;
		min-width: 0;
	}
	.list a {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 30px;
		padding: 0 10px;
		border-radius: 999px;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--ink-2);
		text-decoration: none;
		white-space: nowrap;
	}
	.list a:hover {
		background: var(--surface-2);
		color: var(--ink);
	}
	/* where you are: the same tonal blue as every selected control */
	.list a[aria-current='true'] {
		background: var(--fed-soft);
		box-shadow: inset 0 0 0 1px var(--fed);
		color: var(--ink);
	}
	.n {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--fed-deep);
	}
	[aria-current='true'] .n {
		color: inherit;
	}
	.current,
	.menu-btn {
		display: none;
	}
	/* segmented progress: one segment per chapter */
	.cp-track {
		position: absolute;
		left: 0;
		right: 0;
		bottom: -1px;
		height: 3px;
		display: flex;
		gap: 3px;
		pointer-events: none;
	}
	.cp-seg {
		position: relative;
		flex-basis: 0;
		min-width: 2px;
		height: 100%;
		background: var(--ref-3);
		border-radius: 2px;
		overflow: hidden;
	}
	.cp-seg::after {
		content: '';
		position: absolute;
		inset: 0;
		background: var(--fed);
		transform-origin: 0 50%;
		transform: scaleX(var(--fill, 0));
	}
	@media (forced-colors: active) {
		.cp-seg {
			forced-color-adjust: none;
			background: GrayText;
		}
		.cp-seg::after {
			background: Highlight;
		}
	}
	.menu {
		position: absolute;
		top: 100%;
		left: 0;
		right: 0;
		background: var(--page);
		border-bottom: 1px solid var(--grid);
		box-shadow: 0 10px 24px rgba(0, 0, 0, 0.12);
		padding: 8px 16px 14px;
	}
	.menu[hidden] {
		display: none;
	}
	@media (prefers-reduced-motion: no-preference) {
		.menu {
			animation: drop var(--dur-fast) var(--ease-out);
		}
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
	.menu ul {
		list-style: none;
		margin: 0 auto;
		padding: 0;
		max-width: 78rem;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
		gap: 2px 12px;
	}
	.menu a {
		display: flex;
		align-items: baseline;
		gap: 8px;
		padding: 9px 8px;
		border-radius: 8px;
		color: var(--ink);
		text-decoration: none;
		font-size: 0.9375rem;
	}
	.menu a:hover {
		background: var(--surface-2);
	}
	.menu a[aria-current='true'] {
		background: var(--fed-soft);
		font-weight: 600;
		box-shadow: inset 3px 0 0 var(--fed);
	}
	.menu .n {
		min-width: 1.4em;
		font-family: var(--serif);
		font-weight: 600;
	}
	/* compact bar (the list does not fit): the current chapter + a button that opens the
	   list. The list stays laid out but hidden, so its natural width can be measured. */
	.compact .list {
		position: absolute;
		visibility: hidden;
		pointer-events: none;
	}
	.compact .current {
		display: flex;
		align-items: baseline;
		gap: 8px;
		margin: 0;
		min-width: 0;
		flex: 1;
		white-space: nowrap;
	}
	.cn {
		font-family: var(--serif);
		font-size: 1.3rem;
		font-weight: 600;
		line-height: 1;
		letter-spacing: -0.02em;
		color: var(--fed);
	}
	.ct {
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--fed-deep);
	}
	.compact .menu-btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		flex: none;
		margin-left: auto;
		min-height: 32px;
		padding: 4px 12px;
		border-radius: 999px;
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--ink);
		font-size: 0.8125rem;
		font-weight: 600;
		cursor: pointer;
	}
	.compact .menu-btn:hover {
		background: var(--surface-2);
	}
	@media (pointer: coarse) {
		.list a,
		.menu a {
			min-height: 44px;
		}
	}
	@media (max-width: 479px) {
		.title {
			display: none;
		}
	}
	.chev {
		width: 7px;
		height: 7px;
		border-right: 2px solid currentColor;
		border-bottom: 2px solid currentColor;
		transform: translateY(-2px) rotate(45deg);
		transition: transform 160ms ease;
	}
	.chev.up {
		transform: translateY(2px) rotate(-135deg);
	}
</style>
