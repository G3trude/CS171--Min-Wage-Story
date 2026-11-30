# Prototype III (Milestone 11): what changed

This version starts from the Milestone 10 revision and applies the three sets of Milestone 11 suggestions, from Getrude, Leonard and Shallon. Each item gives the suggestion, what we changed, and where the change lives in the code. Paths are relative to `src/lib/components/` unless they start with another folder.

The data and the numbers on the page are the same as before. `npm test` still checks the numbers quoted in the story.

## v4.14.3: no focus box after a mouse brush

Found while filming the two-minute video of v4.14.2: brushing years on the dashboard's chart with the mouse drew a black box around the whole chart. Browsers draw their own ring on any focused `<svg>`, also when a mouse press focused it, and the two focusable charts (the timeline, `TimelineChart.svelte`; the rate lines, `GroupLines.svelte`) only styled `:focus-visible`.

- **The ring is for keyboards only.** Both charts now have `svg:focus:not(:focus-visible) { outline: none }`. A mouse press or a tap still focuses the chart, so the arrow keys work afterwards, and the first key press shows the chart's ring as before (3 px on the timeline, the page's 2 px ring on the rate lines).

Nothing else changed: same data, same text, same layout.

**Checks.** `tests/interact.cjs` section 16, two new checks: after a brush with the mouse the dashboard's chart has no outline and, once a key is pressed, its 3 px ring; a click on the rate lines in the story leaves no outline. On the final build: `npm test` passes, both builds finish with no warnings, `tests/interact.cjs` 257 of 257, `tests/guesses.cjs` 19 of 19, `tests/scroll.cjs` OK, `tests/a11y.cjs` 21 of 21 with no axe violations, `tests/perf.cjs` 16 of 16 (590,913 B of the 600,000 B budget, 251 KB gzipped), and no console errors anywhere.

## v4.14.2: a polish pass

Brief: "Spend one hour improving and polishing this version to perfection." The pass was an audit first (every section photographed in light and dark, on a laptop, a phone, a tablet, a 1080p and a 1440p monitor, and on paper; all the page's text read through), then fixes for what it found. The data, the charts and the order of the page are unchanged.

- **Large screens (`app.css`, `Story.svelte`).** On a 1080p monitor the page used 65% of the width with 16 px type and half-height charts. From 1680 × 900 the type, the measure and every rem-sized part are a step larger (18 px; 21 px from 2400 × 1250), and in a window at least 1000 px tall the line charts may be 620 px tall instead of 520. Every story frame still fits (checked at 1680 × 930, 1920 × 1080, 2560 × 1440; `tests/scroll.cjs` now includes them).
- **The street light.**
  - Day or night now spreads from the lamp across the page when the light is clicked (a view transition, `#lib/theme.js`, `html.lamp-turn` in `app.css`). A quick second click during the spread still counts. Without that browser feature, or under reduced motion, the switch is at once, as before.
  - Keyboards and screen readers get the same switch: "Switch between day and night", a button that shows on focus next to the skip link (the drawing itself is decoration and takes no focus).
  - The note beside the light was too small to read on phones (6 px) and ran off the cropped street between 641 and 800 px. Narrow windows now show a shorter note above the light's arm, "tap the light", at a readable size on phones; the long one is a little larger on laptops (11 px). It is never cut at any width from 320 px. Touch screens of any width get "tap", and pointing at the light underlines its note.
  - The browser's own bar (mobile browsers) takes the opening's colour in each theme and follows the switch; it was the night colour in both.
- **Printing (`Takeaways.svelte`).** Printed before the reader had scrolled to them, the takeaways were blank: the five cards were still waiting for their entrance and the numbers stood at 0%. On paper they are now in their final state.
- **Shared links (`+page.svelte`).** A link to the page now carries a title and one sentence for previews (Open Graph tags); the sentence does not give away the guess.
- **Words.** Typographic apostrophes in the group labels ("Bachelor’s degree or more", "Bachelor’s+"); the screen-reader description of three charts no longer has a doubled full stop ("raises.. Two stacked charts").

**Checks.** `tests/interact.cjs` section 16 (7 checks): the phone note, the two theme-colour tags, the takeaways on paper, the larger type and taller chart at 1920 × 1080, no doubled full stop, and the keyboard switch. On the final build: `npm test` passes, both builds finish with no warnings, `tests/interact.cjs` 255 of 255, `tests/guesses.cjs` 19 of 19, `tests/scroll.cjs` OK (every frame fits at ten window sizes, the three large ones included), `tests/a11y.cjs` 21 of 21 with no axe violations, `tests/perf.cjs` 16 of 16 (590,813 B of the 600,000 B budget, 251 KB gzipped, every transition at 55 fps or more), and no console errors anywhere.

## v4.14.1: v4.14 without the postcard, with a hint in words for the street light

Feedback: on v4.14, with a picture of the postcard, "Remove this"; during the next pass, "leave a little hint for the user to click on the lamp to switch modes"; and on v4.15, which had replaced the line graphs of Parts 1 and 3 and the dashboard with columns of person figures, "lets use v4.14. Just remove the postcard", then "include the lamp hint".

- **This version is v4.14 again,** with two changes. The line graphs are back as they were in v4.14 (Part 1's timeline, Part 3's rate lines with the worker in the cart, the dashboard's timeline). Nothing of v4.15's people columns is in this source; v4.15 stays available as its own files.
- **The postcard is gone (`Takeaways.svelte`; `Postcard.svelte` deleted).** The takeaways go from the five cards to the closing band, as before v4.14. The store field that only the postcard read (`predict.climb`) is gone too. "Pay the bills" stays, and so does the car's direction.
- **A hint in words for the street light (`#lib/scenes.js`, `Scene.svelte`).** Beside the light, in the shop signs' colour, a small note with an arrow to the lamp: "click the light for night" by day, "click the light for day" at night. Clicking the note works too. The pull chain and the tooltip stay.

**Checks.** `tests/interact.cjs`: section 14 now checks that the cards are followed by the closing band with no postcard; section 11 checks the note in both themes and that it changes with the click. `scripts/test-aggregate.mjs` no longer asserts the postcard's numbers (it keeps Pay the bills'). Everything passes on the final build: `npm test`, both builds without warnings, `tests/interact.cjs` (249 of 249), `tests/guesses.cjs` (19), `tests/scroll.cjs`, `tests/a11y.cjs` (21, no axe violations in light or dark) and `tests/perf.cjs` (16 of 16: 587,325 B, gzip 250.4 KB, every transition 57–60 fps).

## v4.14: the car turns round, pay the bills, a postcard for you

Feedback on v4.13: "the little car is driving in the wrong direction", and a brief for an hour of work: "researching and making improvements", "if there are more creative visualizations and transitions possible, implement them", "You can research dear data book for inspiration", "you can check scrollytellies that are online for inspiration", "i want it to be fun, interactive, and informative".

**What we read, and what we took from it.**

- *Dear Data* (Giorgia Lupi and Stefanie Posavec): a year of weekly postcards of small, personal data, drawn by hand, the drawing on the front and "how to read it" on the back. From it: the postcard below. The reader's own data here is their guesses.
- "Communicating with Interactive Articles" (Hohman, Conlen, Heer and Chau, Distill, 2020): what interaction is good for (connecting people and data, making a system playful, prompting self-reflection, personalizing) and its warning that not everything needs to be interactive. From it: one small sandbox with one rule (pay the bills) and one personal piece (the postcard); nothing else was made interactive.
- Flourish's and Shorthand's round-ups of scrollytelling: one idea per section, annotate, let the page reward the scroll. From them: each new piece does one job and sits where its numbers already are.

**What changed.**

- **The car drives the way it faces (`Scene.svelte`).** It faced right and drove right to left. It now drives left to right, behind the bus, at the bus's pace and on its clock (keyframes `drive`), so the two never meet.
- **Pay the bills (`PayBills.svelte`, Part 6, after the $15 budget and before "Try other households and wages").** The budget as a game. One paycheck: a full-time year at $15, $31,200 before taxes. Seven bills: MIT's yearly items for one adult. The reader pays them in any order.
  - A bill can be paid only if what is left covers all of it. A paid bill is stamped "Paid" and takes its piece of the paycheck bar, to scale. A bill that no longer fits says by how much ("$283 short") and only shakes if clicked. A paid bill can be taken back, and "Start over" empties the bar.
  - When nothing else fits, one sentence says what stays unpaid: for example "Still unpaid: Transportation, Other necessities, Medical and Civic, $20,446 a year ($1,704 a month). And taxes have not come out yet." No order pays them all: housing and transportation alone ($31,483) cost more than the paycheck.
  - Every amount is computed from `MA_CASE` and `yearlyPay()`; the component types none. Toggle buttons (`aria-pressed`, `aria-disabled` when a bill does not fit), keyboard, 44 px targets, forced colours, no motion under reduced motion, no live region (Part 6 keeps its one), hidden in print.
- **A postcard for you (`Postcard.svelte`, the end of the takeaways, before the closing band).** After *Dear Data*. The reader's guesses are drawn in pencil and the data in ink, on a paper card that lies a little askew:
  - 1, the line: one ink stroke a year, 1979 to 2024, and the line the reader drew as pencil circles.
  - 2, the 100: 43 dots in ink for the 16-to-24s, a pencil ring round as many as the reader guessed.
  - 3, where most of them work: three small places of work, a star on the data's answer, a pencil loop round the reader's pick.
  - 4, what one adult needs an hour: a ruler with $7.25, $15 and a flag at $30.58 in ink, a pencil arrow at the reader's guess.
  - A stamp, "$7.25 since 2009", and a 2024 postmark.
  - "Turn it over: how to read it" turns the card to its key (plain text, four entries, naming the reader's own marks). "Save the picture" downloads the front as a PNG (1280 × 872); nothing is sent anywhere.
  - Guess, then see, once more: the first time the card scrolls into view the pencil is already there and the ink draws itself, the strokes year by year, then the dots, the star and the wages. Once, and not under reduced motion.
  - Without guesses the card shows the data alone and says so ("Guess along the way and it draws yours too"). Phones get a tall card, one drawing per row. The text alternative gives every guess beside the data.
  - To make this possible, the guess before the climb now lives with the others in the `predict` store (`predict.climb`, written by `WageClimb.svelte`). The front is one SVG built from a string, with literal colours and a system serif, so the saved picture is the same card.
- **Room in the file (`scripts/build-data.mjs`, `storyData.js`).** With both new pieces the single file passed its 600 KB budget. The postcard's front became a string instead of one node per mark (−3 KB), and the app's copies of the yearly rows and the benefits rows are now packed like the composition rows (`timeline.packed.json`, `benefits.packed.json`: the keys once, then the values; −2.7 KB). The file is 597.4 KB.

**Checks.** `scripts/test-aggregate.mjs` asserts the new numbers (the $31,200 paycheck, seven bills, housing plus transportation above it, the worked example 947 / 20,446 / 1,704, the postcard's 7.8 million, 843,000, 2009 and the three wages), that neither new component types a number, and that the packed rows unpack to the plain files exactly. `tests/interact.cjs` has three new sections: 13, pay the bills (15 checks, with keyboard and 320 px); 14, the postcard (14 checks, with the saved PNG, phones and reduced motion); 15, the car (2 checks). Everything passes on the final build: `npm test` (19 groups in test-aggregate), both builds without warnings, `tests/interact.cjs` (258 of 258), `tests/guesses.cjs` (19), `tests/scroll.cjs`, `tests/a11y.cjs` (21, no axe violations in light or dark) and `tests/perf.cjs` (16 of 16: 597,436 B, gzip 253.7 KB, every transition 57.7–60 fps). Also looked at by hand: the static build (no console messages), print (the card prints complete, the game and the buttons do not print) and forced colours.

## v4.13: a new street for trial version 2: the light over the bus stop, a child care center

Feedback, looking at trial version 3's street (v4.12, Getrude's): "Use the changes here for trial version 2. But the light should be at the bus stop bench and the bus stop should be where it was in version 2", "But the buildings should be these ones", "maybe replace the laundromat with a more common minimum wage job location", and then, about a first try with a burger place: "there's already a diner so don't do a burger place".

- **Built on trial version 2 (v4.11), not on trial version 3.** Part 1 is still the line chart and the closing section's heading is as in trial version 2. From trial version 3 it takes the street's buildings: the hotel's "ROOM SERVICE" billboard of the housekeeper making a bed (the hotel's upper right windows sit behind it) and the nail salon (personal care), with the window cleaner moved left of the billboard (`#lib/scenes.js`).
- **The bus stop is where it was in trial version 2,** right after the hotel, and the bus drives the whole street again (parked by the stop under reduced motion).
- **The street light lights the bench.** It stands between the hotel and the stop and leans over the shelter, so its light falls on the bench and the person waiting there. Its pull chain, flicker, moths and the click that switches day and night moved with it.
- **A child care center replaces the laundromat.** Education and health is the second-largest industry of those counted (Part 4's industry chart; "Schools, hospitals and care" in the reader's pick), and the street already shows the first one (the diner and the hotel), retail (the store) and personal care (the nail salon). A caregiver on a low chair reads a book under the children's drawings on the window; by day two children sit on the floor, and one waves at the street now and then. A burger place was tried first and dropped: the diner is already a food place.
- **The order,** left to right: child care center, diner, hotel, the bus stop under the light, nail salon, 24-hour store. The strip is 1760 × 200 (trial version 2: 1600; trial version 3's 1800 cut both ends on a laptop), the street heights of the opening and the closing band follow it (`11.36vw`, `+page.svelte`, `Takeaways.svelte`), and everything that crosses the street (walkers, the bike, the car, the bus, birds, clouds) now crosses all of it (`Scene.svelte`).
- **Tidied on the way:** the hotel's two other winking windows (now behind the billboard) and the washers' spin style.

**Checks.** `npm test`, both builds without warnings, `tests/interact.cjs` (227, including the street light switching day and night from its new place), `tests/guesses.cjs`, `tests/scroll.cjs`, `tests/a11y.cjs` and `tests/perf.cjs` pass.

## v4.11: the dashed comparison line is back, a hint for the street light, a tidy-up

Feedback on v4.10: "There used to be a dotted line which made the difference between the two sides explicit", with a picture of it ("Like this": the age step, a dashed line across the counted grid after 20 figures); "Leave a little hint to click on the lamp"; "remove all unnecessary code. Remove redundant unused code or material then test to make sure everything works".

- **The counted grid draws the comparison again (`charts/PeopleGrid.svelte`, `charts/PeopleStory.svelte`).** On the age, sex, hours and industry steps (Parts 2–4), a dashed line runs through the "Those counted" grid where the blue would end if those counted matched all hourly workers (after 20 figures for ages 16 to 24, after 12 for leisure & hospitality). Under the grid its key says it in numbers: "Where 12 would end, as among all hourly workers / +53 figures beyond it: more than five times their share" (shares, from the exact percentages: the two grids have different scales). It steps aside while the figures turn and comes back at the new place, as in v4.4. Part 2's pay step has no comparison grid, so no line. v4.6 had taken it out as a third telling of the same comparison; it is back at the team's request.
- **Room in the file (`vite.single.config.js`).** The single file was at 599.4 KB of its 600 KB budget. Svelte's scoped class names (`svelte-` + 6–7 characters, about 2,000 of them) are now `s` + 5 characters in the single build, each component still its own (checked: no two alike). The file is about 16 KB smaller (583.6 KB); nothing on the page changes.

- **A hint for the street light (`#lib/scenes.js`, `Scene.svelte`).** A small pull chain with a gold bead hangs under the light, by day and at night, and gives a little swing every few seconds; hovering the light shows "Day or night? Click the street light" and a pointer. Still decoration: no focus, aria-hidden, still under reduced motion.
- **Smoother balloons (`Story.svelte`, `charts/PeopleGrid.svelte`).** The 200 figures that float away (people → rate lines) now fade by fill and stroke opacity instead of `opacity`, which painted each figure on a layer of its own: 58–60 fps instead of 54–56 (the perf budget is 55). The people grids' build-in and rain fade the same way.
- **Tidied: unused code and material removed.**
  - Files: the empty `src/lib/index.js` (and its bare `#lib` entry in `package.json`; `#lib/*` stays) and a stale backup of the interaction test (`tests/interact.cjs.orig`).
  - Code nothing used: `fmtK` (format.js), `EASE` and `dur` (motion.js), `COMPOSITION_YEARS` (aggregate.js), the timeline's `data-end-x/-y` (the start point of a coin burst that no longer exists), the coins' old fall animation (every coin is the waitress's toss now), three drawing motions whose drawings were gone (`mop`, `shine`, `hand`, and a `.s3` delay), and a print rule for the long-gone $7.25 watermark.
  - `README.md` brought up to date (title, 13 steps, Part 6, every test script, the street and the pour).
  - `tests/shots.cjs` (the screenshot tour) opens the dashboard dropdown before it uses it: it had stopped there since the dashboard became a dropdown.

**Checks.** `tests/interact.cjs` section 12 checks the line and its key on the age and industry steps (its numbers from the grids themselves) and that the pay step has none; section 11 also checks the street light's hint (chain, tooltip, pointer). After the tidy-up, everything passes: `npm test`, both builds without warnings, `tests/interact.cjs`, `tests/guesses.cjs`, `tests/scroll.cjs`, `tests/a11y.cjs` and `tests/perf.cjs` (16 of 16, every transition 57–60 fps), and the screenshot tour `tests/shots.cjs` runs.

## v4.10: the waitress pours from beside the chart, the counts flow like water, day and night

Feedback on v4.9: "Can she be huge from the side and lean over to pour it from the side?", then a sketch (she walks up from the left, stands beside the chart and pours over its top left corner, then walks away), "maybe just her hand can reach out from the side specifically when the window is small", "the content should flow like water on it"; about the street at night, "There should be more movement here than just the bus and laundromat. Not too much though. Just enough to make it feel alive.", then "let the street lamp also flicker … the light mode version should have a wayyyyy more lively town … a subtle easter egg … the light mode would be daytime and the dark mode would be night time. If I click on the street lamp, it should switch the modes".

- **Two ways in, by the room beside the chart (`Story.svelte`, `startCoins`).**
  - **Wide windows (about 1650 px and up): all of her.** She walks in from the left edge of the window and stands in the page's margin beside the chart, about as tall as it, her coffee pot over the top left corner of the counted grid (or the grid's left edge, where the margin keeps her a little smaller). She pours, tosses the tips, turns and walks back out to the left.
  - **Smaller windows (laptops, side panels, tablets): only her arm.** A sleeve with a blue cuff reaches in from the left edge of the window, holding the pot over the top of the grid (at most halfway across), pours, and draws back out.
  - Both are `position: fixed` (window coordinates), so the panel does not crop them. A tried "lean in from the side" version (bent at the hips, cropped by the panel) was replaced by these two before it shipped.
- **The counts flow like water (`startFlow`, `#lib/flow.js`, `PeopleGrid.svelte`).** The pot tips and the counts pour out as a stream of water that lands on the grid and spreads over it: a translucent sheet creeps from where the stream lands, the 100 drops run through it to their seats, each seat fills as the water reaches it (with a small bob and a ripple), and once the grid is full the water soaks in. The seats wait in grey, then fill nearest first, one every 8 ms (a steady pour, so the edge of the water slows as it spreads); the grid's own count (0 → 90) climbs with them. The coffee in the pot stays level as it tips and drops as it pours, so the pot empties. PeopleGrid reads where the stream lands from `svg.grid[data-flow]` and fills in the same order the canvas draws.
- **The tips.** A flick of the pot tosses the coins in an arc onto the tips piece of the tipped-wage bar, which builds as they land (`.coin.toss`).
- **Same length as before:** about 3.7 seconds; any step change ends it; nothing moves under reduced motion, and phones (a chart per step) are unchanged.
- **Day and night, an easter egg (`#lib/scenes.js`, `Scene.svelte`, `app.css`, `+page.svelte`, `Takeaways.svelte`).** The opening and the closing band follow the theme: daytime in the light theme, night in the dark one.
  - **Night (the dark theme) is alive but quiet.** Besides the bus and the washers: the server in the diner turns, walks a few steps along the counter and later back; hotel lights go on and off; the person at the bus stop taps a foot now and then; two moths circle the street light, and the light flickers now and then.
  - **Day (the light theme) is busy.** A pale sky with the sun's glow, and the street light off. Eight people walk by both ways (one with a dog, two together), someone rides past on a bike, a car and the bus drive by, birds and clouds cross the sky, a window cleaner rides up and down the hotel, two customers sit at the diner's counter (one lifts a cup), and all three washers run.
  - **The street light is a switch.** Clicking it switches between day and night (`html[data-theme]`, which overrides the system setting until the page is reloaded); it looks exactly as before. Decoration only: it takes no focus, and the system setting still works as before.
  - The motions are small, on their own clocks, run only while the street is on screen, and none under reduced motion (by day, everyone then stands in a place of their own).
  - Under the hood: the hero colours are tokens now (`--hero-*`, `--street-*`, `--day` / `--night`), the dark token set is written twice (system setting and switch; keep both the same), and the closing band is no longer a separate dark island. The street has `content-visibility: auto`, so its shapes cost nothing while it is off screen (the story's transitions keep their frame rate: 57–60 fps in `tests/perf.cjs`, all 16 checks pass).
- **Fixed on the way:** the cleaner's and the server's walking legs and mop/tray motions had lost their styles in an intermediate build (restored); two old compiler warnings are gone (an empty block in `Story.svelte`, props read once in `Scene.svelte`), so both builds are free of warnings again.

**Checks.** `tests/interact.cjs` checks that the waitress comes in from the left (her arm, at the test's 1366 px width), that her coins land on the tips piece and that everything is gone afterwards, and (section 11) that the opening is day in the light theme and night in the dark one, that clicking the street light switches it and that a second click switches back. `tests/a11y.cjs` checks the hero's text colours from the tokens, by day and by night, over the glow. The frame rate of the pour stays above 55 fps (`tests/perf.cjs`; 58–59 fps measured with her arm at 1280 and 1366 px and with all of her at 1920 px).

## v4.9: the first change of chart is smooth again, and a waitress pours Part 2

Feedback on v4.8: "change that transition to the smooth change within the graph (the trial version one)".

- **Part 1's first change, from the count of workers to the rate, is the staged rescale of the Trial version (v3.7) again (`TimelineChart.svelte`).** The old axis labels fade out, the line changes smoothly within the same chart from millions to percent, and the new labels and the callouts ("about 1 in 7", "about 1 in 100") fade in. Frame for frame it matches the Trial version, and nothing is drawn over it. The v4.8 sequence (all hourly workers rising behind the line, each year becoming 100%, the zoom) and the v4.7 paint roller are gone. The other changes of v4.7 stay: the climb, the magnifying glass, Massachusetts drawing itself, the hops, the balloons and the riders.
- `CLAUDE.md` now says to keep this change plain.

**The way into Part 2 is a waitress with a coffee pot (`Story.svelte`).** Feedback: "for the transition into part 2, make the transition a waitress walks up and pours the counts and things from a coffee pot", and "The waitress should be big and walk in from the left side".
- As the timeline fades, a big waitress (about three quarters of the panel's height, in the line style of the story's drawings, her coffee pot filled with the counted's blue) walks in from the left and stops beside the counted grid.
- She turns to it and tips the pot. The 843,000 pour out of the spout as a stream of 100 dots, each arcing into its seat in reading order and landing as the seat turns over, so the grid fills from her pour.
- Then she turns the other way and tosses the coins from the pot onto the tips piece of the tipped-wage bar, which builds as they land, and walks off to the right.
- The whole change takes about 3.7 seconds; any step change ends it. Nothing moves under reduced motion, and phones (a chart per step) are unchanged.
- The grid's build waits for her (`BUILD_AFTER.coins` 1250 ms instead of 640), and the tipped-wage bar for her coins (`COIN_BUILD` 2350 instead of 700).
- Caught on the way: her phase class `pour` matched the pour canvas's own `.pour` style, which stretched her over the whole panel while she poured. Her classes are prefixed `wt-` now.

**Tests.**
- `tests/interact.cjs`: the three v4.8 stage checks are replaced by one. Half a second in, the line is still changing and nothing is drawn over it; at the end, the rate chart shows 15% and "about 1 in 7".
- `tests/perf.cjs`: the run is "count → share (staged rescale, as in the Trial version)" again.
- `tests/interact.cjs`: the motion control now looks for the waitress walking in from the left first, then her coins, then both gone; the coin-landing check samples for 3.5 seconds, long enough for her coins.
- `tests/perf.cjs`: "the waitress pours Part 2 (counts, then coins)" is measured over 3.8 seconds.

**Checks.**
- `npm test`: 5 files.
- Both builds finish without warnings.
- `tests/scroll.cjs`: 13 steps; every chart fits at seven sizes; no console warnings.
- `tests/interact.cjs`: 216/216.
- `tests/guesses.cjs`: 19/19.
- `tests/a11y.cjs` and the extra checks (21/21): no violations, no horizontal overflow.
- `tests/perf.cjs`, run alone: 16/16. The file is 581.7 KB (gzip 244.9 KB of 260) and the load task 170 ms. The waitress runs at 59.7 fps over 3.8 seconds, and the count → share change at 59.1; every transition runs at 58.2–60 fps.

## v4.8: the first change of chart shows what a rate is

Feedback on v4.7: "Make the transition between the first and second visualizations better" (Part 1, "The good news": the count of workers becoming the rate). The paint roller of v4.7 decorated that change without explaining it, and the line itself barely moved: the count and the rate have nearly the same shape.

- **The change now shows the division a rate is (`TimelineChart.svelte`, `norm`).** It plays in three stages, each a true chart:
  1. **Grow.** The axis zooms out from 8 to 90 million while all hourly workers rise behind the line in gray, labelled "52 million" in 1979 and "80 million" in 2024. That is the step's own sentence, "The hourly workforce grew, from 52 million to 80 million", drawn: those counted are a thin blue sliver at its foot.
  2. **Divide.** Each year becomes 100%, from 1979 on. The story's little worker walks the gray ridge, pushing it up to the 100% line ("Each year, all hourly workers = 100%"), and behind them the blue line rises to its share of it: 13.4% in 1979 down to 1.0% in 2024. The axis is in percent from here.
  3. **Zoom.** The axis closes in on 0–16%, the gray leaves through the top, and the rate fills the chart, with its callouts "about 1 in 7" and "about 1 in 100".

  It takes 4.6 seconds while the reader reads the step. It plays forward only: scrolling back up to the count is the plain morph, and moving on to the next step mid-way finishes it in 0.3 seconds. Under reduced motion the chart changes at once. The phone layout, which shows each step's chart on its own, is unchanged.
- The paint roller is gone.

**Tests.**
- `tests/interact.cjs`: the three stages: the gray, "52 million", "80 million" and an axis in millions; then the worker and an axis in %; then the rate chart with neither.
- `tests/perf.cjs` measures the whole 4.6 seconds.

**Checks.**
- `npm test`: 5 files.
- Both builds finish without warnings.
- `tests/scroll.cjs`: 13 steps; every chart fits at seven sizes; no console warnings.
- `tests/interact.cjs`: 217/217.
- `tests/guesses.cjs`: 19/19.
- `tests/a11y.cjs` and the extra checks (21/21): no violations, no horizontal overflow.
- `tests/perf.cjs`, run alone: 16/16. The file is 580.6 KB (gzip 244.7 KB of 260) and the load task 169 ms. The count → rate change runs at 59.8 fps over its 4.6 seconds; every transition at 58.2–60 fps.

## v4.7: every change of chart is a moment

Feedback on v4.6: "do more interesting transitions for every visualization change… Every transition should be fun and stand out and be engaging", "obviously except for the graph changing transitions / but you can add cute touches to those". So the charts' own changes (the morphs, zooms and re-sorts that keep the reader oriented) are unchanged, with small drawings riding on top of them, and the one plain change from one chart to another is now a standout one. Every touch is decoration: hidden from screen readers, in print and in forced colours, and still under reduced motion.

**From one chart to the next.**
- **The 100 people float away (`Story.svelte`, transition `float`).** From the "100 people" (Part 3, hours worked) to the rate lines (education), each of the 200 figures rises and fades on its own, with a little sway, like a bunch of balloons let go, before the lines draw. It was a quick fade.
- The other changes were already characters: the coins and the pour (into Part 2), the server (into Part 4) and the cleaner (into Part 5).

**Touches on the charts' own changes (`TimelineChart.svelte`, `PeopleGrid.svelte`, `GroupLines.svelte`, `GuessChart.svelte`).**
- **The guess reveal:** a little worker in a blue cart rides the tip of the real line as it draws, down the 45 years and over the bumps, and sparkles go off where it lands in 2024.
- **Count → rate (Part 1):** while the line morphs and the axis relabels, the worker rolls a paint roller down the plot, "repainting" it as a rate. A coat of blue follows the roller and dries.
- **"It jumps.":** the worker climbs the federal minimum's stairs from 1979 as they draw on. Each raise they reach drops its dotted line into the rate panel and rings the rate line where it jumped, so the reader sees each jump arrive with its raise.
- **Zoom in:** a magnifying glass comes down on 2007–10, and the view grows through it.
- **Massachusetts:** its line draws itself up its stairs to $15 (the "$7.75 gap" label waits for it), while the 16-year-old walks the flat federal line.
- **Re-sorts (Parts 2–4):** every figure hops as it turns over, like a crowd counting off; the "all hourly workers" grid rains in, seat by seat, the first time it appears.
- **The rate lines (Part 3):** the same worker rides the tip of the blue line as it draws, up the 2009–10 hill and down, for education and again for race.

The riders read their line's own draw-on (its stroke-dashoffset), so they never run ahead of the line.

**Tests.**
- `tests/interact.cjs`: while the worker climbs, fewer than nine raise lines are drawn; the raise-date check waits for the climb (`data-climbing`) before reading them.
- `tests/perf.cjs` also measures the climb and the zoom out to Massachusetts.
- The roller's pole first had the class `frame`, which `tests/scroll.cjs` counts as a chart frame: it caught it. It is `rpole` now.

**Checks.**
- `npm test`: 5 files.
- Both builds finish without warnings.
- `tests/scroll.cjs`: 13 steps; every chart fits at seven sizes; no console warnings.
- `tests/interact.cjs`: 214/214.
- `tests/guesses.cjs`: 19/19.
- `tests/a11y.cjs` and the extra checks (21/21): no violations, no horizontal overflow.
- `tests/perf.cjs`, run alone: 16/16. The file is 578.0 KB (gzip 243.8 KB of 260) and the load task 168 ms. Every transition runs at 58.2–60 fps: 60 for the climb, the lens, the zoom out to Massachusetts and the balloons.

## v4.6: the workers move the story, and less at once

Feedback after v4.4: the week beside the climb "is not clearly understood… make something like a worker who gets less fatigued to make a living as the pay increases"; "add more cute animations like that", which "should help the story as much as possible / Maybe at a point, a minimum wage worker should come clean off one visualization for another to appear"; and "Reduce information density or pieces of information that are unnecessary for the story / I don't want to present too much at once or present needless info". (v4.5 was not packaged on its own: it is part of this version.)

**Animations that carry the story.** Each one shows something the text says, in the story's line drawings. All of them are decoration (hidden from screen readers, in print and in forced colours), and none of them moves under reduced motion.

- **The tired worker (`WageClimb.svelte`).** It replaces the week grid beside the climb's readout. As the reader walks the wage up, the worker's battery fills, the shoulders lift and the eyes open, with one word and the hours a basic life takes at that wage: "Exhausted" at $7.25 (169 hours a week, more than a week has), "Worn out", "Tired", "Almost there", and "Rested" at the living wage (an ordinary 40-hour week). The hours are the data (asserted); the drawing illustrates them.
- **A server clears the race chart for the industry grids (`Story.svelte`, transition `serve`).** Going from Part 3 to Part 4 ("Where do they work?"), a server walks across the panel from the right with a tray, and the race lines are cleared behind the front of the tray to show the industry grids.
- **A cleaner mops the industry grids away for the benefits (transition `mop`).** Going from Part 4 to Part 5, a cleaner walks across from the left and mops the grids away, and the benefits chart is behind them. Both workers keep walking at the same pace until they are off the panel.
- **The 16-year-old walks the frozen line (`TimelineChart.svelte`, Part 1's last step).** The step says "Picture a 16-year-old starting a $7.25 job in 2009. By 2024 they were 31, and the federal minimum was still $7.25." On the chart, a small worker in a blue cap walks the flat $7.25 line from the July 2009 raise to 2024 while "age 16" under them counts up to 31. The line does not move. Under reduced motion they stand at 2024, 31.
- **Part 5's drawing is a sick day (`scenes.js`).** A worker in bed with a thermometer, and the coins of a day's pay flying off the night table, above "What happens when you get sick?".

**Less at once.**
- **The story text (`storySteps.js`).** Each step keeps one or two numbers and lets the chart show the rest: 870 words instead of 970, and 48 numbers in the step bodies instead of 80.
  - Part 1: the rate step keeps only the room of 100 (the title and the chart give 13.4% and 1.0%); the 2007–10 step says "from $5.15 to $7.25" and "the count more than doubled: from 1.7 million people to 4.4 million" instead of two chains of four numbers (and the chart labels 2007 and 2010 only).
  - Part 2: "Only 10 are paid exactly $7.25" instead of 82,000 and 760,000.
  - Part 3: no decimals the grids already round (43.1%, 61.7%, 55.9%); education gives one year ("In 2010 it was 13.2%, more than twice the rate of all hourly workers"); race says why most of those counted are White in its finding ("as are most hourly workers") and lets the chart show the rates.
  - Parts 4 and 5: no 65.4%; benefits gives sick leave and health insurance once ("In the top tenth, both were 96%"), without the enrolment figures (the chart shows them).
  - A slip fixed on the way: Part 1 said "the count jumps: from 5.1% to 8.4%", which are rates. It now says "the rate jumps".
- **The guess result (`GuessChart.svelte`)** gives the real 2024 number and how close the reader was, nothing more. It no longer adds the rates or "its big jumps all came with raises": that is the story's third step, two screens later.
- **The "100 people" grids (`PeopleGrid.svelte`, `PeopleStory.svelte`)** compare with the grid beside them. The dashed "where 20 would end" line and its "+23 figures beyond it" note said a third time what the second grid and the text say.
- **Part 6 (`Living.svelte`)** shows one answer, a year at $15 against a basic budget, and folds its tools under "Try other households and wages": the household picker, the wage slider and the jobs needed (the tired worker already says 82 hours a week at $15). The takeaways' "Try other wages ↑" opens them and lands on the slider.
- **The closing (`Takeaways.svelte`)** is the echo, the title, one sentence and two buttons. The links to the MIT calculator for your county and the table of state minimums moved to Sources ("How to read this site"). The card "90% of those counted" drops "(760,000 of 843,000)".
- **The definition above the guess** is one sentence: "In this story, “counted” means paid the federal minimum wage of that year, or less." Massachusetts at $15 is left to Part 1, where the story turns on it.

**Smaller and steadier.**
- **The data ship packed (`scripts/build-data.mjs`, `storyData.js`).** The yearly breakdowns ship as one array of values with the years and groups once, 36 KB less in the single file. `npm test` checks that they unpack to `composition.json` exactly.
- **Fixed before release: the server walked the wrong way.** Mirroring its box with `scale` mirrored its walk too, so it came in from the left at the very end. The drawing is mirrored instead of the box.

**Tests.**
- `tests/interact.cjs`: the tools are folded at first and open from their summary; the takeaways' "Try other wages" opens them and shows the slider; the guess result gives the real number and leaves the rest to the story.
- `scripts/test-aggregate.mjs`: "more than twice the rate" (education, 2010), "the count more than doubled" (2007–10), "most hourly workers are White" and their share of those counted close to it, and "both were 96%".
- The a11y suites open Part 6's tools after load, as they open the dashboard, so their checks still cover them.

**Checks.**
- `npm test`: 5 files.
- Both builds finish without warnings.
- `tests/scroll.cjs`: 13 steps; every chart fits at seven sizes; no console warnings.
- `tests/interact.cjs`: 213/213.
- `tests/guesses.cjs`: 19/19.
- `tests/a11y.cjs` and the extra checks (21/21): no violations, no horizontal overflow.
- `tests/perf.cjs`, run alone: 14/14. The file is 565.8 KB (gzip 240.2 KB of 260), 28 KB less than v4.4, and the load task 175 ms. Transitions run at 58.2–60 fps: 59.1 for the server and 58.6 for the cleaner. Part 1's zoom out with the walk measured 60 fps.

## v4.5: nothing in the story leads out of it

Feedback on v4.4: a button such as "See all 12 industries in the dashboard" "skips to the data exploration and skips the rest of the story".

- **The story's three dashboard buttons are gone (`storySteps.js`, `Story.svelte`).** These were "Explore 2007–2010 in the dashboard" (Part 1), "Compare race groups year by year" (Part 3) and "See all 12 industries in the dashboard" (Part 4). Each one jumped past the rest of the story: Part 5, the climb and the takeaways. The page now holds to its order (story first, exploration after), and the views are not lost. The dashboard's questions open the same ones after the story: the 2007–10 raises, Black workers 2010–24, and where they work today, with all 12 industries on its Industry tab.
- **The plumbing behind them is gone too (`Dashboard.svelte`).** This was the `dashboard:set` event, the "set from the story" note and the "Back to the story, Part N" link. The dashboard opens from its own row, the chapter bar, the skip link and "Check it yourself" at the end of the takeaways.
- **Tests (`tests/interact.cjs`, `scripts/test-aggregate.mjs`).**
  - The four checks of the explore round trip and the two of the `dashboard:set` event are replaced by one check that no step leads out to the dashboard. `npm test` checks the same in the story copy.
  - The tablet focus test now focuses a year link in Part 1 instead of the removed button.

## v4.4: the story starts centred, the street keeps clear, the week a wage takes

Feedback on v4.3: the first chart and its text should start "in line in the center"; the street under the closing words overlapped the buttons on a wide screen; the empty space beside the climb should hold "an interesting related animation that goes with this part".

- **The story starts with the chart and its text side by side, both centred (`Story.svelte`).** The first step was a short box near the top of the story, so when the story reached the top of the screen (the "See why it fell" link, the chapter bar, or the reader scrolling in) its text sat about 150 px above the chart's middle. The first step is now as tall as the chart's area, with its text centred in it, so the two line up (checked at 1339×775: chart middle 397 px, text middle 396 px).
- **The street keeps clear of the text (`Scene.svelte`, `Takeaways.svelte`, `+page.svelte`).** On a screen wider than 8:1 of its height, the drawing scaled to the width and spilled above its box, behind the closing buttons. The street is now cropped to its box. On wide screens it also grows with the width, up to 230 px, so its top is not cut off. The opening keeps its content above it. Checked at 1600×700, 1903×900 and 2560×1300: the buttons end 28 px above the closing street.
- **The week a wage takes (`WageClimb.svelte`).** Beside the climb's readout, pinned with it wherever it fits beside the ladder (64rem, about 1,060 px at normal text size; never at 200% text), a week of 7 days × 24 hours shows how many hours of work a basic life takes at the wage there. It uses the same measure as Part 6's "82 hours a week at $15": 40 hours × $30.58 ÷ the wage.
  - At $7.25 it is 169 hours, more than the 168 a week has, so the whole week fills, nights included ("no time left to sleep").
  - As the reader walks the wage up, the hours come back in reverse: sleep first, then late nights, weekends and evenings.
  - At $15 it is 82 hours: weekdays from 7 a.m. to 9 p.m. and both weekend days.
  - At $30.58 it is an ordinary week: Monday to Friday, 9 to 5.

  The order the hours fill is an illustration; their number is the data. Screen readers get the same numbers in the climb's one sentence, and `npm test` asserts 169, 168, 82 and 40.

  The accessibility suite caught two things on the way, now fixed:
  - **Overflow at 200% text.** The week sat past the right edge; it is now drawn only where it fits beside the ladder, measured in the reader's own text size.
  - **Contrast.** The orange "168+" was below 3:1 on the Part 6 band; the number now keeps the text colour, with an orange underline.

  A container query would have been the tidy way to hide the week. It made Chrome's scroll anchoring move the page while the readout was pinned, which the climb tests caught, so the fit is measured in script instead.

**Checks.**
- `npm test`: 5 files.
- Both builds finish without warnings.
- `tests/scroll.cjs`: 13 steps; every chart fits at seven sizes.
- `tests/interact.cjs`: 215/215.
- `tests/guesses.cjs`: 19/19.
- `tests/a11y.cjs` and the extra checks: no violations, no horizontal overflow at 200% text.
- `tests/perf.cjs`, run alone: 14/14. The file is 594.3 KB (gzip 241.9 KB of 260) and transitions run at 57.7–60 fps.

The file is now within 6 KB of the 600 KB budget, so the next addition should take something out.

## v4.3: the story comes full circle

- **The closing words call back Part 1's scene (`Takeaways.svelte`).** Above "Earning a wage, not making a living.", the dark closing band now opens with the scene the reader pictured in Part 1, in the story's italic serif: "Remember the 16-year-old starting a $7.25 job in 2009? By 2024 they were 31, and the federal minimum still had not moved." `npm test` checks that the callback says what the Part 1 step says, with the numbers asserted there.

**Checks.**
- `npm test`: 5 files.
- Both builds finish without warnings.
- `tests/scroll.cjs`: 13 steps; every chart fits at seven sizes; no console warnings.
- `tests/interact.cjs`: 215/215.
- `tests/guesses.cjs`: 19/19.
- `tests/a11y.cjs` and the extra checks: no violations, no horizontal overflow.
- `tests/perf.cjs`, run alone: 14/14. The file is 589.4 KB (gzip 240.5 KB of 260) and the load task 204 ms. Transitions run at 57.7–59.5 fps.

## v4.2: a last read-through, and a place to live

- **A backdrop for Part 6 (`scenes.js`, `Living.svelte`).** On wide screens, a faint row of apartment blocks with a few lights on now sits to the right of the Part 6 opener. Its subject is "a place to live", housing being the largest cost in the budget below. It is drawn in the same line style as the street, kept clear of the text, and hidden below 960 px, in print and in forced colours.
- **Part 1's room of 100 is set in 2024.** It read "today, about one of them", but the data ends in 2024. It now reads "Picture a room of 100 hourly workers in 2024: about one of them would be counted."
- **The closing words say "federal minimum" once less.** They now read "a full-time job at $15, more than double it".
- **Part 1's drawing.** The time card no longer overlaps the clock face: the face moved up and the card slides into its slot below it.

**Checks.**
- `npm test`: 5 files.
- Both builds finish without warnings.
- `tests/scroll.cjs`: 13 steps; every chart fits at seven sizes; no console warnings.
- `tests/interact.cjs`: 215/215.
- `tests/guesses.cjs`: 19/19.
- `tests/a11y.cjs` and the extra checks: no violations, no horizontal overflow.
- `tests/perf.cjs`, run alone: 14/14. The file is 589.1 KB (gzip 240.4 KB of 260) and the load task 231 ms. Transitions run at 57.3–60 fps, including 58.6 for the pour.

## v4.1: one more guess, and two fixes after the v4.0 checkpoint

- **One more guess (`PickOne.svelte`).** At the end of Part 3 the reader picks where they think most of the 100 work: "Stores and shops", "Schools, hospitals and care" or "Restaurants, bars and hotels" (the three largest industries of those counted, in everyday words). The industry sort then opens with the answer, for example "You picked stores and shops. Most of the 100 work somewhere else." Like the age guess, it is optional and nothing is saved. Focus moves to the finding, and screen readers hear the answer with it. The answer is checked against the data (`industryRows(2024)[0]`), not written in.
- **The story's own voice for its scenes (`storySteps.js`, `Story.svelte`).** The sentences that ask the reader to picture something are now set in the italic serif of the bridges, inside the paragraph. They are marked «…» in the copy: "Picture a 16-year-old starting a $7.25 job in 2009…", "Picture the people who bring your food…", "Imagine waking up with a fever." This makes the narrator's moments read apart from the numbers around them.
- **A test for the guesses (`tests/guesses.cjs`, 19 checks).** It checks the age guess and its answer, the industry pick, the climb guess (its own landmark, drawn to scale, merged with a nearby landmark, or past the end), the takeaways' echo, the order on phones, and that nothing moves under reduced motion.
- **The pour stops when the reader moves on (`Story.svelte`).** A jump through the story (the chapter bar scrolls smoothly) could start the pour on its way past Part 2. The dots then kept flying to where the seats had been, even after the chart changed. Now any change of step stops the dots at once, and a new pour starts only when one is due.
- **The opening on phones (`+page.svelte`).** The street drawing reached up behind the "Start with a guess" button. On phones it is now 100 px tall and sits in the opening's bottom padding, below the button.

**Checks.**
- `npm test`: 5 files.
- Both builds finish without warnings.
- `tests/scroll.cjs`: 13 steps; every chart fits at seven sizes; no console warnings.
- `tests/interact.cjs`: 215/215.
- `tests/guesses.cjs`: 19/19.
- `tests/a11y.cjs` and the extra checks: no violations, no horizontal overflow.
- `tests/perf.cjs`, run alone: 14/14. The file is 588.0 KB (gzip 239.8 KB of 260) and transitions run at 56.8–59.5 fps. In the run before that, "slide to industry" had one 200 ms frame (54.1 fps); the rerun was 58.2 fps with no frame over 50 ms, so this looks like a one-off pause on this machine, not the change.

## Thirteenth pass (v4.0): a story to feel, tiny workers, motion after R2D3

Request: three hours to make the page simple, intuitive and fun for readers of every education level; more interactive and engaging moments; remove what is not needed; a better background, with relevant but not overpowering images; small details that show minimum-wage workers at work; the motion of R2D3's "A visual introduction to machine learning" (narrative-flow.github.io/exploratory-study-2) as inspiration; keep the look consistent; and above all, a story that reads like a story and moves the reader.

**The words (`storySteps.js`, the opening, the guess, Part 6, the takeaways).** Every step was rewritten in plain words and short sentences, with scenes the reader can picture, and no invented people or quotes. Some examples:
- "Picture a room of 100 hourly workers: today, about one of them would be counted."
- "Picture a 16-year-old starting a $7.25 job in 2009. By 2024 they were 31, and the federal minimum was still $7.25."
- "Picture the people who bring your food, pour your drink or clean your hotel room."
- "Imagine waking up with a fever. For the other 59%, a sick day can mean a day without pay."
- In Part 6: "Remember the worker in Massachusetts paid $15, too much to be counted in this story?"

The arc is the same: good news on the surface, a catch, the people underneath, the climb. Part 1 now ends "the line it is measured against stopped moving", and the closing words add that the federal minimum has not moved since 2009. Three chapters have plainer names: "The good news", "Less than $7.25" and "Who they are". Every new number (31, 59%, "about one of them") is asserted in `npm test`, and every step stays under 85 words.

**Tiny workers (`Scene.svelte`, `#lib/scenes.js`).** Each chapter opens with a small line drawing of someone at work:
- Part 1: punching a time clock.
- Part 2: a server with a tray, as a coin drops into the tip jar.
- Part 3: a cashier whose register reads $7.25.
- Part 4: a cook flipping a burger.
- Part 5: a cleaner mopping on the night shift.
- Part 6: someone at the kitchen table with the rent bill.

In Part 6's climb, a small worker walks in place beside the readout, one step per quarter dollar, and raises their arms only at a living wage. The drawings are outlines in the text colour with the page's blue and gold, so they never look like the solid figures that count people. Each has one or two small motions that run only while it is on screen and never under reduced motion. They are aria-hidden and hidden in print and in forced colours.

**Images behind the page.** A night street replaces the "$7.25" watermark along the bottom of the opening: a laundromat, a diner with a "Now hiring, $7.25 an hour" card in the window, a hotel with a few lit rooms, a bus stop with someone waiting, and a store open 24 hours. The same street closes the page under "Earning a wage, not making a living." Now and then a bus drives along it; with reduced motion it stays parked. The page itself has a faint paper grain and moves from daylight at the top to a warm evening tint by the end, like a shift wearing on. This is one static gradient; an animated version cost 5–7 fps in the transitions and was dropped.

**Motion after R2D3 (`Story.svelte`).** In R2D3 the same dots flow from one chart into the next. Here, when the story moves from the 1979–2024 line to Part 2, the 2024 end of the line (the 843,000) breaks into 100 dots. They flow to the 100 seats of the "those counted" grid in reading order, each landing as its seat lights up; a handful of coins still drop into the tips bar. The dots are drawn on one canvas: as 100 animated page elements they cost 3–5 frames a second. The re-sorts of Parts 3–4 keep turning the figures over in place, because the tables are one-way and a figure is never followed from one grouping to the next.

**Guess, then see (`Predict.svelte`, `WageClimb.svelte`).**
- **The age sort.** At the end of Part 2 the reader slides to guess how many of the 100 are 16 to 24, with a row of 100 dots that fills to the guess. "Sort them and see" moves to the age sort, with focus on its finding, and the step opens with the answer, for example "You guessed 75. The real number is lower." Screen readers hear the answer with the finding, and the takeaways echo the guess.
- **The climb.** Before the climb, the reader can guess what one adult needs an hour. "Mark it on the scale" turns the guess into a dashed landmark of its own (grey, not one of the data's colours), so the walk down the page shows where it falls short. The living-wage landmark then says, for example, "You guessed $22.00: $8.58 short." A guess within $1.25 of a landmark joins that landmark instead, so labels never overlap.

**Removed.**
- The "what the data shows / cannot show" block before the closing words. Its points are now the first limitation in Sources, methods and limitations, so the takeaways go straight to the ending.
- The "$7.25" watermark (the street took its place).
- An unused component (`charts/OneIn.svelte`).

**Fixed.** Resizing the window or rotating a tablet outside the story could throw the reader 1,500 px from where they were (it happened in v3.12 too; the browser's scroll anchoring does not hold across the story's layout switch). `#lib/keepPlace.js` now keeps the block that was at the middle of the screen in place.

**Tests changed.**
- The opening's word count leaves out the shop signs in the street drawing.
- axe skips the decorative drawings, whose sign text is exempt under WCAG 1.4.3 as part of a picture.
- The stacked-layout check brings a step taller than the room to its top, as the story itself does.
- The perf test times the education transition from the step right before it, as it times every other transition. From "who" the wheel also passed two re-sorts, which "regroup into Part 3" measures on its own.

**Checks.**
- `npm test`: 5 files, including the new numbers.
- Both builds finish without warnings.
- `tests/scroll.cjs`: 13 steps; every chart fits at seven sizes; no console warnings.
- `tests/interact.cjs`: 215/215.
- `tests/a11y.cjs` and the extra checks: no violations, and no horizontal overflow from 320 to 1440 px, 200% text included.
- `tests/perf.cjs`, run alone: 14/14. The file is 586.1 KB (gzip 239.3 KB of 260) and the load task 199 ms. Transitions run at 57.7–60 fps, including 58.6 for the pour and 60 for the education transition.

## Twelfth pass (v3.12): sources in one place, nothing that interrupts the story

Feedback on v3.11: "All sources are listed below, so maybe you should remove them from individual places. Remove all unnecessary information and figures that disrupt the story."

**Sources, once.** Every chart in the story had a source line under it (and on side panels under the step's text), Part 6 had a paragraph of sources and method notes, and the climb named its source in a label. All of these are gone; "Sources, methods and limitations" at the end lists every source (BLS reports, FRASER, U.S. DOL, FRED, BLS benefits survey, MIT, DOL Fact Sheet #15), and a new test checks that no "Source:" line is left in the story, Part 6, the guess or the takeaways. The steps keep their `source` field as metadata for the team.

**Removed because they repeated or interrupted the story.**
- The "1 in 7 → 1 in 100" pictogram under the Part 1 rate step: the sentence above it and the chart's own labels already say "about 1 in 7" and "about 1 in 100" (the takeaways keep it as a summary).
- The four captions under the "100 people" charts: the separate-tables caveat is in the step's text, the legend shows "Not identified" and "Other industries (9)", the "See all 12 industries" button is there, and the rounding note (82,000 + 760,000 = 842,000) moved to Methods.
- Part 6's "Hourly pay vs. what this household needs" bars: the climb just above shows the same three wages per hour, at full scale. The slider, the budget bar, the job figures and the readout still follow the household and the wage.
- Part 6's method footnotes (MIT's rounding, "too small to label", how the need is computed for other households): moved to Methods.
- The part-time and full-time rows of the benefits chart: the story quotes the lowest- and highest-paid tenths, so the chart now shows those six rows in every layout.

Kept on purpose: keys and axis titles (needed to read a chart), the "Show data table" rows (the numbers for screen-reader and keyboard users), the definition of "counted" before the guess, and the takeaways' pointers to MIT's calculator and the DOL table of state minimums (an invitation, not a citation).

**Checks.** `npm test` (5 files), both builds without warnings, `tests/scroll.cjs` (every chart fits at seven sizes, now with the room the source lines took), `tests/interact.cjs` (215/215; new: no source line left in the reading path), `tests/a11y.cjs` + extra checks (no violations, no overflow). File 560.4 KB (gzip 230.6 KB).

## Eleventh pass (v3.11): coins back in Part 6, the dashboard as a dropdown, a story that flows

Feedback on v3.10: "The coins animation filling the earned at $15 should be brought back"; "the explore the data should be a drop down that is hidden until requested"; "make the story transition better, it should read more like a story, it should flow".

**The coins (`Living.svelte`).** They had not been removed: they started when 35% of the budget panel was on screen. Since the climb came before it, the panel always arrives from below, so the coins fell at the bottom edge of the screen and were over before the reader looked down. They now start when the "Earned at $15" bar reaches the upper 60% of the screen; there are more of them (20 on wide screens, 14 on phones) and they fall farther, so the fill reads as coins dropping into the paycheck. Printing before the reader reached Part 6 used to print that bar empty; it now prints full.

**"Explore the data" is a dropdown (`Dashboard.svelte`).** The section shows its chapter label, the transition sentence and one row, "Pick the years, compare the groups · Open the dashboard", styled like the Sources row; the dashboard itself is built only when it opens (a lighter page at load). It opens on a click on its row, on any "#dashboard" link (the skip link, the chapter bar, "Check it yourself" in the takeaways), from the story's "Explore … in the dashboard" buttons, and for printing (then back as it was). Tests that use the dashboard open it first, the way a reader does; new checks cover the closed state, opening it by its row and by the skip link.

**The story flows (`Story.svelte`, `storySteps.js`).** On wide screens the steps were almost a screen apart (88% of the screen height each), so the reader saw one paragraph at a time with empty space around it. They are now 62% apart: while one paragraph is read, the next is already rising into view, and the text reads on like an article while the chart still changes at the middle of the screen. Three bridges carry the thread forward: Part 2 now opens "So the count shrinks against a line frozen since 2009. Who is still under it, and what are they paid?", Part 3 "That is what the 100 are paid. But who are they?", and the jumps step "But look closer, and the line does not glide down. It jumps."

**Checks.** `npm test` (5 files), both builds without warnings, `tests/scroll.cjs` (13 steps; every chart fits at seven sizes; no console warnings), `tests/interact.cjs` (218/218; new: the dashboard closed at load and opened by its row, by the skip link and by the story's Explore button; the coins waiting for the bar and filling it), `tests/a11y.cjs` + extra checks (no violations, no horizontal overflow), `tests/perf.cjs` alone: 13/14. File 567.5 KB, gzip 231.2 KB of 260; the load task fell to about 200 ms (from 228–245 ms) because the dashboard is no longer built at load. The "fade + draw-on (education)" transition measured 51–54 fps against its 55 fps budget on this machine today; the unchanged v3.7 file measured 53.6 fps in the same conditions, so this is the machine, not this pass, but it is the one transition with no margin left.

## v3.10: focus not obscured in the stacked layout

In the stacked layout (side panels and tablets), a link or button in the step text that received keyboard focus while it sat behind the pinned chart (for example with Shift+Tab, going back up the story) stayed hidden there, which fails WCAG 2.4.11 (Focus Not Obscured). The story now scrolls such a control into the room below the chart (`Story.svelte`, a `focusin` listener; `tests/interact.cjs` 4d checks it).

**Checks.** `npm test` (5 files), both builds without warnings, `tests/scroll.cjs` (13 steps; every chart fits at seven sizes; no console warnings), `tests/interact.cjs` (212/212), `tests/a11y.cjs` + extra checks (no violations, no horizontal overflow from 320 to 1440 px, 200% text included), `tests/perf.cjs` alone (14/14: 565.1 KB, gzip 230.8 KB of 260, load task 245 ms, 56–60 fps in every transition, no leak).

## Tenth pass (v3.9): the extra hour

**A way back from the dashboard (`Story.svelte`, `Dashboard.svelte`).** The three "Explore … in the dashboard" buttons in the story set the dashboard and scroll there, which left the reader a long scroll back up. The dashboard now shows "↑ Back to the story, Part N" when the reader arrived that way; it brings back the step they left (on the reading line, the chart swapped at once) and puts keyboard focus on its heading (window event `story:return`). Tested in `tests/interact.cjs` (explore link: there and back).

**The climb, finished.** A "Skip to the numbers ↓" link in its introduction (the climb is a long scroll on purpose, and not every reader wants it); a knob where the fill meets the readout's pointer, so "you are here" is visible on the track; Part 6's lede now hands over from the climb to the yearly budget ("Here is the same gap over a full-time year at the $15 Massachusetts minimum"). The Methods section says how the climb computes the share covered, and the README lists the new pieces (`WageClimb.svelte`, the stacked layout, `src/fonts/` and the subsetting script).

**Phones: tried and left as they are.** We measured the pinned (stacked) layout at five phone sizes: the timeline and line charts fit, but the pay, industry and benefits charts overflow the panel by 60–300 px, and shrinking them makes the figures about 10 px tall; the usual alternative (text cards over the chart) would bring back boxed text, which the Milestone 11 feedback asked us to remove. Phones keep the one-column story, where every chart has the full width.

**Performance housekeeping.** The climb listens to scrolling only while it is near the screen (an IntersectionObserver turns its listener on and off), so it costs nothing during the story's transitions.

**Checks.** `npm test` (5 files), both builds without warnings, `tests/scroll.cjs` (13 steps; every chart fits at seven sizes; no console warnings), `tests/interact.cjs` (211/211), `tests/a11y.cjs` + extra checks (no violations, no horizontal overflow from 320 to 1440 px, 200% text included), `tests/perf.cjs` alone: 13/14. File 564.9 KB, gzip 230.7 KB of 260, load task 228 ms, every transition 58–60 fps except "fade + draw-on (education)" at 54.1 fps (budget 55). That transition is borderline on this machine today: the v3.7 file, unchanged since it passed at 57.7 fps, measured 53.6 fps in the same session, and the current file measured 55.0 and 55.9 fps in two other runs. A CPU profile of the transition shows no long task and about 30 ms of script over 1.5 s; the time goes to painting the SVG lines as they draw.

## Ninth pass (v3.8): scroll as a dimension, the sticky story on side panels and tablets

Request: two hours of improvements to transitions, UI, UX and the story text, with research, taking inspiration from Jim Vallandingham's scroller examples (vallandingham.me/scroll_talk/examples) and other sources.

**What we read.** Vallandingham's examples page sorts scrollers into five kinds: scroll as a dimension (One Pixel Moon, One Mile Scroll), scroll triggers, scroll steps that reslice a chart, continuous scrolling, and full scrollytelling. His talk ("So you want to build a scroller") adds that transitions must be interruptible and work in both directions, and that the page must never take over scrolling. McKenna, Riche, Lee, Bach and Meyer, "Visual Narrative Flow" (EuroVis 2017), found that animated transitions raise reader engagement over static charts (p < .001), that text and visuals should move in sync, and that few readers want progress widgets. Flourish's guide to scrollytelling: one idea per step, captions that direct the eye, a muted background with a highlighted focus. The page already had triggers, reslicing steps, a scroll-controlled reveal and the full sticky story; it had no "scroll as a dimension" moment, and below 960 px it had no scrollytelling at all.

**The climb to a living wage (new, `WageClimb.svelte`, the start of Part 6).** After "is a full-time paycheck at $15 enough to live on?", every dollar an hour becomes the same length of page, from $0 to $30.58 (MIT's living wage for one adult in Massachusetts). A readout pinned to the middle of the screen says the wage there (to the quarter dollar, like the slider below) and how much of a basic budget a full-time year at that wage covers: $7.25 covers 24%, $15 covers 49%, and a dashed stretch reads "At $15, still $15.58 an hour to go" before the reader reaches $30.58 and 100%. It uses native scrolling only (nothing is animated or hijacked, so reduced motion changes nothing), it is drawn to scale, it never says 100% while short (coveragePct), screen readers get one sentence with the same numbers, phones get a narrower layout that still fits at 200% text, and it is hidden in print. Tests: the numbers in `npm test`, eight checks in `tests/interact.cjs` (4c).

**The sticky story on side panels and tablets (`Story.svelte`, new 'stacked' layout).** Below 960 px the story used to become a plain article, each step with its own chart, so none of the transitions (coins, regroup, slide, lift, the timeline's morphs and zoom) played there; that included the side panel the page is often previewed in. From 720 to 959 px wide and at least 820 px tall, the chart is now pinned under the chapter bar (64% of the screen) and the steps pass under it; a step is read in the room below the panel, and its text starts in view when its chart changes. Everything that finds the active step uses the same reading line (`focalY()`): the active step, the step dots, "Go to the chart", the layout-switch restore and the chapter bar (`data-focal`). A jump to a part lands with its text below the panel (`scroll-margin-top`). To fit the panel: the source line closes the step's text, the 100-people grids size from the panel height, and the benefits chart shows the lowest- and highest-paid tenths (the rows the text quotes; the data table keeps every row). Phones, short windows and print keep the one-column version. Tests: the frame-fit check in `tests/scroll.cjs` now also runs at 720×860, 768×1024, 820×1180 and 959×820 (91 stops, every chart fits); `tests/interact.cjs` (4d) checks the pinned panel, the reading position, the coins, the chapter bar and a jump.

**Story text.** The four "100 people" steps no longer give the same number twice ("43 of the 100… Among those counted it is 43 (43.1%)"): the exact share now appears once ("So young workers, 43.1% of those counted, have more than twice their share among all hourly workers"). Part 1 opens with "From 1979 to 2024, the count fell by about 88%."

**Smaller and faster.** The three embedded fonts are subset to the characters the page uses and to weights 400–800 (`scripts/subset-fonts.py`, fontTools; the text renders the same). The single file went from 593 KB to about 563 KB (gzip 258.7 → about 231 KB), with the climb and the stacked layout included.

**Checks.** `npm test` (5 files), both builds without warnings, `tests/scroll.cjs` (13 steps; every chart fits at seven sizes, 91 stops; no console warnings), `tests/interact.cjs` (208/208, 17 of them new), `tests/a11y.cjs` + extra checks (no violations; no horizontal overflow from 320 to 1440 px, 200% text included), `tests/perf.cjs` alone (14/14: 563.0 KB, gzip 230.1 KB of 260, 56–60 fps in every transition, no leak).

## Eighth pass (v3.7): a quieter opening

Feedback on v3.6: "I feel like this part has too much information" (the opening).

**What the opening was.** Before the story started, the reader had to take in about 157 words in seven pieces: an eyebrow, the title, a two-sentence introduction, the 1-in-7 crowd with a two-line key, a row of three big numbers ($7.25, 6.9 million, $30.58), a row of six section links and the button. Four numbers competed, so none of them stood out. 6.9 million was repeated a few lines further down in the guess, and $30.58 (the living wage in Massachusetts) gave away the ending of Part 6. On a 1280×720 laptop and on phones, the button was below the fold.

**What it is now (`src/routes/+page.svelte`).** The opening does one job: a short eyebrow ("U.S. minimum-wage workers, 1979–2024", years read from the data), the title, two short questions ("Who works for the federal minimum wage or less? And is that paycheck enough to live on?"), the 1979 crowd with a one-sentence caption that carries its own key ("1 in 7 hourly workers, shown in blue, …"), and the "Start with a guess" button. That is about 52 words. The number row and the link row are gone, and nothing is lost: $7.25 and 6.9 million are in the guess introduction, $30.58 is in Part 6, and the chapter bar (which slides in as soon as the opening scrolls away, or on keyboard focus) links to every part, the dashboard and the sources. The opening now fits the first screen at every size we test, down to 1024×640 laptops and 320 px phones (where the title keeps its two lines). The browser tab title now matches the heading: "Earning a Wage, Not Making a Living".

**A bug found while testing it (`Story.svelte`).** Resizing the window across 960 px (or rotating a tablet) while on the opening, Part 6, the takeaways or the dashboard threw the reader into the middle of the story. The code that keeps the reading position across the layout switch brought back the active step even when the reader was not in the story. It now does that only while the middle of the screen is inside the story; anywhere else, the browser keeps the place.

**Tests.** `tests/interact.cjs` checks that the opening has one link, no more than 60 words and its button on the first screen (1280×720, 1024×640, 390×844, 1366×900); that resizing across the layout switch leaves the reader at the opening and at the dashboard; and that inside the story the step being read comes back under the middle of the screen. The "Sources & methods" checks now follow the takeaways link "How we measured this", and the navigation check covers the skip link, the opening button and every chapter-bar link. `tests/a11y.cjs` measures the new caption and its blue key (15px; #86b6ef is 8.6:1 on the opening's background and 5.8:1 over the glow). `npm test` asserts the eyebrow's years. CLAUDE.md has a rule for the opening so it stays this short.

**Checks.** `npm test` (5 files), both builds without warnings, `tests/scroll.cjs` (no console warnings; every frame fits), `tests/interact.cjs` (191/191, 7 of them new), `tests/a11y.cjs` + extra checks (no violations, no horizontal overflow from 320 to 1440 px), `tests/perf.cjs` alone (14/14: 593.0 KB, gzip 258.7 KB of 260, about 2 KB smaller than v3.6).

## Seventh pass (v3.6): the story reads as a story

Feedback on v3.5: "make the actual story text flow, it should be a story", and "the 'Why it matters' parts cause the reader to leave the story".

**What changed in the layout of each step (`Story.svelte`).** A step used to be a stack of separate pieces: an italic transition line, a small "Part 1 · How it changed · 2 of 5" label, a headline, a paragraph of numbers, then boxed "Why it matters:" and "Keep in mind:" notes. Now each step is one paragraph of prose:
- it opens by picking up where the last step left off (the `bridge`, set as ordinary text);
- the finding follows in bold, inside the same paragraph (`title`; it is still the step's heading for screen readers, styled as a sentence);
- the numbers carry on from there (`body`);
- what the finding means (`why`) and the limit of the data (`caveat`) close the same paragraph as plain sentences, with no labels, borders or boxes.
The first paragraph of each part is set slightly larger, as its lede. The small "Part N · N of M" label above each step is gone (the chapter openers, the chapter bar and the step dots under the chart already say where you are).

**What changed in the text (`storySteps.js`).** Every step was rewritten as narrative prose that hands off to the next. The findings are full sentences ("In 1979, 6.9 million hourly workers were paid at or below the federal minimum wage. By 2024, 843,000 were." instead of "6.9 million in 1979. 843,000 in 2024."); bridges answer the previous step ("Did fewer people simply work by the hour? No: the hourly workforce grew…", "Look underneath, then.", "That is what they are paid. But who are they?"); the race step is one paragraph instead of "Share:" and "Rate:" blocks; the benefits step says up front that its data covers all private-industry jobs. The numbers, sources and caveats are the same, and every number is still asserted by `npm test`; the tests that guard wording (a rise in 2007–10, not a jump; base pay; "can be legal"; raises and recession; Massachusetts only) were updated to the new sentences. The 100-people chart now says "were paid less than $7.25 in base pay", like the text.

**Checks.** `npm test` (5 files), both builds without warnings, `tests/scroll.cjs` (no console warnings; every frame fits), `tests/interact.cjs` (184/184; the caveat check now looks for the closing caveat sentence instead of the "Keep in mind:" label), `tests/a11y.cjs` + extra checks (no violations), `tests/perf.cjs` alone (14/14: 594.9 KB, gzip 259.1 KB of 260).

## Sixth pass (v3.5): every fix and suggestion from the v3.4 test report

The v3.4 test report (automated suite plus five reviewers: desktop, narrow/touch, accessibility, content and data, interaction stress) listed 17 bugs, 11 accessibility/robustness items, 10 polish items and 8 story suggestions. Nine agents implemented them in parallel, each owning its files (guess and opening, Part 6, takeaways, design and dashboard, people charts, lines and benefits, timeline, story text, story engine and tests). The lead merged them, fixed what only showed up together, and ran the whole suite. The heading is now "Earning a wage, not making a living."

**Wrong or unsupported statements, corrected**
- Guess result: "it jumped up every time the federal minimum rose" (false for 1981, 1990, 1998) → "its big jumps all came with raises in the federal minimum". A test now bans "every time"/"whenever" claims about the jumps.
- "About 1 in 95" → "about 1 in 100" for 2024: both years now use 100 / the published rate (13.4% → 1 in 7; 1.0% → 1 in 100), in the story, the pictograms, the takeaways and the dashboard.
- "The biggest jump of all" → "the biggest rise"; "90 of the 100 earn less" → "are paid less than $7.25 in base pay"; the education step no longer blames the 2009–10 rise on the raises alone ("when the raises and the recession hit").
- Removed claims the project's data cannot check: "mostly in food service", "often legally", "tips are common", "States have." (now "Massachusetts has."), and "one of the highest state minimums" (now "more than double the federal minimum", 15 / 7.25 = 2.07).
- Takeaways: "young workers, women and part-time workers were each over-represented (separate tables)", so it no longer reads as one combined profile.
- Part 6: one slider step below a living wage no longer says "all … covered" or "100%" (capped at 99% unless the wage covers the need); jobs print with two decimals (2.04 jobs · 82 hours); more than 168 hours a week is called out; MIT's rounded items are explained ($50,699 vs. $50,697).
- Names: "rate" = % of a group's own hourly workers, "share" = % of those counted, "those counted" for the group, everywhere (story, takeaways, dashboard, sources). Grids are compared as shares ("more than twice their share among all hourly workers").

**Bugs fixed**
- Section intros no longer stay faded after a chapter-bar jump (intros only fade in; story text fades out in a thin band under the bar).
- No sideways scrolling at 521–590 px (dashboard numbers row).
- Scrolling back to Part 2 no longer rebuilds the tipped-wage bar (build direction follows every step change).
- The `derived_inert` console warning on fast scrolling is gone (timers no longer read derived values).
- The dashboard year menus always show the years the data uses.
- Touch: the revealed guess chart and the dashboard timeline no longer block scrolling; vertical swipes and tiny touch selections are ignored.
- Every chart fits its sticky panel at 1366×657, 1280×720 and 1024×640 (chart heights come from the viewport; compact people charts on short screens).
- Dark mode: the lightest groups ("Other industries", "Not identified") are drawn as outlined figures; captions say "outlined", not "light".
- The chapter bar now shows when a jump lands on the guess section (it was hidden by a fraction of a pixel).

**Accessibility and robustness**
- Desktop: every step has a screen-reader description of its chart (`alt`), a "Go to the chart" link, and the panel ends with "Back to the text".
- The chapter bar is reachable by keyboard (it slides in on focus); choosing a part moves focus to its heading. Focus moves to the result after "Show me the real line"/"Skip", and to the slider after "Draw again".
- No `<output>` elements; the page has exactly two live regions (the dashboard answer and the Part 6 readout).
- Print: the story switches to one column with every chart, the sources open, the opening prints dark on white, no blank pages from screen-height steps.
- Text read correctly ("1979: 1 in 7", "2003–2024, breakdown years only"); 200% text on a 390 px phone no longer widens the page (headings wrap, data tables scroll inside their disclosure).
- The reading position is kept when the layout switches at 960 px (resize, tablet rotation).
- With JavaScript off, the single file shows a short text version (`<noscript>`, numbers checked by `scripts/test-noscript.mjs`).
- No CSS subgrid or container-query units left without fallbacks; the sticky panel uses `100dvh` where supported.
- Performance: every person figure is one SVG path (`src/lib/figure.js`), so the page has 1,545 elements instead of 2,206.

**Polish**
- People charts: on a re-sort the number and its label change together (crossfade), counting up only on the first build; the "re-sorted, not followed" note appears once; the tips label fades in after its bar fills.
- The old chart leaves before the new one shows (coins, lift); coins are cleared at once when scrolling back.
- The "2007–09 raises" label no longer sits on a gridline; the first chart's reveal completes by 45% of the step and says "real" only next to a drawn guess.
- Guess: "You drew almost none", "Spot on", Skip clears a partial line, a line ending near 2024 snaps to 2024.
- Benefits: solid = enrolled, outlined = offered, faint outline = not offered; rows use the full width; the column header stays visible on phones; no landmark regions or headings inside the chart.
- Line charts on phones label only the focus group and "All workers", with a key above.
- Touch targets of 44 px for data-table summaries, back-links, Methods links and dashboard rows.
- One source line per part on narrow screens; explicit ending ("$15, more than double the federal minimum, still covers only 49%…") and links to MIT's living-wage calculator and the DOL table of state minimums.

**Not done: the inflation chapter (suggestion 5.1).** It needs official CPI-U data. The download from FRED was refused by this environment's network policy, and we did not work around it or type CPI values from memory. With a CPI-U annual-average file (BLS series CUUR0000SA0, 1979–2024) in `data/raw/`, the chapter can be added with tests like every other number.

**Checks.** `npm test` (5 files, incl. the new noscript test), both builds without warnings, `tests/scroll.cjs` (13 steps; fast passes with no console warnings; every frame fits at three short-laptop sizes), `tests/interact.cjs` (184/184), `tests/a11y.cjs` + extra checks (no violations; no overflow from 320 to 1440 px incl. 540 and 600; 21/21 extra checks), `tests/perf.cjs` run alone (14/14: 594.6 KB of 600, gzip 258.8 KB of 260, 57–60 fps, 1,545 elements). The size budget now has little room left.

## Fifth pass (v3.4): one infographic language, a stronger story, ten agents

Feedback on v3.3: make the story engaging and the move from one part to the next compelling; research scrollytelling components; use more visually appealing visualizations, infographic styles welcome, consistent throughout; the guess result row did not add up; "Earning a wage is not making a living".

**Research behind the choices.** Icon arrays help readers grasp proportions, especially readers with low numeracy (Galesic, Garcia-Retamero & Gigerenzer 2009). Pictographs that encode the data cost nothing in accuracy and help memory and engagement; decorative ones distract (Haroz, Kosara & Franconeri 2015, "ISOTYPE Visualization"). Unit visualizations can move between layouts (Drucker & Fernandez 2015), but here each grouping is its own one-way table, so units are re-sorted, never followed. Parallel structure across a sequence helps memory and is preferred (Hullman, Drucker, Riche, Lee, Fisher & Adar 2013). Keep the scrolly format on small screens when transitions carry meaning, and replace hover with fixed labels (The Pudding, "Responsive scrollytelling best practices"). From the awesome-immersive-storytelling list we took depth while scrolling (done with the browser's own scroll-driven animations, no library) and its warning that slow pages lose readers.

**One visual language: the person figure.** One figure shape (head and rounded body) encodes people everywhere, always with a key:
- Opening: a crowd in groups of 7, one blue in each (1979: about 1 in 7). The headline is now "Earning a wage is not making a living."
- Part 1: "1 in 7 → 1 in 95" pictogram under the share step.
- Parts 2–4 (`charts/PeopleStory.svelte`, `PeopleGrid.svelte`, `TippedWage.svelte`, replacing `SplitBar` and `StackedShares`): the 843,000 counted as 100 people, next to all 80 million hourly workers as 100 people. The same 100 are re-sorted by pay (90 below $7.25), age (43 vs. 20), sex (62 vs. 50), hours (56 vs. 25) and industry (65 vs. 12). A dashed line in the counted grid marks where the all-workers number would end; the gap is printed ("+23 figures beyond it: more than twice as many"). Re-sorts turn every figure over in reading order, because each grouping is dealt again from its own table (the caption says the figures are not followed). Part 3 is now three short steps (age, sex, hours): 13 steps in all.
- Part 5 (`BenefitsChart.svelte`): rows of 10 figures per group, solid = enrolled, light = offered, outline = not offered, with exact percentages.
- Part 6 (`Living.svelte`): one figure per full-time job; the budget is a treemap-like block whose areas match the dollars.
- Takeaways: each card's visual echoes its part (9 of 10, 12 vs. 65, 31 vs. 96, a half-filled figure for 49%); the verdict reads "Earning a wage / is not / making a living."

**Story.** New arc in `storySteps.js`: "On the surface, that looks like good news" → the share → the jumps → the frozen threshold ("the good news has a catch") → "Now look underneath" → parallel chapter hooks ("That is their pay. Now, who are they?" / "…where do they work?" / "…what else comes with a low-paid job?") → Part 6 calls back to Part 1 ($15 in Massachusetts is not counted) → takeaways ("On the surface… Underneath…"). Accuracy fix: the tl-jumps title said the line jumps "whenever" the minimum rises; the 1981, 1990 and 1998 raises brought no jump, so it now reads "Every big jump came with a raise in the federal minimum". Every new number is asserted in `scripts/test-aggregate.mjs`.

**Chapters and motion.** Part openers (Parts 1–6) share one look: "Part N of 6" with six ticks, a large serif numeral and the title on a blue rule (`app.css`, `.chapter`). Chapter numerals and the opening crowd drift slightly slower than the text (CSS scroll-driven animations, only where supported, never under reduced motion). The scroll-linked text fade now also works at narrow widths (the side panel): a thin band at each edge, with text and inline charts faded separately (`scrollFade.js` modes `wide`, `narrow`, `chart`).

**Charts refined.** Part 1: gradient area, callouts with leader lines, raise dots on the wage steps, an "MA $15 / gap / Fed. $7.25" column measured from the data. Education/race: no separate legend (direct labels with curved leaders), a capped "2007–09 raises" band, a soft area under the focus line, callouts with serif numbers. Dashboard, chapter bar, tooltip and sources: one "selected" style (pale blue fill, blue ring), pill buttons, serif headings.

**Guess result row.** Each number was rounded on its own (a guess near zero printed "0", the gap "840,000"). The guess is now rounded to the nearest 1,000 like the count it is compared with (to 0.1 million from 950,000 up), and the gap is taken from the printed number, so the row adds up (`src/lib/guessFormat.js`, tested).

**How it was made.** Ten agents worked in parallel on separate copies, each owning its files: opening and guess, timeline, people charts, lines, benefits, Part 6, takeaways, story engine, narrative, design system and dashboard. The lead merged the files, applied the cross-file requests and fixed one contrast issue (orange label text in the takeaways is now an underline).

**Checks.** `npm test` (4 files), both builds without warnings, `tests/scroll.cjs` (13 steps, both directions), `tests/interact.cjs` (183/183), `tests/a11y.cjs` with the extra checks (no violations at 1280 and 390 px, light and dark; 14/14), `tests/perf.cjs` run alone (14/14: 592 KB, 256 KB gzip, 56–60 fps). The tests now ignore scroll-driven animations when they wait for animations to end, because those never end by time.

## Fourth pass: Parts 3–4, transitions, text that fades with scroll

Feedback on v3.2: Parts 3 and 4 ("who" and "where") looked wrong, especially the top of the Part 3 chart; transitions needed another round; the text should fade in and out as you scroll.

**What was wrong at the top of Part 3.** A page-wide style named `.band` (a section band from the design pass) had the same name as the charts' "2007–09 raises" shading and its legend swatch. The swatch picked up the section padding and became a tall gray block above the education and race charts, pushing the chart down. The global style is now `.section-band` (`app.css`), so it can no longer reach chart classes. The same charts also clipped the bottom of their "0%" label; the y-axis clip now leaves room for it (`charts/GroupLines.svelte`).

**Stacked bars (Part 3 "who", Part 4 "industry"), `charts/StackedShares.svelte`.**
- Removed the pale ribbon between the two bars of each pair. It read as a drop shadow, not as "this piece grew".
- Removed the "Ages 16–24: 20% → 43%" text at the right of each legend. The same two numbers are printed in the blue pieces, and at narrow widths it wrapped onto its own line.
- New build, one clock for the whole chart so every frame is a valid chart: the top bar (all hourly workers) wipes in; the bottom bar (those counted) appears with the top bar's proportions; then every piece slides to its real share while its label counts up (20% → 43% for ages 16–24, 12% → 65% for leisure and hospitality). The meaning of the chart is the motion: the same workers, sorted differently. The end state is exactly the static chart; reduced motion shows the static chart.
- The industry chart has one section, so its bars are taller in the sticky panel (40 px).

**Transitions, `Story.svelte`.**
- The sticky chart area has a fixed height and each chart is centred in it. Before, a taller or shorter chart changed the height of the area, so the panel and the step dots jumped at every chart change.
- Lines → industry is a short pan (64 px plus a fade) instead of a full-width push, which moved too much on a wide screen.
- Each chart now starts building only after its frame has landed (`BUILD_AFTER`: 420 ms after a regroup, 620 ms after a pan, 520 ms after a lift).
- Scrolling back up shows every chart finished (stacked bars, pay chart, line chart, benefits): `build` / `drawOn` props, read once when the chart mounts. Builds play going forward only; going back is a quick crossfade or a mirrored pan, as in the transition grammar.
- Frame sheets for every chart change (forward and back) were captured and reviewed at 0–2200 ms.

**Text that fades with scroll, `#lib/scrollFade.js` (new).** On wide screens each story step fades in as it rises into the lower part of the screen and fades out as it slides under the chapter bar, drifting up to 12 px the way it is going. It is tied to the scroll position, not to time, so it works in both directions and stops when you stop. The same action is used on the section intros (the guess section, Part 6, takeaways, the dashboard), so their lines fade in one after another. It is off on phones (the reading area is the whole screen, and the story's charts sit inside its text) and under reduced motion; a block that holds keyboard focus, and every block in print, is always fully shown (`app.css`, `[data-fade]`).

**Side-panel and tablet widths (under 960 px).** The inline charts under each step now use the full width; only the text keeps its 36rem measure.

**Checks.** `npm test` (4 files), both builds without warnings, `tests/scroll.cjs`, `tests/interact.cjs` (183/183), `tests/a11y.cjs` with the extra checks (no axe violations at 1280 and 390 px, light and dark; 14/14 extra) and `tests/perf.cjs` run alone (14/14, 59.5–60 fps on every transition). axe now judges faded blocks at full strength, the state they are read in (`tests/a11y.cjs`, `runAxe`).

## Third pass: ten-agent review

We split the work into ten areas, each with one owner who alone edits its files: opening, timeline, story, narrative, charts, Part 6 (living), closing, dashboard, design and quality (tests and docs). The pass ran in rounds:

1. **Ideas.** Each owner reviewed the built page in its area and wrote ranked proposals, with requests for other owners.
2. **Bounce.** Every owner read all the proposals, voted, objected and improved other owners' ideas.
3. **Decisions.** The lead settled conflicts and fixed the shared contracts (exact props, events, selectors).
4. **Build.** Each owner built in its own copy.
5. **Merge and check.** Merge, run every check, cross-review, fix.

### Idea → decision → result

| Idea (who raised it) | Objection or improvement in the bounce | Decision | Checked by |
|---|---|---|---|
| Raises were drawn at the July-1 year, so the 2007 zoom said "each in July" but drew the steps a year late (timeline) | Accuracy first (quality, narrative) | Federal steps and raise markers at their real effective dates (U.S. DOL), e.g. July 24, 2007 = 2007.56 | interact §9: `line.raise` positions |
| Show the reader's guess in the story (timeline, opening) | Only in count mode; never on the share scale | Dashed "Your guess" line on the count step; a different bridge sentence when the guess was skipped | interact §9: ghost text and bridge, with and without a guess |
| One scroll-controlled moment (story) | Readers and screen readers must still get the whole series (quality) | The count step reveals the line with the scroll, full by about 60% of the step and when entered from below; off on phones and under reduced motion; `aria-valuetext` always describes the full series | interact §9: `data-progress` |
| Coins should form the new chart (story) | Coins are dollars, not people (narrative, charts) | Coins start at the 2024 point and land on the "up to $5.12 from tips" piece, which grows as they arrive; at most 24 on slow or narrow devices; created one frame after the swap | interact §9: `[data-coin-target]` and landing positions; perf: frame rate |
| "2.2×" over-representation labels (charts) | A ratio of shares reads as a rate (narrative) | Two shares instead ("20% → 43%"), one faint ribbon for the group in focus | scripts/test-charts.mjs |
| Questions to start exploring (dashboard) | `aria-pressed` must not toggle off (quality) | Four question chips; pressing one always re-applies it | interact §9: chips |
| Live answer sentence (dashboard) | Three live regions announced each brush (quality) | `.answer` is the dashboard's only live region | a11y-extra: live regions |
| Bars vanish in Windows high contrast (quality) | Use system colours, not opt-out (design) | Every data mark carries `data-mark`; design paints them with CanvasText / Highlight | a11y-extra: forced colors |
| Tooltip is a live region (quality) | Keyboard users already get `aria-valuetext` (quality) | The tooltip is `aria-hidden` | a11y-extra: live regions |
| Chapter bar cut off at 200% text, focus hidden under it (quality) | Measure the list, not the window (design) | Compact menu when the list does not fit; `html { scroll-padding-top }` | a11y-extra: reflow and focus |
| Dark ending band (design) | A low-contrast track and empty waffle square in the band (charts, quality) | Dark only on a slim verdict strip after the takeaway cards | a11y.cjs contrast and axe |
| Small touch targets (quality) | (none) | 44 px buttons, chips, tabs and selects on coarse pointers | a11y-extra: touch |
| Unit chart of "the same 843 people", lazy-mounting lower sections, a "read without motion" switch | Too big for this pass | Not done; noted as next steps | (none) |

### Results after the merge
- `npm test`: all four number files pass (story, charts, Part 6, dashboard).
- `npm run build` and `npm run build:single`: no warnings. The single file is 569,419 B (247,399 B gzipped).
- `tests/scroll.cjs`: the chart matches the step at every stop, forward, backward, jumps, wheel steps and rapid passes.
- `tests/interact.cjs`: 183 of 183 checks pass, with no console errors.
- `tests/a11y.cjs` (with `a11y-extra.cjs`): no axe-core violations in light or dark at 1280 px and 390 px, no horizontal scroll from 320 px to 1440 px, and the forced-colors, live-region, focus, reflow and touch-target checks pass.
- `tests/perf.cjs`: 14 of 14 (60 fps in every transition when run on its own, no leak, nothing left over).
- Fixes made while merging: the story steps no longer add their own top margin on top of the page's `scroll-padding-top` (the offset was doubled); the "Chapters" button, the "Explore … in the dashboard" buttons and the question chips are 44 px tall on touch screens; three test checks were corrected (a hidden chapter list is not "cut off", axe now waits for entrance fades to finish, and the answer-sentence check reads the group name without its value).

### Measured before this pass (review build)
- **Size:** 527,507 B (235,815 B gzipped). Fonts are 174 KB of that, JavaScript 304 KB.
- **Load:** first paint 288 ms, with one long task of 189 ms (588 ms at 4× CPU throttling).
- **Frame rate:** 60 fps for every transition at full speed. At 4× CPU the coin transition dropped to 45 fps, with one 200 ms frame.
- **Memory:** no leak after scrolling the story down and up twice (888 DOM elements before and after, listeners unchanged).
- **Accessibility:** in forced colors, every HTML bar disappeared, and the tooltip fired 25 announcements during one mouse sweep.

### New checks
- `tests/perf.cjs`, the budget:
  - File size ≤ 600 KB and gzip ≤ 260 KB.
  - Longest task while loading ≤ 300 ms.
  - Each of the eight kinds of transition runs at ≥ 55 fps with no frame over 120 ms.
  - No leak after two full passes, and no leftover coins or frames.
- `tests/a11y-extra.cjs`, also run at the end of `tests/a11y.cjs`:
  - Forced colors.
  - Live regions.
  - Focus never hidden under the chapter bar.
  - Reflow at 320×200 and with 200% text.
  - Touch-target size on a coarse pointer.
- `tests/interact.cjs` section 9: the features above, each check naming the selector it looked for. Tests wait on `data-settled` (story frame, timeline) instead of sleeping.

## Second pass (November 16): scrollytelling research and improvements

After the Milestone 11 changes were in, we read up on scrollytelling and went through the whole page again: the order of the parts, the transitions, the interactions and the look.

### What we read, and what we took from it

- Heer and Robertson, ["Animated Transitions in Statistical Data Graphics"](https://homes.cs.washington.edu/~jheer/files/2007-AnimatedTrans-InfoVis.pdf) (2007). Split a complex change into stages, for example rescale the axis first and then change the values. About one second per stage. Keep shared items on screen as anchors. Give each kind of change its own kind of motion, so the motion itself says what changed.
- The Pudding, ["Responsive scrollytelling best practices"](https://pudding.cool/process/responsive-scrollytelling/). Use a transition only where it carries meaning. Limit hover on phones. Do not take over the reader's scrolling.
- data.europa.eu, ["Scrollytelling: animated transition"](https://data.europa.eu/apps/data-visualisation-guide/scrollytelling-animated-transition). The difference between transitions that scrolling starts and transitions that scrolling controls. Ours are started by scrolling and always end in the right state, whichever way the reader scrolls.
- [scrollytelling.ai examples](https://scrollytelling.ai/examples/). A pinned visual with changing text, a chapter rail or progress indicator, a curated zoom into one detail, charts that build as they arrive, and a key number revealed slowly.
- Segel and Heer, "Narrative Visualization: Telling Stories with Data" (2010). The "martini glass": the authors lead first, then the reader explores.

### Flow

- **New order:** opening, guess, story (Parts 1–5), Part 6 (the cost of a basic life), takeaways, dashboard, sources. The conclusion now follows the strongest finding directly, and the dashboard comes after it as the open part of the martini glass. (`src/routes/+page.svelte`)
- **Part 1 in five short steps,** one idea each: the number of people (the same unit as the guess), then the share (the workforce grew from about 52 to 80 million), then the jumps at each raise, then a zoom into 2005–2012, then the states since 2009. (`src/lib/storySteps.js`)
- **Chapter openers:** the first step of each part starts with a large numeral (01–05) and the part title. Part 6 keeps its own section heading.
- **Chapter bar:** a slim bar appears once the opening has scrolled away. It lists every chapter, marks the one you are in, and fills a progress line as you read. Clicking a chapter jumps to it. Under 1024 px it shows the current chapter and a "Chapters" menu. (`ChapterNav.svelte`)
- **Year links in the text:** in Part 1, hovering or tapping a highlighted number with a year (for example "6.9 million") points at that year on the chart. (`Story.svelte`, `focusYear` in `charts/TimelineChart.svelte`)
- **From the story to the dashboard:** the 2007 step has an "Explore 2007–2010 in the dashboard" button. It sets the dashboard to 2007–2010 with the Education tab and scrolls there. (`explore` in `storySteps.js`; the `dashboard:set` event in `Story.svelte` and `Dashboard.svelte`)

### Transition grammar

Each kind of change between charts has one kind of motion. (`Story.svelte` for changes of chart; the chart components for changes inside a chart.)

| Change | Transition | What it means |
|---|---|---|
| Timeline step to timeline step | Morph: the line, markers and labels move to their new places | Same data, new emphasis |
| Count ↔ share (Part 1, steps 1 and 2) | Staged rescale: old axis labels fade, the line morphs, new labels fade in | Same people, new unit |
| 2007 zoom in and out | Zoom, about 1 s, clipped to the plot; yearly ticks when zoomed | A closer look at one period |
| Timeline → Part 2 | Coins pop out of the line and fall; the pay chart rises as they land | Money: this part is about pay |
| Part 2 → Part 3 | Regroup: a short crossfade, then the stacked bars build segment by segment | The same people, sorted into groups |
| Part 3 → education lines | Quick fade, then the lines draw from left to right | A time series appears |
| Education ↔ race | Staged: old lines fade, the axis rescales with the "All hourly workers" line kept as an anchor, new lines draw | Same axes, different groups |
| → Industry (Part 4) | Slide: the frame pans sideways | A new place in the economy |
| → Benefits (Part 5) | Lift: the frame rises slightly, the bars build (offered, then enrolled) | A step up from pay to what else a job offers |
| Any change backwards | Quick crossfade, or the slide mirrored; never coins | Predictable when re-reading |
| Jumps (chapter bar, skip link), very fast scrolling, reduced motion | Instant | Nothing to follow |

The timeline's animations use Svelte `Tween`s, so every frame is a valid chart in every browser. The coins appear in one more place, Part 6, where they fill the earned bar: coins always mean pay.

### Interactions

- **Part 6, "Try an hourly wage":** a slider from $7.25 to $60 in 25-cent steps, starting at $15, with chips for the federal minimum, the Massachusetts minimum and the household's living wage. The hourly bars, the share of the budget covered, the job blocks, the hours a week and the year's pay all follow it. For two working adults the comparison is per earner, as MIT reports it. (`Living.svelte`, `src/lib/living.js`)
- **Coin fill:** the first time the one-adult budget comes into view, coins drop into the "earned" bar while it fills to its exact length.
- **Takeaways:** when the section arrives, the cards come in one after another, the numbers count up to their final values, the sparkline draws, the waffle fills square by square and the small bars grow. Screen readers get the final values. (`Takeaways.svelte`)
- **Bars build** in Parts 2–5 when they first appear: segment by segment, labels after. (`charts/StackedShares.svelte`, `charts/BenefitsChart.svelte`, `charts/SplitBar.svelte`)

All of this is off under `prefers-reduced-motion`: the page then shows final states right away.

## Getrude

### 1. Make "Sources, Methods and Limitations" collapsible

- **Suggestion:** it should open only if the reader wants it, and it should not look like part of the main story.
- **What we changed:** the section is now one closed row after the takeaways, titled "Sources, methods and limitations." It is closed when the page loads. It opens on a click, or when the reader follows the "Sources & methods" link at the top of the page. Inside are the same definitions, data steps, limitations and source list as before, plus two new lines (how the industry stacked bar is built, and that the guess chart saves nothing).
- **Where:** `Methods.svelte` (a `<details>` element with `bind:open`; it also listens for `#methods` links).

### 2. Improve the look ("plain font and background")

- **Suggestion:** the page looked like a base version. Use scrollytelling examples for inspiration.
- **What we changed:**
  - New type. Fraunces for headlines and the transition sentences, Inter for body and chart text. Both are self-hosted (latin subset, variable weight), so the single-file build works offline and needs no font service.
  - A warm paper background with two faint color washes, instead of flat gray.
  - A dark, full-screen opening with a large headline, three key numbers and a "Scroll to begin" button.
  - A thin reading-progress bar at the top of the page.
  - A tinted band behind the living-cost section, so the page has a rhythm.
  - An open layout: rules and spacing instead of cards (see Leonard 7).
  - Light and dark themes are both defined.
- **Where:** `src/app.css` (colors, type, shared chart styles), `src/fonts.css`, `src/routes/+page.svelte` (opening and progress bar).

### 3. Takeaways should use visuals, not just bold text

- **What we changed:** each of the five takeaways now has a small visual above its number.
  1. A sparkline of the 1979–2024 share, labelled 13.4% and 1.0%.
  2. A 10-square waffle, 9 squares filled, for the 90% paid less than $7.25.
  3. Two small 100% bars for leisure and hospitality: 12% of all hourly workers, 65% of those at or below the minimum. The filled part is the group and the track is everyone else.
  4. Two small 100% bars for health insurance offered: 31% in the lowest-paid 10% of jobs, 96% in the highest-paid 10%.
  5. A gauge: $15.00 earned of the $30.58 needed (49%).
- Every visual has a text alternative, and every number is computed from the data. These small visuals are labelled directly instead of with axes.
- **Where:** `Takeaways.svelte`.

## Leonard

### 1. Scrolling sometimes showed the wrong visualization when going backwards

- **Cause:** the old code used an IntersectionObserver and switched charts only when a step *entered* a thin band in the middle of the screen. Going down, the new step entered and took over. Going up, the lower step left the band, but the earlier step was already inside it, so no "entered" event fired and the earlier step never took over again. The chart of the lower step stayed on screen.
- **What we changed:** the active step now comes from the scroll position. On every scroll frame we find the step under the middle of the screen (or the nearest one, above or below the story). The result does not depend on the order of events, so it is the same in both directions.
- **Where:** `update()` in `Story.svelte`.
- **Check:** `tests/scroll.cjs` scrolls forward through all 9 steps, then backward, then through random jumps, small wheel steps in both directions and rapid passes. At every stop it compares the highlighted step and the chart title with the step under the middle of the screen.

### 2. Use stacked bar charts instead of the two-bar versions

- **What we changed:**
  - Age, sex and work schedule (Part 3) and industry (Part 4) are now 100% stacked bars. Each section has two bars: all hourly workers, and workers at or below the federal minimum. The group in focus is blue and the rest are gray, so the reader watches the blue piece grow from the first bar to the second.
  - Benefits (Part 5) are one stacked bar per group: the solid part is the share enrolled, the light part is the share offered but not enrolled. Together they are the share offered. This replaces the offered/enrolled toggle. Paid sick leave has no enrollment figure, so it is drawn hatched, as "offered" only.
- **Two details we kept honest:**
  - Work schedule adds to slightly under 100% (99.9% of all hourly workers, 99.4% of those at or below). BLS cannot identify full- or part-time status for a few multiple jobholders. We draw that remainder as its own "Not identified" sliver instead of stretching the bar.
  - Industry shows the top 3 of the 12 BLS groups by share of minimum-wage workers (leisure and hospitality, education and health, retail and wholesale). The other 9 are folded into "Other industries (9)". All 12 are still in the dashboard.
- The age/sex/schedule and industry charts keep a "Show data table."
- **Where:** `charts/StackedShares.svelte`, `charts/BenefitsChart.svelte`, and `stackedPairs()` and `industryStack()` in `src/lib/storyData.js`. `charts/PairedBars.svelte` was removed.

### 3. Improve the aesthetics ("a bit plain and boring")

See Getrude 2.

### 4. Make sources and methods collapsible

See Getrude 1.

### 5. Before the first visualization, let the reader draw how they think the number changed

- **What we changed:** there is a new section, "First, take a guess," between the opening and the story.
  - The chart gives the 1979 value (6.9 million hourly workers paid the federal minimum or less) and an empty plot up to 2024.
  - The reader presses and drags to draw a line. They can go back over any part to redraw it.
  - When the line reaches 2024, "Show me the real line" draws the real series on top and writes out a comparison: the reader's 2024 value next to the real 843,000, the same fall as a share (13.4% to 1.0%), and how far the line was from the real one in an average year. "Draw again" starts over.
  - Nothing the reader draws is saved or sent anywhere. It works with a mouse or a finger. Keyboard users can choose "Skip and show the data."
- The opening text was rewritten so it does not give the answer away. It no longer says the number fell, and the 2024 count was replaced by the 1979 count ("6.9 million ... And today?").
- The first story step then moves from the count to the share in one sentence: "Counts hide a growing workforce, so from here the story follows the share of hourly workers."
- **Where:** `charts/GuessChart.svelte`; the `#guess` section and the opening in `src/routes/+page.svelte`.

### 6. Smoother transitions between visualizations

- **Suggestion:** for example, the previous visualization turning into money and falling to form the new one.
- **What we changed:**
  - Inside Part 1, the three steps share one timeline. It now morphs between them. The line and area change shape, and the gridlines, axis and labels slide to their new places, instead of the chart being redrawn. The wage panel, the raise markers and the shaded periods fade in.
  - Between chart types, the old chart fades out, coins fall from where it was, and the new chart is revealed from the top down behind them.
  - The coins, the reveal and the morphing are switched off when the reader prefers reduced motion. On narrow screens each step has its own chart, so there is nothing to switch.
- **Where:** `Story.svelte` (the coins, the `wipe` transition, `{#key}` on the chart type), `charts/TimelineChart.svelte` (the `.morph` and `.mv` classes).

### 7. Get rid of the boxed texts for a more open format

- **What we changed:** the story steps, the dashboard, the living-cost section and the takeaways no longer sit in cards. A step is open text. On wide screens the active step has a thin blue rule beside it. Charts and panels carry a single rule on top. The dashboard controls sit between two hairlines.
- **Where:** `Story.svelte`, `Dashboard.svelte`, `Living.svelte`, `Takeaways.svelte`, `src/app.css`.

### 8. Link the messages with a single transition sentence each

- **Suggestion:** "it feels like we are just presenting data instead of telling a story."
- **What we changed:** every story step now opens with one italic sentence that ties it to the step before. Examples: "If so few people are counted, what are they actually paid?" and "We know who they are. Where do they work?" The living-cost section, the dashboard and the takeaways each open with one too.
- **Where:** the `bridge` field of each of the 9 steps in `src/lib/storySteps.js`, shown by `Story.svelte`; the `.bridge` lines in `Living.svelte`, `Dashboard.svelte` and `Takeaways.svelte`.

## Shallon

### 1. Show where the breakdowns start on the dashboard timeline, and shade 1979–2002

- **Suggestion:** brushing the early years changed nothing below and felt broken.
- **What we changed:**
  - A dashed line at 2003 with the label "Breakdowns start here (2003)."
  - 1979–2002 are hatched, with the label "No race, education or industry data" (the second label is left out on narrow screens, where it does not fit).
  - The tooltip for those years says there is no breakdown for that year.
  - If the selection covers only early years, the breakdown panel shows a message and a "Show 2003–2024" button instead of empty bars.
  - If the selection covers both, the panel says which years it uses, with a "breakdown years only" badge.
- The year 2003 is read from the data (the first year with breakdowns). It is not typed in.
- **Where:** the `breakdownStart` prop of `charts/TimelineChart.svelte`; `BREAKDOWN_START` and the empty state in `Dashboard.svelte`.

### 2. Add axis labels to all charts

- **What we changed:**
  - Timeline: a title on the share axis ("% of hourly-paid workers at or below the federal minimum"), "Year" on the x-axis, and a title with units on the wage panel ("Minimum wage, dollars per hour (not adjusted for inflation)").
  - Line charts for education and race: "% of the group's hourly workers at or below the federal minimum" and "Year."
  - Guess chart: "Hourly workers paid at or below the federal minimum (millions)" and "Year."
  - Horizontal bar charts now have a tick axis and a title under the bars: the dashboard bars (the title changes with the measure), the stacked shares ("% of the workers in each bar"), the $7.25 split ("Workers") and the tipped-wage bar ("Dollars per hour"), benefits ("% of workers in the group (enrolled / offered)"), and the living-cost bars ("Dollars per hour", "Dollars per year, before taxes").
- **Where:** `.axis-title`, `.haxis` and `.haxis-title` in `src/app.css`, used by `charts/TimelineChart.svelte`, `charts/GroupLines.svelte`, `charts/GuessChart.svelte`, `charts/GroupBars.svelte`, `charts/StackedShares.svelte`, `charts/SplitBar.svelte`, `charts/BenefitsChart.svelte` and `Living.svelte`.

## Carried over from Milestone 10

The source for the Milestone 10 revision was not in the Drive folder; only the built HTML file was. We rebuilt its changes here on top of the Prototype I source, using that file as the reference.

- The dashboard is one timeline with one tabbed breakdown (race, education, industry) next to it.
- Presets around the raises: before the raises (2003–06), raises (2007–10), the $7.25 era (2010–24).
- A hollow circle on each bar marks the all-years value, with ▲▼ and a "biggest change" line.
- Hovering a bar previews that group on the timeline. Clicking pins it.
- The 2007–09 raises are marked as a band on the timelines and line charts, and explained in the text.
- Part 1 has three steps instead of four, and every step is shorter.
- Part 6, "The cost of a basic life," compares a $15 job with the MIT living wage for four household types. Full-time $15 jobs needed: 2.0 / 3.9 / 2.6 / 5.3.

## How to run and check

```bash
npm install
npm run dev            # validates the data, then serves http://localhost:5173
npm test               # 9 test groups: the pooling math and every number quoted on the page,
                       # including Part 1, Part 6 (the wage slider) and the takeaways
npm run build          # static site in build/
npm run build:single   # one self-contained HTML file: build-single/index.html
```

Browser checks. They need Playwright. Run `npm run build:single` first. Each script takes the path of the HTML file as an optional argument (`scroll.cjs` and `shots.cjs` default to `build-single/index.html`).

```bash
node tests/scroll.cjs     # the chart matches the step: forward, backward, jumps, wheel steps, rapid passes
node tests/interact.cjs   # 154 checks: guess chart, Part 6 slider, dashboard, chapter bar, Part 1 zoom and units, year links, dashboard link, takeaways, reduced motion, phone
node tests/a11y.cjs       # axe-core in light and dark at desktop and phone size, overflow at 8 widths, chart fit, labels, keyboard, contrast
node tests/shots.cjs      # screenshot tour for a visual check: [html] [outDir] [width] [height] [light|dark]
```

## From our own review of this version

After the suggestions were in, we tested the page and fixed what we found.

- **Bars are true to scale.** A long value label could squeeze its bar, so some bars were shorter than their numbers. Bars now keep their length and the label sits beside them (`charts/GroupBars.svelte`, `Living.svelte`, `Takeaways.svelte`, `charts/SplitBar.svelte`). `tests/interact.cjs` checks this.
- **The all-years circle no longer covers the number.** The value label moves past the circle when the two would meet.
- **Text contrast.** Labels inside blue bars are white on a slightly deeper blue (`#256abf`) in the light theme and dark on blue in the dark theme. Labels on orange are dark. Other bars are dimmed when a group is pinned, but their text is not. Story steps are no longer dimmed.
- **Buttons say what they are.** The breakdown tabs and the household choices are toggle buttons (`aria-pressed`), which work with Tab, Enter and Space.
- **End labels do not overlap.** On the dashboard timeline, the traced group's label and "All" keep apart.
- **A one-year selection stays visible** on the timeline.
- **No coin showers on long jumps.** Following a link that scrolls through several charts shows the coins once, not for every chart on the way.
- **Small laptop screens.** Every story chart fits a 1366 × 657 window. On shorter windows the source line under the chart is hidden to make room.
- **Phones.** Shorter axis titles and labels on the line charts and the benefits chart, so nothing runs off a 320 px screen.

Results for this build: `npm test` passes (9 groups after the second pass). `tests/scroll.cjs` matches at every stop in both directions. `tests/interact.cjs` passes all of its checks (154 after the second pass). `tests/a11y.cjs` reports no axe-core violations in light or dark, at 1280 px or 390 px, and no horizontal scroll from 320 px to 1440 px.

## Known limits

- Dollar amounts are not adjusted for inflation.
- The living-cost section covers one state (Massachusetts).
- The frame transitions (coins, slide, lift) run only on wide screens, where the chart is sticky. On phones each chart builds as it scrolls into view.
- The guess chart needs a mouse or a finger. Keyboard users skip to the data.
- The year links in the Part 1 text work with a mouse or a tap, not the keyboard. The numbers are in the text either way.
- When the reader jumps (chapter bar, skip link, dashboard link) or scrolls very fast, charts swap instantly instead of animating.
- On a phone, a finger on the guess chart or on the top panel of the dashboard timeline draws or selects instead of scrolling the page. Scroll from the text around them.
- The single file is about 500 KB, because the fonts and the data are inside it.
