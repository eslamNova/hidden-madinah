"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useTranslations } from "next-intl";
import { MessageCircle, X } from "lucide-react";
import { GuideConversation, ModelReply } from "@/components/guide/GuideChat";
import { useGuideChat, type GuideTarget } from "@/components/guide/useGuideChat";
import { useLang } from "@/lib/use-lang";
import { QandilFace } from "./QandilFace";

/**
 * قنديل on a page: an introduction card in the page, a lantern floating in the
 * corner, a speech bubble and the full chat sheet.
 *
 * Drag the lantern onto any part of the page marked data-qandil and it lights
 * up and قنديل talks about it:
 *   data-qandil="section" data-qandil-label="قصة المكان"      → about that part of this page
 *   data-qandil="place"   data-qandil-label="مسجد قباء"
 *                         data-qandil-place="masjid-quba"      → about that place
 *   data-qandil-ask="…"   (optional) the question to ask instead — the visit
 *                         cards ask a visit question, which the guard lets
 *                         the computed (uncited) information answer
 * A tap (no drag) opens the chat. Keyboard and screen-reader users get the
 * same answers from the card's buttons and the chat.
 */

type Props = GuideTarget & {
  /** The page's place or stop name, for the card's first suggestion. */
  name?: string;
};

const DRAG_THRESHOLD = 8;
const LIT_MS = 6000;

function findTarget(x: number, y: number, self: HTMLElement | null): HTMLElement | null {
  for (const el of document.elementsFromPoint(x, y)) {
    if (self?.contains(el)) continue;
    const t = (el as HTMLElement).closest<HTMLElement>("[data-qandil]");
    if (t) return t;
  }
  return null;
}

export function Qandil({ place, journey, stop, name }: Props) {
  const t = useTranslations("qandil");
  const tGuide = useTranslations("guide");
  const lang = useLang();
  const chat = useGuideChat({ base: { place, journey, stop }, lang });

  const [sheetOpen, setSheetOpen] = useState(false);
  const [bubbleOpen, setBubbleOpen] = useState(false);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [over, setOver] = useState(false);
  const floatRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ sx: number; sy: number; x: number; y: number; moved: boolean; target: HTMLElement | null } | null>(null);
  const scrollRaf = useRef<number | null>(null);

  const openSheet = useCallback(() => {
    setBubbleOpen(false);
    setSheetOpen(true);
  }, []);

  // ── Dropping on a part of the page ─────────────────────────────────────
  const light = (el: HTMLElement) => {
    el.classList.add("qandil-lit");
    window.setTimeout(() => el.classList.remove("qandil-lit"), LIT_MS);
  };

  const dropOn = (el: HTMLElement) => {
    const label = el.dataset.qandilLabel?.trim() ?? "";
    if (!label || chat.busy) return;
    light(el);
    const otherPlace = el.dataset.qandil === "place" ? el.dataset.qandilPlace : undefined;
    const question =
      el.dataset.qandilAsk?.trim() ||
      (el.dataset.qandil === "place" ? t("askPlace", { name: label }) : t("askSection", { label }));
    setBubbleOpen(true);
    void chat.ask(question, otherPlace ? { place: otherPlace } : undefined);
  };

  // ── Dragging ───────────────────────────────────────────────────────────
  const setTarget = (next: HTMLElement | null) => {
    const d = drag.current;
    if (!d || d.target === next) return;
    d.target?.classList.remove("qandil-hover");
    next?.classList.add("qandil-hover");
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
      setTarget(findTarget(d.x, d.y, floatRef.current));
    }
    scrollRaf.current = requestAnimationFrame(autoScroll);
  };

  const endDrag = () => {
    document.documentElement.classList.remove("qandil-dragging");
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
      document.documentElement.classList.add("qandil-dragging");
      setBubbleOpen(false);
      scrollRaf.current = requestAnimationFrame(autoScroll);
    }
    setDragPos({ x: d.x, y: d.y });
    setTarget(findTarget(d.x, d.y, floatRef.current));
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    endDrag();
    if (!d) return;
    if (!d.moved) {
      openSheet();
      return;
    }
    if (d.target) {
      d.target.classList.remove("qandil-hover");
      dropOn(d.target);
    }
  };

  const onPointerCancel = () => {
    drag.current?.target?.classList.remove("qandil-hover");
    drag.current = null;
    endDrag();
  };

  useEffect(() => () => document.documentElement.classList.remove("qandil-dragging"), []);

  // ── Sheet: Escape closes, the page behind doesn't scroll ───────────────
  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheetOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [sheetOpen]);

  // Closing the chat puts focus back on the lantern (it is hidden while open).
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !sheetOpen) floatRef.current?.focus({ preventScroll: true });
    wasOpen.current = sheetOpen;
  }, [sheetOpen]);

  const suggestions = [
    name ? t("askPlace", { name }) : tGuide("suggestStory"),
    tGuide("suggestNext"),
    tGuide("suggestElderly"),
  ];

  const dir = lang === "ar" ? "rtl" : "ltr";

  return (
    <>
      {/* The card in the page. */}
      <section
        aria-labelledby="qandil-title"
        lang={lang}
        dir={dir}
        className="space-y-4 rounded-3xl border border-ink/10 bg-surface p-5 shadow-sm"
      >
        <div className="flex items-start gap-4">
          <QandilFace mood={chat.mood} talking={chat.talking} className="qandil-bob h-24 w-20 shrink-0" />
          <div className="space-y-2">
            <h2 id="qandil-title" className="text-xl">
              {t("title")}
            </h2>
            <p className="leading-relaxed text-muted">{t("intro")}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                openSheet();
                void chat.ask(s);
              }}
              className="min-h-11 rounded-full border border-ink/15 bg-sand/50 px-4 py-2 text-start font-medium"
            >
              {s}
            </button>
          ))}
          <button
            type="button"
            onClick={openSheet}
            className="flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 py-2 font-semibold text-paper"
          >
            <MessageCircle aria-hidden="true" className="h-5 w-5" />
            {t("ask")}
          </button>
        </div>
        <p className="text-sm text-muted">{tGuide("disclosure")}</p>
        {lang === "en" && <p className="text-sm text-muted">{tGuide("translationDisclosure")}</p>}
      </section>

      {/* The lantern in the corner; follows the finger while dragged. */}
      {!sheetOpen && (
        <button
          ref={floatRef}
          type="button"
          aria-label={t("floatingLabel")}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openSheet();
            }
          }}
          style={
            dragPos
              ? { position: "fixed", left: dragPos.x - 36, top: dragPos.y - 96, insetInlineEnd: "auto", bottom: "auto" }
              : undefined
          }
          className={`fixed bottom-[6.75rem] end-3 z-40 h-[5.5rem] w-[4.5rem] touch-none select-none print:hidden ${
            dragPos ? "cursor-grabbing drop-shadow-2xl" : "qandil-bob cursor-grab drop-shadow-lg"
          }`}
        >
          <QandilFace
            mood={dragPos ? (over ? "wow" : "happy") : chat.mood}
            talking={chat.talking}
            lit={over || chat.busy}
            className="h-full w-full"
          />
        </button>
      )}

      {/* What قنديل says after a drop. */}
      {bubbleOpen && chat.lastModel && !sheetOpen && !dragPos && (
        <div
          lang={lang}
          dir={dir}
          className="fixed bottom-[13rem] end-3 z-40 max-h-[45dvh] w-[min(22rem,calc(100vw-1.5rem))] space-y-3 overflow-y-auto rounded-3xl border border-accent/40 bg-surface p-4 shadow-2xl print:hidden"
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
            aria-labelledby="qandil-sheet-title"
            lang={lang}
            dir={dir}
            className="relative max-h-[88dvh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <QandilFace mood={chat.mood} talking={chat.talking} lit={chat.busy} className="h-16 w-14 shrink-0" />
              <div className="min-w-0 flex-1 space-y-1">
                <h2 id="qandil-sheet-title" className="text-xl">
                  {t("name")}
                </h2>
                <p className="text-sm text-muted">{tGuide("disclosure")}</p>
              </div>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label={t("close")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink/15"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            <GuideConversation chat={chat} lang={lang} autoFocus />
          </div>
        </div>
      )}
    </>
  );
}
