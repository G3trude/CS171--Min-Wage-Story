# Data: sources, transformations, checks

All raw inputs are in `data/raw/`. `npm run data` (part of `dev` and `build`) does the following:

1. Validates the inputs. Any failed check stops the build.
2. Writes `src/lib/data/*.json`.

Nothing on the page is sample or invented data.

## Inputs

| File | From | Content | Units / universe |
|---|---|---|---|
| `timeline.csv` | Team Drive, Prototype1/static | 1979–2024: hourly-paid workers, at/below federal min., %, federal min., MA min. | Thousands of hourly-paid wage & salary workers 16+, U.S. CPS annual averages (BLS Table 10 via FRED T16OC1/2/9). Federal min = DOL rate on **July 1**; MA min = FRED rate on **Jan 1** |
| `composition.csv` | Team Drive, Prototype1/static | 2003–2024 one-way tables: race (4), education (4), industry (12) | Thousands; from each year's BLS report (Tables 1, 5, 6). Per-year URLs and notes are in `sources.json` |
| `sources.json` | Team Drive | Per-year source URL + extraction notes | — |
| `STTMINWGMA.csv` | Team Drive (FRED) | MA minimum wage 1968–2026 | $/hour, Jan 1 |
| `bls_2024_table1.csv` | BLS 2024 report, Table 1 (fetched Oct 25, 2026) | Age, sex, full/part-time; at $7.25 vs below | Thousands; 2024 only |
| `bls_ebs_march2025_private.csv` | BLS USDL-25-1464, Tables 1, 2, 6 (archived PDF, fetched Oct 25, 2026) | Access / participation / take-up % for retirement, medical, paid sick leave | % of **private-industry** workers. Wage categories are occupations ranked by average wage (10th pct = $15.00/hr), not minimum-wage workers |
| `src/lib/data/reference.js` | MIT Living Wage (MA, updated Feb 15, 2026); DOL Fact Sheet #15; DOL tipped table (Jul 1, 2026) | Living wage, expenses, tipped wages | Statewide MA, 1 adult 0 children, 2,080 hrs/yr |

The Drive's `federal_minimum_wage_history_1938_2009.csv` is **not used**. Its 1970 value is flagged as suspicious, and the timeline already carries the July 1 federal rate.

The Drive's BLS benefits xlsx and zips (4.7–80 MB) could not be read through the Drive connector. The same tables were taken from the official release instead.

## Transformations

1. **Timeline:** copied as-is. `pct` is the published, rounded BLS value. The dashboard recomputes rates from the counts.
2. **Composition** (done by the team when building Prototype 1; documented in `sources.json`):
   - Mining + Construction → "Construction and mining".
   - Wholesale and retail use BLS's combined row.
   - A BLS dash (–) is treated as 0.
   - "Bachelor's+" is the "College graduates, total" row.
3. **2024 snapshot:** only pairs that add up to the total are shown (16–24 / 25+, women / men, part-time / full-time). The overlapping 16–19 row is kept in the raw file but not plotted. Part-time + full-time add to slightly under the total (99.9% of hourly workers, 99.4% of those at or below), because BLS cannot identify hours for a few multiple jobholders; the stacked bar draws that remainder as its own "Not identified" sliver.
4. **Derived measures** (`src/lib/aggregate.js`):
   - within-group **rate** = group at/below ÷ group hourly-paid
   - **share** of the min-wage workforce = group at/below ÷ all at/below
   - **hourly share** = group hourly ÷ all hourly
   - Multi-year selections are **pooled**: sum the counts, then divide. Counts are shown as an average per year.
5. **Never inferred:**
   - industry × race or industry × education
   - combined demographic profiles
   - minimum-wage-specific benefit rates
   - any trend for the living wage (we have one year)

## Validation checks (`scripts/build-data.mjs`)

- Timeline: |counts ÷ total − published %| ≤ 0.06 pt for all 46 years. 1979 and 2024 match the BLS reports.
- Every timeline MA value equals FRED STTMINWGMA.
- Composition has 22 years × (4 + 4 + 12) rows. Education and industry at/below sums are within 2% of the timeline total each year. Education hourly sums are within 1%.
- 2024 Table 1: % matches counts; at + below = at/below (±1 from rounding). The total equals the timeline's 2024 row. 2024 race rows match `composition.csv`.
- Benefits: participation ≤ access.

`npm test` also checks the pooling math and **every number quoted in the story text**.

## Known limitations

- The measure counts only pay **at or below the federal minimum**. Workers paid a state minimum above $7.25 (e.g. MA $15) and other low-wage workers are not counted.
- BLS hourly rates exclude tips, overtime and commissions.
- **2007–2009:** the federal minimum changed mid-year. BLS compared each part of the year to the rate in effect then.
- **2012:** the BLS source's private-industry rows sum 540K above its published total. Kept as published.
- No inflation adjustment (no price index in the project data).
- Small groups (Asian workers, agriculture, information) rest on few survey respondents and are volatile.
- The BLS **March 2026** benefits release now exists. We use March 2025 to match the team's chosen dataset.

## Processbook claims: verification status

| Claim | Status |
|---|---|
| 13.4% (1979) → 1.0% (2024) | ✔ Verified |
| 843K at/below in 2024; 82K at $7.25 | ✔ Verified (BLS 2024 Table 1). 760K below |
| $2.13 tipped cash wage since 1991; $85.20 for 40 hrs | ✔ $2.13 verified (DOL; EPI). Employer must make up to $7.25. The $85.20 arithmetic is correct but is **not** what a worker is guaranteed: the guarantee is $7.25/hr including tips. Not used |
| "9 out of 10 are servers and bartenders" | ✘ Not supported by any source we could access. Not used |
| Under-25s ~1/5 of hourly workers, >2/5 of min-wage workers | ✔ 19.9% vs 43.1% |
| Part-time: 1.0% vs 2.2% (Leonard's sketch) | ✘ Outdated for 2024: 0.6% full-time vs 2.4% part-time |
| L&H 18.6% rate (Leonard's sketch) | ✘ Not 2024 (2024 = 5.6%). Pooled values appear in the dashboard |
| <1 in 4 part-time get health coverage | ≈ March 2025 private industry: 25% access (23% in the March 2026 release). Shown as 25% |
| Lowest paid ~half as likely to get paid sick leave | ✔ Lowest 10%: 41% vs highest 10%: 96% |
| 72% retirement access; 59% at <100 workers | ✔ March 2025 private industry |
| MA living wage $30.58 vs $15 (49%) | ✔ MIT, 1 adult 0 children, 2026 update |
| "Employers cut hours to dodge benefits" | ✘ Intent cannot be shown from these data. Not claimed |
