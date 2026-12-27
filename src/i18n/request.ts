import { getRequestConfig } from "next-intl/server";
import { INTL_LOCALE, langOf, type Lang } from "@/lib/i18n";

// The locale comes from setRequestLocale(), called by every layout and page
// (src/app/(ar) → "ar", src/app/(en) → "en", src/app/(ur) → "ur"), so no
// request headers are read and pages stay static. Anything that doesn't set it
// (admin, API) is Arabic.
// "ar-u-nu-latn" pins Latin digits in Intl formatting: Node and browsers
// disagree on the default numbering system for "ar", which broke hydration on
// every page that renders a formatted count. Latin digits are also the site's
// existing convention (distances, prices, .ltr-nums). Urdu is pinned the same.

type Messages = Record<string, unknown>;

/** Urdu strings over the English ones: a key not translated yet shows in English, never as a raw key. */
function overlay(base: Messages, top: Messages): Messages {
  const out: Messages = { ...base };
  for (const [k, v] of Object.entries(top)) {
    const b = base[k];
    out[k] =
      v && typeof v === "object" && !Array.isArray(v) && b && typeof b === "object" && !Array.isArray(b)
        ? overlay(b as Messages, v as Messages)
        : v;
  }
  return out;
}

async function messagesFor(lang: Lang): Promise<Messages> {
  if (lang === "en") return (await import("../../messages/en.json")).default;
  if (lang === "ur") {
    const [en, ur] = await Promise.all([import("../../messages/en.json"), import("../../messages/ur.json")]);
    return overlay(en.default as Messages, ur.default as Messages);
  }
  return (await import("../../messages/ar.json")).default;
}

export default getRequestConfig(async ({ requestLocale }) => {
  const lang = langOf(await requestLocale);
  return { locale: INTL_LOCALE[lang], messages: await messagesFor(lang) };
});
