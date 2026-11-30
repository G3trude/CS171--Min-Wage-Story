// Scrollytelling copy, written to read as one story. Each step is a short run of prose:
// the `bridge` picks up where the last step left off, the `title` is the step's finding
// (set in bold inside the same paragraph, and its heading for screen readers), and the
// `body` carries on from there. `why` (what it means) and `caveat` (a limit of the data)
// close the same paragraph as plain sentences, with no labels or boxes, so the reader
// never leaves the story. Every number here is checked against the
// data by `npm test` (scripts/test-aggregate.mjs), which also keeps each step under 85 words.
//
// Fields used by Story.svelte:
//   part / partTitle / partStart  chapter (1–5); partStart marks the first step of a part
//   kicker   the "Part N · title" eyebrow (set by `part()` below)
//   bridge / bridgeNoGuess  transition sentence; bridgeNoGuess replaces it when the
//            reader did not draw a guess
//   why      what the finding means, one closing sentence
//   caveat   a limit of the data behind the finding, one closing sentence
//   alt      for screen readers: what the step's chart shows and its key numbers, in one
//            or two sentences (≤ 40 words; its numbers are asserted like the rest)
//   source   the chart's source line. Steps of a part that use the same sources share one
//            string, so the part shows it once.
//   tl       the TimelineChart props for a 'tl-*' step (measure, xDomain, annotations,
//            showGuess, scrub, gap, ageWalk, climb, …); annotations may carry `short` for narrow charts
//   (no step links out of the story: the dashboard comes after it, with its own questions)
//   people   for 'split', 'who', 'who-sex', 'who-hours', 'industry': the grouping the
//            "100 people" chart shows (PeopleStory mode)
// Arc: Part 1 sets up "on the surface, good news" (count, then rate), turns at the
// jumps, and pays it off on tl-ma ("the good news has a catch"). Part 2 opens with
// "Now look underneath" (the takeaways' "On the surface" / "Underneath" tiers). Each
// later chapter hook names what the last part showed and asks the next question:
// "That is their pay. Now, who are they?" / "…where do they work?" / "…what else comes
// with a low-paid job?" The test checks that hooks of Parts 2–5 ask a question.
// Terms, one name per idea:
//   counted / those counted  paid at or below the FEDERAL minimum in that year's survey
//   rate     % of a group's own hourly workers who are counted (Part 1's line is the rate
//            of all hourly workers)
//   share    a group's % of a population: of those counted, unless it says "among all
//            hourly workers". The 100-people grids compare shares ("more than twice their
//            share among all hourly workers"), never "twice as many": the grids differ in scale.
//   1 in N   Math.round(100 / published %): about 1 in 7 (13.4%), about 1 in 100 (1.0%)
// Only say what the project's data can check (no industry detail beyond the BLS groups,
// no other states than Massachusetts, no inflation numbers).
// Body shorthand (expanded below, so STEPS holds plain HTML): {text} is a number,
// <span class="num">text</span>; {YYYY|text} is a number tied to one year, with
// data-year="YYYY", so hovering it points at that year on the chart.
// «text» marks a scene the reader is asked to picture (body or why): it is set in the story's
// own voice, the italic serif (`.picture`, Story.svelte). Expanded here for the body; `why` keeps
// the marks and Story.svelte expands them (picture()).
export const picture = (t) => (t ?? '').replace(/«([^»]+)»/g, '<span class="picture">$1</span>');
const num = (s) => ({ ...s, body: picture(s.body.replace(/\{(?:(\d{4})\|)?([^{}]+)\}/g, (_, y, t) => `<span class="num"${y ? ` data-year="${y}"` : ''}>${t}</span>`)) });
const BLS = 'Source: BLS, Characteristics of minimum wage workers (CPS annual averages). Hourly-paid workers, ages 16+, U.S.';
// Part 1 also draws the federal and Massachusetts minimums: one source line for its five steps
const BLS_WAGES =
	'Sources: BLS, Characteristics of minimum wage workers (CPS annual averages), hourly-paid workers ages 16+, U.S.; federal minimum: U.S. Department of Labor; Massachusetts: FRED STTMINWGMA (rate on January 1). Dollars are not adjusted for inflation.';
const part = (n, partTitle) => ({ part: n, partTitle, kicker: `Part ${n} · ${partTitle}` });
const P1 = part(1, 'The good news');
const P2 = part(2, 'Less than $7.25');
const P3 = part(3, 'Who they are');
const P4 = part(4, 'Where they work');
const P5 = part(5, 'More than a paycheck');
const FULL = [1979, 2024];
const RAISES_0709 = { from: 2007, to: 2009.6, label: '2007–09 raises' };
// the "100 people" steps of Parts 3–4 (chart title, screen-reader text) and the rate lines
const sortedBy = (by) => `The same 100, sorted by ${by}, next to all hourly workers as 100 people (2024)`;
const grids = (by, n, what, m) => `Two grids of 100 figures, 2024, sorted by ${by}: ${n} of the 100 counted ${what}, against ${m} of 100 among all hourly workers.`;
const rateTitle = (g) => `The rate by ${g}: % of each group’s hourly workers who were counted, 2003–2024`;
const rateLines = (g) => `Line chart of each ${g} group’s rate, 2003–2024, with all hourly workers dashed.`;

export const STEPS = [
	{
		chart: 'tl-count',
		...P1,
		partStart: true,
		bridge: 'Here is what really happened. Your guess is the dashed line.',
		bridgeNoGuess: 'Here is what really happened.',
		title: 'In 1979, 6.9 million hourly workers were paid the federal minimum wage or less. By 2024, 843,000 were.',
		body: `<p>From {1979|1979} to {2024|2024}, the number fell by about {88%}. On the surface, that is good news. But a number can fall for more than one reason.</p>`,
		chartTitle: 'Hourly workers paid at or below the federal minimum, 1979–2024 (millions)',
		alt: 'Line chart of hourly workers paid at or below the federal minimum, 1979–2024: 6.9 million in 1979, 843,000 in 2024.',
		source: BLS_WAGES,
		tl: {
			measure: 'count',
			xDomain: FULL,
			showGuess: true,
			scrub: true,
			annotations: [
				{ year: 1979, text: '1979: 6.9 million', short: '6.9M', dy: -12 },
				{ year: 2024, text: '2024: 843,000', short: '843,000', anchor: 'end', dy: -14 }
			],
			showWage: false
		}
	},
	{
		chart: 'tl-share',
		...P1,
		bridge: 'Did fewer people simply work by the hour? No. The hourly workforce grew, from 52 million to 80 million.',
		title: 'As a rate, the fall is just as steep: from about 1 in 7 hourly workers to about 1 in 100.',
		body: `<p>«Picture a room of 100 hourly workers in {2024|2024}: about one of them would be counted.»</p>`,
		chartTitle: 'Rate: % of hourly workers paid at or below the federal minimum, 1979–2024',
		alt: 'Line chart of the rate, 1979–2024: 13.4% of hourly workers in 1979 (about 1 in 7), 1.0% in 2024 (about 1 in 100).',
		source: BLS_WAGES,
		tl: {
			measure: 'pct',
			xDomain: FULL,
			annotations: [
				{ year: 1979, text: '1979: 13.4%, about 1 in 7', short: '13.4%', dy: -12 },
				{ year: 2024, text: '2024: 1.0%, about 1 in 100', short: '1.0%', anchor: 'end', dy: -14 }
			],
			showWage: false
		}
	},
	{
		chart: 'tl-jumps',
		...P1,
		bridge: 'But look closer. The line does not slide down smoothly. It jumps.',
		title: 'Every big jump came with a raise in the federal minimum.',
		body: `<p>When the minimum goes up, people paid a little above the old one are suddenly at or below the new one. So the rate jumps: from {1990|5.1%} in 1990 to {1991|8.4%} in 1991.</p>`,
		why: 'The count follows the minimum, not people’s lives: it tells us who is paid at or below one number, not who earns too little to live on.',
		chartTitle: 'Top: the rate. Bottom: the federal minimum. Dotted lines: raises.',
		alt: 'Two stacked charts, 1979–2024. Top: the rate, whose big jumps all come with raises (5.1% in 1990, 8.4% in 1991); bottom: the federal minimum, in steps from $2.90 to $7.25.',
		source: BLS_WAGES,
		tl: {
			measure: 'pct',
			xDomain: FULL,
			annotations: [
				{ year: 1990, text: '1990: 5.1%', short: '5.1%', anchor: 'end', dy: -12, minor: true },
				{ year: 1991, text: '1991: 8.4%', short: '8.4%', dy: -12 }
			],
			jumps: true,
			climb: true,
			showWage: true,
			showMA: false
		}
	},
	{
		chart: 'tl-zoom',
		...P1,
		bridge: 'The steepest climb came just before the line stopped moving. Here it is, up close.',
		title: 'From 2007 to 2010, three raises in a row brought the largest rise since 1979.',
		body: `<p>Congress raised the minimum each July, from {$5.15} to {$7.25}. The count more than doubled: from {2007|1.7 million} people to {2010|4.4 million}.</p>`,
		caveat: 'The 2007–09 recession hit at the same time, so this chart cannot pull the two apart.',
		chartTitle: 'Zoomed in to 2005–2012. Top: the rate. Bottom: the federal minimum.',
		alt: 'Zoomed in to 2005–2012: the federal minimum rises from $5.15 to $7.25 in three July raises, and the rate from 2.3% in 2007 to 6.0% in 2010.',
		source: BLS_WAGES,
		tl: {
			measure: 'pct',
			xDomain: [2005, 2012],
			annotations: [
				{ year: 2007, text: '2.3%', short: '2.3%', anchor: 'middle', dy: -12 },
				{ year: 2010, text: '6.0%', short: '6.0%', anchor: 'middle', dy: -12 }
			],
			jumps: true,
			band: RAISES_0709,
			showWage: true,
			showMA: false
		}
	},
	{
		chart: 'tl-ma',
		...P1,
		bridge: 'Then the raises stopped.',
		title: 'Since 2009 the federal minimum has not moved. Massachusetts has.',
		body: `<p>«Picture a 16-year-old starting a $7.25 job in {2009|2009}. By {2024|2024} they were 31, and the federal minimum was still {$7.25}.» From {2010|2010} on, the rate fell every year. One reason it fell: Massachusetts raised its minimum to {2023|$15 in 2023}, and a worker paid $15 is <strong>not</strong> counted.</p>`,
		why: 'So the good news has a catch: the line it is measured against stopped moving.',
		chartTitle: 'Top: the rate. Bottom: federal (blue) and Massachusetts (orange) minimum wage, shaded from July 2009.',
		alt: 'Shaded from July 2009: the federal minimum stays at $7.25 while Massachusetts reaches $15 in 2023, and the rate falls every year from 2010.',
		source: BLS_WAGES,
		tl: {
			measure: 'pct',
			xDomain: FULL,
			annotations: [],
			shade: [2009.56, 2024],
			gap: true,
			ageWalk: true,
			showWage: true,
			showMA: true
		}
	},
	{
		chart: 'split',
		...P2,
		partStart: true,
		people: 'pay',
		bridge: 'So who is still under that frozen line, and what are they paid? Picture the 843,000 counted in 2024 as 100 people.',
		title: '90 of the 100 are paid less than $7.25 in base pay.',
		body: `<p>Only {10} are paid exactly $7.25. How can the rest be paid less? It can be legal: tipped workers, such as servers, can be paid <strong>$2.13 an hour</strong> if tips bring them up to $7.25.</p>`,
		caveat: 'The pay figures leave out tips, which change from shift to shift.',
		chartTitle: 'The 843,000 counted in 2024 as 100 people, by base pay, and how a federal tipped wage adds up',
		alt: '100 figures for the 843,000 counted in 2024: 90 paid less than $7.25 in base pay, 10 exactly $7.25. A bar: a $2.13 tipped wage plus $5.12 in tips makes $7.25.',
		source: 'Sources: BLS 2024 report, Table 1; U.S. DOL Fact Sheet #15 (tipped employees).'
	},
	{
		chart: 'who',
		...P3,
		partStart: true,
		people: 'age',
		bridge: 'That is what the 100 are paid. But who are they? Sort the same 100 by age.',
		title: '43 of the 100 are 16 to 24 years old: teenagers and young adults.',
		body: `<p>If all 80 million hourly workers were 100 people, only {20} would be that young. So young workers have more than twice their share among all hourly workers.</p>`,
		chartTitle: sortedBy('age'),
		alt: grids('age', 43, 'are 16 to 24 years old', 20),
		source: BLS
	},
	{
		chart: 'who-sex',
		...P3,
		people: 'sex',
		bridge: 'Now sort them again, into women and men.',
		title: '62 of the 100 are women.',
		body: `<p>Among all hourly workers, it is an even split: {50} women in every 100.</p>`,
		chartTitle: sortedBy('sex'),
		alt: grids('sex', 62, 'are women', 50),
		source: BLS
	},
	{
		chart: 'who-hours',
		...P3,
		people: 'hours',
		bridge: 'One more sort: how many hours a week they work.',
		title: '56 of the 100 work part-time.',
		body: `<p>Among all hourly workers, only {25} in 100 do. So part-time workers, too, have more than twice their share among all hourly workers. Low pay for fewer hours makes a thin paycheck.</p>`,
		caveat: 'Each sort comes from a separate table: the 43 young workers are not necessarily among the 62 women.',
		chartTitle: sortedBy('hours worked'),
		alt: grids('hours worked', 56, 'work part-time', 25),
		source: BLS
	},
	{
		chart: 'edu',
		...P3,
		bridge: 'Sorting shows who is counted. A rate asks: who is most likely to be counted?',
		title: 'Workers without a high school diploma were the most likely to be counted.',
		body: `<p>Their rate (blue) was the highest in {21 of 22 years}. In {2010|2010} it was {13.2%}, more than twice the rate of all hourly workers (dashed). By {2024|2024} the gap had narrowed.</p>`,
		caveat: 'Education goes with age, place and industry, so this is a link, not a cause.',
		chartTitle: rateTitle('education'),
		alt: rateLines('education') + ' Workers without a high school diploma are highest in 21 of 22 years, at 13.2% in 2010; by 2024 the gap has narrowed.',
		source: BLS
	},
	{
		chart: 'race',
		...P3,
		bridge: 'By race, the share and the rate tell two different stories.',
		title: 'Most of those counted are White, as are most hourly workers, but Black workers usually had the highest rate.',
		body: `<p>Black workers had the highest rate in {14 of 22 years}, as in {2010|2010}. By {2024|2024} the rates were close.</p>`,
		caveat: 'Hispanic workers can be of any race, so the groups overlap.',
		chartTitle: rateTitle('race/ethnicity'),
		alt: rateLines('race/ethnicity') + ' Black workers are highest in 14 of 22 years; by 2024 the rates are close.',
		source: BLS
	},
	{
		chart: 'industry',
		...P4,
		partStart: true,
		people: 'industry',
		bridge: 'That is who they are. Where do they work? Sort the 100 one last time.',
		title: '65 of the 100 work in leisure and hospitality.',
		body: `<p>If all hourly workers were 100 people, only {12} would. So leisure and hospitality workers have more than five times their share among all hourly workers.</p>`,
		why: '«Picture the people who bring your food, pour your drink or clean your hotel room.» That is leisure and hospitality.',
		chartTitle: sortedBy('industry'),
		alt: grids('industry', 65, 'work in leisure and hospitality', 12),
		source: BLS + ' Industry of the job held.'
	},
	{
		chart: 'benefits',
		...P5,
		partStart: true,
		bridge: 'A paycheck is only part of a job. What happens when you get sick? Here the data covers all private-industry jobs.',
		title: 'The lowest-paid jobs are the least likely to come with benefits.',
		body: `<p>In the lowest-paid tenth of private-industry jobs, {41%} had paid sick leave and {31%} were offered health insurance. In the top tenth, both were {96%}.</p>`,
		why: '«Imagine waking up with a fever.» For the other 59%, a sick day can mean a day without pay.',
		chartTitle: 'Private-industry workers with employer benefits, by pay, March 2025',
		alt: 'Rows of figures for private-industry jobs, March 2025. Lowest- vs. highest-paid tenth: paid sick leave 41% vs. 96%; health insurance offered to 31% vs. 96%.',
		source: 'Source: BLS National Compensation Survey, Employee Benefits in the United States, March 2025, Tables 1, 2, 6. “Lowest-paid 10%” = jobs whose average wage is at or below the 10th percentile ($15.00/hour).'
	}
].map(num);
