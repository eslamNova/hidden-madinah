import alts from "../../content/i18n/media-alt.json";
import type { Lang } from "@/lib/i18n";

/**
 * What each photo shows, for visitors who can't see it: one sentence per
 * language, keyed by media id (or by URL for the static photos of the
 * Prophet's Mosque). Server only: pages pass the sentences they need.
 */
const ALTS = alts as Record<string, Partial<Record<Lang, string>> | undefined>;

export const photoAlt = (idOrUrl: string, lang: Lang): string | null => ALTS[idOrUrl]?.[lang] ?? null;
