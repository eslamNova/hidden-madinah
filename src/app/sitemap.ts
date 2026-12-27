import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";
import { getPublishedArticles } from "@/lib/articles";
import { SOURCES_UPDATED_ISO, siteUrl } from "@/lib/constants";
import { LANGS, localizeHref, type Lang } from "@/lib/i18n";
import { hasUrduJourney } from "@/lib/i18n-content";
import { hasEnglishVersion } from "@/lib/journey-view";
import {
  getPublishedJourneys,
  getPublishedPlaces,
  getRoutesWithStops,
  getVerifiedClaimDates,
  type PlaceWithMedia,
} from "@/lib/queries";
import { placeImageUrls } from "@/lib/structured-data";
import { kidsBooks } from "@/lib/kids";
import { nabawiSlides, tourVideos, toTourSlides } from "@/lib/tour";

type Entry = MetadataRoute.Sitemap[number];
type Freq = NonNullable<Entry["changeFrequency"]>;
type Extras = Pick<Entry, "images" | "videos">;

/**
 * Every public page in each language: the Arabic URL and its /en and /ur
 * twins, each listing the others (and Arabic as x-default) as hreflang
 * alternates. A journey without a complete English (or Urdu) version has no
 * indexable twin in that language (the page is noindex and canonicalises to
 * the Arabic), so it is left out there; so is an article without an English
 * title and body (articles have no Urdu yet, so the Urdu blog is left out).
 *
 * lastModified is the newest date the page's content carries: a place's
 * last_updated or the approval of one of its verified claims (they appear on
 * its page «من وفاء الوفاء»), a journey's newest cited claim, the stories'
 * newest approved story, an article's updated_at. Place pages list their
 * photos; the photo-tour pages (video pages) list their videos.
 *
 * Next writes these values into the XML as they are, so every string here is
 * escaped (xml()).
 */

const xml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** The newest of some ISO dates (undefined when there are none). */
function latest(...dates: (string | null | undefined)[]): string | undefined {
  const times = dates.flatMap((d) => (d && Number.isFinite(Date.parse(d)) ? [Date.parse(d)] : []));
  return times.length ? new Date(Math.max(...times)).toISOString() : undefined;
}

/** One value per language. */
const everyLang = <T,>(make: (lang: Lang) => T) => Object.fromEntries(LANGS.map((l) => [l, make(l)])) as Record<Lang, T>;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const abs = (path: string) => (/^https?:\/\//.test(path) ? path : `${base}${path}`);
  const [places, placesEn, placesUr, routes, journeys, { articles }, claimDates, tourAr, tourEn, tourUr] = await Promise.all([
    getPublishedPlaces("ar"),
    getPublishedPlaces("en"),
    getPublishedPlaces("ur"),
    getRoutesWithStops("ar"),
    getPublishedJourneys("ar"),
    getPublishedArticles("ar"),
    getVerifiedClaimDates(),
    getTranslations({ locale: "ar", namespace: "tour" }),
    getTranslations({ locale: "en", namespace: "tour" }),
    getTranslations({ locale: "ur", namespace: "tour" }),
  ]);

  // ── Dates ────────────────────────────────────────────────────────────────
  const claimDate = new Map(claimDates.map((c) => [c.id, c.date]));
  const placeClaimDates = new Map<string, string[]>();
  for (const c of claimDates) if (c.placeId) placeClaimDates.set(c.placeId, [...(placeClaimDates.get(c.placeId) ?? []), c.date]);
  const placeDate = (p: PlaceWithMedia) => latest(p.last_updated, ...(placeClaimDates.get(p.id) ?? []));
  const placesDate = latest(...places.map(placeDate));
  const journeyDate = (j: (typeof journeys)[number]) =>
    latest(j.created_at, ...j.stops.flatMap((s) => (s.claim_ids ?? []).map((id) => claimDate.get(id))));
  const storiesDate = latest(...claimDates.filter((c) => c.kind === "humane").map((c) => c.date));

  // ── Media ────────────────────────────────────────────────────────────────
  const placeImages = (p: PlaceWithMedia): string[] => placeImageUrls(p.media, 20).map(xml);
  const placesIn: Record<Lang, PlaceWithMedia[]> = { ar: places, en: placesEn, ur: placesUr };
  const bySlug = everyLang((l) => new Map(placesIn[l].map((p) => [p.slug, p])));
  const translators: Record<Lang, typeof tourAr> = { ar: tourAr, en: tourEn, ur: tourUr };
  const videosOf = (lang: Lang, slides: ReturnType<typeof toTourSlides>, fallback: string): Extras =>
    ({
      videos: tourVideos(slides, (name, n) => translators[lang]("videoName", { name, n }), fallback).map((v) => ({
        title: xml(v.name),
        description: xml(v.description),
        thumbnail_loc: xml(abs(v.thumbnailUrl)),
        content_loc: xml(abs(v.contentUrl)),
        ...(v.durationSeconds ? { duration: v.durationSeconds } : {}),
      })),
    });
  const siteTourSlides = (lang: Lang) => [
    ...nabawiSlides(translators[lang]("nabawiName"), translators[lang]("nabawiSummary")),
    ...toTourSlides(placesIn[lang], lang),
  ];

  // ── Entries ──────────────────────────────────────────────────────────────
  const page = (
    path: string,
    changeFrequency: Freq,
    priority: number,
    lastModified?: string,
    extras?: Partial<Record<Lang, Extras>>,
    langs: readonly Lang[] = LANGS
  ): MetadataRoute.Sitemap => {
    const url = (l: Lang) => (l === "ar" ? (path === "/" ? base : `${base}${path}`) : `${base}${localizeHref(path, l)}`);
    const dated = lastModified ? { lastModified } : {};
    // A page in Arabic only has no alternates to list.
    const alternates =
      langs.length > 1
        ? { alternates: { languages: { ...Object.fromEntries(langs.map((l) => [l, url(l)])), "x-default": url("ar") } } }
        : {};
    return langs.map((l) => ({ url: url(l), ...dated, changeFrequency, priority, ...alternates, ...extras?.[l] }));
  };
  const placePath = (slug: string) => `/places/${encodeURIComponent(slug)}`;

  return [
    ...page("/", "weekly", 1, placesDate),
    ...page("/places", "weekly", 0.9, placesDate),
    ...page("/journeys", "weekly", 0.8, latest(...journeys.map(journeyDate))),
    ...page("/stories", "weekly", 0.7, storiesDate),
    ...page("/blog", "weekly", 0.7, latest(...articles.map((a) => a.updatedAt)), undefined, ["ar", "en"]),
    ...page("/plan", "monthly", 0.7),
    ...page("/map", "monthly", 0.6, placesDate),
    ...page("/routes", "monthly", 0.7),
    ...page(
      "/tour",
      "monthly",
      0.6,
      latest(...places.map((p) => p.last_updated)),
      everyLang((l) => videosOf(l, siteTourSlides(l), translators[l]("metaDescription")))
    ),
    ...page("/sources", "yearly", 0.4, SOURCES_UPDATED_ISO),
    ...page("/privacy", "yearly", 0.2),
    ...places.flatMap((p) => {
      const images = placeImages(p);
      return page(placePath(p.slug), "weekly", 0.8, placeDate(p), images.length ? everyLang(() => ({ images })) : undefined);
    }),
    // A place's photo tour is a page only when the place has media.
    ...places
      .filter((p) => p.media.length > 0)
      .flatMap((p) => {
        const fallback = (lang: Lang, place: PlaceWithMedia) =>
          translators[lang]("placeMetaDescription", { name: place.name_ar, count: toTourSlides([place], "ar").length });
        return page(
          `${placePath(p.slug)}/tour`,
          "monthly",
          0.5,
          p.last_updated,
          everyLang((l) => {
            const place = bySlug[l].get(p.slug) ?? p;
            return videosOf(l, toTourSlides([place], l), fallback(l, place));
          })
        );
      }),
    ...journeys.flatMap((j) =>
      page(`/journeys/${encodeURIComponent(j.slug)}`, "monthly", 0.7, journeyDate(j), undefined, [
        "ar",
        ...(hasEnglishVersion(j) ? (["en"] as const) : []),
        ...(hasUrduJourney(j) ? (["ur"] as const) : []),
      ])
    ),
    ...(kidsBooks().length ? page("/kids", "monthly", 0.6, undefined, undefined, ["ar"]) : []),
    ...kidsBooks().flatMap((b) => page(`/kids/${b.slug}`, "monthly", 0.6, undefined, undefined, ["ar"])),
    ...routes.flatMap((r) =>
      page(`/routes/${encodeURIComponent(r.slug)}`, "monthly", 0.6, latest(...r.stops.map((s) => s.last_updated)))
    ),
    ...articles.flatMap((a) => page(`/blog/${a.slug}`, "monthly", 0.6, a.updatedAt, undefined, a.hasEnglish ? ["ar", "en"] : ["ar"])),
  ];
}
