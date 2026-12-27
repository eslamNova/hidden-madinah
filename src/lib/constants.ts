import type { Lang } from "@/lib/i18n";

export const SITE_NAME = "مزارات المدينة";
export const SITE_DESCRIPTION =
  "دليل عملي لمزارات المدينة المنورة الأقل شهرة: مساجد أثرية وآبار وبساتين ومواقع تاريخية، مع المسافة من المسجد النبوي وكيفية الوصول وتكلفة المواصلات.";

export const SITE_NAME_EN = "Mazarat Madinah";
export const SITE_DESCRIPTION_EN =
  "A practical guide to the lesser-known Seerah sites of Madinah: historic mosques, wells, gardens and battlefields, with sources, distances from the Prophet's Mosque, how to get there and what it costs.";
export const SITE_DESCRIPTION_UR =
  "مدینہ منورہ کے کم معروف مقاماتِ سیرت کے لیے ایک عملی رہنما: تاریخی مساجد، کنویں، باغات اور معرکوں کے مقامات، مستند حوالوں، مسجدِ نبوی سے فاصلے، وہاں پہنچنے کے طریقے اور خرچ کے ساتھ۔";
/** Urdu keeps the Arabic name: it is the site's name (and logo), not a phrase. */
export const siteName = (lang: Lang) => (lang === "en" ? SITE_NAME_EN : SITE_NAME);
export const siteDescription = (lang: Lang) =>
  lang === "en" ? SITE_DESCRIPTION_EN : lang === "ur" ? SITE_DESCRIPTION_UR : SITE_DESCRIPTION;

/** Font size steps (px) applied on <html> via data-font-step. */
export const FONT_STEPS = [16, 18, 21] as const;
export const FONT_STEP_STORAGE_KEY = "hm-font-step";

/** Theme applied on <html> via data-theme ("light" | "dark"), persisted. */
export const THEME_STORAGE_KEY = "hm-theme";
export type Theme = "light" | "dark";

/** Analytics consent, persisted. Absent means "not asked yet". */
export const CONSENT_STORAGE_KEY = "hm-consent";
export type ConsentChoice = "granted" | "denied";

/** "My journey" check-ins and journey progress — on-device only (src/lib/visits.ts). */
export const VISITS_STORAGE_KEY = "hm-visits";

/**
 * GA4 measurement ID (G-XXXXXXXXXX). Unset in local dev and previews, which
 * keeps both the tag and the consent notice off — production traffic is the
 * only traffic worth counting, and preview hits would pollute the numbers we
 * show partners. Vercel Analytics is independent of this.
 */
export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";

/** Time-based ISR safety net; admin edits revalidate on demand. */
export const REVALIDATE_SECONDS = 86400;

/**
 * Public contact address shown on the privacy notice. Empty hides the section
 * — a legal page carries a real inbox or none at all, never a placeholder.
 */
export const CONTACT_EMAIL = "islam.a.i@outlook.com";

/** Shown on /privacy so visitors can see when the notice last changed — update both together. */
export const PRIVACY_UPDATED = "27 ديسمبر 2026";
export const PRIVACY_UPDATED_EN = "27 December 2026";
export const PRIVACY_UPDATED_UR = "27 دسمبر 2026";
export const privacyUpdated = (lang: Lang) =>
  lang === "en" ? PRIVACY_UPDATED_EN : lang === "ur" ? PRIVACY_UPDATED_UR : PRIVACY_UPDATED;

/** Shown on /sources; update with the page's wording (messages: sources.*). */
export const SOURCES_UPDATED = "27 ديسمبر 2026";
export const SOURCES_UPDATED_EN = "27 December 2026";
export const SOURCES_UPDATED_ISO = "2026-12-27";
export const SOURCES_UPDATED_UR = "27 دسمبر 2026";
export const sourcesUpdated = (lang: Lang) =>
  lang === "en" ? SOURCES_UPDATED_EN : lang === "ur" ? SOURCES_UPDATED_UR : SOURCES_UPDATED;

/**
 * The primary source, as recorded in the `sources` table (row `wafa-dki`,
 * supabase/migrations/006_knowledge.sql): the edition every claim quotes and
 * cites by printed volume and page. Used for the shared schema.org Book entry
 * and llms.txt; the visitor-facing wording lives in messages (sources.*).
 */
export const WAFA_BOOK = {
  title: { ar: "وفاء الوفاء بأخبار دار المصطفى", en: "Wafa al-Wafa bi-Akhbar Dar al-Mustafa" },
  author: { ar: "نور الدين علي بن عبد الله السمهودي", en: "Nur al-Din 'Ali ibn 'Abd Allah al-Samhudi" },
  authorDeath: { ar: "ت 911هـ", en: "d. 911 AH" },
  publisher: { ar: "دار الكتب العلمية", en: "Dar al-Kutub al-'Ilmiyya" },
  edition: { ar: "بيروت، الطبعة الأولى، 1419هـ، 4 مجلدات", en: "Beirut, 1st ed., 1419 AH, 4 vols" },
  turathId: "23695",
  url: "https://app.turath.io/book/23695",
} as const;

/**
 * Claims quoted from «وفاء الوفاء». The place page («من وفاء الوفاء»), the
 * stories page, the planner, journey stops and llms.txt label every reference
 * as Wafa al-Wafa, so they show only these claims. Claims from other books
 * (sources table, e.g. `khatir-fadail`) reach visitors through أنيس, whose
 * citations name each book.
 */
export const WAFA_SOURCE_IDS = ["wafa-dki", "wafa-samarrai"];

/** The critical edition every passage is cross-checked against (row `wafa-samarrai`). */
export const SAMARRAI_EDITION = {
  ar: "تحقيق قاسم السامرائي، مؤسسة الفرقان للتراث الإسلامي، 5 مجلدات",
  en: "ed. Qasim al-Samarrai, Al-Furqan Islamic Heritage Foundation, 5 vols",
} as const;

/**
 * The «سيرة» app cards (home closing panel, place pages) are hidden during
 * the hackathon judging; set back to true to show them again.
 */
export const SHOW_SEERAH_APP = false;

/**
 * Companion app «سيرة» (free Seerah audio journey) — recommended on place
 * pages: the visitor stands where the story happened; the app tells it whole.
 */
export const SEERAH_APP = {
  appStore:
    "https://apps.apple.com/sa/app/%D8%B3%D9%8A%D8%B1%D8%A9-%D8%A7%D9%84%D8%B3%D9%8A%D8%B1%D8%A9-%D8%A7%D9%84%D9%86%D8%A8%D9%88%D9%8A%D8%A9/id6747294522?l=ar",
  googlePlay: "https://play.google.com/store/apps/details?id=qafelah_app.qafelah_app",
} as const;

/**
 * The app's Telegram channel — new places announced first, plus photos and
 * visiting notes. Invite-style link: it stays valid if the channel is renamed.
 */
export const TELEGRAM_CHANNEL = "https://t.me/+j_RAlim-5ZE2MTJk";

/**
 * Absolute site origin, used for canonical URLs, OG images, sitemap and robots.
 * Prefers an explicit NEXT_PUBLIC_SITE_URL (custom domain), then falls back to
 * the Vercel production URL so a fresh deploy is correct without configuration.
 */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercelProduction = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProduction) return `https://${vercelProduction}`;
  return "http://localhost:3000";
}
