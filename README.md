# Innovation Atlas

An interactive world map of human inventions and scientific discoveries, from the first stone tools 3.3 million years ago to
today's AI, including the work behind the Nobel Prizes in the sciences, the Turing Award, the Fields Medal and the Abel Prize.
Each dot is one person (or culture) credited with an innovation. It is coloured by heritage and placed by one of three views:

- **Heritage**: their ancestral homeland. A US-born physicist whose parents emigrated from Germany is placed in Germany.
- **Birthplace**: where they were born.
- **Where it happened**: the city, lab or workshop where the work was done.

Switching views animates every dot to its new position. Zoomed out, nearby dots merge into rings that show the mix of
heritage groups and how many people they hold; zoom in (or click one) and they split apart. Click a dot to see the
innovation, its picture, the people behind it, their ethnicity, and an arc that traces heritage → birthplace → work.

Also:
- **Timeline** from 3.3 million years ago (deep time compressed), with era presets. **Play** sweeps a window through
  history, with each new innovation pulsing on the map and a caption card naming one from that moment.
- **People**: search finds people as well as innovations. A person's page shows their portrait, their journey on the
  map, their work in the atlas and who they worked with.
- **Places**: every city, lab or site has its own page (`#at=paris`): its photo, everything that happened there,
  where the people who worked there came from, who was born there, and nearby places. Open one from a place name on
  any card, a label on the map or search. The many spellings of one place in the data ("Murray Hill, New Jersey
  (Bell Labs)", "Bell Labs, Murray Hill") are grouped automatically, by distance and name, in `src/lib/places.ts`.
- **Tours**: short, hand-written guided stories through the atlas (`src/lib/tours.ts`), such as *From spark to
  silicon* or *The House of Wisdom*. Each stop flies the map there and opens its card; `#tour=to-space&stop=5` links
  to a stop. Press Play (or Space) and the tour moves on by itself, each stop's segment filling up as in Stories; on
  iPhone, swipe sideways between stops. Cards opened from other cards stack, with a back button, as in iOS.
- **Saved and your own tours**: save any innovation, person or place (the bookmark on its card) to *Saved* or to a
  tour of your own, as in Guides in Maps. In Tours, edit one: title, a line about it, a note for each stop, and the
  order (drag a stop by its handle, or focus the handle and use the arrow keys).
  It plays like the hand-written tours. Everything stays in this browser (`src/lib/library.ts`, in localStorage);
  sharing a tour gives a link that carries the whole tour (`#guide=…`), so whoever opens it can play it and save a
  copy, with no account.
- **This year in history**: work from exactly 25, 50, 100, 150 … years ago, on the iPhone home sheet and in search
  before you type (`src/lib/anniversaries.ts`).
- **Pictures**: lead images and portraits from the Wikipedia articles, credited to their authors on Wikimedia Commons
  (`npm run images` refreshes `public/data/images.json`, and matches places to their articles in
  `public/data/places.json`).
- **iPhone**: one sheet at the bottom, as in Maps, that you drag between three heights (search and timeline, filters,
  full list). Innovations and people open in the same sheet.
- **Sidebar** can be hidden (`⌃⌘S`); the map refits beside it.
- **Prizes**: medals on prize-winning work and laureates, and a filter for Nobel, Turing, Fields and Abel.
- **Insights**: who was credited in each era, who worked away from their heritage country, where the work happened,
  the longest journeys and prize winners by heritage. All charts follow the current filters.
- **Women** filter (women are listed by name in `data/people/women.json`), with their share per era in Insights.
- **Shareable links**: the URL hash holds the view, filters, time range and open innovation
  (`#v=birthplace&t=1900,1950&f=physics&p=nobel&w=1&i=transistor`, `#n=Marie%20Curie` for a person); the link button
  copies it, and the browser's Back button closes what you opened. Each innovation, place and tour also has its own
  page (`/i/<id>`, `/at/<place>`, `/tour/<id>`) that gives link previews its title, summary and picture and then opens
  it on the map. Places get one where work happened; a birthplace alone is shared as a plain link.
- **Context menus**: right-click on a Mac, long-press on iPhone, on any innovation, person, place, search result, tour
  or the map itself: open, show the place, save, add to a tour, copy a link.
- **Motion**: cards grow out of what you tapped (a dot, a search row, a tour tile) and shrink back into it; with
  Reduce Motion on they simply fade.
- **Home Screen and offline**: add it to the Home Screen and it opens full screen with its own icon and launch screen.
  After one visit it works offline (`public/sw.js`): the app and map data from the cache, photos as far as they were seen.
- **Accessibility**: text follows Dynamic Type on iPhone and the browser's text size elsewhere; Increase Contrast and
  Reduce Transparency make the glass solid and the lines stronger; VoiceOver hears which card opened and which tour
  stop is playing; everything in the menus and the tour editor works from the keyboard.
- **Welcome tour** on the first visit (reopen it from About).
- **Surprise me** opens a random innovation; each person card links to their other work in the atlas.
- **Sources**: records and people link to the English Wikipedia articles they were checked against, and people's
  birth and death years and birthplaces were checked against Wikidata.

Built with Next.js 16 (App Router, static export), React 19, Tailwind CSS 4, shadcn-style components (Radix UI and cmdk),
Motion and d3-geo / d3-zoom, with the map rendered on a canvas.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

## Deploy

The site is a static export (`output: "export"`), so any static host works.

- **Vercel**: import the GitHub repository at vercel.com/new. The defaults are right: framework Next.js,
  build command `npm run build`, nothing else to configure. Every push to the production branch redeploys.
- **Anywhere else**: `npm run build` writes the site to `out/`; upload that folder. Set `SITE_URL` (for example
  `SITE_URL=https://atlas.example.com npm run build`) so link previews point to absolute URLs; on Vercel this is automatic.

## Data pipeline

| Step | Command | Output |
| --- | --- | --- |
| Base map: Equal Earth projection, dotted land grid, borders | `npm run geo` | `public/data/geo.json` |
| Merge research files, assign heritage colour groups, drop duplicates | `npm run data` | `public/data/innovations.json` |
| Lead images and portraits from Wikipedia, with author and licence; places matched to their articles | `npm run images` | `public/data/images.json`, `public/data/places.json` |
| Static build plus a self-contained folder that works from any sub-path | `npm run artifact` | `out/`, `artifact/` |

Research records live in `data/raw/*.json`, one array per file. Prize tags for records that already exist live in
`data/awards/*.json` (`{ id, prize, year, laureates }`) and are merged in by `npm run data`. `data/people/women.json`
lists the women among the credited people by exact name; `npm run data` reports any name it can't find.
`data/sources/records.json` (`{ id: "Wikipedia title" }`) and `data/sources/people.json` (`{ name: "Wikipedia title" }`) link
records and people to their articles; a record or person can also carry its own `wiki` title and a record its own `sources`. The schema and the heritage rules are documented in
`data/BRIEF.md`, and `npm run check` validates every record. `npm run data` also re-validates records after applying corrections.

`npm run audit` checks the merged data for what the schema can't see: heritage in a settler country for someone who
isn't Indigenous there, likely duplicate innovations, and the same person described differently in two records.
`node scripts/export-review.mjs <dir> <parts> [fromYear] [toYear] [--only prefix,…]` writes one-line-per-person sheets
for fact-checking.

`npm run data` prints a review report, covering
- duplicates it dropped
- people whose colour group came from their ethnicity label rather than their heritage country (for example an
  Andalusian Arab whose heritage point is in Spain).

### Heritage colour groups

Eight groups use a categorical palette validated for colour-vision deficiency (protan/deutan ΔE checks). Hues are assigned so
that groups whose dots sit side by side on the map stay distinct:

| Group | Light | Dark |
| --- | --- | --- |
| Northern & Western Europe | `#257de0` | `#338ced` |
| Southern Europe | `#00b894` | `#00a888` |
| Eastern Europe | `#f47230` | `#e76624` |
| Middle East & North Africa (incl. Caucasus, Central Asia) | `#6a4ce2` | `#9887ef` |
| Sub-Saharan Africa (incl. the African diaspora) | `#ec4647` | `#eb6263` |
| South Asia | `#f2a600` | `#d28e05` |
| East & Southeast Asia | `#ee7fac` | `#e24d8b` |
| Americas & Oceania (Indigenous peoples, mestizo Latin Americans, Pacific peoples) | `#008a17` | `#0aac23` |

Colour is never the only cue: every hover card, list row and detail card names the specific ethnicity.

## Credits

Made by [Jonas Gandrup](https://jonasgandrup.com).

## Caveats

Ethnicity and ancestry are simplifications. The map shows who was *documented and credited*. That record leans towards
Europe and towards named individuals over the many collaborators and anonymous makers.

The data was compiled by AI research agents, one per era, mostly from encyclopedic knowledge. Web searches were used for spot
checks until the search budget ran out. A second set of agents then fact-checked every person line. Their fixes are kept
separately, with a reason for each, in `data/corrections/*.json` and applied by `npm run data`. The data certainly still contains errors:
fix a record in `data/raw`, or add a correction entry.

## Keyboard

`⌘K` or `/` search · `⌃⌘S` sidebar · `1` `2` `3` switch view · `J` journeys · `I` insights · `R` surprise me · `T` tours · `Space` play or pause a tour · `?` about · `←` `→` previous or next (or the previous or next tour stop) · `Esc` close ·
⌥-click a legend row to show only that group.
