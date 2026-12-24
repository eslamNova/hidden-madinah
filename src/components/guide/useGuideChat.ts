"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { CitationInfo } from "@/lib/guide/context";
import { isMood, type Mood } from "@/lib/guide/prompt";
import type { Lang } from "@/lib/i18n";

/**
 * The guide conversation (قنديل): state and the streaming call to
 * /api/guide. Shared by the full chat sheet and the speech bubble, so a
 * question asked by dropping قنديل on the page continues in the chat.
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
};

/** What a question is about: the page's place or journey stop, or another place. */
export type GuideTarget = { place?: string; journey?: string; stop?: number };

export type GuideChat = ReturnType<typeof useGuideChat>;

export function useGuideChat({ base, lang }: { base: GuideTarget; lang: Lang }) {
  const t = useTranslations("guide");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(false);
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

  const shareLocation = useCallback(() => {
    setLocationError(false);
    if (!navigator.geolocation) {
      setLocationError(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // ~100 m is enough for distances; no need to send an exact position.
        const round = (n: number) => Math.round(n * 1000) / 1000;
        setLocation({ lat: round(pos.coords.latitude), lng: round(pos.coords.longitude) });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setLocationError(true);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
    );
  }, []);

  const ask = useCallback(
    async (question: string, target?: GuideTarget) => {
      const q = question.trim();
      if (!q || busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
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
            | { t: "m"; type: string; citations: CitationInfo[]; replace?: string };
          if (evt.t === "p") {
            update({ stage: evt.s, facts: evt.n });
          } else if (evt.t === "mood") {
            if (isMood(evt.v)) update({ mood: evt.v });
          } else if (evt.t === "d") {
            text += evt.v;
            update({ text });
          } else if (evt.t === "m") {
            finished = true;
            update({ text: evt.replace ?? text, type: evt.type, citations: evt.citations, pending: false });
            setAnnounce(evt.replace ?? text);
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
        if (!finished) update({ text: text || t("error"), pending: false, type: text ? undefined : "refuse" });
      } catch {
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
    /** قنديل's face now: the latest reply's mood, "explain" while thinking. */
    mood: (lastModel?.mood ?? (busy ? "explain" : "neutral")) as Mood,
    /** True while words are arriving (the mouth moves). */
    talking: busy && !!lastModel?.text,
  };
}
