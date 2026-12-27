"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "@/components/i18n/Link";
import { useTranslations } from "next-intl";
import { List, Map as MapIcon, Search } from "lucide-react";
import { normalizeArabic, normalizeLatin, searchIncludes } from "@/lib/arabic";
import type { Lang } from "@/lib/i18n";
import { CATEGORY_ORDER, type PlaceCategory } from "@/lib/maps";
import { useLang } from "@/lib/use-lang";
import { PlaceCard, type PlaceCardData } from "@/components/place/PlaceCard";

export type ExplorerPlace = PlaceCardData & {
  bestTime: string | null;
  driveTimeMin: number | null;
};

type DistanceFilter = "all" | "under2" | "2to5" | "over5";
type TimeFilter = "all" | "morning" | "asr" | "evening";

// Keywords looked for in the place's best-time text, in the page's language
// (English and Urdu pages read their own best-time text).
const TIME_KEYWORDS: Record<Lang, Record<Exclude<TimeFilter, "all">, string[]>> = {
  ar: {
    morning: ["صباح"],
    asr: ["عصر", "ظهر"],
    evening: ["مغرب", "مساء", "غروب", "عشاء"],
  },
  en: {
    morning: ["morning", "sunrise", "dawn", "fajr", "duha", "forenoon"],
    asr: ["asr", "afternoon", "noon", "dhuhr", "zuhr", "midday"],
    evening: ["maghrib", "evening", "sunset", "dusk", "isha", "night"],
  },
  ur: {
    morning: ["صبح", "فجر", "اشراق", "چاشت"],
    asr: ["عصر", "ظہر", "دوپہر"],
    evening: ["مغرب", "شام", "غروب", "عشاء", "رات"],
  },
};

function matchesDistance(km: number | null, filter: DistanceFilter): boolean {
  if (filter === "all") return true;
  if (km == null) return false;
  if (filter === "under2") return km < 2;
  if (filter === "2to5") return km >= 2 && km <= 5;
  return km > 5;
}

function matchesTime(bestTime: string | null, filter: TimeFilter, lang: Lang): boolean {
  if (filter === "all") return true;
  if (!bestTime) return false;
  if (lang === "en") {
    const normalized = normalizeLatin(bestTime);
    return TIME_KEYWORDS.en[filter].some((k) => normalized.includes(k));
  }
  if (lang === "ur") return TIME_KEYWORDS.ur[filter].some((k) => bestTime.includes(k));
  const normalized = normalizeArabic(bestTime);
  return TIME_KEYWORDS.ar[filter].some((k) => normalized.includes(normalizeArabic(k)));
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`press min-h-12 rounded-full border-[1.5px] px-4 text-base font-medium transition-colors duration-150 ${
        active
          ? "border-primary bg-primary text-paper"
          : "border-ink/15 bg-surface text-ink shadow-sm"
      }`}
    >
      {children}
    </button>
  );
}

const isCategory = (c: string | null): c is PlaceCategory => CATEGORY_ORDER.includes(c as PlaceCategory);

/**
 * Client-side search + filters over the (small) published-places list.
 *
 * The first render shows every place, so the static HTML carries a card and
 * a link for each one (search engines and no-JS readers see the full list).
 * A ?category= link (the home page's category tiles) is applied right after
 * hydration — read from the URL here rather than with useSearchParams, which
 * would bail the whole list out of the server HTML.
 */
export function PlacesExplorer({ places }: { places: ExplorerPlace[] }) {
  const t = useTranslations("places");
  const lang = useLang();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PlaceCategory | "all">("all");
  const [distance, setDistance] = useState<DistanceFilter>("all");
  const [time, setTime] = useState<TimeFilter>("all");

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("category");
    if (isCategory(wanted)) setCategory(wanted);
  }, []);

  const filtered = useMemo(
    () =>
      places.filter(
        (p) =>
          (category === "all" || p.category === category) &&
          matchesDistance(p.distanceKm, distance) &&
          matchesTime(p.bestTime, time, lang) &&
          (query.trim() === "" ||
            searchIncludes(p.name_ar, query, lang) ||
            (p.summary ? searchIncludes(p.summary, query, lang) : false))
      ),
    [places, category, distance, time, query, lang]
  );

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="place-search" className="mb-2 block text-base font-semibold">
          {t("searchLabel")}
        </label>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted"
          />
          <input
            id="place-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="min-h-[52px] w-full rounded-2xl border-[1.5px] border-ink/15 bg-surface ps-12 pe-4 text-lg shadow-sm"
          />
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 text-base font-semibold">{t("filterCategory")}</legend>
        <div className="flex flex-wrap gap-2">
          <Chip active={category === "all"} onClick={() => setCategory("all")}>
            {t("all")}
          </Chip>
          {CATEGORY_ORDER.filter((c) => c !== "other").map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
              {t(`categoryPlural.${c}`)}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-base font-semibold">{t("filterDistance")}</legend>
        <div className="flex flex-wrap gap-2">
          <Chip active={distance === "all"} onClick={() => setDistance("all")}>
            {t("all")}
          </Chip>
          <Chip active={distance === "under2"} onClick={() => setDistance("under2")}>
            {t("distanceUnder2")}
          </Chip>
          <Chip active={distance === "2to5"} onClick={() => setDistance("2to5")}>
            {t("distance2to5")}
          </Chip>
          <Chip active={distance === "over5"} onClick={() => setDistance("over5")}>
            {t("distanceOver5")}
          </Chip>
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-base font-semibold">{t("filterBestTime")}</legend>
        <div className="flex flex-wrap gap-2">
          <Chip active={time === "all"} onClick={() => setTime("all")}>
            {t("all")}
          </Chip>
          <Chip active={time === "morning"} onClick={() => setTime("morning")}>
            {t("timeMorning")}
          </Chip>
          <Chip active={time === "asr"} onClick={() => setTime("asr")}>
            {t("timeAsr")}
          </Chip>
          <Chip active={time === "evening"} onClick={() => setTime("evening")}>
            {t("timeEvening")}
          </Chip>
        </div>
      </fieldset>

      <div className="flex items-center justify-between gap-4">
        <p aria-live="polite" className="text-base text-muted">
          {t("count", { count: filtered.length })}
        </p>
        <div className="flex overflow-hidden rounded-2xl border-[1.5px] border-ink/15 shadow-sm">
          <span className="flex min-h-12 items-center gap-1.5 bg-primary px-4 font-medium text-paper">
            <List aria-hidden="true" className="h-5 w-5" />
            {t("listView")}
          </span>
          <Link
            href="/map"
            className="flex min-h-12 items-center gap-1.5 bg-surface px-4 font-medium text-ink"
          >
            <MapIcon aria-hidden="true" className="h-5 w-5" />
            {t("mapView")}
          </Link>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card-elevated p-8 text-center">
          <p className="text-lg">{t("empty")}</p>
          <p className="mt-1 text-muted">{t("emptyHint")}</p>
        </div>
      ) : (
        <>
          <h2 className="sr-only">{t("results")}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {filtered.map((p) => (
              <li key={p.slug}>
                <PlaceCard place={p} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}