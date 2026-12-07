import { GROUPS, type GroupId } from "./taxonomy";

/**
 * The app's mark, shared by the tab icon's PNG twins, the launch screen and the link preview, so the brand always
 * uses the map's own heritage colours. The icon is a dark tile, so it takes each group's dark-mode hue.
 */
export const HERITAGE_DARK = Object.fromEntries(GROUPS.map((g) => [g.id, g.dark])) as Record<GroupId, string>;

const h = HERITAGE_DARK;
/** The eight dots of the mark on a 64-unit grid: [cx, cy, r, colour]. */
export const MARK_DOTS: [number, number, number, string][] = [
  [25, 24, 9, h["nw-europe"]], [40, 22, 6, h["e-europe"]], [45, 34, 5, h.mena], [35, 43, 6, h["s-asia"]],
  [21, 40, 5.5, h["s-europe"]], [50, 46, 3.5, h["e-asia"]], [26, 52, 3.5, h["ss-africa"]], [12, 31, 3, h["americas-oceania"]],
];

/** The icon tile's background: a soft night-sky gradient. */
export const MARK_BG = "radial-gradient(circle at 50% 38%, #1c2230, #05060a 80%)";
