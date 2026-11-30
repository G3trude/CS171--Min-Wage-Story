// Small line drawings of people at work, and the street that opens and closes the page.
// Decoration only (Scene.svelte draws them aria-hidden): they are outlines with props, so
// they never look like the solid person figure that counts people in the charts (#lib/figure.js).
// One style everywhere: 1.4 px round strokes in the text colour, one soft tint for clothes,
// the page blue for an apron or a name tag, gold for coins and lit windows.
// Classes the CSS animates (Scene.svelte, only on screen and only without reduced motion):
//   tray (wobbles), drop (a coin falls into the jar; .sc-coin, never .coin: tests count the
//   transition coins). One or two small motions per drawing, no more: they sit beside the text., steam (rises), blink, drawer, flip,
//   fly (a coin floats out of the wallet), temp (the thermometer glows), card (goes into the
//   time clock), lamp,
//   bus (drives along the street).
// Every vignette is a 160 × 100 box with the floor at y = 94.

const FLOOR = '<path class="floor" d="M6 94H154"/>';

// Part 1: punching in. A worker slides a time card into the clock by the door.
const clock =
	FLOOR +
	// the worker, cap on, reaching to the clock
	'<circle cx="44" cy="23" r="7"/><path d="M37 21.5Q37.5 14.5 44.5 14.5Q50.5 15 51 21.5H56"/>' +
	'<path class="tint" d="M34 44Q34.5 36 40.5 35H47.5Q53 36 54 42L53 66H35.5Z"/>' +
	'<path d="M38.5 66L38 92M49.5 66L50 92M34.5 93.5H40M48.5 93.5H54.5"/>' +
	'<path d="M35.5 39L31.5 52L34 62"/><path d="M52.5 39L63 45L74 41.5"/>' +
	'<rect class="acc tint-acc" x="44" y="43" width="6" height="3.5" rx="1"/>' +
	// the clock on the wall, the card going in, the rack of cards
	'<rect class="tint" x="76" y="12" width="34" height="50" rx="3"/><circle cx="93" cy="25" r="8.5"/>' +
	'<path d="M93 25V19.5"/><path d="M93 25L97 27"/><path d="M84 49H102"/>' +
	'<g class="card"><rect class="tint" x="88.5" y="36" width="9" height="13" rx="1"/><path class="acc" d="M90.5 40H95.5"/></g>' +
	'<rect x="118" y="20" width="26" height="46" rx="2"/><path d="M118 34H144M118 48H144"/>' +
	'<path class="tint" d="M122 34V26H128V34M130 34V27H136V34M123 48V41H129V48M134 48V40H140V48"/>';

// Part 2: a server carries a tray; a coin drops into the tip jar.
const server =
	FLOOR +
	'<circle cx="70" cy="22" r="7"/><path d="M63.5 19.5Q66 13 72 14.5Q77.5 16 77 21"/><circle cx="62.6" cy="18.4" r="2.6"/>' +
	'<path class="tint" d="M60.5 44Q61 36 67 35H74Q79.5 36 80 42L79 66H61.5Z"/>' +
	'<path class="acc tint-acc" d="M62 52H79L80.5 74H60.5Z"/>' +
	'<path d="M64.5 74L64 92M76 74L76.5 92M60.5 93.5H66M75 93.5H81"/>' +
	'<path d="M61.5 38.5L57 51L59.5 60"/><path class="tint" d="M56 57L54.5 66L60.5 67L62 58Z"/>' +
	'<path d="M79 38L87 47L91.5 31"/>' +
	'<g class="tray"><path d="M76 30.5H108"/><path d="M80.5 30L82 19.5H87.5L89 30"/><path class="acc" d="M81.6 24H88"/>' +
	'<path d="M93.5 30A7 6.5 0 0 1 107.5 30"/><path d="M100.5 23.5V21.5"/></g>' +
	'<path d="M116 74H152M120 74V94M148 74V94"/>' +
	'<path d="M127 73.5V61Q127 58.5 129.5 58.5H138.5Q141 58.5 141 61V73.5"/><path d="M125.5 58.5H142.5"/>' +
	'<text x="134" y="67.5">TIPS</text><circle class="sc-coin" cx="131" cy="71" r="2"/><circle class="sc-coin" cx="136.5" cy="71.2" r="2"/>' +
	'<circle class="sc-coin drop" cx="134" cy="52" r="2.2"/>';

// Part 3: a young cashier at the register; the drawer opens, the screen blinks.
const cashier =
	'<path class="floor" d="M6 94H154"/>' +
	'<circle cx="58" cy="25" r="7"/><path d="M51 23.5Q51.5 16 58.5 16Q65 16.5 65.5 22.5H73"/>' +
	'<path class="tint" d="M47.5 66L48.5 45Q49.5 37.5 55.5 37H61Q67 37.5 68 44L69 66"/>' +
	'<rect class="acc tint-acc" x="60" y="45" width="6" height="3.5" rx="1"/>' +
	'<path d="M67 42L78 52L88 50"/><path d="M49 42L45 54L50 62"/>' +
	'<path class="tint" d="M18 66H142V94H18Z"/><path d="M22 76H138"/>' +
	'<path class="tint" d="M86 66V60H118V66"/><path d="M98 63H106"/>' +
	'<path class="tint" d="M84 60V52H120V60Z"/><path d="M89 55.5H89.1M94 55.5H94.1M99 55.5H99.1M89 58H89.1M94 58H94.1M99 58H99.1"/>' +
	'<path d="M112 52V46"/><rect class="tint" x="103" y="35" width="19" height="11" rx="1.5"/><text class="blink acc-text" x="112.5" y="43">$7.25</text>' +
	'<path d="M30 66V60Q30 57 33 57H39Q42 57 42 60V66"/><path d="M34 54Q32 51 34 48Q36 45 34 42" opacity=".5"/><path d="M38.5 54Q36.5 51 38.5 48Q40.5 45 38.5 42" opacity=".5"/>';

// Part 4: a cook at the grill flips a burger; steam rises.
const cook =
	FLOOR +
	'<circle cx="50" cy="26" r="7"/><path class="tint" d="M43.5 21.5Q39.5 13 46 11.5Q48.5 6 54.5 9Q61.5 7.5 60.5 14.5Q63.5 19.5 57 21.5Z"/><path d="M43.5 20.5H57"/>' +
	'<path class="tint" d="M40 66L41 44Q42 37 48 36H53Q59 37 60 44L61 66Z"/><path d="M50.5 41V62M53.5 45H53.6M53.5 51H53.6M53.5 57H53.6"/>' +
	'<path d="M45 66L44 92M56 66L57 92M40.5 93.5H46.5M55.5 93.5H61.5"/>' +
	'<path d="M42 40L36 52L42 60"/><path d="M59 40L70 50L82 46"/><path d="M82 46L94 52"/><path class="acc" d="M94 52L103 55.5"/>' +
	'<path class="tint" d="M86 60H152V66H86Z"/><path d="M92 66V94M146 66V94M98 76H98.1M106 76H106.1M114 76H114.1"/>' +
	'<ellipse class="tint" cx="122" cy="58" rx="7" ry="2"/><ellipse class="tint" cx="139" cy="58" rx="7" ry="2"/>' +
	'<ellipse class="tint flip" cx="104" cy="50" rx="6.5" ry="2"/>' +
	'<path class="steam" d="M122 53Q120 50 122 47Q124 44 122 41"/><path d="M139 53Q137 50 139 47Q141 44 139 41" opacity=".5"/>';

// Part 5: a sick day. In bed with a fever and a thermometer; on the night table the wallet, and a
// coin floats out of it: a day without paid sick leave is a day without pay.
const sick =
	FLOOR +
	'<circle cx="136" cy="36" r="7"/><path d="M136 36V31.5M136 36L139 37.5"/>' +
	'<path class="tint" d="M10 94V48Q10 44 14 44H17Q21 44 21 48V94"/><path class="tint" d="M110 94V62H116V94"/>' +
	'<rect class="tint" x="21" y="68" width="89" height="12" rx="2"/><path d="M24 80V94M107 80V94"/>' +
	'<rect class="tint" x="23" y="59" width="22" height="10" rx="5"/>' +
	'<circle class="tint" cx="35" cy="57" r="7"/><path d="M28.5 55Q29.5 48.5 35.5 49Q41.5 49.5 42 55"/>' +
	'<path d="M31.5 57q1.5 1.2 3 0M36.5 57q1.5 1.2 3 0"/>' +
	'<path class="acc" d="M37 61L47.5 55"/><circle class="temp" cx="37.2" cy="60.9" r="1.3"/>' +
	'<path class="tint" d="M41 66Q60 61 78 64Q96 67 110 63.5V80H41Z"/><path d="M52 71Q70 66.5 90 71"/>' +
	'<path class="steam" d="M30 45q-2-3 0-6q2-3 0-6"/><path class="steam s2" d="M37 44q-2-3 0-6q2-3 0-6"/>' +
	'<path class="tint" d="M122 94V72H152V94"/><path d="M122 80H152M135 85H139"/>' +
	'<rect class="tint" x="128" y="66" width="18" height="6" rx="1.5"/><path d="M137 66v6"/>' +
	'<circle class="sc-coin fly" cx="137" cy="62" r="2.4"/><circle class="sc-coin fly f2" cx="140" cy="62" r="2"/>';

// Part 6: at the kitchen table after a shift, the bills against the paycheck.
const bills =
	FLOOR +
	'<path d="M112 14V26"/><path class="tint" d="M103 26H121L117 34H107Z"/><path class="lamp glow" d="M100 37L124 37L136 66L88 66Z"/>' +
	'<circle cx="62" cy="34" r="7"/><path d="M55 32Q55.5 25 62.5 25Q69 25.5 69 31"/>' +
	'<path class="tint" d="M50 66L51.5 52Q53 45 59 44.5H64Q70 45.5 71 52L72 66"/>' +
	'<path d="M69 48L77 61L86 60"/><path d="M54 48L49 41L56 35"/>' +
	'<path d="M40 66H140M48 66V94M132 66V94"/><path d="M40 70H140"/>' +
	'<path d="M36 94V58Q36 54 40 54H44"/>' +
	'<g class="flip-page"><rect class="tint" x="82" y="56" width="16" height="10" rx="1" transform="rotate(-6 90 61)"/></g>' +
	'<rect class="tint" x="100" y="57" width="16" height="9" rx="1" transform="rotate(5 108 61)"/><text x="108" y="64">RENT</text>' +
	'<rect class="tint" x="118" y="58" width="12" height="8" rx="1"/><text class="acc-text" x="124" y="64.5">$</text>' +
	'<path d="M84 59H94M84 62H92"/>';

export const VIGNETTES = { clock, server, cashier, cook, sick, bills };

// Part 6's backdrop, "a place to live": a row of apartment blocks with a few lights on, in a
// 600 × 200 strip (windows generated: [x, y, columns, rows] per block, 14 × 11 each).
const windows = (x0, y0, cols, rows, dx = 26, dy = 22) => {
	let d = '';
	for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) d += `M${x0 + c * dx} ${y0 + r * dy}h14v11h-14z`;
	return d;
};
const LIT = [
	[44, 102],
	[200, 64],
	[252, 152],
	[364, 130],
	[520, 96],
	[546, 162]
];
export const HOMES =
	'<path class="floor" d="M0 199H600"/>' +
	'<path d="M18 199V70H150V199M36 70V58H132V70"/><path d="M178 199V24H300V199M230 24V12H248V24"/><path d="M318 199V98H476V199"/><path d="M494 199V56H592V199"/>' +
	`<path d="${windows(30, 84, 5, 5) + windows(192, 40, 4, 7) + windows(332, 108, 5, 4) + windows(508, 70, 3, 6)}"/>` +
	'<path d="M318 132H352M326 132L344 154M318 154H352"/>' +
	LIT.map(([x, y]) => `<rect class="lit" x="${x}" y="${y}" width="14" height="11"/>`).join('');

// The opening's street (and again under the last words): a child care center (education and health,
// the second-largest industry of those counted), a diner that is hiring, a hotel with a billboard of
// its housekeeper, the bus stop under a street light, a nail salon and a corner store, in a 1760 × 200 strip on the curb (y = 196). The billboard and the salon are trial
// version 3's (v4.12); the bus stop is where it was before, and the street light stands beside it,
// its light falling on the bench.
// Night (the dark theme) and day (the light theme): `night` and `day` parts show in one or the other
// (Scene.svelte, app.css --night / --day). At night a few small, slow motions keep it alive: the bus,
// the server moving along the diner's counter, hotel lights going on and off, someone at
// the stop tapping a foot, two moths and the flicker of the street light. By day it is busy: people
// walk by both ways (one with a dog), someone rides past, a car, birds and clouds, a window cleaner
// on the hotel, customers at the diner's counter, children at the child care center (one waves). Clicking the street light (.lamp-hit) switches the
// two; the hint is a pull chain with a gold bead under the light that swings now and then, and the
// light's tooltip. Everything that moves has the class `mv`, and a still place of its own for reduced
// motion.
// someone walking, feet at the curb (x = 0, facing right), with a prop; two leg poses swap
const PROP = {
	bag: '<rect x="5" y="176" width="6" height="7" rx="1"/>',
	cup: '<path d="M4 167L8 171L10 165"/><rect x="8" y="159" width="4" height="5" rx="1"/>',
	pack: '<rect x="-10" y="164" width="5" height="11" rx="1.5"/>',
	case: '<rect x="5" y="178" width="9" height="6" rx="1"/>',
	dog: '<path d="M5 176Q15 177 27 183"/><path d="M14 189V186Q14 183 18 183H25Q28 183 28 186V189M14 189L13 195M25 189L26 195M18 189V195M22 189V195M14 185L10 181"/><circle cx="29" cy="181" r="2.6"/>'
};
const ped = (x, prop, w, o, left = false) =>
	`<g class="mv ped${left ? ' l' : ''}" style="--w:${w}s;--o:${o}s" transform="translate(${x} 0)${left ? ' scale(-1 1)' : ''}"><circle cx="0" cy="157" r="5"/><path d="M-5 181L-4.5 168Q-4 163 0 162.5Q4 163 4.5 168L5 181M-4 167L-6 176${prop === 'cup' ? '' : 'M4 167L6 176'}"/><g class="mv la"><path d="M-2 181L-6 195M2 181L6 195"/></g><g class="mv lb"><path d="M-2 181L0 195M2 181L0 195"/></g>${PROP[prop]}</g>`;
const bird = (x, y, w, o) => `<g class="mv bird" style="--w:${w}s;--o:${o}s"><path class="mv wing" d="M${x - 8} ${y}Q${x - 4} ${y - 5} ${x} ${y}Q${x + 4} ${y - 5} ${x + 8} ${y}"/></g>`;
const cloud = (x, y, w, o) => `<path class="mv cloud" style="--w:${w}s;--o:${o}s;--fx:${-x - 70}px;--tx:${1870 - x}px" d="M${x} ${y}a10 10 0 0 1 13 -13a16 16 0 0 1 30 2a11 11 0 0 1 6 20Z"/>`;
const DAY =
	'<g class="day">' +
	cloud(330, 26, 150, -40) +
	cloud(1120, 40, 190, -120) +
	bird(60, 46, 34, -6) +
	bird(84, 38, 34, -6) +
	bird(104, 48, 34, -6) +
	bird(40, 30, 41, -25) +
	// two children at the child care center, sitting on the floor (one waves); two customers at the
	// diner's counter, one with a cup
	'<circle cx="132" cy="160" r="3.6"/><path d="M127 177L127.5 169Q128 165 132 164.5Q136 165 136.5 169L137 177"/>' +
	'<circle cx="152" cy="160" r="3.6"/><path d="M147 177L147.5 169Q148 165 152 164.5Q156 165 156.5 169L157 177"/><path class="mv kid-wave" d="M155.5 168L161 162"/>' +
	'<circle cx="360" cy="139" r="5"/><path d="M353 167L354 151Q355 145 360 144.5Q365 145 366 151L367 167"/><circle cx="440" cy="139" r="5"/><path d="M433 167L434 151Q435 145 440 144.5Q445 145 446 151L447 167"/>' +
	'<g class="mv sip"><path d="M445 150L451 146L451 140"/><rect x="448" y="134" width="5" height="5" rx="1"/></g>' +
	// a window cleaner on the hotel: the platform rides its ropes up and down
	'<path class="mv rope" d="M798 28V128M826 28V128"/><g class="mv gondola"><path d="M786 128H838V136H786Z"/><circle cx="812" cy="115" r="4"/><path d="M808 128L809 122Q810 119 812 119Q814 119 815 122L816 128M815 121L822 113"/></g>' +
	// on the sidewalk, both ways
	// (x: where each stands when nothing moves, and about where each is as the street comes on screen)
	ped(200, 'bag', 27, -4.3) +
	ped(450, 'cup', 31, -21.7, true) +
	ped(700, 'pack', 24, -10.6) +
	ped(980, 'pack', 26, -15.7) +
	ped(1012, 'cup', 26, -16.2) +
	ped(1150, 'bag', 33, -9.9, true) +
	ped(1300, 'dog', 36, -28.2) +
	ped(1500, 'case', 29, -3, true) +
	// a bike and a car
	'<g class="mv bike" transform="translate(740 0)"><circle class="mv wheel" cx="-12" cy="188" r="7"/><circle class="mv wheel" cx="12" cy="188" r="7"/><path d="M-12 188H-1L-4 175ZM-1 188L8 176L-4 175M8 176L12 188M8 176L9 172H12M-7 174H-1"/><circle cx="3" cy="153" r="5"/><path d="M3 159L-3 172L3 179L-1 188M3 160L10 172"/></g>' +
	'<g class="mv car" transform="translate(1250 0)"><path class="bus-body" d="M-34 189V180Q-34 176 -30 175L-22 168Q-19 165 -14 165H8Q13 165 16 169L22 175H30Q34 176 34 180V189Z"/><path d="M-19 174L-14 169H-4V174ZM0 169H7L12 174H0Z"/><circle class="bus-body mv wheel" cx="-20" cy="190" r="5.5"/><circle class="bus-body mv wheel" cx="20" cy="190" r="5.5"/></g>' +
	'</g>';
export const STREET =
	'<path class="floor" d="M0 196H1760"/>' +
	// child care center: the sign, the window with the children's drawings taped to it (a house, a sun)
	// and a caregiver on a low chair reading a book (the children are there by day), the door
	'<path d="M40 196V92H262V196"/><path d="M40 112H262"/><text class="sign" x="151" y="107">CHILD CARE</text>' +
	'<rect class="lit" x="56" y="122" width="150" height="58" rx="3"/>' +
	'<path d="M64 141V133L70 128L76 133V141Z"/><circle cx="190" cy="133" r="4.5"/><path d="M190 125V123M190 141V143M182 133H180M198 133H200M184.5 127.5L183 126M195.5 127.5L197 126"/>' +
	'<circle cx="96" cy="144" r="5"/><path d="M89 168L90 157Q91 151 96 150.5Q101 151 102 157L103 168"/><path d="M101 156L108 158L111 153"/><rect x="108" y="149" width="9" height="7" rx="1"/>' +
	'<path d="M86 177V168H106V177"/>' +
	'<rect x="216" y="122" width="34" height="74" rx="2"/><path d="M243 158V162"/>' +
	// diner: the sign, the window with the counter and a server, a "now hiring" card
	'<path d="M300 196V98Q300 82 316 82H704Q720 82 720 98V196"/><path d="M300 104H720"/>' +
	'<rect x="452" y="54" width="116" height="28" rx="14"/><text class="sign" x="510" y="73">DINER</text>' +
	'<rect class="lit" x="326" y="116" width="292" height="66" rx="3"/><path d="M326 156H618"/>' +
	'<path d="M360 182V170M400 182V170M440 182V170M480 182V170M520 182V170M560 182V170"/><path d="M354 167H366M394 167H406M434 167H446M474 167H486M514 167H526M554 167H566"/>' +
	'<g class="waiter"><circle cx="470" cy="131" r="5"/><path d="M462 156L463 143Q464 138 469 137.5H472Q477 138 478 143L479 156"/><path d="M477 141L484 146L487 136"/><path d="M480 135.5H498"/><path d="M490 135V129.5"/></g>' +
	'<rect class="hire" x="522" y="122" width="92" height="30" rx="2"/><text x="568" y="133">NOW HIRING</text><text class="sign sm" x="568" y="147">$7.25 AN HOUR</text>' +
	'<rect x="640" y="116" width="58" height="80" rx="2"/><path d="M688 156V160"/>' +
	// hotel: a few lit windows, one that goes on and off, and a billboard of the housekeeper making a bed
	'<path d="M780 196V28H1012V196"/><text x="896" y="22">HOTEL</text>' +
	'<path class="win" d="M800 44h28v20h-28zM800 82h28v20h-28zM800 120h28v20h-28zM850 120h28v20h-28zM950 120h28v20h-28zM800 158h28v20h-28zM950 158h28v20h-28z"/>' +
	'<rect class="lit" x="900" y="120" width="28" height="20"/><rect class="lit" x="850" y="158" width="28" height="20"/>' +
	'<rect class="lit night wink" x="800" y="82" width="28" height="20"/>' +
	'<path d="M884 196V160H944V196"/>' +
	'<rect x="842" y="36" width="162" height="62" rx="3"/><text class="sign sm" x="923" y="53">ROOM SERVICE</text>' +
	'<rect x="852" y="68" width="26" height="12" rx="1.5"/><path d="M856 68V62H874V68"/><circle cx="858" cy="83" r="2.2"/><circle cx="872" cy="83" r="2.2"/>' +
	'<circle cx="896" cy="63" r="4.5"/><path d="M890 84L891 72Q892 67 896 67Q900 67 901 72L902 84M901 72L910 76"/>' +
	'<path d="M912 76H990M912 76V86M990 76V86"/><path class="lit" d="M914 76H988V82H914Z"/><rect x="960" y="70" width="22" height="6" rx="3"/><path d="M919 76Q940 70 957 76"/>' +
	// bus stop: the shelter, the bench, someone waiting with a bag
	'<path d="M1060 196V112H1200"/><path d="M1056 112H1204"/><path d="M1080 176H1164M1086 176V196M1158 176V196"/>' +
	'<circle cx="1122" cy="146" r="6.5"/><path d="M1114 176L1115 160Q1116 154 1121 153.5H1124Q1129 154 1130 160L1131 176"/><path d="M1116 176L1112 194"/><path class="tap" d="M1128 176L1132 194"/><path d="M1116 162L1124 170L1138 168"/><rect x="1136" y="160" width="14" height="16" rx="2"/>' +
	'<path d="M1222 196V100"/><rect x="1210" y="100" width="24" height="20" rx="3"/><text x="1222" y="113">BUS</text>' +
	// a bus that drives by now and then (parked by the stop when nothing moves)
	'<g class="bus"><path class="bus-body" d="M930 189V152Q930 146 936 146H1046Q1053 146 1055 153L1060 171V189Z"/>' +
	'<path d="M940 152h17v13h-17zM963 152h17v13h-17zM986 152h17v13h-17zM1009 152h17v13h-17z"/><path class="lit" d="M1034 152h12l4.5 13h-16.5z"/>' +
	'<path d="M930 174H1060M1027 170V188"/><circle class="bus-body" cx="952" cy="190" r="7"/><circle class="bus-body" cx="1038" cy="190" r="7"/></g>' +
	// the street light, between the hotel and the stop, leans over the shelter: its light falls on the bench
	'<path d="M1038 196V70Q1038 56 1052 56H1118"/><path class="tint lamp-head" d="M1114 56H1130L1126 62H1118Z"/><path class="lamp glow night flick" d="M1118 62H1126L1170 196H1074Z"/>' +
	'<g class="mv pull"><path d="M1128 61V73"/><circle class="bead" cx="1128" cy="75.6" r="2.1"/></g>' +
	// the hint in words (v4.14.1): a small note beside the light with an arrow to it; it names the other time of day
	'<path class="hint-arrow" d="M1142 44q-9 0 -10.5 10m-3.2 -3.6l3.2 4l3.8 -3.3"/>' +
	'<text class="hint day" x="1145" y="47.5">click the light for night</text><text class="hint night" x="1145" y="47.5">click the light for day</text>' +
	// narrow windows and phones (v4.14.2): a shorter note above the light's arm (the long one would run off the cropped street)
	'<path class="hint-arrow sm" d="M1098 44q14 -1 20 8m-6.4 -1.6l6.6 2.2l1.4 -6.6"/><text class="hint sm" x="1016" y="38">tap the light</text>' +
	'<g class="night"><g class="moth"><g class="flutter"><circle class="moth-dot" cx="1132" cy="72" r="1.5"/></g></g><g class="moth m2"><g class="flutter"><circle class="moth-dot" cx="1116" cy="76" r="1.3"/></g></g></g>' +
	// nail salon (v4.12): the sign, the window with a technician and a client at the table, the door
	'<g transform="translate(-330 0)">' +
	'<path d="M1620 196V104H1770V196"/><path d="M1620 118H1770"/><rect x="1658" y="76" width="74" height="28" rx="14"/><text class="sign" x="1695" y="95">NAILS</text>' +
	'<rect class="lit" x="1636" y="128" width="84" height="56" rx="3"/><path d="M1636 160H1720"/>' +
	'<circle cx="1658" cy="141" r="5"/><path d="M1650 160L1651 153Q1652 148 1657 147.5H1660Q1665 148 1666 153L1667 160M1665 152L1678 158"/>' +
	'<circle cx="1698" cy="141" r="5"/><path d="M1690 160L1691 153Q1692 148 1697 147.5H1700Q1705 148 1706 153L1707 160M1691 152L1678 158"/>' +
	'<rect x="1730" y="128" width="30" height="68" rx="2"/>' +
	'</g>' +
	// corner store, open late
	'<g transform="translate(130 0)">' +
	'<path d="M1370 196V96H1590V196"/><path d="M1370 110H1590"/><text class="sign" x="1480" y="105">OPEN 24 HOURS</text>' +
	'<rect class="lit" x="1388" y="124" width="132" height="56" rx="3"/><path d="M1388 158H1520"/>' +
	'<circle cx="1452" cy="139" r="5"/><path d="M1444 158L1445 151Q1446 146 1451 145.5H1454Q1459 146 1460 151L1461 158"/>' +
	'<rect x="1536" y="124" width="40" height="72" rx="2"/>' +
	'</g>' +
	DAY +
	'<path class="lamp-hit" d="M1030 196V52Q1032 48 1040 48H1136V66L1176 196ZM1136 32H1312V56H1136ZM1010 20H1136V48H1010Z"><title>Day or night? Click the street light</title></path>';
