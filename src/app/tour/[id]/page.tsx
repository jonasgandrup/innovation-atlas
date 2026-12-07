import type { Metadata } from "next";
import { imageUrl } from "@/lib/image-url";
import { siteData } from "@/lib/site";
import { TOURS, TOUR_BY_ID } from "@/lib/tours";

// One small page per tour, so a shared tour previews with its cover and blurb. It opens the atlas at the
// tour's first stop straight away; the text is there for link previews and search.
export const dynamicParams = false;

export function generateStaticParams() {
  return TOURS.map((t) => ({ id: t.id }));
}

const find = (id: string) => TOUR_BY_ID.get(decodeURIComponent(id))!;

/** The tour's stops, as titles: an innovation's or a place's name. */
function stops(id: string) {
  const { innovations, places } = siteData();
  return find(id).stops.flatMap((s) => {
    if ("id" in s) {
      const inv = innovations.find((i) => i.id === s.id);
      return inv ? [{ title: inv.title, when: inv.yearLabel, text: s.text }] : [];
    }
    if (!("place" in s)) return [];
    const p = places.byId.get(s.place);
    return p ? [{ title: p.name, when: "", text: s.text }] : [];
  });
}

export async function generateMetadata({ params }: PageProps<"/tour/[id]">): Promise<Metadata> {
  const { id } = await params;
  const t = find(id);
  const img = siteData().images[t.cover];
  const n = stops(id).length;
  const title = `${t.title}: a tour in ${n} stops`;
  return {
    title: `${t.title} · Innovation Atlas`,
    description: t.blurb,
    alternates: { canonical: `/tour/${t.id}` },
    openGraph: {
      title,
      description: t.blurb,
      siteName: "Innovation Atlas",
      type: "article",
      url: `/tour/${t.id}`,
      images: img ? [{ url: imageUrl(img, 480), alt: t.title }] : [{ url: "/og.png", width: 1200, height: 630 }],
    },
    twitter: { card: img ? "summary_large_image" : "summary", title, description: t.blurb },
  };
}

export default async function TourPage({ params }: PageProps<"/tour/[id]">) {
  const { id } = await params;
  const t = find(id);
  const target = `../#tour=${encodeURIComponent(t.id)}&stop=1`;
  return (
    <main className="mx-auto max-w-xl px-6 py-16 text-foreground">
      {/* open the atlas at once; the page below only shows if scripts are off */}
      <script dangerouslySetInnerHTML={{ __html: `location.replace(${JSON.stringify(target)})` }} />
      <p className="text-[0.875rem] text-muted-foreground">Tour</p>
      <h1 className="mt-1 font-display text-[2.125rem] leading-tight font-semibold tracking-[-0.025em]">{t.title}</h1>
      <p className="mt-2 text-[1.0625rem] leading-relaxed">{t.blurb}</p>
      <ol className="mt-6 space-y-4">
        {stops(id).map((s, i) => (
          <li key={i}>
            <p className="text-[0.9375rem] font-semibold">
              {i + 1}. {s.title} {s.when && <span className="font-normal text-muted-foreground tabular">· {s.when}</span>}
            </p>
            <p className="mt-0.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{s.text}</p>
          </li>
        ))}
      </ol>
      <a href={target} className="mt-8 inline-block rounded-full bg-foreground px-5 py-2.5 text-[0.9375rem] font-medium text-background">
        Start the tour
      </a>
    </main>
  );
}
