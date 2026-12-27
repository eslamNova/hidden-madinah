import { revalidatePath } from "next/cache";
import { localizeHref } from "@/lib/i18n";

/**
 * Refreshes every public page in both languages (and the sitemap) after an
 * admin edit. Pages live in route groups — (ar) and (en) — so a page's layout
 * tags carry the group (`/(ar)/journeys/layout`), and revalidatePath("/x",
 * "layout") no longer matches them; only the root layout tag is shared by
 * every page. The site is small and ISR regenerates on the next visit, so
 * refreshing everything is both correct and cheap.
 */
export function revalidateSite() {
  revalidatePath("/", "layout");
  // Root route handlers sit under no layout: named explicitly.
  revalidatePath("/llms.txt");
  revalidatePath("/llms-full.txt");
}

/** One exact page and its English and Urdu twins (/plan, /en/plan, /ur/plan) — for pages without dynamic segments. */
export function revalidateBoth(path: string) {
  revalidatePath(path);
  for (const lang of ["en", "ur"] as const) {
    const twin = localizeHref(path, lang);
    if (twin !== path) revalidatePath(twin);
  }
}
