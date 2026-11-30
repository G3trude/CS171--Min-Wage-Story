// The reader's guess from the opening chart, shared with the rest of the page.
// Written by GuessChart; read by TimelineChart (ghost line on the first story step),
// Story (bridge wording) and Takeaways (a closing callback). Lives only in the page:
// nothing is saved or sent anywhere.
//   status: 'none'    — not drawn yet (or "Draw again" was pressed)
//           'drawn'   — the reader completed a line and revealed the real one
//           'skipped' — the reader chose "Skip and show the data"
//   values: [{ year, v }] for 1979–2024, v in millions of workers (only when 'drawn')
//   at2024: the reader's 2024 value in millions (only when 'drawn')
export const guess = $state({ status: 'none', values: null, at2024: null });

export function setGuess(values) {
	guess.values = values;
	guess.at2024 = values?.at(-1)?.v ?? null;
	guess.status = values ? 'drawn' : 'none';
}
export function skipGuess() {
	guess.values = null;
	guess.at2024 = null;
	guess.status = 'skipped';
}
export function clearGuess() {
	guess.values = null;
	guess.at2024 = null;
	guess.status = 'none';
}

// formatting lives in a plain module so `npm test` can check that the numbers add up
export { roundGuess, fmtGuess } from './guessFormat.js';
