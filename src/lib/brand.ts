import { GROUPS, type GroupId } from "./taxonomy";

/**
 * Each heritage group's colour on a dark ground, for the brand pieces drawn outside the map (the mark in lib/mark.ts
 * and the link preview), so they always use the map's own colours.
 */
export const HERITAGE_DARK = Object.fromEntries(GROUPS.map((g) => [g.id, g.dark])) as Record<GroupId, string>;
