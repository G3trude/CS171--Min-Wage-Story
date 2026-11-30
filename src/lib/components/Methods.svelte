<!--
  Sources, methods and limitations. Collapsed by default so it reads as reference
  material after the conclusion, not as part of the story. It opens when the reader
  clicks it, or follows any "#methods" link on the page. Printing opens it (the source list
  belongs on paper) and puts it back as it was afterwards.
-->
<script>
	import { SOURCES, MA_CASE, TIPPED } from '#lib/data/reference.js';
	import { atMin2024 } from '#lib/storyData.js';

	const k = (n) => (n * 1000).toLocaleString('en-US'); // BLS counts are in thousands

	let open = $state(false);
	let summaryEl = $state();
	// "Close sources" at the end of the long panel: close it and put the reader back on the summary row.
	function closeSources() {
		open = false;
		requestAnimationFrame(() => {
			summaryEl?.focus();
			summaryEl?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
		});
	}
	$effect(() => {
		const ac = new AbortController();
		const o = { signal: ac.signal };
		const check = () => {
			if (location.hash === '#methods') open = true;
		};
		check();
		addEventListener('hashchange', check, o);
		// a second click on the same link does not fire hashchange, so listen for clicks too
		document.addEventListener('click', (e) => e.target.closest?.('a[href="#methods"]') && (open = true), o);
		// print: open first, then restore the reader's own state (`was`). beforeprint/afterprint,
		// and the print media query for browsers that only report that.
		let was = null;
		const pr = (e) => {
			if (e.type === 'beforeprint' || e.matches) was ??= open, (open = true);
			else if (was != null) (open = was), (was = null);
		};
		addEventListener('beforeprint', pr, o);
		addEventListener('afterprint', pr, o);
		matchMedia('print').addEventListener?.('change', pr, o);
		return () => ac.abort();
	});
</script>

<section id="methods" class="wrap methods" aria-labelledby="methods-h">
	<details bind:open>
		<summary bind:this={summaryEl}>
			<span class="sum-text">
				<h2 class="sum-title" id="methods-h">Sources, methods and limitations</h2>
				<span class="sum-hint">{open ? 'Hide' : 'Show definitions, how we built the data, limitations and the full source list'}</span>
			</span>
			<span class="chev" aria-hidden="true"></span>
		</summary>

		<nav class="mtoc" aria-label="In this section">
			<a href="#m-read">How to read this site</a>
			<a href="#m-defs">Definitions</a>
			<a href="#m-data">How we built the data</a>
			<a href="#m-limits">Limitations</a>
			<a href="#m-sources">Sources</a>
		</nav>

		<div class="howto" id="m-read">
			<h3>How to read this site</h3>
			<ul>
				<li><span class="key k-fed"></span>Blue is the federal minimum, or the group in focus. <span class="key k-ma"></span>Orange is Massachusetts. <span class="key k-trace"></span>Green is a group you picked in the dashboard. Gray is for comparison.</li>
				<li>Highlighted numbers in the story text can be pointed at (or tapped) to find them on the chart. Every number is also written out, so nothing depends on hovering.</li>
				<li>Every number on the page is computed from the data files in <code>data/raw/</code> and checked by automated tests (<code>npm test</code>).</li>
				<li>
					To see the numbers where you live, try the <a href="https://livingwage.mit.edu/" target="_blank" rel="noopener">MIT Living Wage Calculator for your county</a>
					and the <a href="https://www.dol.gov/agencies/whd/minimum-wage/state" target="_blank" rel="noopener">U.S. Department of Labor’s table of state minimum wages</a>.
				</li>
			</ul>
		</div>

		<div class="cols">
			<div class="prose">
				<h3 id="m-defs">Key definitions</h3>
				<dl>
					<dt>Those counted: at or below the federal minimum</dt>
					<dd>
						Hourly-paid wage and salary workers, ages 16+, in the United States, whose reported hourly rate was at or below the federal
						minimum in effect that year. This excludes salaried and self-employed workers. It also excludes workers earning a <em>state</em>
						minimum above the federal rate, such as $15 in Massachusetts. Source: Current Population Survey (BLS).
					</dd>
					<dt>Count</dt>
					<dd>The number of workers (BLS reports in thousands). In multi-year selections, shown as the average per year.</dd>
					<dt>Rate</dt>
					<dd>Of all hourly-paid workers in a group, the % at or below the federal minimum. Denominator: that group’s hourly-paid workers.</dd>
					<dt>Share of those counted</dt>
					<dd>Of all workers at or below the federal minimum, the % in a group. Denominator: everyone counted.</dd>
					<dt>Benefits: offered (access) vs. enrolled (participation)</dt>
					<dd>
						“Offered” means the employer makes the benefit available. “Enrolled” means the worker actually takes part. Take-up rate is enrolled ÷ offered.
						Paid sick leave is reported only as access. Wage groups are <em>occupations</em> ranked by average wage. They are not individual
						workers, and they are not the workers counted on this site. In March 2025, the 10th percentile was $15.00/hour.
					</dd>
					<dt>Hourly pay</dt>
					<dd>BLS hourly rates exclude tips, overtime and commissions, so “below $7.25” describes base pay, not total earnings.</dd>
				</dl>

				<h3 id="m-data">How we built the data</h3>
				<ul>
					<li>All raw files are in <code>data/raw/</code>. <code>npm run data</code> validates them and writes the JSON the site uses (see <code>DATA.md</code>).</li>
					<li>Timeline 1979–2024: BLS Table 10 (via FRED). The federal minimum is the rate in effect on July 1; the Massachusetts minimum is the rate on January 1 (FRED).</li>
					<li>Race, education and industry, 2003–2024: one-way tables from each year’s BLS report. Mining and construction are summed. BLS dashes (“–”) are treated as 0. A 2012 source inconsistency in private-industry totals is kept as published.</li>
					<li>
						Parts 2–4 picture the {k(atMin2024.atOrBelow)} counted in 2024 as 100 people, rounded to whole people. BLS rounds each count to the nearest thousand, so the
						{k(atMin2024.atMin)} paid exactly $7.25 and the {k(atMin2024.belowMin)} paid less add to {k(atMin2024.atMin + atMin2024.belowMin)}. Each grouping (pay, age, sex, hours,
						industry) is its own one-way table, so the figures are re-sorted, not followed: a figure is not the same person from one sort to the next.
					</li>
					<li>Age, sex and work schedule: 2024 only (BLS 2024, Table 1), in pairs that cover the whole group (16–24 / 25+, women / men, part-time / full-time). Part-time and full-time add to 99.9% of hourly workers and 99.4% of those at or below the minimum, because BLS cannot identify hours for a few multiple jobholders; that remainder is drawn as its own outlined “Not identified” figure.</li>
					<li>Industry: the three industries with the largest share of those counted are shown and the other nine BLS groups are folded into “Other industries” (outlined). All twelve are in the dashboard.</li>
					<li>Multi-year selections are pooled: add up the counts first, then divide.</li>
					<li>No cross-tabulations are inferred. Industry is never split by race or education, and separate demographic tables are never combined into profiles.</li>
					<li>Validation checks (run on every build): published percentages match counts ÷ totals; education and industry groups add up to the total within rounding; the 2024 rows match Table 1; the Massachusetts minimums match FRED.</li>
					<li>The “draw your guess” chart compares your line with the published yearly counts in your browser. Nothing you draw is saved or sent anywhere.</li>
				</ul>

				<h3 id="m-limits">Limitations</h3>
				<ul>
					<li>The data describe <em>who</em> and <em>where</em>, not <em>why</em>: they cannot show why employers set pay, hours and benefits as they do, or whether education or any other trait causes lower pay.</li>
					<li>The federal-minimum measure misses workers paid a state or local minimum above $7.25, and other low-wage workers. It is not a measure of poverty or hardship.</li>
					<li>Survey estimates for small groups (e.g. Asian workers, agriculture) are based on few respondents and can swing from year to year.</li>
					<li>2007–2009: the federal minimum changed mid-year. BLS compared each part of the year to the rate in effect then.</li>
					<li>Dollar amounts are not adjusted for inflation. The project data contains no price index.</li>
					<li>
						Living wage: {MA_CASE.geography}, four household types. {MA_CASE.livingWageNote} For two working adults, MIT’s hourly wage is per earner. MIT does not
						count tax credits or public benefits. This is a case study of one state, not a national figure. The budget for one adult is MIT’s:
						${MA_CASE.afterTaxNeed.toLocaleString('en-US')} in expenses + ${MA_CASE.taxes.toLocaleString('en-US')} in taxes = ${MA_CASE.preTaxNeed.toLocaleString('en-US')} a year (MIT rounds each item, so
						the items add to ${MA_CASE.expenses.reduce((a, e) => a + e.amount, 0).toLocaleString('en-US')}); for the other households the need is MIT’s hourly wage ×
						{MA_CASE.hoursPerYear.toLocaleString('en-US')} hours (× 2 for two earners). The climb at the start of Part 6
						draws the same comparison per hour: the share of a basic budget covered is the wage divided by the living wage for one adult, for a
						full-time year ({MA_CASE.hoursPerYear.toLocaleString('en-US')} hours), never shown as 100% below it.
					</li>
					<li>
						Tipped wages: federal cash wage ${TIPPED.federal.cashWage.toFixed(2)} + up to ${TIPPED.federal.tipCredit.toFixed(2)} tip credit = $7.25. In Massachusetts:
						${TIPPED.massachusetts.cashWage.toFixed(2)} cash wage, $15.00 total. {TIPPED.note}
					</li>
					<li>Processbook claims we could not verify against a source (such as “9 out of 10 are servers and bartenders”) are not used.</li>
				</ul>
			</div>

			<div>
				<h3 id="m-sources">Sources</h3>
				<ol class="sources">
					{#each SOURCES as s}
						<li><a href={s.url} rel="noopener" target="_blank">{s.name}</a><br /><span class="note">{s.used}</span></li>
					{/each}
				</ol>
				<p class="note">Web sources were retrieved and checked on October 25, 2026. Per-year BLS table URLs are listed in <code>data/raw/sources.json</code>.</p>
			</div>
		</div>
		<p class="close-row"><button type="button" class="close-sources btn" onclick={closeSources}>Close sources ↑</button></p>
	</details>
</section>

<style>
	.methods {
		padding: 8px 16px 40px;
	}
	/* a closing chapter: an ink rule on top, like "Takeaways" and "Explore the data" */
	details {
		border-top: 2px solid var(--ink);
		border-bottom: 1px solid var(--grid);
	}
	summary {
		list-style: none;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 16px 4px;
		color: var(--ink-2);
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary:hover {
		background: var(--surface-2);
	}
	.sum-text {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.sum-title {
		font-size: var(--fs-h3);
		margin: 0;
		color: var(--ink);
	}
	.mtoc {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 18px;
		padding: 12px 4px 4px;
		font-size: 0.875rem;
	}
	.mtoc a {
		display: inline-flex;
		align-items: center;
		min-height: 32px;
	}
	/* touch: every link here is a 44 px target */
	@media (pointer: coarse) {
		.mtoc a,
		.sources a {
			display: inline-flex;
			align-items: center;
			min-height: 44px;
		}
	}
	.howto {
		padding: 4px 4px 0;
		max-width: 52rem;
	}
	.howto ul {
		margin: 0;
	}
	.howto code {
		white-space: nowrap;
	}
	.key {
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		margin: 0 5px 0 2px;
		vertical-align: 0;
	}
	.k-fed {
		background: var(--fed);
	}
	.k-ma {
		background: var(--ma);
	}
	.k-trace {
		background: var(--trace);
	}
	.close-row {
		margin: 0;
		padding: 0 4px 20px;
	}
	.close-sources {
		font-size: 0.9375rem;
		font-weight: 600;
		min-height: 44px;
	}
	.sum-hint {
		font-size: 0.875rem;
	}
	.chev {
		flex: none;
		width: 10px;
		height: 10px;
		border-right: 2px solid var(--ink-2);
		border-bottom: 2px solid var(--ink-2);
		transform: rotate(45deg);
		transition: transform 200ms ease;
		margin-right: 8px;
	}
	details[open] .chev {
		transform: rotate(-135deg);
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
		gap: 40px;
		padding: 8px 4px 24px;
	}
	@media (max-width: 860px) {
		.cols {
			grid-template-columns: 1fr;
		}
	}
	/* sub-heads in the chapter-label voice: small caps-style label on a hairline */
	h3 {
		font-family: var(--font);
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--fed-deep);
		margin: 28px 0 10px;
		padding-bottom: 6px;
		border-bottom: 1px solid var(--grid);
	}
	dt {
		font-weight: 600;
		margin-top: 12px;
	}
	dd {
		margin: 2px 0 0;
		color: var(--ink-2);
		font-size: 0.9375rem;
	}
	ul,
	ol {
		padding-left: 20px;
		font-size: 0.9375rem;
	}
	li {
		margin-bottom: 6px;
	}
	.sources li {
		margin-bottom: 10px;
	}
	.sources li::marker {
		font-family: var(--serif);
		font-weight: 600;
		color: var(--fed-deep);
	}
	code {
		font-size: 0.85em;
		background: var(--surface-2);
		padding: 1px 4px;
		border-radius: 4px;
	}
</style>
