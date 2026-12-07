import MARK from "./mark.json";
import { HERITAGE_DARK } from "./brand";
import type { GroupId } from "./taxonomy";

/**
 * The app's mark: Earth at night, where the lights are the atlas's own people, each heritage lit where most of
 * its people come from (scripts/build-mark.mjs places them from the data). One SVG on a 64-unit grid, used for the tab
 * icon, the home-screen icons, the launch screen and the link preview.
 */
export const mark = MARK as {
  radius: number;
  land: string;
  lights: { group: GroupId; x: number; y: number; r: number }[];
};

export const lightColor = (g: GroupId) => HERITAGE_DARK[g];

/** Gradients the globe uses; ids are prefixed so two marks on one page don't share them. */
export function markDefs(id: string) {
  const glows = [...new Set(mark.lights.map((l) => l.group))]
    .map((g) => `<radialGradient id="${id}-g-${g}"><stop offset="0" stop-color="${lightColor(g)}" stop-opacity=".7"/><stop offset=".45" stop-color="${lightColor(g)}" stop-opacity=".22"/><stop offset="1" stop-color="${lightColor(g)}" stop-opacity="0"/></radialGradient>`)
    .join("");
  return `<radialGradient id="${id}-tile" cx="50%" cy="22%" r="85%"><stop offset="0" stop-color="#18213a"/><stop offset=".55" stop-color="#0a0e1a"/><stop offset="1" stop-color="#030408"/></radialGradient>
<radialGradient id="${id}-air" cx="32" cy="32" r="26.5" gradientUnits="userSpaceOnUse"><stop offset=".82" stop-color="#5b8cff" stop-opacity="0"/><stop offset=".86" stop-color="#5b8cff" stop-opacity=".2"/><stop offset="1" stop-color="#5b8cff" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}-sea" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#26324f"/><stop offset=".55" stop-color="#0f1628"/><stop offset="1" stop-color="#070a14"/></radialGradient>
<linearGradient id="${id}-land" x1="0" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#dfe8ff" stop-opacity=".34"/><stop offset="1" stop-color="#dfe8ff" stop-opacity=".12"/></linearGradient>
<linearGradient id="${id}-rim" x1=".2" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#bcd2ff" stop-opacity=".75"/><stop offset=".45" stop-color="#bcd2ff" stop-opacity=".08"/><stop offset="1" stop-color="#bcd2ff" stop-opacity="0"/></linearGradient>
<clipPath id="${id}-clip"><circle cx="32" cy="32" r="${mark.radius}"/></clipPath>${glows}`;
}

/** The globe without its lights. */
export function globeSvg(id: string) {
  return `<circle cx="32" cy="32" r="26.5" fill="url(#${id}-air)"/><circle cx="32" cy="32" r="${mark.radius}" fill="url(#${id}-sea)"/><path d="${mark.land}" fill="url(#${id}-land)" clip-path="url(#${id}-clip)"/><circle cx="32" cy="32" r="${mark.radius}" fill="none" stroke="url(#${id}-rim)" stroke-width=".7"/>`;
}

/** One light: a soft glow, a coloured core and a pale hot centre, like a city seen from orbit. */
export function lightSvg(l: (typeof mark.lights)[number], id: string, scale = 1) {
  const r = l.r * scale;
  return `<circle cx="${l.x}" cy="${l.y}" r="${(r * 2.6).toFixed(2)}" fill="url(#${id}-g-${l.group})"/><circle cx="${l.x}" cy="${l.y}" r="${r.toFixed(2)}" fill="${lightColor(l.group)}"/>` +
    (scale > 1 ? "" : `<circle cx="${l.x}" cy="${l.y}" r="${(r * 0.32).toFixed(2)}" fill="#fff" fill-opacity=".45"/>`);
}

/**
 * The whole icon as an SVG document: the night-sky tile with the globe on it. `small` is the browser-tab version:
 * at 16 px the lights are drawn larger and plainer so they still read as lights. Without `lights` it is the globe alone,
 * as the launch images show it before the lights come on.
 */
export function iconSvg({ id = "m", small = false, square = false, lights = true }: { id?: string; small?: boolean; square?: boolean; lights?: boolean } = {}) {
  // square: for PNG icons, which the system rounds itself (rounded corners there would show as black)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>${markDefs(id)}</defs><rect width="64" height="64" rx="${square ? 0 : 14}" fill="url(#${id}-tile)"/>${globeSvg(id)}${lights ? mark.lights.map((l) => lightSvg(l, id, small ? 1.55 : 1)).join("") : ""}</svg>`;
}
