<!--
  A small line drawing of a worker at work (#lib/scenes.js): decoration only, so it is
  aria-hidden, takes no focus and is hidden in print and in forced colours. Its little
  motions (a tray that wobbles, a coin that drops into the tip jar, steam, a mop) run only
  while it is on screen and never under reduced motion. `kind` is a key of VIGNETTES, or
  'street' for the strip of shops that opens and closes the page: by day in the light theme
  (busy), at night in the dark one (quiet). Its street light is a switch between the two
  (#lib/theme.js): the drawing is decoration and takes no focus, so keyboards and screen readers
  get the same switch as a button at the top of the page; the system setting rules until then.
-->
<script>
	import { VIGNETTES, STREET, HOMES } from '#lib/scenes.js';
	import { switchTheme } from '#lib/theme.js';

	let { kind, class: cls = '' } = $props();
	let street = $derived(kind === 'street');
	let homes = $derived(kind === 'homes');
	let markup = $derived(street ? STREET : homes ? HOMES : (VIGNETTES[kind] ?? ''));

	let el = $state();
	let on = $state(false);
	// the street light switches day and night (html[data-theme] overrides the system setting)
	$effect(() => {
		if (!street || !el) return;
		const root = document.documentElement;
		const inside = (r, e) => !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
		const flip = (e) => {
			// while the last switch is still spreading, the page under it takes no clicks (they land on
			// <html>): the light is then found by its place, so a quick second click is not lost
			const hit = e.target.closest?.('.lamp-hit') ? el.contains(e.target) : e.target === root && root.classList.contains('lamp-turn') && inside(el.querySelector('.lamp-hit')?.getBoundingClientRect(), e);
			if (!hit) return;
			const head = el.querySelector('.lamp-head')?.getBoundingClientRect();
			switchTheme(head ? { x: head.left + head.width / 2, y: head.bottom } : { x: e.clientX, y: e.clientY });
		};
		addEventListener('click', flip);
		return () => removeEventListener('click', flip);
	});
	$effect(() => {
		if (!el || typeof IntersectionObserver === 'undefined') return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const io = new IntersectionObserver(([e]) => (on = e.isIntersecting));
		io.observe(el);
		return () => io.disconnect();
	});
</script>

<div class="scene {cls}" class:street class:on aria-hidden="true" bind:this={el}>
	<svg viewBox={street ? '0 0 1760 200' : homes ? '0 0 600 200' : '0 0 160 100'} preserveAspectRatio={street ? 'xMidYMax slice' : 'xMidYMid meet'} focusable="false">
		{@html markup}
	</svg>
</div>

<style>
	.scene {
		color: var(--scene-ink, var(--ink-2));
		pointer-events: none;
		user-select: none;
	}
	.scene svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.scene :global(:is(path, circle, rect, ellipse)) {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	/* the street is cropped to its own box: on a wide screen it scales to the width, and nothing of
	   it may reach above its box into the text or the buttons. Off screen, the browser skips its
	   few hundred shapes (content-visibility), so they cost nothing while the story's charts move */
	.street {
		content-visibility: auto;
	}
	.street svg {
		overflow: hidden;
	}
	.street :global(:is(path, circle, rect, ellipse)) {
		stroke-width: 1.6;
	}
	.scene :global(.floor) {
		stroke-opacity: 0.45;
	}
	.scene :global(.tint) {
		fill: var(--scene-tint, var(--page-2));
	}
	.scene :global(.acc) {
		stroke: var(--fed);
	}
	.scene :global(.tint-acc) {
		fill: color-mix(in srgb, var(--fed) 18%, var(--scene-tint, var(--page-2)));
	}
	.scene :global(.sc-coin) {
		fill: var(--coin);
		stroke: var(--coin-rim);
		stroke-width: 0.8;
	}
	.scene :global(.temp) {
		fill: var(--fed);
		stroke: none;
	}
	.scene :global(.lamp) {
		fill: var(--coin);
		stroke: none;
		opacity: 0.85;
	}
	.scene :global(.glow) {
		opacity: 0.16;
	}
	.scene :global(.lit) {
		fill: color-mix(in srgb, var(--coin) 30%, transparent);
	}
	.scene :global(.hire) {
		fill: color-mix(in srgb, var(--coin) 22%, transparent);
	}
	.scene :global(text) {
		fill: currentColor;
		stroke: none;
		font: 700 4.6px/1 var(--font);
		letter-spacing: 0.06em;
		text-anchor: middle;
	}
	.street :global(text) {
		font-size: 9px;
		letter-spacing: 0.14em;
	}
	.street :global(text.sign) {
		font: 600 15px/1 var(--serif);
		letter-spacing: 0.06em;
	}
	.street :global(text.sm) {
		font-size: 10.5px;
		letter-spacing: 0.04em;
	}
	.street :global(.bus-body) {
		fill: var(--hero-bg);
	}
	.scene :global(.acc-text) {
		fill: var(--fed);
	}
	.street :global(:is(.moth-dot, .bead)) {
		fill: var(--coin);
		stroke: none;
	}
	/* day or night (the theme): app.css sets --day and --night to inline or none */
	.street :global(.day) {
		display: var(--day, none);
	}
	.street :global(.night) {
		display: var(--night, inline);
	}
	.street :global(.lit) {
		fill: var(--street-lit);
	}
	.street :global(text.sign) {
		fill: var(--street-sign);
	}
	/* the hint beside the street light: a small note in the signs' colour, and its arrow */
	.street :global(text.hint) {
		font: italic 500 14px/1 var(--serif);
		letter-spacing: 0;
		text-anchor: start;
		fill: var(--street-sign);
	}
	.street :global(.hint-arrow) {
		stroke: var(--street-sign);
		stroke-width: 1.1;
		fill: none;
	}
	/* pointing at the light underlines its note: it can be clicked */
	.street :global(svg:has(.lamp-hit:hover) text.hint) {
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	/* Narrow windows crop the street, so the long note would run off its edge: a shorter one sits above
	   the light's arm ("tap the light"; touch screens of any width get it too). Phones (upright, or on
	   their side) also show the street at half the size, so there it is larger. */
	.street :global(.hint.sm),
	.street :global(.hint-arrow.sm) {
		display: none;
	}
	@media (max-width: 800px), (max-height: 520px), (hover: none) and (pointer: coarse) {
		.street :global(text.hint:not(.sm)),
		.street :global(.hint-arrow:not(.sm)) {
			display: none;
		}
		.street :global(text.hint.sm),
		.street :global(.hint-arrow.sm) {
			display: inline;
		}
	}
	@media (max-width: 759px), (max-height: 520px) {
		.street :global(text.hint.sm) {
			font-size: 19px;
		}
		.street :global(.hint-arrow.sm) {
			stroke-width: 1.6;
		}
	}
	/* the street light, clickable, looks as it did */
	.street :global(.lamp-hit) {
		fill: transparent;
		stroke: none;
		pointer-events: all;
		cursor: pointer;
	}
	/* still, a walker shows one pose */
	.scene :global(.lb) {
		opacity: 0;
	}
	/* the hotel window that switches on and off is dark in the still picture */
	.street :global(.wink) {
		opacity: 0;
	}

	/* the little motions: only on screen, only with motion allowed */
	@media (prefers-reduced-motion: no-preference) {
		/* every motion is declared paused and runs only while the drawing is on screen (.on) */
		.scene :global(:is(.tray, .drop, .steam, .blink, .drawer, .flip, .card, .flip-page, .bus, .fly, .temp, .waiter, .wink, .tap, .moth, .flutter, .flick, .mv)) {
			transform-box: view-box;
		}
		.scene.on :global(:is(.tray, .drop, .steam, .blink, .drawer, .flip, .card, .flip-page, .bus, .fly, .temp, .waiter, .wink, .tap, .moth, .flutter, .flick, .mv)) {
			animation-play-state: running;
		}
		/* night: the street light flickers now and then */
		.scene :global(.flick) {
			animation: flick 7s linear 2s infinite paused;
		}
		/* the hint: the light's pull chain gives a little swing now and then */
		.scene :global(.pull) {
			transform-origin: 1128px 61px;
			animation: pull 6s ease-in-out 3s infinite paused;
		}
		/* day: people walk by both ways, legs swapping; a bike, a car, birds, clouds, a cup raised at the
		   diner, the window cleaner going up and down. Each on its own clock (--w, --o) */
		.scene :global(.ped) {
			animation: walk var(--w) linear var(--o) infinite paused;
		}
		.scene :global(.ped.l) {
			animation-name: walk-l;
		}
		.scene :global(:is(.la, .lb)) {
			animation: legs 0.6s steps(1) infinite paused;
		}
		.scene :global(.lb) {
			animation-delay: -0.3s;
		}
		.scene :global(.bike) {
			animation: ride 23s linear -9s infinite paused;
		}
		/* the car faces right and follows the bus, at the bus's pace and on its clock */
		.scene :global(.car) {
			animation: drive 18s linear 1.5s infinite both paused;
		}
		.scene :global(:is(.wheel, .wing)) {
			transform-box: fill-box;
			transform-origin: center;
		}
		.scene :global(.wheel) {
			stroke-dasharray: 4 3;
			animation: spin 0.7s linear infinite paused;
		}
		.scene :global(.bird) {
			animation: fly-by var(--w) linear var(--o) infinite paused;
		}
		.scene :global(.wing) {
			animation: flap 0.36s ease-in-out infinite alternate paused;
		}
		.scene :global(.cloud) {
			animation: drift var(--w) linear var(--o) infinite paused;
		}
		.scene :global(.kid-wave) {
			transform-origin: 155.5px 168px;
			animation: kid-wave 5s ease-in-out 1.5s infinite paused;
		}
		.scene :global(.sip) {
			transform-origin: 445px 150px;
			animation: sip 7s ease-in-out infinite paused;
		}
		.scene :global(.gondola) {
			animation: gondola 26s ease-in-out infinite paused;
		}
		.scene :global(.rope) {
			transform-origin: 0 28px;
			animation: rope 26s ease-in-out infinite paused;
		}
		/* the street, alive but quiet: each motion is small, slow, and on its own clock */
		.scene :global(.waiter) {
			transform-origin: 474px 143px;
			animation: waiter 15s ease-in-out 2s infinite paused;
		}
		.scene :global(.wink) {
			animation: wink 17s ease-out infinite paused;
		}
		.scene :global(.tap) {
			transform-origin: 1128px 176px;
			animation: tap 6s ease-in-out 1s infinite paused;
		}
		.scene :global(.moth) {
			transform-origin: 1122px 70px;
			animation: moth 2.4s linear infinite paused;
		}
		.scene :global(.m2) {
			animation-duration: 3.3s;
			animation-direction: reverse;
		}
		.scene :global(.flutter) {
			animation: flutter 0.5s ease-in-out infinite alternate paused;
		}
		.scene :global(.fly) {
			animation: fly 3.4s ease-out infinite paused;
		}
		.scene :global(.f2) {
			animation-delay: 1.7s;
		}
		.scene :global(.temp) {
			transform-origin: 37.2px 60.9px;
			animation: temp 1.6s ease-in-out infinite paused;
		}
		.scene :global(.bus) {
			animation: bus 18s linear 1.5s infinite both paused;
		}
		.scene :global(.tray) {
			transform-origin: 91.5px 31px;
			animation: tray 3.2s ease-in-out infinite paused;
		}
		.scene :global(.drop) {
			animation: drop 4.4s ease-in infinite paused;
		}
		.scene :global(.steam) {
			animation: steam 2.8s ease-out infinite paused;
		}
		.scene :global(.s2) {
			animation-delay: 0.9s;
		}
		.scene :global(.blink) {
			animation: blink 2.4s steps(1) infinite paused;
		}
		.scene :global(.drawer) {
			animation: drawer 4.8s ease-in-out infinite paused;
		}
		.scene :global(.flip) {
			transform-origin: 104px 50px;
			animation: flip 3s ease-in-out infinite paused;
		}
		.scene :global(.card) {
			animation: card 4s ease-in-out infinite paused;
		}
		.scene :global(.flip-page) {
			transform-origin: 90px 61px;
			animation: page 5s ease-in-out infinite paused;
		}
	}
	@keyframes fly {
		0% {
			transform: translate(0, 0);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translate(7px, -24px);
			opacity: 0;
		}
	}
	@keyframes flick {
		0%,
		86%,
		88%,
		91%,
		95%,
		100% {
			opacity: 0.16;
		}
		87% {
			opacity: 0.05;
		}
		89.5% {
			opacity: 0.03;
		}
		93% {
			opacity: 0.09;
		}
	}
	@keyframes pull {
		0%,
		78%,
		100% {
			transform: rotate(0deg);
		}
		82% {
			transform: rotate(14deg);
		}
		86% {
			transform: rotate(-10deg);
		}
		90% {
			transform: rotate(6deg);
		}
		94% {
			transform: rotate(-3deg);
		}
	}
	@keyframes walk {
		from {
			transform: translateX(-80px);
		}
		to {
			transform: translateX(1880px);
		}
	}
	@keyframes walk-l {
		from {
			transform: translateX(1880px) scaleX(-1);
		}
		to {
			transform: translateX(-80px) scaleX(-1);
		}
	}
	@keyframes legs {
		0% {
			opacity: 1;
		}
		50%,
		100% {
			opacity: 0;
		}
	}
	@keyframes ride {
		0% {
			transform: translateX(-80px);
		}
		36% {
			transform: translateX(1880px);
		}
		36.1%,
		100% {
			transform: translateX(1880px);
			visibility: hidden;
		}
	}
	@keyframes drive {
		0% {
			transform: translateX(-370px);
		}
		45% {
			transform: translateX(1880px);
		}
		45.01%,
		100% {
			transform: translateX(1880px);
			visibility: hidden;
		}
	}
	@keyframes fly-by {
		from {
			transform: translateX(-160px);
		}
		to {
			transform: translateX(1960px);
		}
	}
	@keyframes flap {
		to {
			transform: scaleY(-0.4);
		}
	}
	/* each cloud from just past the left edge to just past the right one (--fx, --tx: scenes.js) */
	@keyframes drift {
		from {
			transform: translateX(var(--fx));
		}
		to {
			transform: translateX(var(--tx));
		}
	}
	/* a child waves at the street now and then */
	@keyframes kid-wave {
		0%,
		62%,
		100% {
			transform: rotate(0deg);
		}
		68%,
		80% {
			transform: rotate(-28deg);
		}
		74%,
		86% {
			transform: rotate(8deg);
		}
	}
	@keyframes sip {
		0%,
		60%,
		100% {
			transform: rotate(0deg);
		}
		68%,
		82% {
			transform: rotate(-40deg);
		}
	}
	@keyframes gondola {
		0%,
		100% {
			transform: translateY(-74px);
		}
		45%,
		55% {
			transform: translateY(18px);
		}
	}
	@keyframes rope {
		0%,
		100% {
			transform: scaleY(0.26);
		}
		45%,
		55% {
			transform: scaleY(1.18);
		}
	}
	/* the server turns, walks a few steps along the counter, turns back to the room, and later
	   walks back */
	@keyframes waiter {
		0%,
		30% {
			transform: translateX(0) scaleX(1);
		}
		31% {
			transform: translateX(0) scaleX(-1);
		}
		44% {
			transform: translateX(-62px) scaleX(-1);
		}
		45%,
		72% {
			transform: translateX(-62px) scaleX(1);
		}
		85%,
		100% {
			transform: translateX(0) scaleX(1);
		}
	}
	/* a hotel light goes on for a while; another goes off for a while */
	@keyframes wink {
		0%,
		30% {
			opacity: 0;
		}
		32%,
		74% {
			opacity: 1;
		}
		76%,
		100% {
			opacity: 0;
		}
	}
	/* three taps of a foot, then still */
	@keyframes tap {
		0%,
		24%,
		100% {
			transform: rotate(0deg);
		}
		4%,
		12%,
		20% {
			transform: rotate(-8deg);
		}
		8%,
		16% {
			transform: rotate(0deg);
		}
	}
	@keyframes moth {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes flutter {
		to {
			transform: translate(1px, -2.5px);
		}
	}
	@keyframes temp {
		50% {
			transform: scale(1.5);
		}
	}
	@keyframes bus {
		0% {
			transform: translateX(-1100px);
		}
		40% {
			transform: translateX(900px);
		}
		40.01%,
		100% {
			transform: translateX(900px);
			visibility: hidden;
		}
	}
	@keyframes tray {
		50% {
			transform: rotate(-3deg) translateY(-0.6px);
		}
	}
	@keyframes drop {
		0%,
		45% {
			transform: translateY(-10px);
			opacity: 0;
		}
		52% {
			opacity: 1;
		}
		70% {
			transform: translateY(18px);
			opacity: 1;
		}
		82%,
		100% {
			transform: translateY(18px);
			opacity: 0;
		}
	}
	@keyframes steam {
		0% {
			transform: translateY(4px);
			opacity: 0;
		}
		35% {
			opacity: 0.8;
		}
		100% {
			transform: translateY(-7px);
			opacity: 0;
		}
	}
	@keyframes blink {
		0%,
		70% {
			opacity: 1;
		}
		71%,
		85% {
			opacity: 0.25;
		}
	}
	@keyframes drawer {
		0%,
		55%,
		100% {
			transform: translateY(0);
		}
		62%,
		85% {
			transform: translateY(4px);
		}
	}
	@keyframes flip {
		0%,
		100% {
			transform: translateY(0) scaleY(1);
		}
		35% {
			transform: translateY(-9px) scaleY(-1);
		}
		55% {
			transform: translateY(-3px) scaleY(1);
		}
	}
	@keyframes card {
		0%,
		30%,
		100% {
			transform: translateY(0);
		}
		45%,
		60% {
			transform: translateY(9px);
		}
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes page {
		0%,
		70%,
		100% {
			transform: rotate(0deg);
		}
		80%,
		90% {
			transform: rotate(-8deg) translateY(-1px);
		}
	}
	@media (forced-colors: active) {
		.scene {
			display: none;
		}
	}
	@media print {
		.scene {
			display: none;
		}
	}
</style>
