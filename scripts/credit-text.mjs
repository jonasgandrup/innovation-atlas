// Turns the free-text "Artist" or "Credit" of a Wikimedia Commons file into a short credit line: the name of who
// made it, without upload notes, signatures, file names, links or licence instructions.
// "No machine-readable author provided. Soman assumed (based on copyright claims)." -> "Soman"
// "Created by Fastfission in Illustrator. The SVG code is valid." -> "Fastfission"
// Returns "" when nothing usable is left, so the caller can fall back to another field.
const MAX = 48;

const NAME_PATTERNS = [
  /no machine-readable author provided\.\s*(.+?) assumed/i,
  /^(?:the )?original(?:ly)? (?:uploader|uploaded) (?:was|by) (.+?)(?: at (?:the )?[\w.-]+ wikipedia\b.*|\s*\.?$)/i,
  /^created by (.+?)(?: (?:in|with|using) .*|\.\s.*|\.?$)/i,
  /^(?:this|the) (?:image|illustration|picture|photo(?:graph)?|drawing|map|diagram) (?:was )?(?:made|produced|created|drawn|taken) by (?:me, )?(.+?)(?: \(|\. |\.$|$)/i,
  /^(?:photo(?:graph)?(?: credit)?|photographer|photos|author|artist|drawn by|made by|illustration by)\s*:\s*(.+?)(?: content provider.*|\.?$)/i,
  /^credited to "(.+?)"/i,
  /^(?:composition|photo|photograph|picture|drawing|painting|work|vector version|vectori[sz]ation) by (.+)/i,
  /credits the (?:photo|image)(?: \[\d+\])? to (.+)/i,
  /^original author:\s*(.+?)\s*,\s*vectori[sz]ed:/i,
  /belongs to the collections? of (?:the )?(.+)/i,
];

const HOSTNAME = /^(?:https?:\/\/|www\.)([^/\s]+)/i;

export function cleanCredit(raw = "") {
  let s = String(raw).replace(/\s+/g, " ").trim();
  if (!s) return "";
  // "File:Foo.jpg : Jane Doe derivative work: Someone" -> "Jane Doe"
  s = s.replace(/^(?:File:)?[^:]{1,120}\.(?:jpe?g|png|svg|gif|tiff?|webp)\s*:\s*/i, "");
  const derived = s.match(/derivative work:\s*(.+)$/i)?.[1] ?? "";
  s = s.replace(/\s*derivative work:.*$/i, "") || derived;
  s = s.replace(/\s*\b[a-z]{2,3}:(?:File|User|Image):\S+/g, "");
  s = s.replace(/\s*\(\s*(?:https?:|www\.)[^)]*\)/gi, "");
  // wiki signatures and talk-page links
  s = s.replace(/\s*\d{1,2}:\d{2}, \d{1,2} \w+ \d{4} \(UTC\)/g, "");
  s = s.replace(/\s*\(\s*talk(?:\s*[·|]\s*contribs?)?\s*\)/gi, "").replace(/\s*\(\s*contribs?\s*\)/gi, "");
  s = s.replace(/\s*[/,]?\s*\*?derivative (?:work|of)\b.*$/i, "").replace(/\s+original(?:ly)? uploade[rd] (?:was|by)\b.*$/i, "");
  s = s.replace(/:\s*who is the uploader.*$/i, "").replace(/\s+uploader$/i, "").replace(/\s+-\s+\(WT-shared\).*$/i, "");
  s = s.replace(/\s+an? (?:US|U\.S\.) government organi[sz]ation$/i, "");
  if (/no (?:photo|image) credit/i.test(s)) return "";
  s = s.replace(/\b(?:user|benutzer|utilisateur|usuario):/gi, "").replace(/^user\s+/i, "");
  s = s.replace(/[;,]\s*(?:original(?:ly)? uploade[rd]|retouched|restored|cropped|edited|modified|vectori[sz]ed|colou?ri[sz]ed|cleaned up|with modifications)\b.*$/i, "");
  // transfer notes and "with thanks to" tails
  s = s.replace(/[\s;,.(]*(?:transferred|originally uploaded|uploaded) (?:from|to|by) .*$/i, "");
  s = s.replace(/\s*(?:with thanks to|please credit|pokud hodláte).*$/i, "");
  s = s.replace(/\s*\((?:aus der|from the|de la) [^)]*wikipedia\)/i, "");
  s = s.replace(/\s*(?:\/|at|on) [a-z]{2,3}\.wikipedia\b.*$/i, "").replace(/\s+at (?:the )?\w+ wikipedia\b.*$/i, "");
  s = s.replace(/[,;]?\s*https?:\/\/\S+/g, "").replace(/\s*\bFile:\S.*$/, "").replace(/^\[(.*)\]$/, "$1");
  s = s.replace(/\s*\([^)]*:[^)]*\)/g, "");
  s = s.replace(/^original:\s*(.+?)\s+vector:.*$/i, "$1").replace(/^credit(?: line)?:\s*/i, "");
  // Flickr's "Name from City, Country"
  s = s.replace(/^((?:[\p{Lu}][\p{L}.'-]*\s?){1,4}) from [\p{Lu}][\p{L} .'-]*(?:, [\p{Lu}][\p{L} .'-]*)*$/u, "$1").trim();
  s = s.trim();

  for (const re of NAME_PATTERNS) {
    const m = s.match(re);
    if (m) { s = m[1].trim(); break; }
  }

  const host = s.match(HOSTNAME);
  if (host) {
    const h = host[1].replace(/^www\./, "");
    return /wikipedia\.org$|wikimedia\.org$/.test(h) ? "" : h;
  }
  if (/^en\.wikipedia\b/i.test(s)) return "";
  // sentences describing the picture rather than naming its maker
  if (/^(?:unknown|anonymous|not known|photographer (?:not known|unknown))\b|^original (?:photo|image) is anonymous/i.test(s)) return "Unknown author";
  if (/^(?:the|this|these|it|i|imagen|image|photo from|picture|digiti[sz]ed)\b/i.test(s) && !/^the (?:\w+ )?(?:institute|library|museum|university|archives?|national|royal|society|trustees)/i.test(s)) return "";
  s = s.replace(/\s+([.,;:])/g, "$1").replace(/[;,:]+$/, "").trim();
  // a second sentence is about the picture, not its maker: "Agence de presse Meurisse. Agence photographique"
  s = s.replace(/(\p{Ll}{3})\. \p{Lu}.*$/u, "$1");
  if (s.length > MAX) s = s.replace(/\s*\([^)]*\)?/g, "").trim();
  if (s.length > MAX) {
    const parts = s.split(/\s*,\s*/);
    // a long list of authors ("Gaffney, V., Fitch, S., …"): the first and "et al."
    if (parts.length >= 4) s = `${parts[0]} et al.`;
    else if (parts.length > 1) {
      // as many comma-separated parts as fit: "NASA, ESA, and the Hubble Heritage Team"
      let keep = parts[0];
      for (const p of parts.slice(1)) { if ((keep + ", " + p).length > MAX) break; keep += ", " + p; }
      s = keep;
    }
  }
  if (s.length > MAX) {
    // the first clause that still says something; a full stop only after a word, not an initial
    const cut = [" / ", "; ", " - ", " — "].map((sep) => s.indexOf(sep)).concat([s.search(/[a-z]{3}\. /) + 4]).filter((i) => i >= 3 && i <= MAX);
    if (cut.length) s = s.slice(0, Math.min(...cut)).replace(/\.$/, "");
  }
  if (s.length > MAX) s = s.slice(0, s.lastIndexOf(" ", MAX - 1)).replace(/[\s,;:&/-]+$/, "") + "…";
  const end = s.endsWith("…") ? "…" : "";
  return s.replace(/…$/, "").trim().replace(/[\s,;:&/-]+$/, "").replace(/\s+(?:by|and|from|of|the|at)$/i, "") + end;
}
