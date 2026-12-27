"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { CitationInfo, NearbyPlace, PlaceLink } from "@/lib/guide/context";
import { formatDistance } from "@/lib/geo";
import { isMood, type Mood } from "@/lib/guide/prompt";
import type { Lang } from "@/lib/i18n";

/**
 * The guide conversation (أنيس): state and the streaming call to
 * /api/guide. Shared by the full chat sheet and the speech bubble, so a
 * question asked by dropping أنيس on the page continues in the chat.
 */

export type Turn = {
  role: "user" | "model";
  text: string;
  type?: string;
  citations?: CitationInfo[];
  pending?: boolean;
  stage?: "search" | "facts";
  facts?: number;
  mood?: Mood;
  /** Places the reply is about: links to their page and to directions. */
  places?: PlaceLink[];
  /** Distances from the visitor's location, computed in code. */
  nearby?: NearbyPlace[];
};

type Point = { lat: number; lng: number };
export type LocationProblem = "denied" | "unavailable" | "unsupported";

/** Further than this from every place, the visitor is evidently not in Madinah. */
const FAR_KM = 60;

/** One position fix, as a promise. */
const fix = (options: PositionOptions) =>
  new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));

/**
 * The visitor's position: a quick network fix first, then the GPS when that
 * fails (phones with network location off only answer the second one).
 */
async function locate(): Promise<Point> {
  let pos: GeolocationPosition;
  try {
    pos = await fix({ enableHighAccuracy: false, timeout: 8_000, maximumAge: 120_000 });
  } catch (err) {
    if ((err as GeolocationPositionError).code === 1) throw err; // refused: asking again won't help
    pos = await fix({ enableHighAccuracy: true, timeout: 20_000, maximumAge: 60_000 });
  }
  // ~100 m is enough for distances; no need to send an exact position.
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return { lat: round(pos.coords.latitude), lng: round(pos.coords.longitude) };
}

/** What a question is about: the page's place or journey stop, or another place. */
export type GuideTarget = { place?: string; journey?: string; stop?: number };

export type GuideChat = ReturnType<typeof useGuideChat>;

export function useGuideChat({ base, lang }: { base: GuideTarget; lang: Lang }) {
  const t = useTranslations("guide");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [location, setLocation] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<LocationProblem | null>(null);
  // Screen readers hear each finished answer once, not every fragment.
  const [announce, setAnnounce] = useState("");
  const turnsRef = useRef(turns);
  turnsRef.current = turns;
  const busyRef = useRef(false);

  // Seconds counter while an answer is on its way.
  useEffect(() => {
    if (!busy) return;
    setElapsed(0);
    const started = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(id);
  }, [busy]);

  /**
   * "Distances from my location": finds the visitor, then answers at once
   * with the nearest places. The figures are computed by the server's code, so
   * the reply is quick, free and exact; later questions use the location too.
   */
  const shareLocation = useCallback(async () => {
    if (busyRef.current) return;
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError("unsupported");
      return;
    }
    busyRef.current = true;
    setLocating(true);
    try {
      let here: Point;
      try {
        here = await locate();
      } catch (err) {
        setLocationError((err as GeolocationPositionError).code === 1 ? "denied" : "unavailable");
        return;
      }
      setLocation(here);
      const add = (turn: Partial<Turn> & { text: string }) => {
        setTurns((prev) => [...prev, { role: "user", text: t("nearbyQuestion") }, { role: "model", ...turn }]);
        setAnnounce(turn.text);
      };
      try {
        const res = await fetch("/api/guide", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ nearby: true, location: here, place: base.place, lang }),
        });
        if (!res.ok) throw new Error(String(res.status));
        const { places } = (await res.json()) as { places: NearbyPlace[] };
        const nearest = places.reduce<NearbyPlace | null>((m, p) => (!m || p.km < m.km ? p : m), null);
        if (!nearest) throw new Error("no places");
        add(
          nearest.km > FAR_KM
            ? { text: t("nearbyFar", { distance: formatDistance(Math.round(nearest.km), lang) }), mood: "careful", type: "practical" }
            : { text: t("nearbyAnswer", { name: nearest.name, distance: formatDistance(nearest.km, lang) }), nearby: places, mood: "happy", type: "practical" }
        );
      } catch {
        add({ text: t("error"), mood: "careful", type: "refuse" });
      }
    } finally {
      busyRef.current = false;
      setLocating(false);
    }
  }, [base.place, lang, t]);

  const ask = useCallback(
    async (question: string, target?: GuideTarget) => {
      const q = question.trim();
      if (!q || busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setAnnounce("");
      const history = turnsRef.current
        .filter((tn) => !tn.pending)
        .map((tn) => ({ role: tn.role, text: tn.text }));
      setTurns((prev) => [...prev, { role: "user", text: q }, { role: "model", text: "", pending: true }]);

      const update = (patch: Partial<Turn>) =>
        setTurns((prev) => {
          const next = [...prev];
          next[next.length - 1] = { ...next[next.length - 1], ...patch };
          return next;
        });

      const about = target ?? base;
      try {
        const res = await fetch("/api/guide", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            question: q,
            history,
            place: about.place,
            journey: about.journey,
            stop: about.stop,
            location: location ?? undefined,
            lang,
          }),
        });
        if (res.status === 429) {
          setAnnounce(t("busy"));
          update({ text: t("busy"), pending: false, type: "refuse", mood: "careful" });
          return;
        }
        if (!res.ok || !res.body) throw new Error(String(res.status));

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let text = "";
        let finished = false;
        const handle = (line: string) => {
          if (!line.trim()) return;
          const evt = JSON.parse(line) as
            | { t: "p"; s: "search" | "facts"; n?: number }
            | { t: "mood"; v: string }
            | { t: "d"; v: string }
            | { t: "m"; type: string; citations: CitationInfo[]; places?: PlaceLink[]; replace?: string };
          if (evt.t === "p") {
            update({ stage: evt.s, facts: evt.n });
          } else if (evt.t === "mood") {
            if (isMood(evt.v)) update({ mood: evt.v });
          } else if (evt.t === "d") {
            text += evt.v;
            update({ text });
          } else if (evt.t === "m") {
            finished = true;
            update({ text: evt.replace ?? text, type: evt.type, citations: evt.citations, places: evt.places, pending: false });
            setAnnounce((evt.replace ?? text).replace(/\s*\[C\d+\]/g, ""));
          }
        };
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          lines.forEach(handle);
        }
        buffer += decoder.decode();
        if (buffer.trim()) handle(buffer);
        // The connection ended without the final event: never leave the turn
        // spinning — keep what arrived, or say it failed.
        if (!finished) setAnnounce(text || t("error"));
        if (!finished) update({ text: text || t("error"), pending: false, type: text ? undefined : "refuse" });
      } catch {
        setAnnounce(t("error"));
        update({ text: t("error"), pending: false, type: "refuse", mood: "careful" });
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [base, lang, location, t]
  );

  const last = turns.length ? turns[turns.length - 1] : undefined;
  const lastModel = last?.role === "model" ? last : undefined;

  return {
    turns,
    busy,
    elapsed,
    ask,
    announce,
    location,
    locating,
    locationError,
    shareLocation,
    /** The latest reply (for the speech bubble). */
    lastModel,
    /** أنيس's face now: the latest reply's mood, "explain" while thinking. */
    mood: (lastModel?.mood ?? (busy ? "explain" : "neutral")) as Mood,
    /** True while words are arriving (the mouth moves). */
    talking: busy && !!lastModel?.text,
  };
}
