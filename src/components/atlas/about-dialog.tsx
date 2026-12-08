"use client";
import { GROUPS } from "@/lib/taxonomy";
import { fmtInt } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { MadeBy } from "./made-by";

export function AboutDialog({ open, onOpenChange, total, people, onIntro }: { open: boolean; onOpenChange: (o: boolean) => void; total: number; people: number; onIntro: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="thin-scroll max-h-[86vh] max-w-2xl overflow-y-auto p-7 sm:p-8">
        <DialogTitle className="pr-10 font-display text-[1.75rem] leading-tight tracking-[-0.025em]">About Innovation Atlas</DialogTitle>
        <DialogDescription className="mt-2 text-[0.9375rem] leading-relaxed">
          {fmtInt(total)} inventions and discoveries, from the first stone tools 3.3 million years ago to large language models, and the {fmtInt(people)} people and cultures credited with them.
          Each dot is one person. Its colour is their heritage.
        </DialogDescription>

        <div className="mt-6 space-y-6 text-[0.9375rem] leading-relaxed">
          <section>
            <h3 className="mb-1.5 text-[1.0625rem] font-semibold tracking-[-0.01em]">Three ways to place a dot</h3>
            <ul className="space-y-1.5 text-foreground/85">
              <li><span className="font-medium text-foreground">Heritage</span>: the person’s ancestral homeland. A US-born physicist whose parents emigrated from Germany sits in Germany.</li>
              <li><span className="font-medium text-foreground">Birthplace</span>: where they were born.</li>
              <li><span className="font-medium text-foreground">Where it happened</span>: the lab, workshop or city where the work was done.</li>
            </ul>
            <p className="mt-2 text-foreground/85">Switch views and the dots travel, so you can watch migration happen. Select a dot to trace its arc from heritage to birth to the work itself.</p>
          </section>

          <section>
            <h3 className="mb-1.5 text-[1.0625rem] font-semibold tracking-[-0.01em]">How heritage was assigned</h3>
            <ul className="list-disc space-y-1 pl-5 text-foreground/85 marker:text-muted-foreground">
              <li>Born in their ethnic homeland: their birthplace.</li>
              <li>Immigrants and children of immigrants: the family’s homeland before migrating (town if known, otherwise country).</li>
              <li>Multi-generation Americans, Canadians, Australians and Latin Americans of settler descent: their main documented ancestry, else the paternal surname line, at country level. Indigenous and mestizo people stay in their homeland.</li>
              <li>Mixed parentage: the heritage they are most identified with, with both noted on their card.</li>
              <li>Jewish diaspora: labelled as such, placed at the family’s homeland before migration.</li>
              <li>African Americans without a documented specific origin: a regional West and Central Africa point.</li>
              <li>Ancient and medieval work with no named inventor is credited to the culture, placed at its heartland.</li>
              <li>Prehistoric finds are credited to the population that made them (for example Neanderthals or early Homo sapiens), placed at the site.</li>
            </ul>
          </section>

          <section>
            <h3 className="mb-1.5 text-[1.0625rem] font-semibold tracking-[-0.01em]">Time, prizes and insights</h3>
            <ul className="list-disc space-y-1 pl-5 text-foreground/85 marker:text-muted-foreground">
              <li>The timeline runs from 3.3 million years ago to today. Deep time is compressed so recent centuries get room. Before 10,000 BCE dates read in years ago.</li>
              <li>Work recognised with a Nobel Prize in physics, chemistry or medicine, the Turing Award, the Fields Medal or the Abel Prize carries a medal. The prize filter beside “All fields” shows only that work.</li>
              <li>The Women filter shows only the women credited in the atlas, and Insights tracks their share in each era.</li>
              <li>The link button copies a link to exactly what you see: view, filters, time range and the open innovation.</li>
              <li>Insights charts who was credited in each era, who worked away from their heritage country, where the work happened and the longest journeys. They follow your filters.</li>
            </ul>
          </section>

          <section>
            <h3 className="mb-2 text-[1.0625rem] font-semibold tracking-[-0.01em]">The eight colours</h3>
            <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {GROUPS.map((g) => (
                <li key={g.id} className="flex gap-2.5">
                  <span className="mt-[7px] size-2.5 shrink-0 rounded-full" style={{ background: `var(--g-${g.id})` }} />
                  <span>
                    <span className="block text-[0.875rem] font-medium">{g.label}</span>
                    <span className="block text-[0.8125rem] leading-snug text-muted-foreground">{g.examples}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[0.8125rem] text-muted-foreground">
              Hues come from a palette tested for colour-vision deficiency. Groups that sit side by side on the map get colours that stay distinct. Every card names the specific ethnicity, so colour is never the only cue.
            </p>
          </section>

          <section>
            <h3 className="mb-1.5 text-[1.0625rem] font-semibold tracking-[-0.01em]">Read with care</h3>
            <p className="text-foreground/85">
              Ethnicity and ancestry are simplifications. Many people had mixed or contested identities, and borders have moved.
              The map shows who was <em>documented and credited</em>. That record leans towards Europe, towards men and towards named individuals over the many
              technicians, collaborators and anonymous makers behind every breakthrough. Counts measure documentation, not ability.
              The dataset was compiled with AI-assisted research and fact-checked in later passes. People&rsquo;s birth and death years and
              birthplaces were checked against Wikidata, and records and people link to the Wikipedia articles they were checked against
              (listed under Sources on each card). It surely still has mistakes and gaps. Where a family&rsquo;s origin isn&rsquo;t documented,
              heritage is inferred from the paternal surname line, and the card says so.
            </p>
          </section>

          {/* phones have no keyboard to use them with */}
          <section className="rounded-2xl bg-[var(--fill)] p-4 text-[0.875rem] max-sm:hidden">
            <h3 className="mb-2 font-semibold">Keyboard shortcuts</h3>
            <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
              <span><Kbd>⌘K</Kbd> or <Kbd>/</Kbd> search</span>
              <span><Kbd>1</Kbd> <Kbd>2</Kbd> <Kbd>3</Kbd> switch view</span>
              <span><Kbd>←</Kbd> <Kbd>→</Kbd> previous or next</span>
              <span><Kbd>T</Kbd> tours · <Kbd>Space</Kbd> play or pause a tour</span>
              <span><Kbd>J</Kbd> journeys · <Kbd>I</Kbd> insights</span>
              <span><Kbd>L</Kbd> what happened near you</span>
              <span><Kbd>R</Kbd> surprise me · <Kbd>?</Kbd> this page</span>
              <span><Kbd>⌃⌘S</Kbd> show or hide the sidebar</span>
              <span><Kbd>Esc</Kbd> close</span>
              <span><Kbd>⌥</Kbd>-click a colour to show only that group</span>
            </div>
          </section>
          <button onClick={onIntro} className="text-[0.875rem] font-medium text-[var(--accent)] hover:underline">Show the welcome screen again</button>
          <MadeBy className="border-t border-[var(--hairline)] pt-5 text-[0.875rem]" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
