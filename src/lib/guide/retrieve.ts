/**
 * Finds what a question is about, so أنيس can answer anything the platform
 * knows from any page: which places it names, and which verified claims match
 * its words. Plain word matching (weighted by rarity) in memory — no model
 * call and no cost; the claims are a few hundred short texts.
 */

const STOP = new Set(
  (
    "من في على الى عن ما ماذا متى اين كيف هل كم لماذا هذا هذه ذلك تلك التي الذي هو هي كان كانت مع او ثم قد لا لم ان انه انها كل بين عند بعد قبل " +
    "حدثني اخبرني اريد ممكن عرفني باختصار مكان المكان موضع النبي رسول الله صلى عليه وسلم مسجد المسجد المدينه بئر جبل قصه " +
    "the a an of in on at to is are was were what when where who why how do does did tell me about this that it and or for with from please place mosque masjid prophet madinah medina story " +
    "کیا کی کے کا کو ہے ہیں میں سے پر نے اور یہ وہ کہاں کب کیسے کون کتنا کتنی مجھے بتائیں بارے مقام مسجد نبی مدینہ"
  ).split(/\s+/)
);

/** Folds spelling variants: vowels, alef forms, ta marbuta, Persian/Urdu letters. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىیي]/g, "ي")
    .replace(/[ةہھۃ]/g, "ه")
    .replace(/ک/g, "ك")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/['’‘ʿʾ`]/g, "");
}

const STOP_FOLDED = new Set([...STOP].map(fold));

/** Words of a text, without the attached و ف ب ل ك and the article. */
export function words(text: string): string[] {
  const out: string[] = [];
  for (const w of fold(text).split(/[^\p{L}\p{N}]+/u)) {
    if (w.length < 2 || STOP_FOLDED.has(w)) continue;
    const bare = w.replace(/^(?:[وفبلك]?ال|لل)(?=.{3,})/u, "");
    if (!STOP_FOLDED.has(bare)) out.push(bare);
  }
  return out;
}

/** What visitors call each place, in folded spelling, beyond its official name. */
const ALIASES: Record<string, string[]> = {
  "masjid-quba": ["مسجد قباء", "مسجد قبا", "قباء", "quba"],
  "masjid-al-jumuah": ["مسجد الجمعة", "مسجدِ جمعہ", "jumuah", "jumah", "friday mosque"],
  "masjid-al-qiblatayn": ["القبلتين", "قبلتین", "qiblatayn", "qiblatain", "two qiblas"],
  "masjid-al-usba": ["العصبة", "عصبہ", "مسجد النور", "بئر الهجيم", "usba"],
  "masjid-bani-anif": ["بني أنيف", "بنی انیف", "banu unayf", "bani anif", "bani unayf"],
  "bir-ghars": ["بئر غرس", "غرس", "ghars"],
  "bustan-al-mustazal": ["المستظل", "بئر عذق", "mustazal", "mustazill", "adhq"],
  "al-masajid-al-sabaa": ["المساجد السبعة", "السبع مساجد", "سبعہ مساجد", "مسجد الفتح", "الخندق", "غزوہ خندق", "seven mosques", "khandaq", "trench"],
  "jabal-al-rumah": ["الرماة", "أحد الجبل", "جبل أحد", "شهداء أحد", "غزوة أحد", "سيد الشهداء", "حمزة", "جبلِ احد", "uhud", "archers", "hamza"],
  "masjid-abu-bakr-al-siddiq": ["مسجد أبي بكر", "مسجد ابو بكر", "مسجدِ ابوبکر", "abu bakr mosque", "masjid abu bakr", "mosque of abu bakr"],
};

const spaced = (text: string) => ` ${fold(text).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** The places a question names, in the order given. */
export function mentionedPlaces<P extends { slug: string; name_ar: string; name_en?: string | null }>(question: string, places: P[]): P[] {
  const q = spaced(question);
  return places.filter((p) =>
    [p.name_ar, p.name_en ?? "", ...(ALIASES[p.slug] ?? [])].some((name) => {
      const n = spaced(name).trim();
      if (n.length < 3) return false;
      // Whole words, allowing و ف ب ل before the name ("لقباء", "وقباء").
      return q.includes(` ${n} `) || ["و", "ف", "ب", "ل"].some((pre) => q.includes(` ${pre}${n} `));
    })
  );
}

/** The claims whose words best match a question; none when nothing matches. */
export function rankClaims<C extends { id: number; text_ar: string; text_en: string | null }>(
  question: string,
  claims: C[],
  opts: { limit: number; placeIds?: ReadonlySet<string>; placeOf?: (c: C) => string | null; extraText?: (c: C) => string | null }
): C[] {
  const q = new Set(words(question));
  const docs = claims.map((c) => ({ c, w: new Set(words(`${c.text_ar} ${c.text_en ?? ""} ${opts.extraText?.(c) ?? ""}`)) }));
  const df = new Map<string, number>();
  for (const w of q) df.set(w, docs.filter((d) => d.w.has(w)).length);
  return docs
    .map(({ c, w }) => {
      let score = 0;
      for (const t of q) if (w.has(t)) score += Math.log(1 + docs.length / (df.get(t) || 1));
      const place = opts.placeOf?.(c);
      if (place && opts.placeIds?.has(place)) score += 2.5;
      return { c, score };
    })
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score || a.c.id - b.c.id)
    .slice(0, opts.limit)
    .map((x) => x.c);
}
