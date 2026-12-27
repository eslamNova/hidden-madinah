"use client";

import { useEffect, useState } from "react";
import Link from "@/components/i18n/Link";
import { useTranslations } from "next-intl";
import { CheckCircle2, Circle, LoaderCircle, LocateFixed, MapPin, QrCode, Share2 } from "lucide-react";
import { formatDistance, haversineKm } from "@/lib/geo";
import { INTL_LOCALE } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { addVisit, byRecency, lastAt, readAllJourneyProgress, readVisits, VISITS_EVENT, type JourneyProgress, type Visit } from "@/lib/visits";

/** Within this of a place, the visitor is there (large sites are measured from their middle). */
const ARRIVED_KM = 0.25;

/**
 * "My journey in Madinah": what this device has visited and completed. Reads
 * localStorage only; the page itself is static and identical for everyone.
 * Visits and stop progress are shared by both languages (same places).
 */
export function MyJourney({
  places,
  journeys,
}: {
  places: { slug: string; name: string; lat: number | null; lng: number | null }[];
  journeys: { slug: string; title: string; stops: number; stopTitles: string[]; placeSlugs: string[] }[];
}) {
  const t = useTranslations("journey");
  const tGuide = useTranslations("guide");
  const lang = useLang();
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [progress, setProgress] = useState<Record<string, JourneyProgress>>({});
  const [shared, setShared] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const sync = () => {
      setVisits(readVisits());
      setProgress(readAllJourneyProgress());
    };
    sync();
    window.addEventListener(VISITS_EVENT, sync);
    return () => window.removeEventListener(VISITS_EVENT, sync);
  }, []);

  // "I'm somewhere new": the nearest place, worked out on the device, becomes the last visited.
  const updatePlace = () => {
    if (locating) return;
    setNotice("");
    if (!navigator.geolocation) return setNotice(tGuide("locationProblem.unsupported"));
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const near = places
          .flatMap((p) => (p.lat != null && p.lng != null ? [{ ...p, km: haversineKm(here, { lat: p.lat, lng: p.lng }) }] : []))
          .sort((a, b) => a.km - b.km)[0];
        if (!near) return;
        if (near.km <= ARRIVED_KM) {
          addVisit(near.slug, "gps");
          setNotice(t("updateFound", { name: near.name }));
        } else {
          setNotice(t("updateNear", { name: near.name, distance: formatDistance(near.km, lang) }));
        }
      },
      (err) => {
        setLocating(false);
        setNotice(tGuide(err.code === 1 ? "locationProblem.denied" : "locationProblem.unavailable"));
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 15_000 }
    );
  };

  if (visits === null) return null;
  const nameOf = new Map(places.map((p) => [p.slug, p.name]));
  const trail = byRecency(visits).filter((v) => nameOf.has(v.slug));
  const when = (v: Visit) =>
    new Intl.DateTimeFormat(INTL_LOCALE[lang], { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(lastAt(v));
  const visited = new Set(visits.map((v) => v.slug));
  const count = places.filter((p) => visited.has(p.slug)).length;

  const share = async () => {
    const text = t("shareVisits", { count });
    // The home page in the visitor's language.
    const url = lang === "ar" ? window.location.origin : `${window.location.origin}/${lang}`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else await navigator.clipboard.writeText(`${text} ${url}`);
      setShared(true);
    } catch {
      // dismissed
    }
  };

  return (
    <div className="space-y-8">
      <section className="space-y-3 rounded-3xl bg-primary p-6 text-paper">
        <p className="text-5xl font-bold ltr-nums">
          {count}
          <span className="text-2xl opacity-80"> / {places.length}</span>
        </p>
        <p className="text-lg">{t("visitedSummary", { count, total: places.length })}</p>
        {count > 0 && (
          <button type="button" onClick={share} className="flex min-h-12 items-center gap-2 rounded-2xl bg-paper/15 px-5 font-semibold">
            <Share2 aria-hidden="true" className="h-5 w-5" />
            {shared ? t("shared") : t("share")}
          </button>
        )}
      </section>

      <section className="space-y-4 rounded-3xl border-[1.5px] border-accent/60 bg-surface p-5">
        {trail[0] && (
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-base font-semibold text-muted">
              <MapPin aria-hidden="true" className="h-5 w-5 text-accent" />
              {t("lastVisited")}
            </h2>
            <p className="text-2xl font-bold">
              <Link href={`/places/${trail[0].slug}`}>{nameOf.get(trail[0].slug)}</Link>
            </p>
            <p className="text-muted">{t("lastVisitedAt", { when: when(trail[0]) })}</p>
          </div>
        )}
        <button
          type="button"
          onClick={updatePlace}
          aria-disabled={locating || undefined}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-lg font-semibold text-paper"
        >
          {locating ? <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" /> : <LocateFixed aria-hidden="true" className="h-5 w-5" />}
          {locating ? tGuide("locating") : t("updatePlace")}
        </button>
        <p role="status" className={notice ? "font-medium" : "sr-only"}>
          {notice}
        </p>
        <p className="text-sm text-muted">{t("updatePlaceNote")}</p>
        {trail.length > 1 && (
          <div className="space-y-2 border-t border-ink/10 pt-4">
            <h3 className="font-semibold">{t("trail")}</h3>
            <ol className="space-y-3 border-s-2 border-accent/60 ps-4">
              {trail.map((v) => (
                <li key={v.slug}>
                  <Link href={`/places/${v.slug}`} className="font-semibold">
                    {nameOf.get(v.slug)}
                  </Link>
                  <span className="block text-sm text-muted">{when(v)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      {count === 0 && (
        <p className="flex items-start gap-3 rounded-2xl bg-surface p-4 leading-relaxed">
          <QrCode aria-hidden="true" className="mt-1 h-6 w-6 shrink-0" />
          {t("howToCheckIn")}
        </p>
      )}

      {journeys.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl">{t("journeysProgress")}</h2>
          <ul className="space-y-3">
            {journeys.map((j) => {
              const p = progress[j.slug];
              const reached = p?.completed ? j.stops : Math.min(p?.stop ?? 0, j.stops);
              return (
                <li key={j.slug}>
                  <Link href={`/journeys/${j.slug}`} className="block space-y-2 rounded-2xl bg-surface p-4 shadow-sm">
                    <span className="flex items-center justify-between gap-3">
                      <span className="text-lg font-semibold">{j.title}</span>
                      <span className="text-sm text-muted ltr-nums">
                        {p?.completed ? t("completed") : t("stopsDone", { n: reached, total: j.stops })}
                      </span>
                    </span>
                    <span className="block h-2 overflow-hidden rounded-full bg-ink/10">
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${(reached / j.stops) * 100}%` }} />
                    </span>
                    {p && !p.completed && reached > 0 && (
                      <span className="block text-sm text-muted">
                        {t("lastStop", { title: j.stopTitles[Math.min(p.last ?? reached, j.stops) - 1] ?? "" })}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-xl">{t("placesList")}</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {places.map((p) => (
            <li key={p.slug}>
              <Link href={`/places/${p.slug}`} className="flex min-h-12 items-center gap-3 rounded-xl bg-surface px-4">
                {visited.has(p.slug) ? (
                  <CheckCircle2 aria-label={t("visited")} className="h-5 w-5 shrink-0 text-brand" />
                ) : (
                  <Circle aria-label={t("notVisited")} className="h-5 w-5 shrink-0 text-muted" />
                )}
                <span className={visited.has(p.slug) ? "font-semibold" : ""}>{p.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-sm text-muted">{t("privacyNote")}</p>
    </div>
  );
}
