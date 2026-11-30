// Shared motion settings. One switch for reduced motion and one set of durations,
// so every component moves to the same rhythm. CSS uses the matching variables in
// app.css (--dur-fast, --dur-base, --dur-slow, --dur-stage).
export const DUR = { fast: 160, base: 320, slow: 650, stage: 1000 };

/** true when the reader asked for less motion (safe during server rendering) */
export function reduced() {
	return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
