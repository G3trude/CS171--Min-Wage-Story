// The person figure: the one infographic unit across the page (a head and a rounded body
// in a 10 × 11.5 cell), drawn as ONE path so every figure is a single element.
//   <path d={FIGURE} transform="translate(x y)" data-mark data-fig data-focus? data-outline? />
// Forced-colours mode paints [data-fig] paths with system colours (app.css).
// Same geometry as before: head circle (5, 2.9) r 2.25; body x 1.7 y 5.7 w 6.6 h 4.9 rx 2.4.
export const FIG_W = 10;
export const FIG_H = 11.5;
export const FIGURE =
	'M5 0.65A2.25 2.25 0 1 1 5 5.15A2.25 2.25 0 1 1 5 0.65Z' +
	'M4.1 5.7H5.9A2.4 2.4 0 0 1 8.3 8.1V8.2A2.4 2.4 0 0 1 5.9 10.6H4.1A2.4 2.4 0 0 1 1.7 8.2V8.1A2.4 2.4 0 0 1 4.1 5.7Z';
