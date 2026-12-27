"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, Car, CheckCircle2, Footprints, Heart, MapPinned, TriangleAlert } from "lucide-react";
import type { PlayerStop, StopSource } from "@/lib/journey-view";
import { parseSamarrai } from "@/lib/citations";
import { formatDistance } from "@/lib/geo";
import { dirOf, type Lang } from "@/lib/i18n";
import { narrationSrc } from "@/lib/narration-audio";
import { addVisit, lastAt, readVisits, VISITS_EVENT } from "@/lib/visits";
import { PlaceImage } from "@/components/place/PlaceImage";
import { AneesCard } from "@/components/anees/Anees";
import { StoryPage } from "@/components/kids/StoryPage";
import { AudioButton } from "@/components/audio/AudioButton";
import { NarrationPlayer } from "./NarrationPlayer";

/** A check-in older than this can be renewed: the visitor came back. */
const RECENT_MS = 6 * 3_600_000;

export function StopView({
  stop,
  total,
  journeySlug,
  lang,
  preview = false,
  kids,
  onKidsChange,
}: {
  stop: PlayerStop;
  total: number;
  journeySlug: string;
  lang: Lang;
  /** Reviewer preview: check-ins stay in memory, never on the device. */
  preview?: boolean;
  kids: boolean;
  onKidsChange: (kids: boolean) => void;
}) {
  const t = useTranslations("journey");
  const tc = useTranslations("common");
  const [here, setHere] = useState(false);

  useEffect(() => {
    if (preview) return;
    const sync = () => setHere(!!stop.placeSlug && readVisits().some((v) => v.slug === stop.placeSlug && Date.now() - lastAt(v) < RECENT_MS));
    sync();
    window.addEventListener(VISITS_EVENT, sync);
    return () => window.removeEventListener(VISITS_EVENT, sync);
  }, [stop.placeSlug, preview]);

  const script = kids && stop.scriptKids ? stop.scriptKids : stop.script;
  // The recorded narration of this script when one is installed (else the device's voice reads it).
  // No Urdu recordings yet: Urdu pages use the device's Urdu voice where it has one.
  const audio =
    lang === "ur" ? null : narrationSrc(journeySlug, stop.order, kids && stop.scriptKids ? "kids-ar" : lang === "en" ? "en" : "ar");
  // The human moment and the reflection read aloud: Arabic pages only.
  const momentAudio = lang === "ar" ? narrationSrc(journeySlug, stop.order, "moment-ar") : null;
  const reflectionAudio = lang === "ar" ? narrationSrc(journeySlug, stop.order, "reflection-ar") : null;
  const access = [
    stop.hasStairs === true && { key: "stairs", warn: true, text: t("hasStairs") },
    stop.hasStairs === false && { key: "nostairs", warn: false, text: t("noStairs") },
    stop.walkingEffort && { key: "effort", warn: stop.walkingEffort === "high", text: t(`effort.${stop.walkingEffort}`) },
    stop.visitMin && { key: "visit", warn: false, text: t("visitMinutes", { min: stop.visitMin }) },
  ].filter((x): x is { key: string; warn: boolean; text: string } => !!x);

  return (
    <article className="space-y-5" aria-labelledby={`stop-${stop.index}`}>
      <header className="space-y-1">
        <p className="font-semibold text-brand">{t("stopOf", { n: stop.index, total })}</p>
        {/* Focus target after every step change (JourneyPlayer). */}
        <h2 id={`stop-${stop.index}`} tabIndex={-1} data-step-heading className="text-2xl leading-snug outline-none">
          {stop.title}
        </h2>
      </header>

      {stop.cover && (
        <div
          className="overflow-hidden rounded-3xl"
          {...(stop.placeSlug
            ? { "data-anees": "place", "data-anees-place": stop.placeSlug, "data-anees-label": stop.title }
            : { "data-anees": "section", "data-anees-label": stop.title })}
        >
          <PlaceImage media={stop.cover} alt="" sizes="(min-width: 768px) 720px, 100vw" className="aspect-[16/10] w-full object-cover" />
        </div>
      )}

      {script && <NarrationPlayer text={script} lang={lang} src={audio} />}

      {(stop.scriptKids || stop.kidsPages.length > 0) && (
        <label className="flex min-h-11 items-center gap-3 font-medium">
          <input type="checkbox" checked={kids} onChange={(e) => onKidsChange(e.target.checked)} className="h-5 w-5" />
          {t("kidsVersion")}
        </label>
      )}

      {kids && stop.kidsPages.map((p) => <StoryPage key={p.title} page={p} headingLevel={3} />)}
      {script && !(kids && stop.kidsPages.length > 0) && (
        <p data-anees="section" data-anees-label={stop.title} className="whitespace-pre-line text-lg leading-loose">
          {script}
        </p>
      )}
      {lang !== "ar" && <p className="text-sm text-muted">{tc("translationNote")}</p>}

      {stop.humanMoment && (
        <aside
          data-anees="section"
          data-anees-label={t("humanMoment")}
          className="flex gap-3 rounded-2xl border-[1.5px] border-accent/60 bg-sand/60 p-4"
        >
          <Heart aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-accent" />
          <div className="flex-1">
            <h3 className="font-semibold">{t("humanMoment")}</h3>
            <p className="leading-relaxed">{stop.humanMoment}</p>
          </div>
          {momentAudio && <AudioButton src={momentAudio} label={t("humanMoment")} />}
        </aside>
      )}

      {stop.sources.length > 0 && (
        <details className="rounded-2xl border border-ink/10 bg-surface p-4">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
            <BookOpen aria-hidden="true" className="h-5 w-5" />
            {t("sourcesCount", { count: stop.sources.length })}
          </summary>
          <ol className="mt-3 space-y-3 text-sm">
            {stop.sources.map((s, i) => (
              <li key={s.id} className="leading-relaxed">
                <span className="font-bold ltr-nums">[{i + 1}]</span>{" "}
                {s.textLang === lang ? (
                  s.text
                ) : (
                  <span lang={s.textLang} dir={dirOf(s.textLang)}>
                    {s.text}
                  </span>
                )}
                <span className="block text-muted">
                  {t("sourceRef", { vol: s.vol ?? "?", page: s.page ?? "?" })}
                  {lang === "ar" ? (
                    <>
                      {s.samarrai && ` · ${t("samarraiRef", { ref: s.samarrai })}`}
                      {s.hadith && ` · ${s.hadith}${s.grading ? ` (${s.grading})` : ""}`}
                    </>
                  ) : (
                    <ForeignRefs source={s} />
                  )}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}

      {stop.placeSlug && (
        <button
          type="button"
          aria-disabled={here || undefined}
          onClick={() => {
            if (here) return;
            if (preview) setHere(true);
            else addVisit(stop.placeSlug!, "journey");
          }}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-[1.5px] border-primary px-5 text-lg font-semibold text-brand aria-disabled:border-transparent aria-disabled:bg-primary/10"
        >
          <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
          <span role="status">{here ? t("checkedIn") : t("checkIn")}</span>
        </button>
      )}

      {access.length > 0 && (
        <ul className="space-y-1 text-muted">
          {access.map((a) => (
            <li key={a.key} className="flex items-center gap-2">
              {a.warn && <TriangleAlert aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />}
              {a.text}
            </li>
          ))}
        </ul>
      )}

      {stop.reflection && (
        <blockquote
          data-anees="section"
          data-anees-label={t("reflect")}
          className="border-s-4 border-primary ps-4 text-lg italic leading-relaxed"
        >
          <span className="flex items-center justify-between gap-2 text-sm font-semibold not-italic text-brand">
            {t("reflect")}
            {reflectionAudio && <AudioButton src={reflectionAudio} label={t("reflect")} />}
          </span>
          {stop.reflection}
        </blockquote>
      )}

      {stop.next && (
        <section className="space-y-2 rounded-2xl bg-surface p-4 shadow-sm" aria-label={t("nextStop")}>
          <h3 className="flex items-center gap-2 font-semibold">
            <MapPinned aria-hidden="true" className="h-5 w-5" />
            {t("nextIs", { title: stop.next.title })}
          </h3>
          {stop.next.km > 0 && (
            <p className="flex flex-wrap gap-x-4 gap-y-1">
              <span className="flex items-center gap-1">
                <Footprints aria-hidden="true" className="h-4 w-4" />
                <span>{t("walkLeg", { distance: formatDistance(stop.next.km, lang), min: stop.next.walkMin })}</span>
              </span>
              <span className="flex items-center gap-1">
                <Car aria-hidden="true" className="h-4 w-4" />
                <span>{t("driveLeg", { min: stop.next.driveMin })}</span>
              </span>
            </p>
          )}
          {stop.next.km > 1.5 && <p className="text-sm text-muted">{t("taxiHint")}</p>}
        </section>
      )}

      <AneesCard journey={journeySlug} stop={stop.order} place={stop.placeSlug ?? undefined} name={stop.title} />
    </article>
  );
}

/**
 * English pages: the al-Samarrai reference in English notation when it parses,
 * and the hadith reference and grading — Arabic citations, kept as written —
 * marked as Arabic so they render and are read correctly.
 */
function ForeignRefs({ source: s }: { source: StopSource }) {
  const t = useTranslations("journey");
  const m = parseSamarrai(s.samarrai);
  return (
    <>
      {s.samarrai && (
        <>
          {" · "}
          {m ? (
            t("samarraiVolPage", m)
          ) : (
            <bdi lang="ar">{t("samarraiRef", { ref: s.samarrai })}</bdi>
          )}
        </>
      )}
      {s.hadith && (
        <>
          {" · "}
          <bdi lang="ar">
            {s.hadith}
            {s.grading ? ` (${s.grading})` : ""}
          </bdi>
        </>
      )}
    </>
  );
}
