import type { Metadata } from "next";
import { imageUrl } from "@/lib/image-url";
import { siteData } from "@/lib/site";
import { fmtYear, joinNames, placeLine } from "@/lib/utils";

// One small page per innovation, so a shared link previews with its own title, summary and picture.
// It opens the atlas on that innovation straight away; the text is there for link previews and search.
export const dynamicParams = false;

export function generateStaticParams() {
  return siteData().innovations.map((inv) => ({ id: inv.id }));
}

function find(id: string) {
  return siteData().innovations.find((i) => i.id === decodeURIComponent(id))!;
}

/** "Bardeen, Brattain & Shockley, from England and Scotland, in Murray Hill, New Jersey" */
function line(id: string) {
  const inv = find(id);
  const names = inv.attribution === "culture" ? inv.people.map((p) => p.name) : inv.people.map((p) => p.name.split(" ").slice(-1)[0]);
  const from = [...new Set(inv.people.map((p) => p.heritage.country))];
  return `${joinNames(names.slice(0, 4))}${names.length > 4 ? " and others" : ""}, heritage ${joinNames(from.slice(0, 3)).replace(" & ", " and ")} · ${placeLine(inv.location)}`;
}

export async function generateMetadata({ params }: PageProps<"/i/[id]">): Promise<Metadata> {
  const { id } = await params;
  const inv = find(id);
  const img = inv.wiki ? siteData().images[inv.wiki] : undefined;
  const title = `${inv.title} · ${inv.yearLabel}`;
  const description = `${line(id)}. ${inv.summary}`;
  return {
    title: `${inv.title} · Innovation Atlas`,
    description,
    alternates: { canonical: `/i/${inv.id}` },
    openGraph: {
      title,
      description,
      siteName: "Innovation Atlas",
      type: "article",
      url: `/i/${inv.id}`,
      images: img ? [{ url: imageUrl(img, 480), alt: inv.title }] : [{ url: "/og.png", width: 1200, height: 630 }],
    },
    twitter: { card: img ? "summary_large_image" : "summary", title, description },
  };
}

export default async function InnovationPage({ params }: PageProps<"/i/[id]">) {
  const { id } = await params;
  const inv = find(id);
  const target = `../#i=${encodeURIComponent(inv.id)}`;
  return (
    <main className="mx-auto max-w-xl px-6 py-16 text-foreground">
      {/* open the atlas at once; the page below only shows if scripts are off */}
      <script dangerouslySetInnerHTML={{ __html: `location.replace(${JSON.stringify(target)})` }} />
      <p className="text-[0.875rem] text-muted-foreground">{fmtYear(inv.year)} · {placeLine(inv.location)}</p>
      <h1 className="mt-1 font-display text-[2.125rem] leading-tight font-semibold tracking-[-0.025em]">{inv.title}</h1>
      <p className="mt-2 text-[0.9375rem] text-muted-foreground">{inv.people.map((p) => `${p.name} (${p.ethnicity})`).join(", ")}</p>
      <p className="mt-4 text-[1.0625rem] leading-relaxed">{inv.summary}</p>
      <a href={target} className="mt-6 inline-block rounded-full bg-foreground px-5 py-2.5 text-[0.9375rem] font-medium text-background">
        Open in Innovation Atlas
      </a>
    </main>
  );
}
