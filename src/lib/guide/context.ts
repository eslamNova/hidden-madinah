import { createClient } from "@supabase/supabase-js";
import type { Database, Json, Tables } from "@/lib/database.types";
import { parseTransportOptions, stripVerify, type TransportOption } from "@/lib/content";
import { PROPHETS_MOSQUE, driveMinutes, formatDistance, haversineKm, walkMinutes, type LatLng } from "@/lib/geo";
import { WAFA_SOURCE_IDS } from "@/lib/constants";
import type { Lang } from "@/lib/i18n";
import { claimText, localizePlace, sourceTexts } from "@/lib/i18n-content";
import { mentionedPlaces, rankClaims } from "@/lib/guide/retrieve";

/**
 * Builds everything the guide may say, in code, before the model sees it:
 *   - verified claims (the only allowed source for history/religion), tagged [C<id>]
 *   - practical facts computed here (distances, times, transport, opening, access)
 * The model never computes a distance or recalls a fact from memory.
 *
 * Written in the page's language: Arabic pages get exactly the Arabic below;
 * English pages get the same facts with English labels and place names, each
 * claim's reviewed English next to its Arabic, and the sources' English titles
 * for the citation list. Urdu pages get the English labels with Urdu place
 * names, each claim's Urdu next to its Arabic, and the sources' Urdu titles.
 */

const db = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

/** Journey stops with no place row (the Prophet's Mosque) draw on topic claims. */
export const NULL_PLACE_TOPIC = "nabawi";

export type GuideClaim = Pick<
  Tables<"claims">,
  "id" | "place_id" | "topic" | "text_ar" | "text_en" | "en_reviewed" | "source_id" | "vol" | "page" | "samarrai_ref" | "hadith_ref" | "grading" | "content_level" | "kind" | "quote_ar"
>;

type GuidePlace = Pick<
  Tables<"places">,
  "id" | "slug" | "name_ar" | "name_en" | "lat" | "lng" | "transport_options" | "opening_hours" | "open_status_ar" | "has_stairs" | "wheelchair_ok" | "walking_effort" | "visit_minutes" | "best_time_ar"
>;

export type GuideRequestContext = {
  place?: string;          // place slug
  journey?: string;        // journey slug
  stop?: number;           // 1-based stop order within the journey
  location?: LatLng;       // visitor location, only if they shared it
  lang?: Lang;             // the page's language (default Arabic)
  question?: string;       // searched for place names and matching claims
  previous?: string;       // the visitor's question before this one, for follow-ups
};

export type CitationInfo = {
  id: number;
  place: string;
  vol: number | null;
  page: number | null;
  samarrai: string | null;
  hadith: string | null;
  grading: string | null;
  quote: string | null;
  /**
   * The cited book's title and author in the page's language, when the
   * sources table has them: on English pages for every book, on Arabic pages
   * for books other than Wafa al-Wafa (whose Arabic line is a fixed message).
   */
  source?: { title: string; author: string | null };
};

export type GuideContext = {
  label: string;                       // where the visitor is (for logs; "en:" prefix on English pages)
  factsBlock: string;                  // [C] claims, one per line
  practicalBlock: string;              // computed practical facts
  claims: Map<number, CitationInfo>;   // allowed citation ids
  places: PlaceLink[];                 // places the question names: the chat offers their page and directions
};

/** A place the chat can link to. */
export type PlaceLink = { slug: string; name: string; lat: number; lng: number };

/**
 * Published places and verified claims, kept in memory for a few minutes:
 * every question searches all of them, and reading them from the database
 * each time would cost egress for data that changes a few times a week.
 */
const TTL_MS = 10 * 60_000;
type Library = { places: GuidePlace[]; claims: GuideClaim[]; journeys: { slug: string; title_ar: string; title_en: string | null; stops: number }[] };
let library: { at: number; data: Promise<Library> } | null = null;

const CLAIM_COLS =
  "id, place_id, topic, text_ar, text_en, en_reviewed, source_id, vol, page, samarrai_ref, hadith_ref, grading, content_level, kind, quote_ar";

async function readLibrary(): Promise<Library> {
  const [places, claims, journeys] = await Promise.all([
    db
      .from("places")
      .select("id, slug, name_ar, name_en, lat, lng, transport_options, opening_hours, open_status_ar, has_stairs, wheelchair_ok, walking_effort, visit_minutes, best_time_ar")
      .eq("is_published", true),
    db.from("claims").select(CLAIM_COLS).eq("status", "verified").order("id"),
    db.from("journeys").select("slug, title_ar, title_en, journey_stops(id)").eq("is_published", true).order("sort_order"),
  ]);
  if (places.error) throw places.error;
  if (claims.error) throw claims.error;
  if (journeys.error) console.error("guide journeys lookup failed", journeys.error.message);
  return {
    places: (places.data ?? []) as GuidePlace[],
    claims: (claims.data ?? []) as GuideClaim[],
    journeys: (journeys.data ?? []).map((j) => ({ slug: j.slug, title_ar: j.title_ar, title_en: j.title_en, stops: j.journey_stops.length })),
  };
}

function getLibrary(): Promise<Library> {
  if (!library || Date.now() - library.at > TTL_MS) {
    const entry = { at: Date.now(), data: readLibrary() };
    // A failed read is not kept.
    entry.data.catch(() => {
      if (library === entry) library = null;
    });
    library = entry;
  }
  return library.data;
}

export type NearbyPlace = PlaceLink & { km: number; walkMin: number; driveMin: number };

/** Every place by distance from a point, for "distances from my location" (no model involved). */
export async function nearbyPlaces(from: LatLng, lang: Lang): Promise<NearbyPlace[]> {
  const { places } = await getLibrary();
  return places
    .flatMap((p) => {
      const at = coords(p);
      if (!at) return [];
      const km = haversineKm(from, at);
      return [{ slug: p.slug, name: placeTexts(p, lang).name, ...at, km, walkMin: walkMinutes(km), driveMin: driveMinutes(km) }];
    })
    .sort((a, b) => a.km - b.km);
}

/** Every sentence the context is built from, per language. */
type Phrases = {
  openAlways: string;
  openDaily: (spans: string[]) => string;
  openUnknown: string;
  stairs: string;
  noStairs: string;
  wheelchair: string;
  effort: (level: string) => string;
  visitMinutes: (min: number) => string;
  accessJoin: string;
  accessUnknown: string;
  leg: (distance: string, walk: number, drive: number) => string;
  journey: (title: string, stops: number) => string;
  here: (title: string) => string;
  nextStop: (title: string, leg: string | null) => string;
  lastStop: string;
  fromVisitor: (title: string, leg: string) => string;
  nearVisitorItem: (name: string, distance: string, walk: number) => string;
  nearVisitor: (items: string[]) => string;
  nearHereItem: (name: string, distance: string, walk: number, drive: number) => string;
  nearHere: (items: string[]) => string;
  opening: (name: string, text: string) => string;
  access: (name: string, text: string) => string;
  transportItem: (o: TransportOption) => string;
  transport: (name: string, items: string[]) => string;
  bestTime: (text: string) => string;
  fromMosque: (distance: string) => string;
  allPlaces: (items: string[]) => string;
  journeys: (items: string[]) => string;
  moreFacts: string;
  mosque: string;
  hadith: (ref: string, grading: string | null) => string;
  book: (title: string, page: number | null) => string;
  level: (level: string) => string;
  humane: string;
  virtue: string;
  factJoin: string;
  noFacts: string;
};

const EFFORT_AR: Record<string, string> = { low: "قليل", medium: "متوسط", high: "مرتفع" };
const EFFORT_EN: Record<string, string> = { low: "low", medium: "moderate", high: "high" };

/** English sentences end with our own period: drop the one a translated text already has. */
const sentence = (text: string) => text.replace(/[\s.]+$/, "");

const fare = (o: TransportOption, unit: string) =>
  o.min_sar != null ? ` ${o.min_sar}${o.max_sar != null ? `–${o.max_sar}` : ""} ${unit}` : "";

const BASE_PHRASES: Record<"ar" | "en", Phrases> = {
  ar: {
    openAlways: "مفتوح على مدار اليوم",
    openDaily: (spans) => `يوميًا ${spans.join("، ")}`,
    openUnknown: "غير متوفرة لدينا — قل ذلك صراحة إن سُئلت",
    stairs: "فيه درج",
    noStairs: "بلا درج",
    wheelchair: "مناسب للكراسي المتحركة",
    effort: (level) => `جهد المشي: ${EFFORT_AR[level] ?? level}`,
    visitMinutes: (min) => `مدة الزيارة المقترحة: ${min} دقيقة`,
    accessJoin: "، ",
    accessUnknown: "معلومات سهولة الوصول غير متوفرة لدينا",
    leg: (distance, walk, drive) => `${distance} تقريبًا (نحو ${walk} دقيقة مشيًا، أو ${drive} دقائق بالسيارة)`,
    journey: (title, stops) => `الرحلة: «${title}» (${stops} محطات).`,
    here: (title) => `الزائر الآن عند: ${title}.`,
    nextStop: (title, leg) => (leg ? `المحطة التالية في الرحلة: ${title} — ${leg}.` : `المحطة التالية في الرحلة: ${title}.`),
    lastStop: "هذه آخر محطة في الرحلة.",
    fromVisitor: (title, leg) => `المسافة من موقع الزائر إلى ${title}: ${leg}.`,
    nearVisitorItem: (name, distance, walk) => `${name}: ${distance} (نحو ${walk} دقيقة مشيًا)`,
    nearVisitor: (items) => `أقرب المواضع إلى موقع الزائر: ${items.join("؛ ")}.`,
    nearHereItem: (name, distance, walk, drive) => `${name}: ${distance} (نحو ${walk} دقيقة مشيًا، ${drive} بالسيارة)`,
    nearHere: (items) => `أقرب المواضع من هنا: ${items.join("؛ ")}.`,
    opening: (name, text) => `أوقات الفتح (${name}): ${text}.`,
    access: (name, text) => `سهولة الوصول (${name}): ${text}.`,
    transportItem: (o) => `${o.mode_ar}${fare(o, "ريال")}${o.note_ar ? ` (${o.note_ar})` : ""}`,
    transport: (name, items) => `المواصلات إلى ${name} من المسجد النبوي: ${items.join("؛ ")}.`,
    bestTime: (text) => `أفضل وقت للزيارة: ${text}.`,
    fromMosque: (distance) => `المسافة من المسجد النبوي: ${distance}.`,
    journeys: (items) => `الرحلات المنشورة في المنصة (صفحة «الرحلات»): ${items.join("؛ ")}.`,
    moreFacts: "معلومات معتمدة أخرى توافق السؤال (عن مواضع قد تكون غير هذه الصفحة):",
    allPlaces: (items) => `مواضع المنصة وبُعد كلٍّ منها عن المسجد النبوي: ${items.join("؛ ")}.`,
    mosque: "المسجد النبوي",
    hadith: (ref, grading) => `التخريج: ${ref}${grading ? ` (${grading})` : ""}`,
    book: (title, page) => `المصدر: ${title}${page != null ? ` ص${page}` : ""}`,
    level: (level) => `المستوى ${level}`,
    humane: "موقف إنساني",
    virtue: "فضل",
    factJoin: "؛ ",
    noFacts: "(لا توجد معلومات معتمدة بعد لهذا الموضع)",
  },
  en: {
    openAlways: "open around the clock",
    openDaily: (spans) => `daily ${spans.join(", ")}`,
    openUnknown: "not available to us — say so plainly if asked",
    stairs: "has stairs",
    noStairs: "no stairs",
    wheelchair: "suitable for wheelchairs",
    effort: (level) => `walking effort: ${EFFORT_EN[level] ?? level}`,
    visitMinutes: (min) => `suggested visit length: ${min} minutes`,
    accessJoin: ", ",
    accessUnknown: "accessibility information is not available to us",
    leg: (distance, walk, drive) => `about ${distance} (around ${walk} min on foot, or ${drive} min by car)`,
    journey: (title, stops) => `Journey: "${title}" (${stops} stops).`,
    here: (title) => `The visitor is now at: ${title}.`,
    nextStop: (title, leg) => (leg ? `Next stop on the journey: ${title} — ${leg}.` : `Next stop on the journey: ${title}.`),
    lastStop: "This is the last stop of the journey.",
    fromVisitor: (title, leg) => `Distance from the visitor's location to ${title}: ${leg}.`,
    nearVisitorItem: (name, distance, walk) => `${name}: ${distance} (around ${walk} min on foot)`,
    nearVisitor: (items) => `Places nearest to the visitor's location: ${items.join("; ")}.`,
    nearHereItem: (name, distance, walk, drive) => `${name}: ${distance} (around ${walk} min on foot, ${drive} min by car)`,
    nearHere: (items) => `Nearest places from here: ${items.join("; ")}.`,
    opening: (name, text) => `Opening hours (${name}): ${sentence(text)}.`,
    access: (name, text) => `Accessibility (${name}): ${text}.`,
    transportItem: (o) => `${o.mode_ar}${fare(o, "SAR")}${o.note_ar ? ` (${o.note_ar})` : ""}`,
    transport: (name, items) => `Transport to ${name} from the Prophet's Mosque: ${items.join("; ")}.`,
    bestTime: (text) => `Best time to visit: ${sentence(text)}.`,
    fromMosque: (distance) => `Distance from the Prophet's Mosque: ${distance}.`,
    journeys: (items) => `Journeys published on the platform (the Journeys page): ${items.join("; ")}.`,
    moreFacts: "More verified facts that match the question (they may be about places other than this page's):",
    allPlaces: (items) => `The platform's places and their distance from the Prophet's Mosque: ${items.join("; ")}.`,
    mosque: "The Prophet's Mosque",
    hadith: (ref, grading) => `hadith source: ${ref}${grading ? ` (${grading})` : ""}`,
    book: (title, page) => `source: ${title}${page != null ? `, p. ${page}` : ""}`,
    level: (level) => `level ${level}`,
    humane: "a humane moment",
    virtue: "a virtue",
    factJoin: "; ",
    noFacts: "(No verified facts yet for this place)",
  },
};

// Urdu pages: the model reads the computed information in English and answers in Urdu.
const PHRASES: Record<Lang, Phrases> = { ...BASE_PHRASES, ur: BASE_PHRASES.en };

const coords = (p: { lat: number | string | null; lng: number | string | null }): LatLng | null =>
  p.lat != null && p.lng != null ? { lat: Number(p.lat), lng: Number(p.lng) } : null;

function describeOpening(json: Json | null, fallback: string | null, t: Phrases): string {
  if (json && typeof json === "object" && !Array.isArray(json)) {
    const o = json as Record<string, Json | undefined>;
    if (o.always === true) return t.openAlways;
    if (Array.isArray(o.daily)) {
      const spans = o.daily
        .filter((s): s is [string, string] => Array.isArray(s) && s.length === 2)
        .map(([a, b]) => `${a}–${b}`);
      if (spans.length) return t.openDaily(spans);
    }
  }
  return stripVerify(fallback) ?? t.openUnknown;
}

function describeAccess(p: GuidePlace, t: Phrases): string {
  const parts: string[] = [];
  if (p.has_stairs === true) parts.push(t.stairs);
  if (p.has_stairs === false) parts.push(t.noStairs);
  if (p.wheelchair_ok === true) parts.push(t.wheelchair);
  if (p.walking_effort) parts.push(t.effort(p.walking_effort));
  if (p.visit_minutes) parts.push(t.visitMinutes(p.visit_minutes));
  return parts.length ? parts.join(t.accessJoin) : t.accessUnknown;
}

/**
 * A place's visitor-facing texts in the page's language. English uses the
 * repo translations; where one is missing or stale the Arabic is kept, so the
 * model still has the fact (it translates it, as it does an unreviewed claim).
 */
type PlaceTexts = { name: string; openStatus: string | null; bestTime: string | null; transport: TransportOption[] };

function placeTexts(p: GuidePlace, lang: Lang): PlaceTexts {
  const arTransport = parseTransportOptions(p.transport_options);
  if (lang === "ar") return { name: p.name_ar, openStatus: p.open_status_ar, bestTime: p.best_time_ar, transport: arTransport };
  const tr = localizePlace(p, lang);
  const trTransport = parseTransportOptions(tr.transport_options);
  return {
    name: tr.name_ar,
    openStatus: tr.open_status_ar ?? p.open_status_ar,
    bestTime: tr.best_time_ar ?? p.best_time_ar,
    // A partial translation would drop fares: keep the Arabic set unless every option is translated.
    transport: trTransport.length === arTransport.length ? trTransport : arTransport,
  };
}

export async function buildGuideContext(req: GuideRequestContext): Promise<GuideContext> {
  const lang: Lang = req.lang === "en" || req.lang === "ur" ? req.lang : "ar";
  const t = PHRASES[lang];
  const { places: all, claims: allClaims, journeys } = await getLibrary();
  const bySlug = new Map(all.map((p) => [p.slug, p]));
  const byId = new Map(all.map((p) => [p.id, p]));
  const texts = new Map(all.map((p) => [p.id, placeTexts(p, lang)]));
  const nameOf = (p: GuidePlace) => texts.get(p.id)!.name;

  // Resolve where the visitor is, and the journey around them.
  let current: GuidePlace | undefined = req.place ? bySlug.get(req.place) : undefined;
  let currentTitle = current ? nameOf(current) : "";
  let currentPoint: LatLng | null = current ? coords(current) : null;
  let nextStop: { title: string; point: LatLng | null } | null = null;
  const journeyPlaceIds = new Set<string>();
  let includeTopic = false;
  let journeyLine = "";

  if (req.journey) {
    const { data: journey } = await db
      .from("journeys")
      .select("id, title_ar, title_en, journey_stops(sort_order, place_id, title_ar, title_en, lat, lng)")
      .eq("slug", req.journey)
      .maybeSingle();
    if (journey) {
      const stops = [...(journey.journey_stops ?? [])].sort((a, b) => a.sort_order - b.sort_order);
      // Arabic: the stop's own title, else the place name. English: the stop's
      // English title, else the place's English name, else the Arabic title.
      // Urdu: the place's Urdu name, else the Arabic title.
      const stopTitle = (s: (typeof stops)[number], p: GuidePlace | undefined, fallback: string) =>
        lang === "ar"
          ? s.title_ar ?? p?.name_ar ?? fallback
          : (lang === "en" ? s.title_en : null) || (p ? nameOf(p) : null) || s.title_ar || fallback;
      journeyLine = t.journey((lang === "en" && journey.title_en) || journey.title_ar, stops.length);
      stops.forEach((s) => (s.place_id ? journeyPlaceIds.add(s.place_id) : (includeTopic = true)));
      const idx = req.stop ? stops.findIndex((s) => s.sort_order === req.stop) : -1;
      const here = idx >= 0 ? stops[idx] : undefined;
      if (here) {
        const hp = here.place_id ? byId.get(here.place_id) : undefined;
        current = hp ?? current;
        currentTitle = stopTitle(here, hp, currentTitle);
        currentPoint = coords(here) ?? (hp ? coords(hp) : null) ?? (here.place_id ? null : PROPHETS_MOSQUE);
        const nx = stops[idx + 1];
        if (nx) {
          const np = nx.place_id ? byId.get(nx.place_id) : undefined;
          nextStop = {
            title: stopTitle(nx, np, ""),
            point: coords(nx) ?? (np ? coords(np) : null) ?? (nx.place_id ? null : PROPHETS_MOSQUE),
          };
        }
      }
    }
  }

  // Claims: current place + the journey's places (or the two nearest places).
  const placeIds = new Set<string>(journeyPlaceIds);
  if (current) placeIds.add(current.id);
  if (!req.journey && currentPoint) {
    all
      .filter((p) => p.id !== current?.id && coords(p))
      .map((p) => ({ p, km: haversineKm(currentPoint!, coords(p)!) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 2)
      .forEach(({ p }) => placeIds.add(p.id));
  }
  if (!current && !req.journey) includeTopic = true;

  // Book titles for the citation list and for the facts of books other than Wafa al-Wafa.
  const sources = await db.from("sources").select("id, title_ar, author_ar, title_en, author_en");
  // Only the citation titles depend on it: answer anyway, with the generic book name.
  if (sources.error) console.error("guide sources lookup failed", sources.error.message);
  const pageClaims = allClaims.filter((c) =>
    c.place_id ? placeIds.has(c.place_id) : includeTopic && c.topic === NULL_PLACE_TOPIC
  );
  // The question can be about anything on the platform, whatever page it is
  // asked from: the places it names, and the claims that match its words. A
  // follow-up ("and how do I get there?") is about the place named just before.
  const question = req.question ?? "";
  let mentioned = mentionedPlaces(question, all);
  if (!mentioned.length && !current && req.previous) mentioned = mentionedPlaces(req.previous, all);
  const inPage = new Set(pageClaims.map((c) => c.id));
  const extraClaims = question
    ? rankClaims(question, allClaims.filter((c) => !inPage.has(c.id)), {
        limit: mentioned.length ? 24 : 14,
        placeIds: new Set(mentioned.map((p) => p.id)),
        placeOf: (c) => c.place_id,
        extraText: lang === "ur" ? (c) => claimText(c, "ur") : undefined,
      })
    : [];
  const sourceById = new Map((sources.data ?? []).map((s) => [s.id, s]));

  const citations = new Map<number, CitationInfo>();
  const factLine = (c: GuideClaim) => {
    const claimPlace = c.place_id ? byId.get(c.place_id) : undefined;
    const placeName = c.place_id ? (claimPlace ? nameOf(claimPlace) : "") : t.mosque;
    const wafa = WAFA_SOURCE_IDS.includes(c.source_id);
    const src = sourceById.get(c.source_id);
    const st = src ? sourceTexts(src, lang) : null;
    // Arabic and Urdu pages label Wafa al-Wafa themselves; English pages show its English title.
    const title = (lang === "en" ? st?.title : wafa ? null : st?.title)?.trim();
    const author = st?.author?.trim() || null;
    citations.set(c.id, {
      id: c.id,
      place: placeName,
      vol: c.vol,
      page: c.page,
      samarrai: c.samarrai_ref,
      hadith: c.hadith_ref,
      grading: c.grading,
      quote: c.quote_ar,
      ...(title ? { source: { title, author } } : {}),
    });
    // The model is told which book a fact comes from when it isn't Wafa
    // al-Wafa (the prompt names Wafa as the default).
    const bookTitle = (lang === "en" && src?.title_en) || src?.title_ar;
    const bookAuthor = (lang === "en" && src?.author_en) || src?.author_ar;
    const book = !wafa && bookTitle ? `«${bookTitle}»${bookAuthor ? ` (${bookAuthor})` : ""}` : "";
    const extra = [
      book ? t.book(book, c.page) : "",
      c.hadith_ref ? t.hadith(c.hadith_ref, c.grading) : "",
      t.level(c.content_level),
      c.kind === "humane" ? t.humane : c.kind === "virtue" ? t.virtue : "",
    ].filter(Boolean);
    const ur = lang === "ur" ? claimText(c, "ur") : null;
    const tr = ur ? ` | UR: ${ur}` : lang !== "ur" && c.en_reviewed && c.text_en ? ` | EN: ${c.text_en}` : "";
    return `[C${c.id}] (${placeName}) ${c.text_ar}${tr} — ${extra.join(t.factJoin)}`;
  };
  const factLines = pageClaims.map(factLine);
  const extraLines = extraClaims.map(factLine);

  // Practical facts, computed.
  const legLine = (from: LatLng, to: LatLng): string => {
    const km = haversineKm(from, to);
    return t.leg(formatDistance(km, lang), walkMinutes(km), driveMinutes(km));
  };
  const lines: string[] = [];
  if (journeyLine) lines.push(journeyLine);
  if (currentTitle) lines.push(t.here(currentTitle));
  if (nextStop) {
    lines.push(t.nextStop(nextStop.title, nextStop.point && currentPoint ? legLine(currentPoint, nextStop.point) : null));
  } else if (req.journey && req.stop) {
    lines.push(t.lastStop);
  }
  if (req.location) {
    if (currentPoint) lines.push(t.fromVisitor(currentTitle, legLine(req.location, currentPoint)));
    const near = all
      .filter((p) => coords(p))
      .map((p) => ({ p, km: haversineKm(req.location!, coords(p)!) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 3)
      .map(({ p, km }) => t.nearVisitorItem(nameOf(p), formatDistance(km, lang), walkMinutes(km)));
    if (near.length) lines.push(t.nearVisitor(near));
  } else if (currentPoint) {
    const near = all
      .filter((p) => p.id !== current?.id && coords(p))
      .map((p) => ({ p, km: haversineKm(currentPoint!, coords(p)!) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 3)
      .map(({ p, km }) => t.nearHereItem(nameOf(p), formatDistance(km, lang), walkMinutes(km), driveMinutes(km)));
    if (near.length) lines.push(t.nearHere(near));
  }
  const others = mentioned.filter((p) => p.id !== current?.id).slice(0, 3);
  for (const p of [...(current ? [current] : []), ...others]) {
    const pt = texts.get(p.id)!;
    const at = coords(p);
    if (p !== current && at) {
      if (req.location) lines.push(t.fromVisitor(pt.name, legLine(req.location, at)));
      lines.push(`${pt.name} — ${t.fromMosque(legLine(PROPHETS_MOSQUE, at))}`);
      if (currentPoint) lines.push(`${pt.name} — ${t.nearHere([legLine(currentPoint, at)])}`);
    }
    lines.push(t.opening(pt.name, describeOpening(p.opening_hours, pt.openStatus, t)));
    lines.push(t.access(pt.name, describeAccess(p, t)));
    const transport = pt.transport.map(t.transportItem);
    if (transport.length) lines.push(t.transport(pt.name, transport));
    const best = stripVerify(pt.bestTime);
    if (best) lines.push(t.bestTime(best));
  }
  if (currentPoint) lines.push(t.fromMosque(formatDistance(haversineKm(PROPHETS_MOSQUE, currentPoint), lang)));
  // Every place, on every page, so "where should I start?" and "what is near
  // the mosque?" always have an answer; and the journeys on offer.
  {
    const items = all
      .filter((p) => coords(p))
      .map((p) => ({ p, km: haversineKm(PROPHETS_MOSQUE, coords(p)!) }))
      .sort((a, b) => a.km - b.km)
      .map(({ p, km }) => `${nameOf(p)} (${formatDistance(km, lang)})`);
    if (items.length) lines.push(t.allPlaces(items));
    const offered = lang === "ur" ? [] : journeys;
    if (offered.length) {
      lines.push(t.journeys(offered.map((j) => `«${(lang === "en" && j.title_en) || j.title_ar}» (${j.stops})`)));
    }
  }

  const where = req.journey ? `${req.journey}#${req.stop ?? 0}` : req.place ?? "general";
  return {
    // English and Urdu pages are tagged so the logs show guide use per language.
    label: lang === "ar" ? where : `${lang}:${where}`,
    factsBlock: factLines.length ? factLines.join("\n") : t.noFacts,
    // The matching facts change with the question, so they travel with the
    // practical block, after the cached part of the prompt.
    practicalBlock: lines.join("\n") + (extraLines.length ? `\n\n${t.moreFacts}\n${extraLines.join("\n")}` : ""),
    claims: citations,
    places: mentioned.slice(0, 3).flatMap((p) => {
      const at = coords(p);
      return at ? [{ slug: p.slug, name: nameOf(p), ...at }] : [];
    }),
  };
}
