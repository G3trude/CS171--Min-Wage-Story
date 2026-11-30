// The reader's guesses along the story, shared by the question (Predict.svelte at the end of
// Part 2, PickOne.svelte at the end of Part 3) and the step that answers it (Story.svelte's
// bridgeOf; the takeaways echo the age guess). Lives only in the page: nothing is saved or sent.
//   age       how many of the 100 the reader thinks are 16 to 24 (0–100), or null
//   industry  the key of the industry the reader picked (INDUSTRY_PICKS), or null
export const predict = $state({ age: null, industry: null });

// the three largest industries of those counted, in everyday words (the BLS group names are in
// `group`, so the answer can be checked against the data)
export const INDUSTRY_PICKS = [
	{ key: 'stores', label: 'Stores and shops', group: 'Wholesale and retail trade' },
	{ key: 'care', label: 'Schools, hospitals and care', group: 'Education and health services' },
	{ key: 'food', label: 'Restaurants, bars and hotels', group: 'Leisure and hospitality' }
];
