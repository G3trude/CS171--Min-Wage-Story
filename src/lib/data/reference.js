// Hand-entered reference values from official pages. Each value carries its source,
// geography, year and assumptions. Retrieved October 25, 2026.

export const MA_CASE = {
	geography: 'Massachusetts (statewide)',
	minimumWage: 15.0, // MA minimum since Jan 1, 2023 (FRED STTMINWGMA; unchanged Jan 2026)
	minimumYear: 2026,
	livingWage: 30.58, // MIT Living Wage Calculator, 1 adult, 0 children
	povertyWage: 7.67,
	household: '1 working adult, no children',
	livingWageNote:
		'MIT Living Wage Calculator, Massachusetts statewide estimate; page last updated Feb 15, 2026 (uses 2026 poverty guidelines and January 2026 minimum wage data). Assumes full-time, year-round work (2,080 hours).',
	hoursPerYear: 2080,
	// Typical annual expenses, 1 adult 0 children (MIT, 2026 update)
	expenses: [
		{ item: 'Housing', amount: 23305 },
		{ item: 'Transportation', amount: 8178 },
		{ item: 'Food', amount: 4944 },
		{ item: 'Other necessities', amount: 4715 },
		{ item: 'Medical', amount: 4097 },
		{ item: 'Civic', amount: 3456 },
		{ item: 'Internet & mobile', amount: 2004 }
	],
	afterTaxNeed: 50697,
	taxes: 12913,
	preTaxNeed: 63610,
	// Other household types from the same page, for the "your situation may differ" note
	otherHouseholds: [
		{ household: '1 adult, 1 child', livingWage: 58.26 },
		{ household: '2 adults (1 working), 0 children', livingWage: 39.32 },
		{ household: '2 adults (both working), 2 children', livingWage: 39.61 }
	],
	source: 'https://livingwage.mit.edu/states/25'
};

export const TIPPED = {
	federal: { cashWage: 2.13, tipCredit: 5.12, minimum: 7.25, threshold: 'more than $30 a month in tips' },
	massachusetts: { cashWage: 6.75, tipCredit: 8.25, minimum: 15.0, threshold: 'more than $20 a month in tips' },
	note: 'Under the FLSA, if a tipped worker’s cash wage plus tips do not reach $7.25 an hour in a workweek, the employer must make up the difference. The $2.13 federal cash wage has not changed since 1991.',
	sources: [
		'https://www.dol.gov/agencies/whd/fact-sheets/15-tipped-employees-flsa',
		'https://www.dol.gov/whd/State/tipped.htm',
		'https://files.epi.org/2014/EPI-CWED-BP379.pdf'
	]
};

export const SOURCES = [
	{
		id: 'bls-mw',
		name: 'BLS, Characteristics of minimum wage workers, 2024 (and annual reports 2003–2023)',
		url: 'https://www.bls.gov/opub/reports/minimum-wage/2024/home.htm',
		used: 'Timeline (Table 10), race/education/industry one-way tables 2003–2024, 2024 age/sex/work-status Table 1, $7.25 vs below split'
	},
	{
		id: 'fraser',
		name: 'FRASER (St. Louis Fed), archived BLS minimum-wage reports',
		url: 'https://fraser.stlouisfed.org/title/characteristics-minimum-wage-workers-6831?browse=2000s',
		used: 'Earlier annual reports; per-year table URLs are listed in data/raw/sources.json'
	},
	{
		id: 'dol-hist',
		name: 'U.S. DOL, History of federal minimum wage rates',
		url: 'https://www.dol.gov/agencies/whd/minimum-wage/history/chart',
		used: 'Federal minimum wage line (rate in effect July 1)'
	},
	{
		id: 'fred-ma',
		name: 'FRED, State Minimum Wage Rate for Massachusetts (STTMINWGMA)',
		url: 'https://fred.stlouisfed.org/series/STTMINWGMA',
		used: 'Massachusetts minimum wage line (rate on January 1)'
	},
	{
		id: 'bls-ebs',
		name: 'BLS, Employee Benefits in the United States, March 2025 (USDL-25-1464)',
		url: 'https://www.bls.gov/news.release/archives/ebs2_09252025.htm',
		used: 'Tables 1, 2 and 6: private-industry access, participation and take-up rates'
	},
	{
		id: 'bls-ebs-pub',
		name: 'BLS, Employee Benefits in the United States, March 2025 (publication and wage percentiles)',
		url: 'https://www.bls.gov/ebs/publications/employee-benefits-in-the-united-states-march-2025.htm',
		used: 'Definition of wage categories (10th percentile = $15.00/hr in private industry)'
	},
	{
		id: 'mit',
		name: 'MIT Living Wage Calculator, Massachusetts',
		url: 'https://livingwage.mit.edu/states/25',
		used: 'Living wage and typical expenses, 1 adult with no children (2026 update)'
	},
	{
		id: 'dol-tip',
		name: 'U.S. DOL, Fact Sheet #15 (Tipped employees) and state tipped-wage table (July 1, 2026)',
		url: 'https://www.dol.gov/agencies/whd/fact-sheets/15-tipped-employees-flsa',
		used: 'Tipped cash wage, tip credit, employer make-up rule; Massachusetts tipped wage'
	}
];
