"use client";
import { useState } from "react";
import { commonsPage, imageUrl, isPhoto, type ImageEntry } from "@/lib/images";
import { cn } from "@/lib/utils";

/** Who made a picture, and its licence: set small under it, as a caption, rather than on it. */
export function ImageCredit({ entry, className }: { entry: ImageEntry; className?: string }) {
  return (
    <p className={cn("truncate text-[0.6875rem] text-muted-foreground", className)}>
      <a href={commonsPage(entry)} target="_blank" rel="noopener noreferrer" className="hover:underline" title="Image on Wikimedia Commons">
        {entry[3]}{entry[4] ? ` · ${entry[4]}` : ""}
      </a>
    </p>
  );
}

/** A small thumbnail laid over a placeholder (a field's symbol, say) that fades in once it has loaded, so a slow
 *  or failed picture never leaves an empty square. Its parent must be `relative`. */
export function FadeInImg({ src, photo, className }: { src: string; photo: boolean; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnail
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      className={cn("absolute inset-0 size-full transition-opacity duration-300", photo ? "object-cover" : "bg-white object-contain p-1", loaded ? "opacity-100" : "opacity-0", className)}
    />
  );
}

/** Lead image of a Wikipedia article. Its credit goes under it (ImageCredit). */
export function HeroImage({
  entry, alt, className, width = 420, label, onOpen,
}: {
  entry: ImageEntry;
  alt: string;
  className?: string;
  width?: number;
  /** A name set on the picture (portrait tiles), in place of the credit. */
  label?: string;
  onOpen?: () => void;
}) {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  // a picture that can't load leaves no gap behind
  if (state === "error") return null;
  const photo = isPhoto(entry);
  const Tag = onOpen ? "button" : "figure";
  return (
    <Tag
      onClick={onOpen}
      aria-label={onOpen ? label ?? alt : undefined}
      className={cn("relative block overflow-hidden rounded-2xl bg-[var(--fill)] text-left", !photo && "bg-white dark:bg-[#e8e8ed]", onOpen && "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnails in a static export */}
      <img
        src={imageUrl(entry, width)}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setState("ok")}
        onError={() => setState("error")}
        className={cn("size-full transition-opacity duration-500", photo ? "object-cover" : "object-contain p-4 dark:mix-blend-multiply", state === "ok" ? "opacity-100" : "opacity-0")}
      />
      {label && (
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-2 pt-6 pb-1.5 text-[0.75rem] leading-tight font-semibold text-white">{label}</span>
      )}
    </Tag>
  );
}

const initials = (name: string) =>
  name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter((w) => /^[\p{L}]/u.test(w))
    .map((w) => w[0])
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .join("")
    .toUpperCase();

/** Round portrait from the person's Wikipedia article; initials on their heritage colour when there is none. */
export function Portrait({ entry, name, group, size = 40, className }: { entry?: ImageEntry; name: string; group: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const show = entry && !failed;
  return (
    <span
      className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold text-white", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36), background: show ? "var(--fill)" : `var(--g-${group})` }}
      aria-hidden
    >
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnails in a static export
        <img src={imageUrl(entry, size)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="size-full object-cover object-top" />
      ) : (
        initials(name)
      )}
    </span>
  );
}
