// How a guessed value (millions of workers) is rounded and printed. Plain JS (no runes)
// so scripts/test-aggregate.mjs can import it.
/**
 * A guessed value (millions) rounded the way it is printed: to 0.1 million from 950,000 up,
 * otherwise to the nearest 1,000 (the precision of the BLS count it is compared with).
 * Differences shown next to a guess are taken from this rounded value, so the numbers on
 * screen add up (you drew 4,000 + low by 839,000 = real 843,000).
 */
const inMillions = (v) => v >= 0.95; // decided on the value itself, never on a rounded one
export function roundGuess(v) {
	if (v == null || Number.isNaN(v)) return v;
	return inMillions(v) ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000;
}
/** How every part of the page prints a guessed value (millions): "4.0 million" or "839,000". */
export function fmtGuess(v) {
	if (v == null || Number.isNaN(v)) return '—';
	const r = roundGuess(v);
	return inMillions(v) ? `${r.toFixed(1)} million` : (Math.round(r * 1000) * 1000).toLocaleString('en-US');
}
/** The reader's line in a sentence ("You drew …"): a value that prints as 0 reads "almost none". */
export const fmtDrew = (v) => (roundGuess(v) === 0 ? 'almost none' : fmtGuess(v));
