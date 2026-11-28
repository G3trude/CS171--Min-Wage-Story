# Final_project_data.csv — data dictionary

CS171 final project (minimum-wage workers). One CSV, 1,593 rows × 36 columns, built on Oct 25, 2026.
Each row is one observation unit: a `dataset` × `year` × `group` (× `sex` where the source splits by sex).
Measures sit in metric columns; columns that do not apply to a dataset are empty.

## Identifier columns

| column | meaning |
|---|---|
| `dataset` | which table family the row belongs to (filter on this first); see "Datasets" below |
| `year` | reference year (CPS annual averages; EBS survey year; DOL effective year; MIT page year) |
| `date` | full date where it matters (DOL effective dates, FRED observation date, EBS month) |
| `geography` | United States, Massachusetts, a census region/division, or a state |
| `population` | worker universe: `cps_hourly_16plus` (wage and salary workers paid hourly rates, age 16+, CPS), `civilian` / `private_industry` / `state_local_gov` (EBS) |
| `dimension` | kind of group: total, sex, age, race, ethnicity, work_status, education, education_detail, occupation_major, occupation, sector, industry, industry_detail, region, division, state, usual_hours, wage_group, union_status, establishment_size, wage_percentile, coverage_schedule, family_type, expense_category |
| `group` | the category label (e.g. `16 to 19 years`, `Leisure and hospitality`, `Lowest 10 percent`) |
| `sex` | `All`, `Men`, `Women` (CPS tables split by sex; everything else is `All`) |

## Metric columns

BLS CPS minimum-wage tables (`minwage_share_by_year`, `minwage_worker_characteristics`); numbers in thousands of workers, percents as published:

| column | meaning |
|---|---|
| `wage_salary_workers_thousands` | all wage and salary workers 16+ (Table 10 only) |
| `hourly_workers_thousands` | workers paid hourly rates in the group |
| `hourly_share_of_wage_salary_workers_pct` | hourly-paid workers as % of wage and salary workers (Table 10 only) |
| `at_or_below_minimum_thousands` | hourly workers paid at or below the prevailing federal minimum ($7.25 since July 2009) |
| `at_minimum_thousands` / `below_minimum_thousands` | paid exactly the minimum / paid below it (tipped workers, students, exempt jobs, etc.) |
| `share_of_hourly_workers_pct` | the group's share of ALL hourly workers (an exhaustive dimension sums to 100) |
| `share_of_at_or_below_pct` | the group's share of ALL workers at/below the minimum ("who the minimum-wage workers are") |
| `share_of_at_minimum_pct`, `share_of_below_minimum_pct` | same, for the at- and below-minimum subsets |
| `pct_of_group_at_or_below` | % of the group's own hourly workers paid at/below the minimum ("how likely this group is to earn the minimum"); headline series for Table 10 (13.4% in 1979 → 1.0% in 2024) |
| `pct_of_group_at_minimum`, `pct_of_group_below_minimum` | same, split at/below |

BLS Employee Benefits Survey (`benefits_access_2025`), percent of workers:
`retirement_access_pct`, `retirement_participation_pct`, `retirement_takeup_pct`, `medical_access_pct`, `medical_participation_pct`, `medical_takeup_pct`, `paid_sick_leave_access_pct`, `paid_vacation_access_pct`, `paid_holidays_access_pct`.
Access = employer offers the benefit; participation = worker is enrolled; take-up = participation ÷ access.

Wages and living costs: `minimum_wage_usd_per_hour`, `living_wage_usd_per_hour`, `poverty_wage_usd_per_hour`, `annual_amount_usd`, `avg_hourly_wage_usd`. `note` holds row-specific caveats (3 rows).

## Datasets

| `dataset` | rows | years | source | what it is |
|---|---|---|---|---|
| `minwage_share_by_year` | 138 | 1979–2024, by sex | BLS_CPS_MINWAGE (2024 report, Table 10) | Main graph. Filter `sex == "All"`; plot `pct_of_group_at_or_below` or `at_or_below_minimum_thousands` by `year`. |
| `minwage_worker_characteristics` | 1,070 | 2017–2024 | BLS_CPS_MINWAGE (Tables 1–7, plus Table 9 for 2024) | Breakdowns. Filter by `dimension` (race, ethnicity, education, industry, occupation_major, age, work_status, region, state…) and `year`. Massachusetts appears under `dimension == "state"` every year; all 50 states + DC only for 2023 and 2024. |
| `benefits_access_2025` | 118 | March 2025 | BLS_EBS_2025 (Tables 1, 2, 6) | Benefits gap. Filter `population == "private_industry"` and `dimension` in work_status, wage_group, occupation, establishment_size, union_status, region/division. |
| `ebs_hourly_wage_percentiles_2025` | 15 | March 2025 | BLS_EBS_2025 (technical note) | Dollar meaning of EBS wage groups (private-industry 10th percentile = $15.00/hr, 25th = $18.00, median = $24.50). |
| `ma_minimum_wage` | 59 | 1968–2026 | FRED_STTMINWGMA | Massachusetts minimum wage on Jan 1 of each year ($15.00 since 2023). |
| `federal_minimum_wage_annual` | 89 | 1938–2026 | DOL_WHD_HISTORY (derived) | Federal minimum in effect at the end of each year; flat at $7.25 since July 24, 2009. |
| `federal_minimum_wage_history` | 80 | 1938–2009 | DOL_WHD_HISTORY | Every federal rate change by effective `date` and coverage schedule. The Feb 1, 1970 nonfarm value is corrected to $1.45 (DOL page shows $1.00; see `note`). |
| `federal_tipped_minimum_cash_wage` | 1 | since 1991 | DOL_WHD_TIPPED | $2.13/hr cash wage for tipped employees. |
| `ma_living_wage_2026` | 23 | Feb 2026 | MIT_LWC_MA | MIT Living Wage Calculator, Massachusetts: living / poverty / minimum wage for 12 family types plus required annual income and the one-adult expense breakdown (1 adult, 0 children = $30.58 vs $15.00 minimum). |

## Sources

- `BLS_CPS_MINWAGE` — U.S. Bureau of Labor Statistics, *Characteristics of minimum wage workers, 2017–2024* (CPS annual averages). https://www.bls.gov/opub/reports/minimum-wage/2024/home.htm (replace the year for earlier editions). Excludes self-employed workers.
- `BLS_EBS_2025` — BLS, *Employee Benefits in the United States, March 2025* (USDL-25-1464). https://www.bls.gov/ebs/publications/employee-benefits-in-the-united-states-march-2025.htm
- `FRED_STTMINWGMA` — FRED series STTMINWGMA, State Minimum Wage Rate for Massachusetts. https://fred.stlouisfed.org/series/STTMINWGMA
- `DOL_WHD_HISTORY` — U.S. DOL Wage and Hour Division, History of Federal Minimum Wage Rates, 1938–2009. https://www.dol.gov/agencies/whd/minimum-wage/history/chart
- `DOL_WHD_TIPPED` — U.S. DOL Wage and Hour Division, tipped-employee minimum cash wage. https://www.dol.gov/agencies/whd/state/minimum-wage/tipped
- `MIT_LWC_MA` — Amy K. Glasmeier, Living Wage Calculator, Massachusetts, MIT (page dated Feb 15, 2026). https://livingwage.mit.edu/states/25

## Cleaning notes and caveats

- CPS tables were parsed programmatically from the HTML tables of each BLS report. Percentages are as published, so `at + below` can differ from `at_or_below` by 1 (thousand) and recomputed percents by up to ~0.3 points.
- Race groups (White, Black or African American, Asian) do not sum to the total; Hispanic or Latino workers may be of any race.
- Full-time = usually 35+ hours per week; a few multiple jobholders have unknown status.
- Occupations use the 2018 Census classification from 2020 on; earlier years not revised by BLS.
- BLS annual breakdowns for 2002–2016 are not included (only the 1979–2024 headline series covers those years).
- EBS benefit numbers were transcribed from the BLS release tables; "wage groups" refer to the occupation's average wage within the establishment, not the individual worker's wage. A March 2026 EBS release exists; the dataset uses March 2025.
- MIT living-wage figures were read from the Massachusetts state page for citation (the site asks that data not be scraped in bulk).
- Federal annual series uses the general (1938 Act) schedule, which has applied to all covered nonexempt workers since 1978.

## Example (D3)

```js
const data = await d3.csv("Final_project_data.csv", d3.autoType);
const main = data.filter(d => d.dataset === "minwage_share_by_year" && d.sex === "All");
const byRace = data.filter(d => d.dataset === "minwage_worker_characteristics" && d.dimension === "race" && d.sex === "All");
const benefits = data.filter(d => d.dataset === "benefits_access_2025" && d.population === "private_industry" && d.dimension === "wage_group");
```
