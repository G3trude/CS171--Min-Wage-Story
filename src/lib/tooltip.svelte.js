// One shared tooltip for the whole page. Charts call showTip() on pointermove
// AND on keyboard focus, and hideTip() on leave/blur, so hover and focus match.
export const tip = $state({ open: false, x: 0, y: 0, title: '', rows: [] });

/**
 * @param {PointerEvent|FocusEvent} event
 * @param {string} title
 * @param {{label:string, value:string, color?:string}[]} rows
 */
export function showTip(event, title, rows) {
	let x, y;
	if ('clientX' in event && event.clientX) {
		x = event.clientX;
		y = event.clientY;
	} else {
		const r = /** @type {Element} */ (event.currentTarget ?? event.target).getBoundingClientRect();
		x = r.left + r.width / 2;
		y = r.top;
	}
	tip.open = true;
	tip.x = x;
	tip.y = y;
	tip.title = title;
	tip.rows = rows;
}

export function hideTip() {
	tip.open = false;
}
