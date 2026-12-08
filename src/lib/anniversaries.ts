import type { Innovation } from "./types";

// "This year in history": work from exactly 25, 50, 100 … years ago, for the home sheet and empty search.
// Only records dated to a single year count ("1926", not "c. 1926" or "1920s").

// the rounder the number, the bigger the anniversary: 100 years first, then 50, 250, 500 …
const STEPS = [100, 50, 250, 500, 1000, 150, 200, 25, 75, 125, 300, 400, 750, 1500, 2000];

export type Anniversary = { years: number; inv: Innovation };

/** Every anniversary this year, the biggest first, and the best known first within each. */
export function anniversaries(innovations: Innovation[], year = new Date().getFullYear(), bonus: (i: Innovation) => number = () => 0): Anniversary[] {
  // how well known a work is likely to be: people with much else in the atlas, then a prize
  const works = new Map<string, number>();
  for (const i of innovations) if (i.attribution !== "culture") for (const p of i.people) works.set(p.name, (works.get(p.name) ?? 0) + 1);
  const fame = (i: Innovation) => Math.max(0, ...i.people.map((p) => works.get(p.name) ?? 0)) + (i.awards?.length ? 1 : 0) + bonus(i);
  const out: Anniversary[] = [];
  for (const n of STEPS) {
    const hits = innovations.filter((i) => i.year === year - n && i.yearLabel === String(i.year));
    hits.sort((a, b) => fame(b) - fame(a) || a.title.localeCompare(b.title));
    out.push(...hits.map((inv) => ({ years: n, inv })));
  }
  return out;
}

/** A short list across the anniversaries: the best known of each in turn (biggest first), then the next best, … */
export function highlights(all: Anniversary[], k: number): Anniversary[] {
  const by = new Map<number, Anniversary[]>();
  for (const a of all) by.set(a.years, [...(by.get(a.years) ?? []), a]);
  const picks: Anniversary[] = [];
  for (let round = 0; picks.length < k && round < 50; round++)
    for (const list of by.values()) if (list[round] && picks.length < k) picks.push(list[round]);
  return picks.sort((a, b) => STEPS.indexOf(a.years) - STEPS.indexOf(b.years));
}

/** Days between two month-days, across the turn of the year (Dec 30 to Jan 2 is 3). */
function dayGap(a: Date, m: number, d: number) {
  const y = a.getFullYear();
  const t = Date.UTC(y, a.getMonth(), a.getDate());
  return Math.min(...[y - 1, y, y + 1].map((yy) => Math.abs(Date.UTC(yy, m - 1, d) - t) / 86400000));
}

/** Work dated to the day, within `days` of today's date in any year: "This week in history", nearest day first. */
export function thisWeek(innovations: Innovation[], today = new Date(), days = 4): { inv: Innovation; gap: number }[] {
  const out: { inv: Innovation; gap: number }[] = [];
  for (const inv of innovations) {
    if (!inv.date) continue;
    const [, m, d] = inv.date.split("-").map(Number);
    const gap = dayGap(today, m, d);
    if (gap <= days) out.push({ inv, gap });
  }
  return out.sort((a, b) => a.gap - b.gap || b.inv.year - a.inv.year);
}
