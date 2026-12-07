"use client";
import { useState } from "react";
import { commonsPage, imageUrl, isPhoto, type ImageEntry } from "@/lib/images";
import { cn } from "@/lib/utils";

/** Lead image of a Wikipedia article, with its author and licence set small on the picture. */
export function HeroImage({
  entry, alt, className, width = 420, credit = true, label, onOpen,
}: {
  entry: ImageEntry;
  alt: string;
  className?: string;
  width?: number;
  credit?: boolean;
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
      className={cn("relative block overflow-hidden rounded-2xl bg-[var(--fill)] text-left", !photo && "bg-white", onOpen && "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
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
        className={cn("size-full transition-opacity duration-500", photo ? "object-cover" : "object-contain p-4", state === "ok" ? "opacity-100" : "opacity-0")}
      />
      {label && (
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-2 pt-6 pb-1.5 text-[12px] leading-tight font-semibold text-white">{label}</span>
      )}
      {credit && !label && state === "ok" && (
        <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-3 pt-6 pb-1.5 text-[11px] text-white/85">
          <a href={commonsPage(entry)} target="_blank" rel="noopener noreferrer" className="pointer-events-auto hover:underline" title="Image on Wikimedia Commons">
            {entry[3]}{entry[4] ? ` · ${entry[4]}` : ""} · Wikimedia Commons
          </a>
        </figcaption>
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
