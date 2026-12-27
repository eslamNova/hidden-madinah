/**
 * Three languages: Arabic at the site root (unchanged URLs), English under
 * /en and Urdu under /ur. Each language has its own root layout
 * (src/app/(ar), src/app/(en), src/app/(ur)), so <html lang dir> is right from
 * the first byte and pages stay static.
 */
export type Lang = "ar" | "en" | "ur";

export const LANGS: readonly Lang[] = ["ar", "en", "ur"];

/** Languages served under a path prefix (/en, /ur); Arabic is the root. */
const PREFIXED: readonly Lang[] = ["en", "ur"];

/** next-intl locale string → Lang ("ar-u-nu-latn" pins Latin digits for Arabic). */
export const langOf = (locale: string | null | undefined): Lang =>
  locale?.startsWith("en") ? "en" : locale?.startsWith("ur") ? "ur" : "ar";

/** Latin digits everywhere: the site's convention (distances, prices, .ltr-nums). */
export const INTL_LOCALE: Record<Lang, string> = { ar: "ar-u-nu-latn", en: "en", ur: "ur-u-nu-latn" };

/** Arabic and Urdu are written right to left. */
export const isRtl = (lang: Lang): boolean => lang !== "en";
export const dirOf = (lang: Lang): "rtl" | "ltr" => (isRtl(lang) ? "rtl" : "ltr");

/** Public paths that have a twin under /en and /ur (admin and API never do). */
const HAS_TWIN = /^\/(?:$|places(?:\/|$)|journeys(?:\/|$)|stories\/?$|plan\/?$|my-journey\/?$|map\/?$|routes(?:\/|$)|tour\/?$|privacy\/?$|sources\/?$|blog(?:\/|$))/;

const splitHref = (href: string): [string, string] => {
  const i = href.search(/[?#]/);
  return i === -1 ? [href, ""] : [href.slice(0, i), href.slice(i)];
};

/** The language a path is in: "/en/places" → "en", "/ur" → "ur", "/places" → "ar". */
export function pathLang(pathname: string): Lang {
  for (const l of PREFIXED) if (pathname === `/${l}` || pathname.startsWith(`/${l}/`)) return l;
  return "ar";
}

/** "/en/places/x" or "/ur/places/x" → "/places/x"; Arabic paths are returned as they are. */
export function stripLang(pathname: string): string {
  const l = pathLang(pathname);
  if (l === "ar") return pathname;
  return pathname === `/${l}` ? "/" : pathname.slice(l.length + 1);
}

/** An internal href in the given language: "/plan" → "/en/plan" for English, "/ur/plan" for Urdu. */
export function localizeHref(href: string, lang: Lang): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const [path, rest] = splitHref(href);
  const bare = stripLang(path);
  if (lang === "ar" || !HAS_TWIN.test(bare)) return bare + rest;
  return (bare === "/" ? `/${lang}` : `/${lang}${bare}`) + rest;
}

/** Whether a page has twins in the other languages (for the language switch). */
export const hasTwin = (pathname: string) => HAS_TWIN.test(stripLang(pathname));

/** hreflang alternates for a page's metadata, over the languages it exists in. */
export function languageAlternates(arPath: string, lang: Lang, langs: readonly Lang[] = LANGS) {
  return {
    canonical: localizeHref(arPath, lang),
    languages: { ...Object.fromEntries(langs.map((l) => [l, localizeHref(arPath, l)])), "x-default": arPath },
  };
}
