# Innovation Atlas — research brief

You are compiling part of a research dataset for **Innovation Atlas**, an interactive world map of
human inventions and scientific discoveries. Every innovation is plotted at the **heritage** (ethnic /
ancestral origin) of the people behind it; their **birthplace** and the **location where the
innovation happened** are recorded too, so the map can switch between those three views.

## The heritage rule (most important field — get it right)
"Heritage" = the person's ancestral homeland: where their family comes from, in the everyday sense of
"what's your origin?". Concretely:
- Born in the country of their ethnic origin → heritage = their birthplace (precision `city`).
- Immigrant (e.g. German-born, worked in the US) → heritage = birthplace in Germany (`city`).
- Child or grandchild of immigrants → the parents'/grandparents' homeland (`city` if the town is
  documented, else `country`). E.g. US-born son of Sicilian immigrants → Sicily, Italy.
- Multi-generation Americans/Canadians/Australians/etc. → their primary documented ancestry
  (dominant line, usually the paternal surname line), precision `country`, and explain in `heritageNote`.
  E.g. Thomas Edison → Netherlands (Dutch paternal line) — check, don't guess.
- Mixed parentage → pick the primary one (the one they're most identified with, else paternal),
  describe both in `ethnicity` (e.g. "Japanese-American") and `heritageNote`.
- Jewish diaspora → `ethnicity` "Ashkenazi Jewish" / "Sephardi Jewish" / "Mizrahi Jewish", and heritage =
  the family's homeland before migration (e.g. Einstein → Ulm, Germany). Do not default to Israel.
- African Americans whose specific African origin isn't documented → heritage
  `{ "place": "West & Central Africa (ancestral)", "country": "West Africa", "iso2": "XA", "lat": 8.0, "lng": 0.0, "precision": "region" }`.
- Ancient/medieval cultures with no named individual → `attribution: "culture"`, a single person
  entry named for the culture (e.g. "Sumerians", "Ancient Egyptians", "Song dynasty artisans"), `born`/`died`
  null, `birthplace` null, heritage at the culture's heartland (precision `region`).
- When the heritage is genuinely unknown, use the birthplace and precision `country`, and say so in `heritageNote`.

`ethnicity` is a short, specific, respectful label: "German", "Scottish", "Han Chinese", "Persian",
"Ashkenazi Jewish", "African American", "Bengali", "Japanese", "American (English descent)", "Yoruba", etc.

## Fields (exact schema — see data/example.json for three complete examples)
- `id`: unique kebab-case slug describing the innovation (e.g. `penicillin`, `polio-vaccine-salk`).
- `title`: short name of the innovation/discovery.
- `year`: integer year it was invented/discovered/first demonstrated/published (negative = BCE).
- `yearLabel`: display string ("1928", "c. 3200 BCE", "1960s" style only if truly fuzzy).
- `category`: exactly one of `mathematics, physics, chemistry, astronomy, medicine, biology, computing,
  communication, transport, energy, engineering, agriculture, everyday`.
  (astronomy includes space flight; biology = life sciences incl. genetics; engineering includes materials
  and manufacturing; everyday = consumer/household items, games, fashion, etc.)
- `summary`: 1–2 plain sentences (60–300 chars): what it is and why it mattered. No hype.
- `location`: where the work was done `{place, country, iso2, lat, lng}`.
- `attribution`: `individual` | `team` | `culture`.
- `people`: array of the key people (usually 1–3; max 4). Each:
  `name, born, died (null if alive/unknown), birthplace {place, country, iso2, lat, lng}, ethnicity,
  heritage {place, country, iso2, lat, lng, precision}, heritageNote (optional, ≤ 160 chars)`.

Conventions: `country` = the **modern** country; `iso2` = its ISO 3166-1 alpha-2 code (uppercase).
Historic place names may be shown in `place` with the modern name, e.g. "Königsberg (now Kaliningrad)".
Coordinates are decimal degrees, 2 decimals, and must be the real location of that place.
For a country-level heritage, use a point inside the country (e.g. England 52.36,-1.17; Scotland
56.49,-4.20; Ireland 53.41,-8.24; Germany 51.17,10.45; Italy 41.87,12.57; Netherlands 52.13,5.29).

## Selection
- Significant, well-documented inventions and discoveries across ALL categories above.
- Be global: actively include contributions from China, India, the Islamic world, Persia, Africa,
  Japan, Korea, Latin America, Indigenous peoples, Eastern Europe — and women and immigrants — wherever
  your era has genuine, documented examples. Don't pad with dubious claims.
- Credit the people historians actually credit. For contested priority (e.g. telephone, calculus),
  credit the main claimants in one record, or note it in the summary.
- **Accuracy beats quantity.** If you're not confident about a person's birthplace or heritage, check
  it (the WebSearch tool may work; direct fetching of Wikipedia/Wikidata is blocked here). If you
  still can't verify, leave that record out instead of guessing.

## Output
- Write JSON arrays to `data/raw/<ERA>-01.json`, `<ERA>-02.json`, … with **at most 40 records
  per file** (write each file in one go, then move on).
- After writing each file run `node data/validate.mjs data/raw/<ERA>-*.json`
  and fix every problem it reports before continuing.
- Only include innovations whose `year` falls inside your assigned range — other agents cover the other eras.
- Don't touch other agents' files.
- Final reply (short): number of records, files written, and up to 5 judgment calls a reviewer should know about.
