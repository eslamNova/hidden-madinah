import { createClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/lib/database.types";
import type { Lang } from "@/lib/i18n";
import { WAFA_SOURCE_IDS } from "@/lib/constants";
import { claimText, localizeJourney, localizePlace, localizeQuiz, localizeRoute, localizeStop } from "@/lib/i18n-content";

/**
 * Every public query takes the page's language (default Arabic). English rows
 * come back in the same shape with English in the display columns — see
 * src/lib/i18n-content.ts.
 *
 * Cookie-less anon client for public reads (safe during SSG/ISR where
 * next/headers is unavailable). RLS restricts anon to published content.
 */
const publicClient = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

export type PlaceRow = Tables<"places">;
export type MediaRow = Tables<"media">;
export type RouteRow = Tables<"routes">;
export type PlaceWithMedia = PlaceRow & { media: MediaRow[] };
export type RouteWithStops = RouteRow & { stops: PlaceWithMedia[] };

function sortMedia<T extends { media: MediaRow[] | null }>(place: T): T & { media: MediaRow[] } {
  return {
    ...place,
    media: [...(place.media ?? [])].sort((a, b) => a.sort_order - b.sort_order),
  };
}

export async function getPublishedPlaces(lang: Lang = "ar"): Promise<PlaceWithMedia[]> {
  const { data, error } = await publicClient
    .from("places")
    .select("*, media(*)")
    .eq("is_published", true)
    .order("featured", { ascending: false })
    .order("distance_from_prophets_mosque_km", { ascending: true, nullsFirst: false });
  if (error) throw error;
  return (data ?? []).map((p) => localizePlace(sortMedia(p), lang));
}

export async function getFeaturedPlaces(limit = 4, lang: Lang = "ar"): Promise<PlaceWithMedia[]> {
  const { data, error } = await publicClient
    .from("places")
    .select("*, media(*)")
    .eq("is_published", true)
    .eq("featured", true)
    .order("distance_from_prophets_mosque_km", { ascending: true, nullsFirst: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((p) => localizePlace(sortMedia(p), lang));
}

export async function getPlaceBySlug(slug: string, lang: Lang = "ar"): Promise<PlaceWithMedia | null> {
  const { data, error } = await publicClient
    .from("places")
    .select("*, media(*)")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();
  if (error) throw error;
  return data ? localizePlace(sortMedia(data), lang) : null;
}

export async function getPublishedSlugs(): Promise<string[]> {
  const { data, error } = await publicClient
    .from("places")
    .select("slug")
    .eq("is_published", true);
  if (error) throw error;
  return (data ?? []).map((r) => r.slug);
}

/** Published places among the given slugs, in the order the slugs are listed. */
export async function getPlacesBySlugs(slugs: string[], lang: Lang = "ar"): Promise<PlaceWithMedia[]> {
  if (slugs.length === 0) return [];
  const { data, error } = await publicClient
    .from("places")
    .select("*, media(*)")
    .eq("is_published", true)
    .in("slug", slugs);
  if (error) throw error;
  const bySlug = new Map((data ?? []).map((p) => [p.slug, localizePlace(sortMedia(p), lang)]));
  return slugs.flatMap((s) => {
    const p = bySlug.get(s);
    return p ? [p] : [];
  });
}

export async function getRoutes(lang: Lang = "ar"): Promise<RouteRow[]> {
  const { data, error } = await publicClient.from("routes").select("*").order("title_ar");
  if (error) throw error;
  return (data ?? []).map((r) => localizeRoute(r, lang));
}

/**
 * All routes with their stops in ONE round trip — used by the home and routes
 * pages, which previously issued a query per route.
 */
export async function getRoutesWithStops(lang: Lang = "ar"): Promise<RouteWithStops[]> {
  const { data, error } = await publicClient
    .from("routes")
    .select("*, route_places(sort_order, places(*, media(*)))")
    .order("title_ar");
  if (error) throw error;
  return (data ?? []).map(({ route_places, ...route }) => ({
    ...localizeRoute(route, lang),
    stops: (route_places ?? [])
      .sort((a, b) => a.sort_order - b.sort_order)
      .flatMap((rp) => (rp.places && rp.places.is_published ? [localizePlace(sortMedia(rp.places), lang)] : [])),
  }));
}

export async function getRouteWithStops(slug: string, lang: Lang = "ar"): Promise<RouteWithStops | null> {
  const { data, error } = await publicClient
    .from("routes")
    .select("*, route_places(sort_order, places(*, media(*)))")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { route_places, ...route } = data;
  const stops = (route_places ?? [])
    .sort((a, b) => a.sort_order - b.sort_order)
    .flatMap((rp) => (rp.places && rp.places.is_published ? [localizePlace(sortMedia(rp.places), lang)] : []));
  return { ...localizeRoute(route, lang), stops };
}

/** Old /routes/<uuid> links redirect: id → slug (null when the id is unknown). */
export async function getRouteSlugById(id: string): Promise<string | null> {
  const { data, error } = await publicClient
    .from("routes")
    .select("slug")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data?.slug ?? null;
}

export async function getRouteSlugs(): Promise<string[]> {
  const { data, error } = await publicClient.from("routes").select("slug");
  if (error) throw error;
  return (data ?? []).map((r) => r.slug);
}

// ── Journeys ────────────────────────────────────────────────────────────────

export type JourneyRow = Tables<"journeys">;
export type JourneyStopRow = Tables<"journey_stops">;
/** Visitors' column grant on claims (migration 008) — reviewer_note is internal. */
const PUBLIC_CLAIM_COLUMNS =
  "id, place_id, topic, text_ar, text_en, en_reviewed, source_id, vol, page, quote_ar, hadith_ref, grading, samarrai_ref, needs_samarrai_check, content_level, kind, themes, status, reviewed_at, created_at";
export type ClaimRow = Omit<Tables<"claims">, "reviewer_note">;
export type JourneyStopFull = JourneyStopRow & { place: PlaceWithMedia | null };
export type JourneyFull = JourneyRow & {
  stops: JourneyStopFull[];
  quiz: Tables<"quiz_items">[];
  claims: Map<number, ClaimRow>;
};

type SupabaseLike = typeof publicClient;

/**
 * Journeys tolerate a missing table (fresh environments before migration 006)
 * so the build never fails on them; every other error still throws.
 */
const isMissingTable = (err: { code?: string; message?: string } | null) =>
  !!err && (err.code === "42P01" || err.code === "PGRST205" || /does not exist|Could not find the table/i.test(err.message ?? ""));

export async function getPublishedJourneys(lang: Lang = "ar"): Promise<(JourneyRow & { stops: JourneyStopFull[] })[]> {
  const { data, error } = await publicClient
    .from("journeys")
    .select("*, journey_stops(*, places(*, media(*)))")
    .eq("is_published", true)
    .order("sort_order");
  if (isMissingTable(error)) return [];
  if (error) throw error;
  return (data ?? [])
    .map(({ journey_stops, ...j }) => ({
      ...localizeJourney(j, lang),
      stops: [...(journey_stops ?? [])]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map(({ places, ...s }) => {
          const place = places && places.is_published ? localizePlace(sortMedia(places), lang) : null;
          return { ...localizeStop(s, lang, place?.name_ar, j.slug), place };
        }),
    }))
    // RLS hides unreviewed stops; a journey with none visible isn't ready.
    .filter((j) => j.stops.length > 0);
}

export async function getJourneySlugs(): Promise<string[]> {
  const { data, error } = await publicClient.from("journeys").select("slug").eq("is_published", true);
  if (isMissingTable(error)) return [];
  if (error) throw error;
  return (data ?? []).map((r) => r.slug);
}

/**
 * One journey with stops, places, quiz and every claim its stops cite.
 * English: quiz items without a complete English version are dropped, and
 * claims carry their reviewed English in text_ar (else the Arabic stays).
 */
export async function getJourney(
  slug: string,
  { client = publicClient, lang = "ar" }: { client?: SupabaseLike; lang?: Lang } = {}
): Promise<JourneyFull | null> {
  const { data, error } = await client
    .from("journeys")
    .select("*, journey_stops(*, places(*, media(*))), quiz_items(*)")
    .eq("slug", slug)
    .maybeSingle();
  if (isMissingTable(error)) return null;
  if (error) throw error;
  if (!data) return null;
  const { journey_stops, quiz_items, ...journey } = data;
  const stops = [...(journey_stops ?? [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ places, ...s }) => {
      const place = places ? localizePlace(sortMedia(places), lang) : null;
      return { ...localizeStop(s, lang, place?.name_ar, journey.slug), place };
    });
  // Stop citations plus quiz explanations (a quiz may explain with a claim
  // whose stop is hidden from this reader).
  const ids = [
    ...new Set([
      ...stops.flatMap((s) => s.claim_ids ?? []),
      ...(quiz_items ?? []).flatMap((q) => (q.explanation_claim_id != null ? [q.explanation_claim_id] : [])),
    ]),
  ];
  const claims = new Map<number, ClaimRow>();
  if (ids.length) {
    const { data: rows, error: claimsErr } = await client
      .from("claims")
      .select(PUBLIC_CLAIM_COLUMNS)
      .in("id", ids)
      .in("source_id", WAFA_SOURCE_IDS); // stop citations are labelled Wafa al-Wafa
    if (claimsErr) throw claimsErr;
    // Kept as stored: toPlayerJourney picks each claim's text in the page's language.
    for (const c of rows ?? []) claims.set(c.id, c);
  }
  return {
    ...localizeJourney(journey, lang),
    stops,
    quiz: [...(quiz_items ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .flatMap((q) => {
        const localized = localizeQuiz(q, lang);
        return localized ? [localized] : [];
      }),
    claims,
  };
}

/** The verified facts behind a storybook, with their place in the book. */
export async function getClaimSources(ids: number[]) {
  if (!ids.length) return [];
  const { data, error } = await publicClient
    .from("claims")
    .select("id, text_ar, vol, page, hadith_ref, grading, sources(title_ar)")
    .in("id", ids)
    .eq("status", "verified")
    .order("id");
  if (error) throw error;
  return data ?? [];
}

// ── Verified claims (place pages, sitemap, llms.txt) ───────────────────────

/** One verified claim as a place page shows it «من وفاء الوفاء». */
export type PlaceClaim = {
  id: number;
  /** In the page's language: English only when its translation was reviewed. */
  text: string;
  vol: number | null;
  page: number | null;
  /** al-Samarrai edition reference as stored ("ج3 ص139"). */
  samarrai: string | null;
  /** Narration reference and grading, as written in the source (Arabic). */
  hadith: string | null;
  grading: string | null;
};

const PLACE_CLAIM_COLUMNS = "id, place_id, text_ar, text_en, en_reviewed, vol, page, samarrai_ref, hadith_ref, grading";

type PlaceClaimRow = Pick<ClaimRow, "id" | "place_id" | "text_ar" | "text_en" | "en_reviewed" | "vol" | "page" | "samarrai_ref" | "hadith_ref" | "grading">;

function toPlaceClaims(rows: PlaceClaimRow[], lang: Lang): PlaceClaim[] {
  return rows.flatMap((c) => {
    // English pages show only claims whose English was reviewed.
    const text = claimText(c, lang);
    if (!text) return [];
    return [
      {
        id: c.id,
        text,
        vol: c.vol,
        page: c.page,
        samarrai: c.samarrai_ref?.trim() || null,
        hadith: c.hadith_ref?.trim() || null,
        grading: c.grading?.trim() || null,
      },
    ];
  });
}

/**
 * A place's verified claims in book order (volume, page). RLS returns only
 * verified claims to the anon client; the filter is repeated here so the
 * page never depends on the policy alone.
 */
export async function getPlaceClaims(placeId: string, lang: Lang = "ar"): Promise<PlaceClaim[]> {
  const { data, error } = await publicClient
    .from("claims")
    .select(PLACE_CLAIM_COLUMNS)
    .eq("place_id", placeId)
    .eq("status", "verified")
    .in("source_id", WAFA_SOURCE_IDS) // the section is «من وفاء الوفاء»
    .order("vol", { ascending: true, nullsFirst: false })
    .order("page", { ascending: true, nullsFirst: false })
    .order("id", { ascending: true });
  if (isMissingTable(error)) return [];
  if (error) throw error;
  return toPlaceClaims(data ?? [], lang);
}

/** Every published place's verified claims, by place id, in book order (llms-full.txt). */
export async function getAllPlaceClaims(lang: Lang = "ar"): Promise<Map<string, PlaceClaim[]>> {
  const { data, error } = await publicClient
    .from("claims")
    .select(PLACE_CLAIM_COLUMNS)
    .eq("status", "verified")
    .in("source_id", WAFA_SOURCE_IDS)
    .not("place_id", "is", null)
    .order("vol", { ascending: true, nullsFirst: false })
    .order("page", { ascending: true, nullsFirst: false })
    .order("id", { ascending: true });
  if (isMissingTable(error)) return new Map();
  if (error) throw error;
  const byPlace = new Map<string, PlaceClaimRow[]>();
  for (const c of data ?? []) if (c.place_id) byPlace.set(c.place_id, [...(byPlace.get(c.place_id) ?? []), c]);
  return new Map([...byPlace].map(([id, rows]) => [id, toPlaceClaims(rows, lang)]));
}

/** When each verified claim was approved (else created) — the sitemap's lastModified for pages built on claims. */
export type ClaimDate = { id: number; placeId: string | null; kind: ClaimRow["kind"]; date: string };

export async function getVerifiedClaimDates(): Promise<ClaimDate[]> {
  const { data, error } = await publicClient
    .from("claims")
    .select("id, place_id, kind, reviewed_at, created_at")
    .eq("status", "verified");
  if (isMissingTable(error)) return [];
  if (error) throw error;
  return (data ?? []).map((c) => ({ id: c.id, placeId: c.place_id, kind: c.kind, date: c.reviewed_at ?? c.created_at }));
}

// ── Trip planner ────────────────────────────────────────────────────────────

/**
 * Published places with the practical fields the planner needs, plus one
 * verified, cited fact each (a human moment or virtue first, level A first,
 * then the shortest) — the planner shows sources, never generated text.
 */
export async function getPlannerPlaces(lang: Lang = "ar"): Promise<import("@/lib/planner/solver").PlannerPlace[]> {
  const { data: places, error } = await publicClient
    .from("places")
    .select("id, slug, name_ar, name_en, category, lat, lng, featured, visit_minutes, has_stairs, walking_effort")
    .eq("is_published", true);
  if (error) throw error;
  const { data: claims, error: claimsErr } = await publicClient
    .from("claims")
    .select("id, place_id, text_ar, text_en, en_reviewed, vol, page, kind, content_level")
    .eq("status", "verified")
    .in("source_id", WAFA_SOURCE_IDS) // shown with a «وفاء الوفاء» reference
    .not("place_id", "is", null);
  if (claimsErr && !isMissingTable(claimsErr)) throw claimsErr;

  const rank = (c: { kind: string; content_level: string; text_ar: string }) =>
    (c.kind === "humane" ? 0 : c.kind === "virtue" ? 1 : 2) * 10 + (c.content_level === "A" ? 0 : 5) + c.text_ar.length / 1000;
  const best = new Map<string, { text: string; vol: number | null; page: number | null; score: number }>();
  for (const c of claims ?? []) {
    if (!c.place_id) continue;
    // English pages show only claims whose English was reviewed.
    const text = claimText(c, lang);
    if (!text) continue;
    const score = rank(c);
    const prev = best.get(c.place_id);
    if (!prev || score < prev.score) best.set(c.place_id, { text, vol: c.vol, page: c.page, score });
  }

  return (places ?? [])
    .filter((p) => p.lat != null && p.lng != null)
    .map((p) => {
      const fact = best.get(p.id);
      return {
        slug: p.slug,
        name: localizePlace(p, lang).name_ar,
        category: p.category,
        lat: Number(p.lat),
        lng: Number(p.lng),
        featured: p.featured,
        visitMinutes: p.visit_minutes,
        hasStairs: p.has_stairs,
        walkingEffort: (p.walking_effort as "low" | "medium" | "high" | null) ?? null,
        fact: fact ? { text: fact.text, vol: fact.vol, page: fact.page } : null,
      };
    });
}
