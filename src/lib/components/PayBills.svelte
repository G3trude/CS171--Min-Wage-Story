<!--
  Pay the bills (Part 6), a small game: one paycheck, a full-time year at the Massachusetts
  minimum wage (yearlyPay(), #lib/living.js), against one adult's yearly bills in MIT's living
  wage budget (MA_CASE.expenses, #lib/data/reference.js); every amount, count and total in the
  text is computed from these. A bill can be paid only while what is left covers all of it, and
  a paid one can be taken back. The paycheck never covers them all: that is the point. A paid bill is stamped "Paid". No live
  region (Part 6 already has its one): the result is plain text, each button carries its state.
-->
<script>
	import { MA_CASE as C } from '#lib/data/reference.js';
	import { yearlyPay } from '#lib/living.js';
	import { fmtUSD } from '#lib/format.js';
	import { reduced } from '#lib/motion.js';

	const bills = C.expenses; // one adult's yearly expenses: { item, amount }
	const paycheck = yearlyPay(); // a full-time year at the Massachusetts minimum, before taxes
	const usd = (v) => fmtUSD(v, 0);
	const sum = (a) => a.reduce((s, b) => s + b.amount, 0);
	const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0]); // "A, B and C"

	let order = $state([]); // names of the paid bills, in the order paid
	let paid = $derived(order.map((name) => bills.find((b) => b.item === name)));
	let unpaid = $derived(bills.filter((b) => !order.includes(b.item)));
	let left = $derived(paycheck - sum(paid));
	let stuck = $derived(unpaid.length > 0 && unpaid.every((b) => b.amount > left)); // bills remain and what is left covers none
	let result = $derived(
		!order.length
			? 'Nothing is paid yet.'
			: stuck
				? `Nothing else fits in the paycheck. Still unpaid: ${list(unpaid.map((b) => b.item))}, ${usd(sum(unpaid))} a year (${usd(Math.round(sum(unpaid) / 12))} a month). And taxes have not come out yet.`
				: `Paid ${order.length} of ${bills.length} bills.`
	);

	let shaking = $state(''); // the bill that just refused a click
	let timer;
	let billsEl = $state();
	function toggle(b) {
		if (order.includes(b.item)) order = order.filter((name) => name !== b.item);
		else if (b.amount <= left) order = [...order, b.item];
		else if (!reduced()) {
			clearTimeout(timer);
			shaking = b.item;
			timer = setTimeout(() => (shaking = ''), 400);
		}
	}
	function reset() {
		order = [];
		billsEl.querySelector('button').focus(); // "Start over" is about to go: focus returns to the first bill
	}
</script>

<div class="pay">
	<p class="pay-q" id="pay-q"><b>Your turn.</b> A full-time year at {usd(C.minimumWage)} pays {usd(paycheck)} before taxes. Pay the bills of a basic life for one adult in Massachusetts, in the order you choose.</p>
	<p class="pay-left">Left in the paycheck: <b class="tnum">{usd(left)}</b></p>
	<div class="pay-check" aria-hidden="true" data-track>
		{#each paid as b (b.item)}
			<i class="pay-seg" data-mark data-focus style:width="{(100 * b.amount) / paycheck}%">{#if (100 * b.amount) / paycheck >= 14}{b.item.split(' ')[0]}{/if}</i>
		{/each}
	</div>
	<div class="pay-bills" role="group" aria-labelledby="pay-q" bind:this={billsEl}>
		{#each bills as b (b.item)}
			{@const isPaid = order.includes(b.item)}
			{@const short = !isPaid && b.amount > left}
			<button type="button" class="pay-bill" class:short class:shake={shaking === b.item} aria-pressed={isPaid} aria-disabled={short ? 'true' : null} onclick={() => toggle(b)}>
				<b class="pb-n">{b.item}</b>
				<span class="pb-a tnum">{usd(b.amount)} a year</span>
				<b class="pb-s">{isPaid ? 'Paid' : short ? `${usd(b.amount - left)} short` : ''}</b>
			</button>
		{/each}
	</div>
	<p class="pay-result">{result}</p>
	{#if order.length}<button type="button" class="btn pay-reset" onclick={reset}>Start over</button>{/if}
</div>

<style>
	.pay {
		margin: 18px 0 22px;
		padding-top: 14px;
		border-top: 1px solid var(--grid);
		max-width: 40rem;
	}
	.pay-q,
	.pay-result {
		margin: 0 0 10px;
		font-size: 1rem;
		line-height: 1.45;
	}
	.pay-q b {
		font-family: var(--serif);
		font-weight: 600;
		color: var(--fed-deep);
	}
	.pay-left {
		margin: 0 0 6px;
		font-size: 0.875rem;
		color: var(--ink-2);
	}
	.pay-left b {
		font: 600 1.6rem/1 var(--serif);
		font-variant-numeric: tabular-nums lining-nums; /* again: the shorthand resets what .tnum sets */
		color: var(--ink);
	}
	/* the paycheck: its full length is the year's pay; what is not spent stays an empty track */
	.pay-check {
		display: flex;
		height: 28px;
		border-radius: 6px;
		overflow: hidden;
		background: var(--grid);
		box-shadow: inset 0 0 0 1px var(--border);
	}
	/* one paid bill, true to scale */
	.pay-seg {
		overflow: hidden;
		padding-right: 2px; /* a clipped label stops before the gap */
		background: var(--fed);
		box-shadow: inset -2px 0 0 var(--grid);
		color: var(--on-fed);
		font: normal 600 0.75rem/28px var(--font);
		text-indent: 6px;
		text-overflow: ellipsis;
		white-space: nowrap;
		clip-path: inset(0); /* where pay-in ends: the piece has its true width at once and is wiped in */
		animation: pay-in 240ms var(--ease-out);
	}
	@keyframes pay-in {
		from {
			clip-path: inset(0 100% 0 0);
		}
	}
	.pay-bills {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(9.5rem, 100%), 1fr));
		gap: 8px;
		margin: 12px 0;
	}
	.pay-bill {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 44px;
		padding: 8px 10px;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface);
		color: var(--ink);
		font-size: 0.9375rem;
		line-height: 1.3;
		text-align: left;
		overflow-wrap: anywhere;
		cursor: pointer;
		transition:
			background-color var(--dur-fast) ease,
			border-color var(--dur-fast) ease,
			color var(--dur-fast) ease;
	}
	.pb-a {
		font-family: var(--serif);
	}
	.pay-bill[aria-pressed='false'] .pb-a {
		color: var(--ink-2);
	}
	.pb-s {
		align-self: flex-start;
		box-sizing: content-box;
		min-height: 1.3em; /* one line, kept while empty: the slips never change height */
		margin-top: 2px;
		padding: 1.5px 0; /* the room of the stamp's edge (not a transparent border: forced colours would draw it) */
		border-radius: 3px;
		font-size: 0.8125rem;
	}
	/* a paid bill is stamped */
	.pay-bill[aria-pressed='true'] .pb-s {
		padding: 0 6px;
		border: 1.5px solid;
		rotate: -5deg;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		animation: pay-stamp 240ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}
	@keyframes pay-stamp {
		from {
			scale: 1.8;
			opacity: 0;
		}
	}
	.pay-bill[aria-pressed='true'] {
		background: var(--fed);
		border-color: var(--fed);
		color: var(--on-fed);
	}
	@media (hover: hover) {
		.pay-bill:hover {
			border-color: var(--ink-2);
		}
	}
	/* not enough left to pay it: a dashed orange edge, and its words stay in the text colour */
	.pay-bill.short {
		border: 1px dashed var(--ma);
		cursor: not-allowed;
	}
	.pay-bill.shake {
		animation: pay-shake 150ms ease-in-out 2;
	}
	@keyframes pay-shake {
		25% {
			translate: -4px 0;
		}
		75% {
			translate: 4px 0;
		}
	}
	@media (forced-colors: active) {
		.pay-bill[aria-pressed='true'] {
			outline: 2px solid Highlight;
			outline-offset: -2px;
		}
	}
	/* after the forced-colours ring, so a paid bill still shows keyboard focus there */
	.pay-bill:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.pay-seg,
		.pay-bill,
		.pay-bill .pb-s,
		.pay-bill.shake {
			animation: none;
			transition: none;
		}
	}
	@media print {
		.pay {
			display: none;
		}
	}
</style>
