"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, Check, Loader2, LocateFixed, Send, Sparkles } from "lucide-react";
import type { CitationInfo } from "@/lib/guide/context";
import type { Lang } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { useGuideChat, type GuideChat as Chat, type Turn } from "./useGuideChat";

type Props = {
  place?: string;
  journey?: string;
  stop?: number;
  /** Defaults to the page's language (useLang); callers need not pass it. */
  lang?: Lang;
};

/** Renders [C12] markers as small numbered references matching the source list. */
export function withRefs(text: string, citations: CitationInfo[] | undefined) {
  const order = new Map((citations ?? []).map((c, i) => [c.id, i + 1]));
  const parts = text.split(/(\[C\d+\])/g);
  return parts.map((part, i) => {
    const m = part.match(/^\[C(\d+)\]$/);
    if (!m) return <span key={i}>{part}</span>;
    const n = order.get(Number(m[1]));
    return n ? (
      <sup key={i} className="mx-0.5 font-bold text-brand-dark ltr-nums">
        [{n}]
      </sup>
    ) : null;
  });
}

/** The inline guide box (kept for pages without قنديل). */
export function GuideChat({ place, journey, stop, lang: langProp }: Props) {
  const t = useTranslations("guide");
  const pageLang = useLang();
  const lang = langProp ?? pageLang;
  const chat = useGuideChat({ base: { place, journey, stop }, lang });
  return (
    <section
      aria-labelledby="guide-title"
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
      className="space-y-4 rounded-3xl border border-ink/10 bg-surface p-5 shadow-sm"
    >
      <div className="space-y-1">
        <h2 id="guide-title" className="flex items-center gap-2 text-xl">
          <Sparkles aria-hidden="true" className="h-6 w-6 text-accent" />
          {t("title")}
        </h2>
        <p className="text-sm text-muted">{t("disclosure")}</p>
        {lang === "en" && <p className="text-sm text-muted">{t("translationDisclosure")}</p>}
      </div>
      <GuideConversation chat={chat} lang={lang} />
    </section>
  );
}

/** One reply: its text with numbered references, and the source list under it. */
export function ModelReply({ turn, lang, elapsed }: { turn: Turn; lang: Lang; elapsed: number }) {
  const t = useTranslations("guide");
  // English pages accept questions (and get answers) in Arabic too: each
  // message takes its direction from its own text there.
  const bubbleDir = lang === "en" ? "auto" : undefined;
  return (
    <>
      {turn.pending && !turn.text ? (
        <Progress stage={turn.stage} facts={turn.facts} elapsed={elapsed} />
      ) : (
        <p dir={bubbleDir} className="whitespace-pre-line text-lg leading-relaxed">
          {withRefs(turn.text, turn.citations)}
        </p>
      )}
      {turn.citations && turn.citations.length > 0 && (
        <div className="space-y-1 border-t border-ink/10 pt-2">
          <p className="flex items-center gap-1 text-sm font-semibold">
            <BookOpen aria-hidden="true" className="h-4 w-4" />
            {t("sources")}
          </p>
          <ol className="space-y-1 text-sm text-muted">
            {turn.citations.map((c, n) => (
              <li key={c.id}>
                <span className="font-bold ltr-nums">[{n + 1}]</span>{" "}
                {lang === "ar" ? (
                  <>
                    <BookRef c={c} />
                    {c.samarrai && ` · ${t("samarrai", { ref: c.samarrai })}`}
                    {c.hadith && ` · ${c.hadith}${c.grading ? ` (${c.grading})` : ""}`}
                  </>
                ) : (
                  <ForeignCitation c={c} />
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
}

/** The conversation: turns, suggestions, the question box and "share my location". */
export function GuideConversation({ chat, lang, autoFocus = false }: { chat: Chat; lang: Lang; autoFocus?: boolean }) {
  const t = useTranslations("guide");
  const bubbleDir = lang === "en" ? "auto" : undefined;
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { turns, busy, elapsed } = chat;

  const suggestions = [t("suggestStory"), t("suggestNext"), t("suggestElderly")];

  // Grow the question box with its content (up to ~5 lines).
  const autoGrow = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };
  useEffect(() => {
    if (inputRef.current) autoGrow(inputRef.current);
  }, [input]);
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  // Keep the newest turn in view as it grows.
  const lastText = turns.length ? turns[turns.length - 1].text : "";
  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [turns.length, lastText]);

  const send = (q: string) => {
    if (!q.trim() || busy) return;
    setInput("");
    void chat.ask(q);
  };

  return (
    <div className="space-y-4">
      {turns.length > 0 && (
        <ol ref={listRef} className="space-y-3">
          {turns.map((tn, i) =>
            tn.role === "user" ? (
              <li key={i} className="ms-8 rounded-2xl bg-primary px-4 py-3 text-paper">
                {/* The direction sits inside the bubble so its margin stays on the page's side. */}
                <span dir={bubbleDir} className="block">
                  {tn.text}
                </span>
              </li>
            ) : (
              <li key={i} className="me-4 space-y-3 rounded-2xl bg-sand/60 px-4 py-3">
                <ModelReply turn={tn} lang={lang} elapsed={elapsed} />
              </li>
            )
          )}
        </ol>
      )}

      {turns.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => send(s)}
              className="min-h-11 rounded-full border border-ink/15 bg-sand/50 px-4 py-2 text-start font-medium"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex items-end gap-2"
      >
        <label className="flex-1">
          <span className="sr-only">{t("inputLabel")}</span>
          <textarea
            value={input}
            ref={inputRef}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={2}
            maxLength={600}
            placeholder={t("placeholder")}
            className="min-h-12 w-full resize-none rounded-2xl border border-ink/15 bg-sand/40 px-4 py-3 text-lg"
          />
        </label>
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label={t("send")}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-paper disabled:opacity-50"
        >
          <Send aria-hidden="true" className="h-5 w-5 rtl:-scale-x-100" />
        </button>
      </form>

      <button
        type="button"
        onClick={chat.shareLocation}
        disabled={chat.locating || !!chat.location}
        className="flex min-h-11 items-center gap-2 text-sm font-medium underline disabled:no-underline disabled:opacity-70"
      >
        <LocateFixed aria-hidden="true" className="h-4 w-4" />
        {chat.location ? t("locationOn") : chat.locating ? t("locating") : t("shareLocation")}
      </button>
      {chat.locationError && (
        <p role="alert" className="text-sm">
          {t("locationError")}
        </p>
      )}
      <p role="status" className="sr-only">
        {chat.announce}
      </p>
    </div>
  );
}

/** "ج1 ص424" — al-Samarrai edition references are stored in Arabic notation. */
const SAMARRAI_VOL_PAGE = /^ج\s*(\d+)\s*ص\s*(\d+(?:\s*[-–]\s*\d+)?)$/;

/**
 * A source line on English pages: the book's English title (and author) from
 * the sources table, else the generic book name; the al-Samarrai reference in
 * English notation when it parses; hadith references and gradings — Arabic
 * citations, kept as written — marked as Arabic.
 */
export function ForeignCitation({ c }: { c: CitationInfo }) {
  const t = useTranslations("guide");
  const m = c.samarrai?.trim().match(SAMARRAI_VOL_PAGE);
  return (
    <>
      <BookRef c={c} />
      {c.samarrai && (
        <>
          {" · "}
          {m ? (
            t("samarraiVolPage", { vol: m[1], page: m[2].replace(/\s+/g, "") })
          ) : (
            <bdi lang="ar">{t("samarrai", { ref: c.samarrai })}</bdi>
          )}
        </>
      )}
      {c.hadith && (
        <>
          {" · "}
          <bdi lang="ar">
            {c.hadith}
            {c.grading ? ` (${c.grading})` : ""}
          </bdi>
        </>
      )}
    </>
  );
}

/**
 * The book and its place: a named book (always on English pages; on Arabic
 * pages any book other than Wafa al-Wafa) by volume and page, or page alone
 * for a one-volume book; else the fixed Wafa al-Wafa line.
 */
function BookRef({ c }: { c: CitationInfo }) {
  const t = useTranslations("guide");
  const page = c.page ?? "?";
  if (!c.source) return <>{t("citation", { vol: c.vol ?? "?", page })}</>;
  const { title, author } = c.source;
  if (c.vol == null) return <>{author ? t("citationPageBy", { title, author, page }) : t("citationPage", { title, page })}</>;
  return <>{author ? t("citationBookBy", { title, author, vol: c.vol, page }) : t("citationBook", { title, vol: c.vol, page })}</>;
}

/** Three-step progress shown until the first words of the answer arrive. */
export function Progress({ stage, facts, elapsed }: { stage?: "search" | "facts"; facts?: number; elapsed: number }) {
  const t = useTranslations("guide");
  const steps = [
    { done: stage === "facts", label: stage === "facts" ? t("stepFound", { count: facts ?? 0 }) : t("stepSearch") },
    { done: false, label: t("stepWriting"), active: stage === "facts" },
  ];
  return (
    <div role="status" className="space-y-2 text-muted">
      <ol className="space-y-1">
        {steps.map((st, i) => (
          <li key={i} className={`flex items-center gap-2 ${st.done || st.active || i === 0 ? "" : "opacity-50"}`}>
            {st.done ? (
              <Check aria-hidden="true" className="h-4 w-4 text-brand" />
            ) : (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            )}
            <span>{st.label}</span>
            {i === 1 && st.active && (
              <span aria-hidden="true" className="ltr-nums text-sm">
                ({elapsed}s)
              </span>
            )}
          </li>
        ))}
      </ol>
      {elapsed >= 8 && <p className="text-sm">{t("slowNote")}</p>}
    </div>
  );
}
