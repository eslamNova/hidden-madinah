"use client";

import { VISITS_STORAGE_KEY } from "@/lib/constants";
import type { Lang } from "@/lib/i18n";

/**
 * "My journey": the places a visitor checked in at (QR scan or a tap), and
 * journey progress. Stored ONLY on the device — no account, nothing sent to
 * a server — and every write broadcasts VISITS_EVENT so open views update.
 * Same pattern as consent.ts.
 */
export const VISITS_EVENT = "hm-visits-change";

export type Visit = {
  slug: string;
  at: number;                 // first visit
  last?: number;              // latest visit, when the visitor came back
  via: "qr" | "tap" | "journey" | "gps";
};
export type QuizAnswers = { pre?: number[]; post?: number[] };
export type JourneyProgress = {
  stop: number;               // furthest stop reached (1-based), in either language
  last?: number;              // the stop they were on last (1-based): where "continue" goes
  completed: boolean;
  pre?: number[];             // pre-quiz answers (Arabic quiz)
  post?: number[];            // post-quiz answers (Arabic quiz)
  en?: QuizAnswers;           // English quiz answers — see quizAnswers()
  familiarity?: "new" | "some" | "good";
  submitted?: boolean;        // anonymous result already sent
};
type Store = { visits: Visit[]; journeys: Record<string, JourneyProgress> };

const EMPTY: Store = { visits: [], journeys: {} };

function read(): Store {
  try {
    const raw = localStorage.getItem(VISITS_STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<Store>;
    return { visits: Array.isArray(parsed.visits) ? parsed.visits : [], journeys: parsed.journeys ?? {} };
  } catch {
    return EMPTY;
  }
}

function write(store: Store) {
  try {
    localStorage.setItem(VISITS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Storage blocked: the session still works, it just won't persist.
  }
  window.dispatchEvent(new Event(VISITS_EVENT));
}

export function readVisits(): Visit[] {
  return read().visits;
}

/** When the visitor was last at a place. */
export const lastAt = (v: Visit): number => v.last ?? v.at;

/** The visits, latest first: the first one is where the visitor is, or was last. */
export const byRecency = (visits: Visit[]): Visit[] => [...visits].sort((a, b) => lastAt(b) - lastAt(a));

/** Records a check-in: a new place, or a return to one (which becomes the last visited). Returns true if new. */
export function addVisit(slug: string, via: Visit["via"]): boolean {
  const store = read();
  if (store.visits.some((v) => v.slug === slug)) {
    write({ ...store, visits: store.visits.map((v) => (v.slug === slug ? { ...v, last: Date.now() } : v)) });
    return false;
  }
  write({ ...store, visits: [...store.visits, { slug, at: Date.now(), via }] });
  return true;
}

export function readJourneyProgress(slug: string): JourneyProgress | null {
  return read().journeys[slug] ?? null;
}

export function readAllJourneyProgress(): Record<string, JourneyProgress> {
  return read().journeys;
}

export function saveJourneyProgress(slug: string, patch: Partial<JourneyProgress>) {
  const store = read();
  const prev = store.journeys[slug] ?? { stop: 0, completed: false };
  write({ ...store, journeys: { ...store.journeys, [slug]: { ...prev, ...patch } } });
}

/**
 * One language's quiz answers. Answers are positions in that language's quiz,
 * and the English quiz leaves out questions not yet translated, so the two
 * sets are stored apart and never scored against each other. (Arabic keeps
 * the top-level fields it has always used.)
 */
export function quizAnswers(p: JourneyProgress | null | undefined, lang: Lang): QuizAnswers {
  if (!p) return {};
  return lang === "ar" ? { pre: p.pre, post: p.post } : (p.en ?? {});
}

/** A progress patch storing one language's quiz answers, leaving the other language's alone. */
export function quizAnswersPatch(p: JourneyProgress, lang: Lang, answers: QuizAnswers): Partial<JourneyProgress> {
  return lang === "ar" ? answers : { en: { ...p.en, ...answers } };
}

export function resetJourneyProgress(slug: string) {
  const store = read();
  const journeys = { ...store.journeys };
  delete journeys[slug];
  write({ ...store, journeys });
}
