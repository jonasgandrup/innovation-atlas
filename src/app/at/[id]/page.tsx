import type { Metadata } from "next";
import { imageUrl } from "@/lib/image-url";
import { siteData } from "@/lib/site";
import type { Innovation } from "@/lib/types";
import { fmtInt, fmtYear } from "@/lib/utils";

const listAnd = (xs: string[]) => (xs.length < 2 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

// One small page per place, so a shared place previews with its own photo and a line about what happened there.
// It opens the atlas on the place straight away; the text is there for link previews and search.
export const dynamicParams = false;

export function generateStaticParams() {
  // places where work happened; a place where someone was only born is shared as a plain link
  return siteData().places.places.filter((p) => p.works.length).map((p) => ({ id: p.id }));
}

function find(id: string) {
  return siteData().places.byId.get(decodeURIComponent(id))!;
}

/** How well known a work is likely to be: people with much else in the atlas, then a prize. */
let works: Map<string, number> | null = null;
function fame(inv: Innovation) {
  if (!works) {
    works = new Map();
    for (const i of siteData().innovations) if (i.attribution !== "culture") for (const p of i.people) works.set(p.name, (works.get(p.name) ?? 0) + 1);
  }
  return Math.max(0, ...inv.people.map((p) => works!.get(p.name) ?? 0)) + (inv.awards?.length ? 1 : 0);
}

/** "131 innovations, 800 to 2007, among them Polonium and radium … 62 people were born here, among them …" */
function line(id: string) {
  const p = find(id);
  const parts: string[] = [];
  if (p.works.length) {
    const first = p.works[0].year, last = p.works[p.works.length - 1].year;
    const when = first === last ? `in ${fmtYear(first)}` : `from ${fmtYear(first)} to ${fmtYear(last)}`;
    const picks = [...p.works].sort((a, b) => fame(b) - fame(a) || b.year - a.year).slice(0, 3);
    parts.push(`${fmtInt(p.works.length)} ${p.works.length === 1 ? "innovation" : "innovations"} ${when}, among them ${listAnd(picks.map((w) => w.title))}.`);
  }
  if (p.born.length) {
    const names = [...p.born].sort((a, b) => b.works.length - a.works.length).slice(0, 3).map((b) => b.person.name);
    parts.push(`${p.born.length === 1 ? `${names[0]} was` : `${fmtInt(p.born.length)} people were`} born here${p.born.length > 1 ? `, among them ${listAnd(names)}` : ""}.`);
  }
  return parts.join(" ");
}

export async function generateMetadata({ params }: PageProps<"/at/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = find(id);
  const { images, placeWiki } = siteData();
  const wiki = placeWiki[p.id];
  const img = wiki ? images[wiki] : undefined;
  const title = p.name === p.country ? p.name : `${p.name}, ${p.country}`;
  const description = line(id);
  return {
    title: `${p.name} · Innovation Atlas`,
    description,
    alternates: { canonical: `/at/${p.id}` },
    openGraph: {
      title,
      description,
      siteName: "Innovation Atlas",
      type: "article",
      url: `/at/${p.id}`,
      images: img ? [{ url: imageUrl(img, 480), alt: p.name }] : [{ url: "/og.png", width: 1200, height: 630 }],
    },
    twitter: { card: img ? "summary_large_image" : "summary", title, description },
  };
}

export default async function PlacePage({ params }: PageProps<"/at/[id]">) {
  const { id } = await params;
  const p = find(id);
  const target = `../#at=${encodeURIComponent(p.id)}`;
  return (
    <main className="mx-auto max-w-xl px-6 py-16 text-foreground">
      {/* open the atlas at once; the page below only shows if scripts are off */}
      <script dangerouslySetInnerHTML={{ __html: `location.replace(${JSON.stringify(target)})` }} />
      <p className="text-[0.875rem] text-muted-foreground">Place · {p.country}</p>
      <h1 className="mt-1 font-display text-[2.125rem] leading-tight font-semibold tracking-[-0.025em]">{p.name}</h1>
      <p className="mt-4 text-[1.0625rem] leading-relaxed">{line(id)}</p>
      {p.works.length > 0 && (
        <ul className="mt-6 space-y-1 text-[0.9375rem]">
          {p.works.map((w) => (
            <li key={w.id}>
              <span className="text-muted-foreground tabular">{w.yearLabel}</span> · {w.title}
            </li>
          ))}
        </ul>
      )}
      <a href={target} className="mt-6 inline-block rounded-full bg-foreground px-5 py-2.5 text-[0.9375rem] font-medium text-background">
        Open in Innovation Atlas
      </a>
    </main>
  );
}
