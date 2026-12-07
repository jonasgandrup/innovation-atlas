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

export { imageUrl, isPhoto, commonsPage } from "./image-url";
