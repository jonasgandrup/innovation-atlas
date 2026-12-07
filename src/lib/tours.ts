// Guided tours: short, hand-written stories through the atlas, like a guide in Maps. Each stop opens an
// innovation (or a place) on the map; the text says why it matters and how it leads to the next.
// A stop whose record is missing from the data is skipped, so a renamed id can't break a tour.

/** A stop is an innovation, a place or (in tours you make) a person, with the tour's words about it. */
export type TourStop = { text: string } & ({ id: string } | { place: string } | { person: string });

export type Tour = {
  id: string;
  title: string;
  /** One line under the title in the gallery. */
  blurb: string;
  /** Wikipedia article whose lead photo is the tour's cover (any article in public/data/images.json); "" for the first stop's picture. */
  cover: string;
  stops: TourStop[];
  /** One of yours (src/lib/library.ts), which you can edit. */
  mine?: boolean;
  /** Opened from someone's link, and not saved yet. */
  shared?: boolean;
};

export const TOURS: Tour[] = [
  {
    id: "spark-to-silicon",
    title: "From spark to silicon",
    blurb: "How a stack of metal discs led, in 170 years, to a computer on a chip.",
    cover: "Integrated circuit",
    stops: [
      { id: "voltaic-pile", text: "Volta stacks discs of zinc and copper between brine-soaked card and gets the first battery: for the first time, a steady electric current on demand." },
      { id: "electromagnetism-oersted", text: "In Copenhagen, Ørsted sees a compass needle swing beside a live wire. Electricity and magnetism turn out to be two sides of one force." },
      { id: "electromagnetic-induction", text: "Faraday runs it the other way: a moving magnet makes a current. Every generator and transformer since works on this principle." },
      { id: "cooke-wheatstone-telegraph", text: "Current becomes a message. Within decades telegraph wires tie cities, then continents, together." },
      { id: "vacuum-diode", text: "Fleming’s valve lets current through a vacuum in one direction only: the first electronic component, and the heart of radio for half a century." },
      { id: "transistor", text: "At Bell Labs, a crystal of germanium does a valve’s job. Smaller, cooler and far more reliable, it becomes the most-made device in history." },
      { id: "integrated-circuit", text: "Kilby in Dallas and Noyce in California, independently and months apart, put several transistors on one piece of semiconductor." },
      { id: "intel-4004-microprocessor", text: "A computer’s whole processor on one chip, with about 2,300 transistors. Today’s chips hold billions." },
    ],
  },
  {
    id: "women-of-science",
    title: "Women who changed science",
    blurb: "Nine women, from the first published program to gene editing.",
    cover: "Marie Curie",
    stops: [
      { id: "first-computer-program", text: "Writing about Babbage’s unbuilt Analytical Engine, Ada Lovelace publishes a program for it, and sees that such machines could work on more than numbers." },
      { id: "polonium-and-radium", text: "Marie Skłodowska-Curie and Pierre Curie find two new elements in tonnes of pitchblende. She is still the only person to win Nobel Prizes in two sciences." },
      { id: "nuclear-fission", text: "Lise Meitner, by then a refugee in Sweden, works out with Otto Frisch that Hahn and Strassmann had split the uranium nucleus. The Nobel Prize went to Hahn alone." },
      { id: "penicillin-structure", text: "Dorothy Crowfoot Hodgkin uses X-rays to map penicillin atom by atom, then vitamin B12, and wins the 1964 Nobel Prize in Chemistry." },
      { id: "dna-double-helix", text: "Rosalind Franklin’s X-ray photographs of DNA were key evidence for the double helix that Watson and Crick described." },
      { id: "a0-compiler", text: "Grace Hopper builds one of the first compilers, so programs can be written closer to words than to machine code." },
      { id: "artemisinin", text: "Searching old Chinese remedies, Tu Youyou’s team finds artemisinin. It has saved millions from malaria, and won her the 2015 Nobel Prize." },
      { id: "modified-nucleoside-mrna", text: "Katalin Karikó, with Drew Weissman, finds how to keep mRNA from setting off the immune system: the key to the COVID-19 vaccines." },
      { id: "crispr-cas9-genome-editing", text: "Jennifer Doudna and Emmanuelle Charpentier turn a bacterial defence into a tool for editing DNA. Nobel Prize in Chemistry, 2020." },
    ],
  },
  {
    id: "house-of-wisdom",
    title: "The House of Wisdom",
    blurb: "Baghdad, Cairo, Córdoba: the scholars of the Islamic Golden Age.",
    cover: "Book of Optics",
    stops: [
      { place: "baghdad", text: "Founded in 762 as the Abbasid capital, Baghdad soon becomes one of the largest cities in the world, and a magnet for scholars." },
      { id: "baghdad-paper-mill", text: "Papermaking arrives from China. Cheap paper makes books, and libraries, possible on a new scale." },
      { id: "house-of-wisdom-baghdad", text: "Under the caliph al-Ma’mun, scholars translate Greek, Persian and Indian works into Arabic, and build on them." },
      { id: "hindu-arabic-numerals-al-khwarizmi", text: "Al-Khwarizmi explains India’s decimal numerals with zero. His name, Latinised, gives us the word ‘algorithm’." },
      { id: "algebra-al-khwarizmi", text: "His book on al-jabr, ‘restoring’, solves equations step by step, and gives algebra its name." },
      { id: "smallpox-measles-al-razi", text: "The physician al-Razi writes one of the first clear accounts telling smallpox and measles apart." },
      { id: "book-of-optics-ibn-al-haytham", text: "In Cairo, Ibn al-Haytham argues that we see because light enters the eye, and tests his ideas by experiment." },
      { id: "kitab-al-tasrif-al-zahrawi", text: "In Córdoba, al-Zahrawi’s illustrated treatise describes more than 200 surgical instruments." },
      { id: "canon-of-medicine-ibn-sina", text: "Ibn Sina’s Canon of Medicine would be taught in European universities for some 500 years." },
    ],
  },
  {
    id: "paper-print-powder",
    title: "Paper, print and powder",
    blurb: "China’s famous inventions, and how they travelled.",
    cover: "Movable type",
    stops: [
      { id: "cai-lun-papermaking", text: "Cai Lun, an official at the Han court, presents a better way to make paper, from bark, hemp, rags and old fishing nets." },
      { id: "woodblock-printing", text: "Whole pages are carved into wood and printed. A copy of the Diamond Sutra from 868 is the oldest dated printed book." },
      { id: "gunpowder", text: "Alchemists looking for an elixir of life mix saltpetre, sulphur and charcoal, and find something that burns fiercely instead." },
      { id: "movable-type-bi-sheng", text: "Bi Sheng makes movable type from baked clay: one character to a piece, set and reset for each page." },
      { id: "magnetic-declination-shen-kuo", text: "The scholar Shen Kuo describes a magnetised needle compass, and notes that it doesn’t point quite to true north." },
      { id: "marine-compass-navigation", text: "By the early 1100s, ships sailing from Guangzhou steer by compass when clouds hide the sun and stars." },
      { id: "metal-movable-type-goryeo", text: "In Korea, printers cast type in metal. The Jikji, printed in 1377, is the oldest surviving book made this way." },
      { id: "printing-press", text: "In Mainz, Gutenberg combines metal type, an oil-based ink and a screw press. Printing spreads through Europe within 50 years." },
    ],
  },
  {
    id: "to-space",
    title: "Up to space",
    blurb: "From war rockets in India to astronauts from three countries.",
    cover: "Sputnik 1",
    stops: [
      { id: "mysorean-iron-rockets", text: "Tipu Sultan’s army fires iron-cased rockets by the thousand. They impress the British enough to copy them as the Congreve rocket." },
      { id: "rocket-equation", text: "A schoolteacher in Kaluga, Konstantin Tsiolkovsky works out the mathematics of reaching space by rocket." },
      { id: "liquid-fuel-rocket", text: "From a farm in Massachusetts, Robert Goddard launches the first liquid-fuelled rocket. It flies for two and a half seconds." },
      { id: "v2-rocket", text: "The V-2, a weapon built partly by forced labour, becomes the first human-made object to reach space." },
      { id: "sputnik-1", text: "Sergei Korolev’s team puts Sputnik 1 into orbit. Its radio beeps, picked up around the world, start the space age." },
      { id: "first-human-spaceflight", text: "Yuri Gagarin orbits the Earth once, in 108 minutes." },
      { id: "telstar-1-satellite-television", text: "Telstar relays live television across the Atlantic for the first time." },
      { id: "dong-fang-hong-1", text: "China’s first satellite reaches orbit, playing the song ‘The East Is Red’." },
      { id: "shenzhou-5", text: "Yang Liwei orbits the Earth, and China becomes the third country to send a person into space on its own rocket." },
    ],
  },
  {
    id: "vaccines-and-antibiotics",
    title: "Vaccines and antibiotics",
    blurb: "Three centuries of beating infection, from smallpox to mRNA.",
    cover: "Discovery of penicillin",
    stops: [
      { id: "chinese-smallpox-variolation", text: "Chinese doctors blow powdered smallpox scabs into the nose: a mild infection to prevent a deadly one." },
      { id: "smallpox-inoculation-boston", text: "In Boston, Onesimus, an enslaved man from West Africa, describes inoculation as done at home. Zabdiel Boylston tries it during an epidemic." },
      { id: "smallpox-vaccination-jenner", text: "Edward Jenner uses cowpox to protect against smallpox. ‘Vaccine’ comes from vacca, Latin for cow." },
      { id: "germ-theory-pasteur", text: "Louis Pasteur’s swan-necked flasks show that microbes come from other microbes, not from the air itself." },
      { id: "antiseptic-surgery", text: "Joseph Lister cleans wounds and instruments with carbolic acid, and far fewer patients die after surgery." },
      { id: "penicillin", text: "Alexander Fleming notices a mould killing the bacteria on a culture plate left out over the summer." },
      { id: "penicillin-therapy", text: "In Oxford, Florey, Chain and Heatley turn Fleming’s mould into a medicine that can be made and given." },
      { id: "polio-vaccine-salk", text: "Jonas Salk’s polio vaccine is tested on well over a million children, then declared safe and effective." },
      { id: "mrna-covid-vaccine", text: "Built on modified mRNA, a COVID-19 vaccine is designed within weeks of the virus’s genetic code being published." },
    ],
  },
  {
    id: "before-history",
    title: "Before history",
    blurb: "Stone, fire, dogs, farms and writing: three million years in seven stops.",
    cover: "Cuneiform",
    stops: [
      { id: "lomekwi-stone-tools", text: "3.3 million years ago, before our genus existed, someone by Lake Turkana knocks flakes off stones to make tools." },
      { id: "wonderwerk-controlled-fire", text: "Ash and burnt bone deep inside a South African cave are among the oldest evidence of fire used on purpose." },
      { id: "xianrendong-earliest-pottery", text: "Hunter-gatherers in south China make pots, about 20,000 years ago, long before anyone there farmed." },
      { id: "oberkassel-domestic-dog", text: "A dog buried with two people near Bonn had been nursed through a serious illness: one of the earliest known pets." },
      { id: "wheat-domestication", text: "In the hills of south-eastern Anatolia, people start to sow and harvest wild wheat. Farming begins." },
      { id: "cuneiform-writing", text: "In Uruk, record-keepers press marks into wet clay to track grain and livestock. Writing is born." },
      { id: "wheeled-vehicle", text: "The wheel, already spinning clay for Mesopotamian potters, goes under carts." },
    ],
  },
];

export const TOUR_BY_ID = new Map(TOURS.map((t) => [t.id, t]));

/** What a stop opens: an innovation (by id), a person (by name) or a place (by id). */
export function stopRef(s: TourStop): { kind: "inv" | "person" | "place"; id: string } {
  return "id" in s ? { kind: "inv", id: s.id } : "place" in s ? { kind: "place", id: s.place } : { kind: "person", id: s.person };
}
