<!--
  Pick one, then see: at the end of Part 3 the reader picks where they think most of the 100
  work (three industries, in everyday words), then moves on to the industry sort, which opens
  with the answer (Story.svelte, bridgeOf). Like Predict.svelte: optional, not saved, and
  focus moves to the answer.
-->
<script>
	import { predict, INDUSTRY_PICKS } from '#lib/predict.svelte.js';

	let { onanswer } = $props();
	function pick(key) {
		predict.industry = key;
		onanswer?.();
	}
</script>

<div class="pick" role="group" aria-labelledby="po-q">
	<p class="po-q" id="po-q"><b>One more guess.</b> Where do you think most of the 100 work?</p>
	<div class="po-row">
		{#each INDUSTRY_PICKS as o (o.key)}
			<button class="btn" type="button" aria-pressed={predict.industry === o.key} onclick={() => pick(o.key)}>{o.label}</button>
		{/each}
	</div>
</div>

<style>
	.pick {
		margin: 18px 0 6px;
		padding: 14px 0 4px;
		border-top: 1px solid var(--grid);
		max-width: 30rem;
	}
	.po-q {
		margin: 0 0 10px;
		font-size: 1rem;
		line-height: 1.45;
	}
	.po-q b {
		font-family: var(--serif);
		font-weight: 600;
		color: var(--fed-deep);
	}
	.po-row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	@media print {
		.pick {
			display: none;
		}
	}
</style>
