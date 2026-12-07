import { useEffect, useState } from "react";
import { assetUrl } from "./data";

import type { Images } from "./image-url";
export type { ImageEntry, Images } from "./image-url";

let pending: Promise<Images> | null = null;
let cache: Images | null = null;

/** Lead images load after the map, once; a failure just means no pictures. */
export function loadImages(): Promise<Images> {
  if (!pending) {
    pending = fetch(assetUrl("data/images.json"))
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}))
      .then((j: Images) => (cache = j));
  }
  return pending;
}

export function useImages(): Images | null {
  const [images, setImages] = useState<Images | null>(cache);
  useEffect(() => {
    if (!cache) loadImages().then(setImages);
  }, []);
  return images;
}

/** Place id → title of its Wikipedia article (scripts/fetch-images.mjs); its picture is in the images. */
export type PlaceWiki = Record<string, string>;
let placePending: Promise<PlaceWiki> | null = null;
let placeCache: PlaceWiki | null = null;
export function usePlaceWiki(): PlaceWiki | null {
  const [v, setV] = useState<PlaceWiki | null>(placeCache);
  useEffect(() => {
    if (placeCache) return;
    placePending ??= fetch(assetUrl("data/places.json"))
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}))
      .then((j: PlaceWiki) => (placeCache = j));
    placePending.then(setV);
  }, []);
  return v;
}

export { imageUrl, isPhoto, commonsPage } from "./image-url";
