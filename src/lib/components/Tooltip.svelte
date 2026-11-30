<!--
  One shared tooltip for the whole page. It is visual only (aria-hidden): the same
  values reach keyboard and screen-reader users through each chart's aria-valuetext
  and the bars' aria-labels, so it is not a live region (a live region here would
  announce every mouse move). Positioned with a transform, so moving it never
  triggers layout.
-->
<script>
	import { tip } from '#lib/tooltip.svelte.js';

	let w = $state(0);
	let h = $state(0);
	let vw = $state(1000);

	// Keep the box on screen: flip left when near the right edge, below when near the top.
	let left = $derived(Math.max(8, Math.min(tip.x + 14, vw - w - 8)));
	let top = $derived(tip.y - h - 12 < 8 ? tip.y + 18 : tip.y - h - 12);

	// On touch screens a tooltip opened by a tap closes by itself after 3 s.
	let timer;
	$effect(() => {
		const isOpen = tip.open;
		clearTimeout(timer);
		if (isOpen && matchMedia('(pointer: coarse)').matches) {
			timer = setTimeout(() => (tip.open = false), 3000);
		}
		return () => clearTimeout(timer);
	});
</script>

<svelte:window bind:innerWidth={vw} onscroll={() => (tip.open = false)} />

<div
	class="tooltip"
	class:open={tip.open}
	bind:clientWidth={w}
	bind:clientHeight={h}
	style:transform="translate3d({left}px, {top}px, 0)"
	aria-hidden="true"
>
	{#if tip.open}
		<div class="title">{tip.title}</div>
		{#each tip.rows as r}
			<div class="row">
				{#if r.color}<span class="key" style:background={r.color}></span>{/if}
				<strong>{r.value}</strong>
				<span class="label">{r.label}</span>
			</div>
		{/each}
	{/if}
</div>

<style>
	.tooltip {
		position: fixed;
		left: 0;
		top: 0;
		z-index: 50;
		pointer-events: none;
		max-width: min(320px, calc(100vw - 16px));
		background: var(--surface);
		color: var(--ink);
		border: 1px solid var(--border);
		border-radius: 10px;
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.08),
			0 12px 32px rgba(0, 0, 0, 0.2);
		padding: 9px 12px 10px;
		font-size: 0.8125rem;
		line-height: 1.35;
		opacity: 0;
		transition: opacity var(--dur-fast) ease;
	}
	.tooltip.open {
		opacity: 1;
	}
	/* the headline voice of the page: serif title on a hairline */
	.title {
		font-family: var(--serif);
		font-size: 0.975rem;
		font-weight: 600;
		line-height: 1.25;
		padding-bottom: 6px;
		margin-bottom: 6px;
		border-bottom: 1px solid var(--grid);
		font-variant-numeric: tabular-nums lining-nums;
	}
	.row {
		display: flex;
		align-items: baseline;
		gap: 6px;
		margin-top: 2px;
	}
	.row strong {
		font-variant-numeric: tabular-nums lining-nums;
		white-space: nowrap;
	}
	.label {
		color: var(--ink-2);
	}
	.key {
		display: inline-block;
		width: 12px;
		height: 4px;
		border-radius: 2px;
		flex: none;
		transform: translateY(-3px);
	}
	@media (forced-colors: active) {
		.tooltip {
			border-color: CanvasText;
		}
		.key {
			forced-color-adjust: none;
		}
	}
</style>
