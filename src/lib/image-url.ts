/** [Commons path, width, height, credit, licence], keyed by Wikipedia article title (scripts/fetch-images.mjs). */
export type ImageEntry = [string, number, number, string, string];
export type Images = Record<string, ImageEntry>;

// Wikimedia only renders thumbnails at standard widths
const WIDTHS = [120, 250, 330, 500, 960, 1280];
const BASE = "https://upload.wikimedia.org/wikipedia/commons/";

/** URL of the picture at least `w` CSS pixels wide (doubled for sharp screens). */
export function imageUrl(entry: ImageEntry, w: number) {
  const [rel, width] = entry;
  const want = WIDTHS.find((x) => x >= w * 2) ?? WIDTHS[WIDTHS.length - 1];
  const name = rel.split("/").pop()!;
  const svg = /\.svg$/i.test(rel);
  if (!svg && width <= want) return BASE + rel;
  return `${BASE}thumb/${rel}/${want}px-${name}${svg ? ".png" : ""}`;
}

/** Photographs fill their frame; diagrams, logos and drawings sit whole on a light card. */
export function isPhoto(entry: ImageEntry) {
  return /\.(jpe?g|webp)$/i.test(entry[0]);
}

export function commonsPage(entry: ImageEntry) {
  return `https://commons.wikimedia.org/wiki/File:${entry[0].split("/").pop()}`; // already URL-encoded
}
