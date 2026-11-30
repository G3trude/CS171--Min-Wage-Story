# Earning a Wage, Not Making a Living

CS 171 final project (Fall 2026). Shallon Uwase, Leonard Amo-Kodieh, Getrude Ncube.

An interactive story about U.S. minimum-wage workers, built with **Svelte 5 (runes) + D3** on SvelteKit. This is Prototype III (Milestone 11); `CHANGES.md` lists what changed and why. The page has seven parts, in this order (author-led story first, then open exploration):

1. **Opening**: the title, two questions, a picture of 1979 (1 in 7 hourly workers) and one button, over a street: by day in the light theme, at night in the dark one (click the street light to switch). A chapter bar with reading progress appears once it scrolls away.
2. **A guess**: the reader draws how they think the number of minimum-wage workers changed since 1979, then sees the real line.
3. **Scrollytelling**: 13 steps in five parts, one idea each, linked by one transition sentence per step. Each kind of change between charts has its own transition (see "Transition grammar" in `Story.svelte` and `CHANGES.md`).
4. **The cost of a basic life** (Part 6): the climb from $0 to $30.58, then a year at $15 against a basic budget in Massachusetts and a small game, "Pay the bills" (one paycheck, seven bills); other households and wages are under "Try other households and wages".
5. **Takeaways**: five findings, each with a small visual.
6. **Dashboard**: years are brushed on the timeline, and one tabbed breakdown is linked to it. It comes after the story (nothing in the story leads out to it); its question chips set the views the story discusses.
7. **Sources, methods and limitations** (collapsed until the reader opens it).

## Run it

```bash
npm install
npm run dev            # validates data, then http://localhost:5173
npm test               # checks aggregation math + every number quoted in the story
npm run build          # validates data, writes a static site to build/
npm run build:single   # validates data, writes one self-contained file: build-single/index.html
npm run preview        # serve the build (or: cd build && python3 -m http.server)
```

Optional browser checks. They need Playwright, which is not a project dependency (`npm i -D playwright`, or use a global install). Run `npm run build:single` first. Each script takes the path of the HTML file as an optional argument (`scroll.cjs` and `shots.cjs` default to `build-single/index.html`).

```bash
node tests/scroll.cjs     # the chart matches the step: forward, backward, jumps, wheel steps, rapid passes
node tests/interact.cjs   # every control and transition check (about 260): guess chart, story, Part 6, dashboard, day and night, reduced motion, phone
node tests/guesses.cjs    # the reader's guesses (age, industry, the climb) and their answers
node tests/a11y.cjs       # axe-core in light and dark at desktop and phone size, overflow, chart fit, labels, keyboard, contrast
node tests/perf.cjs       # file size, load task, frame rate during each transition, memory
node tests/shots.cjs      # screenshot tour for a visual check: [html] [outDir] [width] [height] [light|dark]
```

The build is fully static (`@sveltejs/adapter-static`, relative paths), so `build/` can go on GitHub Pages or any file host. The single-file build puts the JavaScript, the styles, the fonts and the data into one HTML file, which can be opened from disk or sent as an attachment.

Requires Node 20+. The setup follows Prototype 1: SvelteKit 3, Vite 8, `#lib` imports. In SvelteKit 3, the kit config lives in `vite.config.js`; there is no `svelte.config.js`. The single-file build uses plain Vite + Svelte with `vite-plugin-singlefile` (`vite.single.config.js`). It mounts the same `+page.svelte` from the entry in `single/`.

## Tests

| Command | What it checks | Time |
|---|---|---|
| `npm test` | Every `scripts/test-*.mjs`: the aggregation math and every number quoted on the page (story, charts, Part 6, closing, dashboard) | < 2 s |
| `node tests/scroll.cjs` | The sticky chart always matches the step under the middle of the screen: forward, backward, jumps, wheel steps, rapid passes | ~1 min |
| `node tests/interact.cjs` | Every control: guess chart, the story's transitions, Part 6 slider and households, dashboard (brush, presets, tabs, pins, questions), sources, reduced motion, phone, bars to scale, chapter bar, the street light (day and night), the comparison line in the counted grid, pay the bills, the car's direction | ~7 min |
| `node tests/guesses.cjs` | The reader's guesses (age, industry, the climb) and the answers the story gives | ~1 min |
| `node tests/a11y.cjs` | axe-core in light and dark at 1280 and 390 px, overflow at 8 widths, chart fit, clipped labels, keyboard, contrast; then `tests/a11y-extra.cjs` | ~3 min |
| `node tests/a11y-extra.cjs` | Forced colors, live regions, focus not hidden under the chapter bar, reflow at 320×200 and 200% text, touch targets | ~1 min |
| `node tests/perf.cjs` | File and gzip size, longest load task, frame rate during each transition, memory after two passes | ~1.5 min |
| `node tests/shots.cjs` | Screenshot tour for a visual check | ~40 s |
| `npm run check` | Both builds, then all of the above | ~8 min |

Every browser script takes the path of the HTML file as an optional argument (default `build-single/index.html`) and exits with 1 on any failure.

## Project structure

```
data/raw/                     raw inputs (copied verbatim from the team Drive + hand-entered official tables)
scripts/build-data.mjs        validation + transformation -> src/lib/data/*.json   (see DATA.md)
scripts/test-aggregate.mjs    npm test
tests/scroll.cjs              Playwright: the chart matches the step in both scroll directions
tests/interact.cjs            Playwright: interaction checks for every control on the page
tests/guesses.cjs             Playwright: the reader's guesses (age, industry, the climb) and their answers
tests/a11y.cjs                Playwright + axe-core: accessibility, overflow, fit, keyboard and contrast checks
tests/shots.cjs               Playwright: screenshot tour for a visual check
vite.config.js                SvelteKit build (static site in build/)
vite.single.config.js         single-file build (build-single/index.html)
single/                       entry for the single-file build (index.html, main.js)
src/app.css                   design tokens (light/dark), type, shared UI and chart-axis styles
src/fonts.css                 self-hosted Fraunces (headlines) and Inter (text)
src/fonts/                    the font files, subset by scripts/subset-fonts.py (characters the page uses, weights 400–800)
src/routes/+page.svelte       opening, guess section, order of the parts
src/lib/aggregate.js          pooling helpers (extended from Prototype 1)
src/lib/storyData.js          chart-ready series for the story, including the stacked-bar data
src/lib/storySteps.js         story copy: one finding and one transition sentence per step
src/lib/living.js             household types and the "jobs needed" math for Part 6
src/lib/data/reference.js     MIT living wage, DOL tipped wages, source list
src/lib/tooltip.svelte.js     one shared tooltip (hover + keyboard focus)
src/lib/scenes.js             the line drawings: people at work (one per chapter) and the street (day and night)
src/lib/theme.js              the day and night switch (the street light; a button for keyboards)
src/lib/flow.js               the order in which the poured counts fill the 100 seats (the waitress, Part 2)
src/lib/predict.svelte.js     the reader's guesses (age at the end of Part 2, industry at the end of Part 3)
src/lib/keepPlace.js          keeps the reader's place when the window changes width
src/lib/components/
  ChapterNav.svelte           chapter bar: active chapter, reading progress, jump links (menu on narrow screens)
  Story.svelte                scrollytelling: sticky chart beside the steps (960 px and up), pinned above them
                              (side panels and tablets, 720–959 px wide and 820 px tall), inline charts on phones;
                              transition grammar (coins / regroup / float / serve / mop / back / instant);
                              active step from scroll position; the waitress who pours the counts into
                              Part 2 as water (and tosses the tips), and the server and the cleaner who
                              clear one chart for the next
  Scene.svelte                a line drawing from scenes.js (decoration: aria-hidden, moves only on screen);
                              the street's light switches day and night
  Predict.svelte              "Your turn": guess how many of the 100 are 16 to 24, then "Sort them and see"
  PickOne.svelte              "One more guess": where most of the 100 work, answered by the industry sort
  Living.svelte               Part 6, the cost of a basic life (a year at $15 against a basic budget, coin fill;
                              household picker and wage slider folded under "Try other households and wages")
  WageClimb.svelte            Part 6's opening: $0 to $30.58 as a distance down the page, with a pinned readout,
                              a small worker who walks in place beside it and a worker who tires less as pay rises
  PayBills.svelte             Part 6's game: a full-time year at $15 against one adult's seven yearly bills
                              (toggle buttons, a bar to scale, what stays unpaid; every amount from the data)
  Dashboard.svelte            shared state + linked views
  Takeaways.svelte            five takeaways, each with a small visual (count-up and build on arrival)
  Methods.svelte              collapsible: definitions, transformations, limitations, sources
  Tooltip.svelte
  charts/GuessChart.svelte    draw-your-guess chart before the story
  charts/TimelineChart.svelte main timeline + separate minimum-wage panel; optional d3.brushX; 2003 marker;
                              count/share units, zoom (xDomain) and focusYear, animated with Svelte Tweens
  charts/PeopleStory.svelte   Parts 2–4 as 100 people: pay, age, sex, hours, industry (re-sorts in place)
  charts/PeopleGrid.svelte    one 10 × 10 grid of figures; recolour wave, build-in, and the dashed line where
                              the blue would end as among all hourly workers
  figure.js                   the person figure as one SVG path (shared by every pictogram)
  charts/GroupLines.svelte    within-group rate over time, emphasis design; draw-on and staged change of groups
  charts/GroupBars.svelte     clickable bars (race / education / industry) with an axis
  charts/TippedWage.svelte    how a federal tipped wage reaches $7.25 (the coins land here)
  charts/BenefitsChart.svelte stacked bars: enrolled / offered but not enrolled
```

## Interactions (dashboard)

The dashboard is a dropdown: closed until the reader opens its row or follows a "#dashboard" link (skip link, chapter bar, the takeaways' "Check it yourself"). Nothing in the story leads out to it.

| Control | State it writes | What updates | Type |
|---|---|---|---|
| Drag on timeline / year menus / presets | `yearRange` | the three numbers under the timeline; the breakdown bars | **filter** (recomputed) |
| Race / Education / Industry tabs | `tab` | which breakdown the bars show | switch view |
| Hover or focus a bar | `hovered` | group's yearly rate drawn dashed on the timeline (preview) | **link** (nothing recomputed) |
| Click/Enter on a bar | `selected` | bar highlighted (✓, outline, other bars dimmed); group's yearly rate pinned on the timeline | **link** (nothing recomputed) |
| % of the group / Share toggle | `measure` | the bars and their axis title | re-encode |
| Reset | `yearRange`, `selected`, `measure` | back to 1979–2024, no group, rate | reset |

What the dashboard says about its limits, on the page:

- **Breakdowns exist only for 2003–2024.** The timeline marks 2003 with "Breakdowns start here" and hatches the earlier years. A selection with only early years shows a message and a "Show 2003–2024" button instead of empty bars.
- **Industry** bars are never filtered by race or education, because BLS publishes no such cross-tab. When a race or education group is pinned and the Industry tab is open, a "Not filtered by …" badge appears.
- When the selection is narrower than all breakdown years, a hollow circle on each bar marks the all-years value, with ▲▼ for the change.
- **Age/sex/work schedule** (2024 only) and **Benefits** (March 2025 only) are single-year tables, so they are in the story, not in the dashboard.

**Multi-year selections are pooled.** Counts are summed first, then divided once:

- rate = Σ at/below ÷ Σ hourly
- share = Σ group at/below ÷ Σ all at/below
- worker counts are shown as an average per year

Breakdown panels use only the selected years that fall within 2003–2024.

## Interactions (rest of the page)

- **Guess chart:** press and drag to draw a line from 1979 to 2024; redraw any part; "Show me the real line" compares it with the data; "Draw again" starts over. Nothing is saved.
- **Story:** scroll. The sticky chart follows the step on the reading line (the middle of the screen, or of the room under the pinned chart on side panels and tablets), in both directions.
- **The climb (Part 6):** scroll from $0 to $30.58; the pinned readout gives the wage and the share of a basic budget it covers. "Skip to the numbers" jumps past it.
- **Timeline and line charts:** hover, or focus and use ← →, to read a year.
- **The cost of a basic life:** open "Try other households and wages", then pick one of four households or try a wage; the bars, the job blocks and the sentences update.
- **Sources, methods and limitations:** click the row to open it, or use the link at the top of the page.

## Accessibility

- Keyboard:
  - The timeline and line charts are focusable sliders: ← → read each year, and `aria-valuetext` gives the values.
  - Bars are buttons.
  - Year menus are an alternative to brushing.
  - The guess chart needs a pointer or a finger, so it has a "Skip and show the data" button.
  - A skip link goes to the dashboard.
- Every key number is written in the text or on the chart, so tooltips only enhance. The stacked share charts have a "Show data table".
- Light and dark color schemes are both defined (the street light also switches them). `node tests/a11y.cjs` runs axe-core on the page in both.
- `prefers-reduced-motion` turns off every transition (coins, the workers who clear charts, morphs, zooms, draw-ons, builds, count-ups), the reveal animation of the guess chart and smooth scrolling. The page then shows final states right away.
- On screens narrower than 960 px, the layout drops the sticky graphic and shows each chart inline. The page is built to have no horizontal scrolling at 390 px.
- Colors have fixed meanings across the site:
  - blue: federal / in focus
  - orange: Massachusetts
  - green: traced group
  - gray: comparison
  - gold: the coins in the chart transitions (decorative only)
