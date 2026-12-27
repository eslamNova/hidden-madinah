"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { MessageCircle, X } from "lucide-react";
import { GuideConversation, ModelReply } from "@/components/guide/GuideChat";
import { useGuideChat, type GuideChat, type GuideTarget } from "@/components/guide/useGuideChat";
import { dirOf, type Lang } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";
import { AneesFace } from "./AneesFace";

/**
 * أنيس on every public page: the figure floating in the corner, the speech
 * bubble and the full chat sheet live here, in the site's root layout, so he
 * follows the visitor from page to page and keeps the conversation.
 *
 * A page that is about something (a place, a journey stop) tells him so by
 * rendering <AneesCard> (or calling setPageTarget); elsewhere he answers in
 * the general context (the Prophet's Mosque, the list of places, and the
 * places nearest the visitor once they share their location).
 *
 * Drag him onto any part of the page marked data-anees and he talks about it:
 *   data-anees="section" data-anees-label="قصة المكان"      → about that part of this page
 *   data-anees="place"   data-anees-label="مسجد قباء"
 *                        data-anees-place="masjid-quba"      → about that place
 *   data-anees-ask="…"   (optional) the question to ask instead — the visit
 *                        cards ask a visit question, which the guard lets
 *                        the computed (uncited) information answer
 * A tap (no drag) opens the chat. Keyboard and screen-reader users get the
 * same answers from the chat and from the page cards' buttons.
 */

export type AneesTarget = GuideTarget & {
  /** The page's place or stop name, for the first suggestion. */
  name?: string;
};

type AneesApi = {
  chat: GuideChat;
  lang: Lang;
  target: AneesTarget;
  /** What the current page is about; null when it unmounts (back to general). */
  setPageTarget: (target: AneesTarget | null) => void;
  openSheet: () => void;
};

const AneesContext = createContext<AneesApi | null>(null);

export function useAnees(): AneesApi {
  const api = useContext(AneesContext);
  if (!api) throw new Error("useAnees outside <AneesProvider>");
  return api;
}

const DRAG_THRESHOLD = 8;
const LIT_MS = 6000;

function findTarget(x: number, y: number, self: HTMLElement | null): HTMLElement | null {
  for (const el of document.elementsFromPoint(x, y)) {
    if (self?.contains(el)) continue;
    const t = (el as HTMLElement).closest<HTMLElement>("[data-anees]");
    if (t) return t;
  }
  return null;
}

const sameTarget = (a: AneesTarget, b: AneesTarget) =>
  a.place === b.place && a.journey === b.journey && a.stop === b.stop && a.name === b.name;

/** Pages with their own full-screen chrome: no floating figure. */
const hiddenOn = (pathname: string) => pathname.startsWith("/admin") || pathname.endsWith("/tour");

export function AneesProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("anees");
  const tGuide = useTranslations("guide");
  const lang = useLang();
  const pathname = usePathname() ?? "/";
  const hidden = hiddenOn(pathname);

  const [target, setTarget] = useState<AneesTarget>({});
  const setPageTarget = useCallback((next: AneesTarget | null) => {
    const value = next ?? {};
    setTarget((cur) => (sameTarget(cur, value) ? cur : value));
  }, []);
  const base = useMemo<GuideTarget>(
    () => ({ place: target.place, journey: target.journey, stop: target.stop }),
    [target.place, target.journey, target.stop]
  );
  const chat = useGuideChat({ base, lang });

  const [sheetOpen, setSheetOpen] = useState(false);
  const [bubbleOpen, setBubbleOpen] = useState(false);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [over, setOver] = useState(false);
  const floatRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ sx: number; sy: number; x: number; y: number; moved: boolean; target: HTMLElement | null } | null>(null);
  const scrollRaf = useRef<number | null>(null);
  const suppressClick = useRef(false);

  const openSheet = useCallback(() => {
    setBubbleOpen(false);
    setSheetOpen(true);
  }, []);

  // A new page closes what was open over the old one.
  useEffect(() => {
    setBubbleOpen(false);
    setSheetOpen(false);
  }, [pathname]);

  // ── Dropping on a part of the page ─────────────────────────────────────
  const light = (el: HTMLElement) => {
    el.classList.add("anees-lit");
    window.setTimeout(() => el.classList.remove("anees-lit"), LIT_MS);
  };

  const dropOn = (el: HTMLElement) => {
    const label = el.dataset.aneesLabel?.trim() ?? "";
    if (!label || chat.busy) return;
    light(el);
    const otherPlace = el.dataset.anees === "place" ? el.dataset.aneesPlace : undefined;
    const question =
      el.dataset.aneesAsk?.trim() ||
      (el.dataset.anees === "place" ? t("askPlace", { name: label }) : t("askSection", { label }));
    setBubbleOpen(true);
    void chat.ask(question, otherPlace ? { place: otherPlace } : undefined);
  };

  // ── Dragging ───────────────────────────────────────────────────────────
  const setHover = (next: HTMLElement | null) => {
    const d = drag.current;
    if (!d || d.target === next) return;
    d.target?.classList.remove("anees-hover");
    next?.classList.add("anees-hover");
    d.target = next;
    setOver(!!next);
  };

  // Near the top or bottom edge the page scrolls, so any part can be reached.
  const autoScroll = () => {
    const d = drag.current;
    if (!d?.moved) {
      scrollRaf.current = null;
      return;
    }
    const top = 90;
    const bottom = window.innerHeight - 150;
    const vy = d.y < top ? -(top - d.y) / 5 : d.y > bottom ? (d.y - bottom) / 5 : 0;
    if (vy) {
      window.scrollBy(0, vy);
      setHover(findTarget(d.x, d.y, floatRef.current));
    }
    scrollRaf.current = requestAnimationFrame(autoScroll);
  };

  const endDrag = () => {
    document.documentElement.classList.remove("anees-dragging");
    if (scrollRaf.current) cancelAnimationFrame(scrollRaf.current);
    scrollRaf.current = null;
    setDragPos(null);
    setOver(false);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, moved: false, target: null };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    d.x = e.clientX;
    d.y = e.clientY;
    if (!d.moved) {
      if (Math.hypot(d.x - d.sx, d.y - d.sy) < DRAG_THRESHOLD) return;
      d.moved = true;
      document.documentElement.classList.add("anees-dragging");
      setBubbleOpen(false);
      scrollRaf.current = requestAnimationFrame(autoScroll);
    }
    setDragPos({ x: d.x, y: d.y });
    setHover(findTarget(d.x, d.y, floatRef.current));
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    endDrag();
    if (!d) return;
    if (!d.moved) return; // a tap: onClick opens the chat
    suppressClick.current = true; // the click a drag ends with
    window.setTimeout(() => (suppressClick.current = false), 50);
    if (d.target) {
      d.target.classList.remove("anees-hover");
      dropOn(d.target);
    }
  };

  const onPointerCancel = () => {
    drag.current?.target?.classList.remove("anees-hover");
    drag.current = null;
    endDrag();
  };

  useEffect(() => () => document.documentElement.classList.remove("anees-dragging"), []);

  // ── Sheet: Escape closes, the page behind doesn't scroll ───────────────
  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSheetOpen(false);
      // Tab stays inside the dialog.
      if (e.key !== "Tab" || !sheetRef.current) return;
      const items = [...sheetRef.current.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),textarea,input,summary")];
      const first = items[0];
      const last = items[items.length - 1];
      if (!first) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [sheetOpen]);

  // Closing the chat puts focus back on the figure (it is hidden while open).
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !sheetOpen) floatRef.current?.focus({ preventScroll: true });
    wasOpen.current = sheetOpen;
  }, [sheetOpen]);

  const api = useMemo<AneesApi>(
    () => ({ chat, lang, target, setPageTarget, openSheet }),
    [chat, lang, target, setPageTarget, openSheet]
  );

  // On a page about nothing in particular, suggestions that the general context can answer.
  const general = !target.place && !target.journey;
  const sheetSuggestions = general
    ? [tGuide("suggestNearMosque"), tGuide("suggestMosqueHistory"), tGuide("suggestQubaDistance")]
    : undefined;
  const dir = dirOf(lang);

  return (
    <AneesContext.Provider value={api}>
      {children}

      {!hidden && (
        <>
          {/* The figure in the corner; follows the finger while dragged. */}
          {!sheetOpen && (
            <button
              ref={floatRef}
              type="button"
              aria-label={t("floatingLabel")}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              // Taps, keys, and screen readers or voice control, which send only a click.
              onClick={() => {
                if (!suppressClick.current) openSheet();
              }}
              style={
                dragPos
                  ? { position: "fixed", left: dragPos.x - 34, top: dragPos.y - 78, insetInlineEnd: "auto", bottom: "auto" }
                  : undefined
              }
              className={`fixed bottom-[6.75rem] end-3 z-40 h-[4.25rem] w-[4.25rem] touch-none rounded-full select-none print:hidden ${
                dragPos ? "cursor-grabbing drop-shadow-2xl" : "anees-bob cursor-grab drop-shadow-lg"
              }`}
            >
              <AneesFace
                mood={dragPos ? (over ? "wow" : "happy") : chat.mood}
                talking={chat.talking}
                lit={over || chat.busy}
                className="h-full w-full"
              />
            </button>
          )}

          {/* What أنيس says after a drop. */}
          {bubbleOpen && chat.lastModel && !sheetOpen && !dragPos && (
            <div
              lang={lang}
              dir={dir}
              className="fixed bottom-[11.75rem] end-3 z-40 max-h-[45dvh] w-[min(22rem,calc(100vw-1.5rem))] space-y-3 overflow-y-auto rounded-3xl border border-accent/40 bg-surface p-4 shadow-2xl print:hidden"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-brand">{t("name")}</p>
                <button
                  type="button"
                  onClick={() => setBubbleOpen(false)}
                  aria-label={t("close")}
                  className="flex h-11 w-11 items-center justify-center rounded-full"
                >
                  <X aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>
              <ModelReply turn={chat.lastModel} lang={lang} elapsed={chat.elapsed} />
              {!chat.lastModel.pending && (
                <button
                  type="button"
                  onClick={openSheet}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-paper"
                >
                  <MessageCircle aria-hidden="true" className="h-5 w-5" />
                  {t("continue")}
                </button>
              )}
            </div>
          )}

          {/* The full chat. */}
          {sheetOpen && (
            <div className="fixed inset-0 z-50 flex items-end justify-center print:hidden">
              <button
                type="button"
                aria-label={t("close")}
                tabIndex={-1}
                onClick={() => setSheetOpen(false)}
                className="absolute inset-0 bg-basalt/50"
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="anees-sheet-title"
                lang={lang}
                dir={dir}
                ref={sheetRef}
                className="relative flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl"
              >
                <div className="flex shrink-0 items-center gap-3 bg-primary-dark px-5 py-3 text-paper">
                  <AneesFace variant="mark" mood={chat.mood} talking={chat.talking} lit={chat.busy} className="h-14 w-12 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <h2 id="anees-sheet-title" className="text-2xl leading-snug">
                      {t("name")}
                    </h2>
                    <p className="text-sm text-paper/80">{t("role")}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSheetOpen(false)}
                    aria-label={t("close")}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-paper/30"
                  >
                    <X aria-hidden="true" className="h-5 w-5" />
                  </button>
                </div>
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
                  <GuideConversation chat={chat} lang={lang} autoFocus suggestions={sheetSuggestions} greeting={t("greeting")} />
                  <p className="text-sm text-muted">{tGuide("disclosure")}</p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AneesContext.Provider>
  );
}
