<!--
  Predict, then see: at the end of Part 2 the reader guesses how many of the 100 are 16 to 24
  years old (a slider, and a row of 100 dots that fills to the guess), then "Sort them and see"
  moves on to the next step, where the same 100 figures re-sort by age and the text answers
  the guess (Story.svelte, bridgeOf). The dots are plain circles, not the person figure: a
  guess is not data. Keyboard: the slider, then the button; focus moves to the answer.
-->
<script>
	import { predict } from '#lib/predict.svelte.js';

	let { onanswer } = $props();
	let v = $state(predict.age ?? 25);
	function go() {
		predict.age = v;
		onanswer?.();
	}
</script>

<div class="predict" role="group" aria-labelledby="pq-q">
	<p class="pq-q" id="pq-q"><b>Your turn.</b> Of these 100 people, how many do you think are 16 to 24 years old?</p>
	<div class="pq-row">
		<input type="range" min="0" max="100" step="1" bind:value={v} aria-labelledby="pq-q" aria-valuetext="{v} of 100" />
		<span class="pq-v" aria-hidden="true"><b>{v}</b> of 100</span>
	</div>
	<svg class="pq-dots" viewBox="0 0 200 9" aria-hidden="true">
		{#each { length: 100 } as _, k}
			<circle cx={(k % 50) * 4 + 2} cy={Math.floor(k / 50) * 4.5 + 2} r="1.55" class:on={k < v} />
		{/each}
	</svg>
	<p class="pq-go">
		<button class="btn primary" type="button" onclick={go}>Sort them and see <span aria-hidden="true">↓</span></button>
		{#if predict.age != null}<span class="note">You guessed {predict.age}.</span>{/if}
	</p>
</div>

<style>
	.predict {
		margin: 18px 0 6px;
		padding: 14px 0 4px;
		border-top: 1px solid var(--grid);
		max-width: 30rem;
	}
	.pq-q {
		margin: 0 0 10px;
		font-size: 1rem;
		line-height: 1.45;
	}
	.pq-q b {
		font-family: var(--serif);
		font-weight: 600;
		color: var(--fed-deep);
	}
	.pq-row {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.pq-row input {
		flex: 1;
		min-width: 0;
		accent-color: var(--fed);
		height: 28px;
	}
	.pq-v {
		flex: none;
		min-width: 6.5em;
		font-size: 0.875rem;
		color: var(--ink-2);
	}
	.pq-v b {
		font: 600 1.6rem/1 var(--serif);
		color: var(--ink);
		font-variant-numeric: tabular-nums lining-nums;
	}
	.pq-dots {
		display: block;
		width: 100%;
		margin: 8px 0 12px;
	}
	.pq-dots circle {
		fill: var(--ref-3);
		transition: fill 120ms linear;
	}
	.pq-dots circle.on {
		fill: var(--fed);
	}
	.pq-go {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
		margin: 0;
	}
	@media (forced-colors: active) {
		.pq-dots circle {
			fill: GrayText;
		}
		.pq-dots circle.on {
			fill: Highlight;
		}
	}
	@media print {
		.predict {
			display: none;
		}
	}
</style>
