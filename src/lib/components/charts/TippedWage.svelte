<!--
  How a federal tipped wage reaches $7.25 an hour: the $2.13 cash wage, plus up to $5.12
  of tips the employer may count (the tip credit). Same lockup as the people grids next to
  it (header, big number + phrase), then a stacked dollar bar with its own axis.

  Build-in: the cash wage fills, then the tips piece fills in five coin-sized steps, like
  tips adding up; each label fades in once its piece is full (not clipped while it grows).
  The story's coins land on the tips piece (`data-coin-target`), so `buildDelay` is longer
  when they fall (Story.svelte, COIN_BUILD). Off under reduced motion and when `build` is
  false (read once, at mount).
-->
<script>
	import { untrack } from 'svelte';
	import { TIPPED } from '#lib/data/reference.js';

	let { build = true, buildDelay = 250 } = $props();
	const f = TIPPED.federal;
	const ticks = [0, f.cashWage, f.minimum];
	const usd = (v) => `$${v.toFixed(2)}`;

	let root = $state();
	let phase = $state('static');
	$effect(() => {
		if (!root || typeof IntersectionObserver === 'undefined') return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const [play, wait] = untrack(() => [build, buildDelay]);
		if (!play) return;
		phase = 'armed';
		let timer;
		const io = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) return;
				io.disconnect();
				timer = setTimeout(() => (phase = 'go'), wait);
			},
			{ threshold: 0.2 }
		);
		io.observe(root);
		return () => {
			io.disconnect();
			clearTimeout(timer);
		};
	});
</script>

<div class="tw" class:armed={phase === 'armed'} class:go={phase === 'go'} bind:this={root}>
	<p class="hd">Federal tipped wage</p>
	<p class="num-line"><b class="big tnum">{usd(f.cashWage)}</b><span>an hour in cash + up to {usd(f.tipCredit)} in tips = {usd(f.minimum)}</span></p>
	<div class="bar" role="img" aria-label="Federal rule: the employer pays at least {usd(f.cashWage)} cash wage; up to {usd(f.tipCredit)} can come from tips; if tips fall short the employer must make up the difference to {usd(f.minimum)}.">
		<div class="piece cash" data-mark style:width="{(100 * f.cashWage) / f.minimum}%"><span>{usd(f.cashWage)}</span></div>
		<div class="piece tips" data-mark data-coin-target style:width="{(100 * f.tipCredit) / f.minimum}%"><span>up to {usd(f.tipCredit)} from tips</span></div>
	</div>
	<div class="haxis" aria-hidden="true">
		{#each ticks as t}<span class="tick" class:first={t === 0} class:last={t === f.minimum} style:left="{(100 * t) / f.minimum}%">{usd(t)}</span>{/each}
	</div>
	<p class="haxis-title">Dollars per hour</p>
	<div class="leg">
		<span><i class="cash"></i>Cash wage paid by the employer (at least {usd(f.cashWage)}, unchanged since 1991)</span>
		<span><i class="tips"></i>Tip credit: if tips fall short, the employer must pay the difference</span>
	</div>
</div>

<style>
	.tw {
		min-width: 0;
	}
	.bar {
		display: flex;
		height: 46px;
		border-radius: 6px;
		overflow: hidden;
		margin-bottom: 2px;
	}
	.haxis-title {
		margin: 0 0 12px;
	}
	.piece {
		display: flex;
		align-items: center;
		padding: 0 9px;
		color: var(--on-fed);
		font-size: 0.8125rem;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		min-width: 4px;
		flex: none;
		box-shadow: inset -2px 0 0 var(--page);
	}
	.piece:last-child {
		box-shadow: none;
	}
	.cash {
		background: var(--fed);
	}
	.tips {
		background: repeating-linear-gradient(45deg, var(--fed-soft) 0 6px, var(--surface-2) 6px 12px);
		color: var(--ink);
	}
	.armed .piece {
		clip-path: inset(0 100% 0 0);
	}
	.go .piece {
		animation: tw-reveal 260ms cubic-bezier(0.25, 0.7, 0.3, 1) backwards;
	}
	/* five coin-sized steps, as the coins land */
	.go .tips {
		animation-delay: 220ms;
		animation-duration: 700ms;
		animation-timing-function: steps(5, end);
	}
	@keyframes tw-reveal {
		from {
			clip-path: inset(0 100% 0 0);
		}
		to {
			clip-path: inset(0 0 0 0);
		}
	}
	/* each label waits until its piece is full */
	.go .piece span {
		animation: tw-fade 220ms ease-out 260ms backwards;
	}
	.go .tips span {
		animation-delay: 920ms;
	}
	@keyframes tw-fade {
		from {
			opacity: 0;
		}
	}
	.leg {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding-top: 10px;
		border-top: 1px solid var(--grid);
		font-size: 0.8125rem;
		color: var(--ink-2);
		line-height: 1.35;
	}
	.leg span {
		display: flex;
		gap: 8px;
	}
	.leg i {
		flex: none;
		width: 12px;
		height: 12px;
		border-radius: 3px;
		margin-top: 2px;
	}
	.leg i.tips {
		background: repeating-linear-gradient(45deg, var(--fed-soft) 0 3px, var(--surface-2) 3px 6px);
	}
</style>
